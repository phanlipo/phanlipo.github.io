/* End-to-end encryption between devices – window.E2E. Only WebCrypto, no library, no server.
   First app: intercom (Hausfunk) in shared profiles: what goes through the server (assets/shared/cloud.js:
   signalling in Realtime rooms, messages in the mailbox) is sealed for exactly one device, so the server only
   carries ciphertext.
   Load after ../assets/common.js:  <script src="../assets/shared/e2e.js"></script>

   Keys: every device has one P-256 key pair per profile and app (E2E.identity). The private key stays on the
   device: localStorage through Tools.load/save under a key with ".local." (common.js leaves such keys out of
   backups and keeps them when a backup is loaded – a backup must not clone a device). The public key is
   published (cloud.js: table "devices"); a new key is a new device.

   Sealing (static-static ECDH, like a "box"): secret = ECDH(my private key, their public key) – both devices
   compute the same one, nobody else can. Per message: random salt → HKDF-SHA-256 → AES-256-GCM key, random IV;
   "aad" (who to whom, what for) is authenticated too, so a message cannot be moved to another context. Because
   only the two devices know the secret, a message that opens comes from the other device (no signature needed).
   No forward secrecy: whoever steals a device's private key can read what was sealed for it before.

   Format (text): "E1.<salt>.<iv>.<ciphertext>" (base64url) – the database accepts nothing else in the mailbox.

   API
     E2E.supported()                              → WebCrypto with ECDH/HKDF/AES-GCM there (secure context)
     await E2E.identity(storeKey)                 → { id, publicKey } (own device; created on first use)
     await E2E.seal(storeKey, theirKey, data, aad) → "E1.…"  data: JSON-able; aad: string
     await E2E.open(storeKey, theirKey, text, aad) → data   (Error('e2e') when it does not open)
     await E2E.code(keyA, keyB)                   → safety code of two devices, "12345 67890 12345 67890":
                                                     the same on both – compared by eye, it shows that the
                                                     server did not put in keys of its own
     E2E.validKey(text)                           → looks like a public key (base64url, 65 bytes, 0x04 …) */
(function () {
  'use strict';
  const T = window.Tools;
  const subtle = window.crypto && window.crypto.subtle;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const INFO = enc.encode('phanlipo-e2e-v1');
  const MAX = 64 * 1024;

  const b64u = bytes => {
    let s = ''; const b = new Uint8Array(bytes);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const unb64u = s => {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('e2e');
    return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  };
  const validKey = k => typeof k === 'string' && /^[A-Za-z0-9_-]{87}$/.test(k) && k[0] === 'B';
  const supported = () => !!(subtle && window.isSecureContext !== false && window.TextEncoder);
  const rid = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('') + Date.now().toString(36); };

  /* ---------- Own device ---------- */
  const ids = new Map();   // storeKey → Promise<{ id, publicKey, priv: CryptoKey }>
  function own(storeKey) {
    if (!ids.has(storeKey)) {
      const p = (async () => {
        const s = T.load(storeKey, null);
        if (s && typeof s.id === 'string' && validKey(s.pub) && s.jwk && s.jwk.d) {
          try {
            const priv = await subtle.importKey('jwk', s.jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
            return { id: s.id, publicKey: s.pub, priv };
          } catch (e) { T.diag.log('e2e: own key broken, new device', { error: String(e && e.name) }); }
        }
        const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
        const jwk = await subtle.exportKey('jwk', pair.privateKey);
        const pub = b64u(await subtle.exportKey('raw', pair.publicKey));
        const id = rid();
        if (!T.save(storeKey, { id, pub, jwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }, created: Date.now() }))
          throw new Error('e2e-store');
        T.diag.log('e2e: new device key');
        return { id, publicKey: pub, priv: pair.privateKey };
      })();
      p.catch(() => ids.delete(storeKey));
      ids.set(storeKey, p);
    }
    return ids.get(storeKey);
  }
  async function identity(storeKey) {
    const o = await own(storeKey);
    return { id: o.id, publicKey: o.publicKey };
  }

  /* ---------- Shared secret per pair (cached) ---------- */
  const secrets = new Map();   // storeKey + '|' + theirKey → Promise<CryptoKey (HKDF)>
  function secret(storeKey, theirKey) {
    const k = storeKey + '|' + theirKey;
    if (!secrets.has(k)) {
      const p = (async () => {
        if (!validKey(theirKey)) throw new Error('e2e');
        const o = await own(storeKey);
        const pub = await subtle.importKey('raw', unb64u(theirKey), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
        const bits = await subtle.deriveBits({ name: 'ECDH', public: pub }, o.priv, 256);
        return subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
      })();
      p.catch(() => secrets.delete(k));
      secrets.set(k, p);
    }
    return secrets.get(k);
  }
  const aesKey = (ikm, salt, usage) => subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: INFO }, ikm,
    { name: 'AES-GCM', length: 256 }, false, [usage]);

  async function seal(storeKey, theirKey, data, aad) {
    const plain = enc.encode(JSON.stringify(data));
    if (plain.length > MAX) throw new Error('e2e-size');
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await aesKey(await secret(storeKey, theirKey), salt, 'encrypt');
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(String(aad || '')) }, key, plain);
    return ['E1', b64u(salt), b64u(iv), b64u(ct)].join('.');
  }
  async function open(storeKey, theirKey, text, aad) {
    try {
      const p = String(text).split('.');
      if (p.length !== 4 || p[0] !== 'E1') throw new Error('e2e');
      const salt = unb64u(p[1]), iv = unb64u(p[2]), ct = unb64u(p[3]);
      if (salt.length !== 16 || iv.length !== 12 || ct.length > MAX + 16) throw new Error('e2e');
      const key = await aesKey(await secret(storeKey, theirKey), salt, 'decrypt');
      const plain = await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(String(aad || '')) }, key, ct);
      return JSON.parse(dec.decode(plain));
    } catch (_) { throw new Error('e2e'); }
  }

  /** Safety code of two devices: 20 digits from SHA-256 over both public keys (sorted – the same on both) */
  async function code(a, b) {
    if (!validKey(a) || !validKey(b)) return '';
    const [x, y] = [a, b].sort();
    const h = new Uint8Array(await subtle.digest('SHA-256', enc.encode('phanlipo-e2e-code-v1|' + x + '|' + y)));
    const groups = [];
    for (let i = 0; i < 4; i++) {
      const n = ((h[i * 5] << 24) >>> 0) + (h[i * 5 + 1] << 16) + (h[i * 5 + 2] << 8) + h[i * 5 + 3] + h[i * 5 + 4] * 2 ** 32;
      groups.push(String(n % 100000).padStart(5, '0'));
    }
    return groups.join(' ');
  }

  window.E2E = { supported, identity, seal, open, code, validKey };
})();
