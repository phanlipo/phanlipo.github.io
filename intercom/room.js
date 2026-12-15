/* Hausfunk over the account – window.IntercomRoom. No DOM; the page (index.html) shows what happens.
   Architecture: README.md in this folder ("Über das Konto").

   In a shared profile (assets/shared/cloud.js) with the topic "radio" released, the devices that have Hausfunk
   open find each other without QR codes:
     - Every device has its own key pair (assets/shared/e2e.js, private key only on the device) and registers
       its public key in the profile (table "devices"). The account of a device is set by the server.
     - Presence in the Realtime room of the profile shows which devices are there and their network id
       (net.js, random per start). Of two devices the one with the smaller id makes the offer.
     - Offers and answers (O1~…/A1~…: addresses, ICE passwords, DTLS fingerprint) go through the room sealed for
       the one device they are meant for: {f, t, b} with b = E2E.seal(…). The server sees who signals whom, not
       what. The link that comes out of it belongs to that device and account (only it can open the seal, and
       the DTLS fingerprint in the sealed code ties the connection to it).
     - Chat messages to a device that is not linked go to the mailbox, sealed the same way (only "E1.…" is
       accepted by the database), and a hint {t} through the room makes an open device fetch them at once.
   Keys a device has seen are pinned (intercom.cloud.v1): if the server ever hands out another key for a known
   device, it is not used and the page says so. The safety code (E2E.code) lets two people compare by eye.

   const room = IntercomRoom.create({
     net,                              // IntercomNet
     onState(info),                    // { state, role, profile, user, devices, online, paused, keyChanged }
     onLink(link),                     // a link made through the room is open (link.account, link.device)
     onMail(msg, from),                // a message from the mailbox: msg { t:'chat', k, to, text, ts, name },
                                       // from { account, device }
   });
   room.ready() → the room can be used (signed in, released, keys there)
   room.devices() → [{ device_id, user_id, online, linked, mine }] other devices of the profile
   room.members() → Map account → name     room.me() → { account, device }
   await room.mail(deviceIds, msg) → number of devices the message was left for
   await room.waiting(refs) → Set of refs still in the mailbox
   await room.code(deviceId) → safety code with this device ('' if unknown)
   room.pause() / room.resume()      leave the room (after "Hausfunk verlassen") / come back
   room.state() for the diagnostics (counts only) */
(function () {
  'use strict';
  const T = window.Tools;
  const log = (...a) => { try { T.diag.log(...a); } catch (_) { /* no diagnostics */ } };
  const KEY = 'intercom.local.device.v1', PINS = 'intercom.cloud.v1';
  const TOPIC = 'radio';
  const STALE = 60 * 24 * 3600 * 1000;      // devices not seen for 60 days get no mail
  const RETRY = 30000;                      // a link that did not open: try that device again after 30 s

  function create(o) {
    const off = { ready: () => false, devices: () => [], members: () => new Map(), me: () => null, mail: async () => 0,
      waiting: async () => new Set(), code: async () => '', pause() {}, resume() {}, paused: () => false, state: () => ({ cloud: 'off' }) };
    if (!window.Cloud || !window.E2E || !E2E.supported()) return off;

    let me = null;                 // { id, publicKey }
    let info = { state: 'local' };
    let devices = new Map();       // device id → { device_id, user_id, public_key, seen_at }
    let names = new Map();         // account → display name
    let present = new Map();       // device id → { n: net id }
    let registered = false, loading = null, next = null, paused = false, keyChanged = 0;
    const tried = new Map();       // device id → time of the last offer
    const pins = Object.assign({}, (T.load(PINS, {}) || {}).pins);

    const profile = () => info.profile || '';
    const aad = (kind, from, to, ref) => ['intercom', TOPIC, profile(), kind, from, to, ref || ''].join('|');
    const emit = () => { if (o.onState) o.onState(Object.assign({}, info, { devices: devices.size, online: present.size, paused, keyChanged, ready: ready() })); };
    const ready = () => !!me && info.state === 'on' && registered && !paused;

    const room = Cloud.room(TOPIC, {
      key: () => me ? me.id : '',  // no room until the device key is there
      // Shown to the others only once the device and its key are registered (else they could not seal for it)
      meta: () => registered ? { n: o.net.id(), v: 1 } : null,
      onState(s) {
        const was = info.state;
        info = s;
        if (s.state === 'on' && was !== 'on') onJoined();
        emit();
      },
      onPresence(map) {
        const before = present;
        present = new Map();
        for (const [k, m] of map) if (m && typeof m.n === 'string') present.set(k, { n: m.n });
        // Back with a new network id (reloaded, connected again): no waiting for the retry
        for (const [k, v] of present) if (!before.has(k) || before.get(k).n !== v.n) tried.delete(k);
        if ([...present.keys()].some(k => !devices.has(k))) refresh();
        meetAll();
        emit();
      },
      onMessage(event, p) {
        if (!me || paused || !p || p.t !== me.id) return;
        if (event === 'sig') onSig(p);
        else if (event === 'mail') fetchMail();
      },
    });
    E2E.identity(KEY).then(id => {
      me = id;
      log('intercom room: device key ready');
      if (!paused) room.start();
    }).catch(e => log('intercom room: no device key', { error: String(e && e.message) }));

    // In the room: own device known with its key (again on every join: "last seen"), then devices and mail
    async function onJoined() {
      if (!me) return;
      try {
        await room.register(me.id, me.publicKey);
        registered = true;
        room.track();
        await refresh();
        fetchMail();
      } catch (e) {
        log('intercom room: register failed', { code: e.code, status: e.status });
      }
      emit();
    }

    /** Devices and names of the profile (again when an unknown device shows up). The promise settles after a
        load that started after the call – a device registered a moment ago is in it */
    function refresh() {
      if (loading) return next || (next = loading.then(() => { next = null; return refresh(); }));
      loading = (async () => {
        try {
          const [rows, people] = await Promise.all([room.devices(), room.members()]);
          const next = new Map();
          let changed = 0;
          for (const r of rows) {
            if (!r || typeof r.device_id !== 'string' || !E2E.validKey(r.public_key)) continue;
            if (pins[r.device_id] && pins[r.device_id] !== r.public_key) { changed++; continue; }
            pins[r.device_id] = r.public_key;
            next.set(r.device_id, r);
          }
          if (changed !== keyChanged) { keyChanged = changed; if (changed) log('intercom room: key of a known device changed – not used', { n: changed }); }
          devices = next;
          T.save(PINS, { pins });
          names = new Map(people.map(p => [p.user_id, p.name]));
          meetAll();
          emit();
        } catch (e) { log('intercom room: devices failed', { code: e.code, status: e.status }); }
      })().finally(() => { loading = null; });
      return loading;
    }


    /* ---------- Links through the room ---------- */
    const relay = device => ({
      send(sig) {
        const d = devices.get(device);
        if (!d || !me) return;
        E2E.seal(KEY, d.public_key, sig, aad('sig', me.id, device))
          .then(b => { if (!room.send('sig', { f: me.id, t: device, b })) log('intercom room: signal not sent'); })
          .catch(e => log('intercom room: seal failed', { error: String(e && e.message) }));
      },
    });
    const extra = d => ({ account: d.user_id, device: d.device_id });
    function meetAll() {
      if (!ready()) return;
      for (const [device, p] of present) {
        const d = devices.get(device);
        if (!d || o.net.linking(p.n)) continue;
        if (o.net.id() > p.n) continue;                       // the other one offers
        if (Date.now() - (tried.get(device) || 0) < RETRY) continue;
        tried.set(device, Date.now());
        o.net.connect({ id: p.n }, relay(device), extra(d));
      }
    }
    async function onSig(p) {
      if (typeof p.f !== 'string' || typeof p.b !== 'string' || p.b.length > 12000) return;
      let d = devices.get(p.f);
      if (!d) { await refresh(); d = devices.get(p.f); }
      if (!d) { log('intercom room: signal from an unknown device'); return; }
      let sig;
      try { sig = await E2E.open(KEY, d.public_key, p.b, aad('sig', p.f, me.id)); }
      catch (_) { log('intercom room: signal does not open'); return; }
      const pres = present.get(p.f);
      if (!sig || sig.t !== 'sig' || (pres && pres.n !== sig.from)) { log('intercom room: signal does not fit'); return; }
      o.net.signal(sig, relay(p.f), extra(d));
    }

    /* ---------- Mailbox ---------- */
    async function mail(deviceIds, msg) {
      if (!ready()) return 0;
      const rows = [];
      for (const id of deviceIds) {
        const d = devices.get(id);
        if (!d || id === me.id) continue;
        rows.push({ sender_device: me.id, recipient_device: id, ref: msg.k,
          body: await E2E.seal(KEY, d.public_key, msg, aad('mail', me.id, id, msg.k)) });
      }
      if (!rows.length) return 0;
      await room.mail.put(rows);
      for (const r of rows) if (present.has(r.recipient_device)) room.send('mail', { t: r.recipient_device });
      log('intercom room: mail left', { devices: rows.length });
      return rows.length;
    }
    let fetching = null;
    function fetchMail() {
      if (!ready()) return Promise.resolve();
      if (fetching) { fetching.again = true; return fetching; }
      fetching = (async () => {
        try {
          const rows = await room.mail.take(me.id);
          const done = [];
          for (const r of rows) {
            let d = devices.get(r.sender_device);
            if (!d) { await refresh(); d = devices.get(r.sender_device); }
            if (!d) continue;                                     // maybe later (keys still loading)
            done.push(r.id);
            if (d.user_id !== r.sender) { log('intercom room: mail from a device of another account'); continue; }
            let msg;
            try { msg = await E2E.open(KEY, d.public_key, r.body, aad('mail', r.sender_device, me.id, r.ref)); }
            catch (_) { log('intercom room: mail does not open'); continue; }
            if (!msg || msg.k !== r.ref) continue;
            try { o.onMail(msg, { account: r.sender, device: r.sender_device }); } catch (e) { log('intercom room: onMail', e); }
          }
          await room.mail.drop(done);
          if (rows.length) log('intercom room: mail fetched', { n: done.length });
        } catch (e) { log('intercom room: mail failed', { code: e.code, status: e.status }); }
      })().finally(() => { const again = fetching && fetching.again; fetching = null; if (again) fetchMail(); });
      return fetching;
    }
    async function waiting(refs) {
      if (!ready() || !refs.length) return new Set(refs);
      const rows = await room.mail.waiting(refs.slice(0, 100));
      return new Set(rows.map(r => r.ref));
    }
    // Open again: new mail may have come while the page was in the background without the room
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') fetchMail(); });

    return {
      ready,
      me: () => me && info.user ? { account: info.user, device: me.id } : null,
      members: () => new Map(names),
      devices: () => [...devices.values()].filter(d => !me || d.device_id !== me.id).map(d => ({
        device_id: d.device_id, user_id: d.user_id, online: present.has(d.device_id),
        stale: Date.now() - Date.parse(d.seen_at) > STALE,
        linked: !!(present.get(d.device_id) && o.net.members().some(l => l.id === present.get(d.device_id).n)) })),
      mail, waiting, fetchMail,
      code: async device => { const d = devices.get(device); return d && me ? E2E.code(me.publicKey, d.public_key) : ''; },
      pause() { paused = true; room.stop(); emit(); log('intercom room: paused'); },
      resume() { paused = false; tried.clear(); room.start(); emit(); log('intercom room: resumed'); },
      paused: () => paused,
      state: () => ({ cloud: info.state, devices: devices.size, online: present.size, registered, paused, keyChanged }),
    };
  }

  window.IntercomRoom = { create };
})();
