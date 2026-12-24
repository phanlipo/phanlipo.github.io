/* Reconnecting by itself through a shared profile – window.P2PCloud. Optional part of p2p-link.js; a page that
   wants it has <meta name="tool:cloud" content="play: …"> and loads cloud.js, e2e.js, p2p-cloud.js, then
   p2p-connect.js (which calls create). Without an account, or with a local profile, it does nothing at all.

   The first connection is always made with the QR codes. On it the two devices tell each other their device key
   (assets/shared/e2e.js) – directly, so the server never hands out keys. When the connection is lost and both are
   in the room "play" of the same shared profile (Cloud.room), the host sends a new offer (O1~…) through the room
   and gets the answer (A1~…), both sealed for exactly the other device: { f, t, b: "E1.…" }. The server sees that
   two devices exchange something, not what; the game itself never passes through it. Presence carries only the
   random device id. The room is open only while a game with other devices runs. */
(function () {
  'use strict';
  const T = window.Tools;
  const log = (...a) => { try { T.diag.log(...a); } catch (_) { /* no diagnostics */ } };
  const TOPIC = 'play';
  const RETRY = 15000;    // a try that did not open the connection: next one
  const okDev = d => d && typeof d.id === 'string' && /^[a-z0-9]{16,40}$/.test(d.id) && E2E.validKey(d.pub);

  /** x: { keeper, label (folder of the app), newPeer(), arrived(p, hi, first), answered(p, old) } */
  function create(x) {
    if (!window.Cloud || !window.E2E || !E2E.supported()) return null;
    const KEY = `${x.label}.local.device.v1`;
    let me = null, on = false, present = new Set(), wanted = false, making = null;
    const tries = new Map();   // link id → { p, timer }
    const aad = (from, to, id) => ['p2p-link', x.label, room.info().profile || '', from, to, id].join('|');

    const room = Cloud.room(TOPIC, {
      key: () => wanted && me ? me.id : '',
      meta: () => ({ v: 1 }),
      onState(s) {
        const was = on; on = s.state === 'on';
        if (on && !was) tell();
        if (on !== was) { x.keeper.render(); all(); }
      },
      onPresence(map) { present = new Set(map.keys()); x.keeper.render(); all(); },
      onMessage(event, m) { if (event === 'sig' && me && m && m.t === me.id) signal(m); },
    });
    /** Our device key, over the direct connection */
    function tell() {
      if (on && me) for (const l of x.keeper.links()) if (l.phase() === 'on' && l.resumable && l.toldDev !== me.id) { l.toldDev = me.id; l.raw({ t: '~dev', id: me.id, pub: me.publicKey }); }
    }
    const reaches = l => on && okDev(l.dev) && present.has(l.dev.id);
    const all = () => { for (const l of x.keeper.links()) meet(l); };

    function stop(id) { const c = tries.get(id); if (!c) return; tries.delete(id); clearTimeout(c.timer); if (c.p) c.p.close(); }
    /** Host: offer a new connection to a lost device that is there */
    async function meet(l) {
      if (l.phase() !== 'lost' || l.role !== 'host' || !reaches(l) || tries.has(l.id)) return;
      const c = { p: null, timer: setTimeout(() => { if (tries.get(l.id) === c) { stop(l.id); meet(l); } }, RETRY) };
      tries.set(l.id, c);
      try {
        const p = c.p = x.newPeer();
        p.on('open', () => x.keeper.greet(p, hi => {
          if (!hi || hi.link !== l.id || l.phase() === 'closed') { p.close(); return; }
          c.p = null; stop(l.id);
          x.arrived(p, hi, null);
        }));
        const code = await p.offer();
        if (tries.get(l.id) !== c) return;
        log('reconnect through the account: offer');
        await send(l, { k: 'offer', link: l.id, code });
      } catch (e) { log('reconnect through the account failed', { error: String(e && e.message) }); }
    }
    async function send(l, data) {
      const b = await E2E.seal(KEY, l.dev.pub, data, aad(me.id, l.dev.id, l.id));
      room.send('sig', { f: me.id, t: l.dev.id, b });
    }
    async function signal(m) {
      if (typeof m.b !== 'string' || m.b.length > 12000) return;
      for (const l of x.keeper.links()) {
        if (!okDev(l.dev) || l.dev.id !== m.f) continue;
        let s;
        try { s = await E2E.open(KEY, l.dev.pub, m.b, aad(m.f, me.id, l.id)); } catch (_) { continue; }
        if (!s || s.link !== l.id || typeof s.code !== 'string') return;
        if (s.k === 'offer' && l.role === 'guest' && l.phase() !== 'closed') {
          stop(l.id);
          const p = x.newPeer(), c = { p, timer: 0 };
          tries.set(l.id, c);
          p.on('open', () => { if (tries.get(l.id) !== c) return; tries.delete(l.id); x.answered(p, { id: l.id, got: l.got(), link: l }); });
          try { const code = await p.answer(s.code); await send(l, { k: 'answer', link: l.id, code }); }
          catch (e) { log('reconnect through the account failed', { error: String(e && e.message) }); stop(l.id); }
        } else if (s.k === 'answer' && l.role === 'host') {
          const c = tries.get(l.id);
          if (c && c.p) c.p.accept(s.code).catch(e => log('reconnect: answer refused', { error: String(e && e.message) }));
        }
        return;
      }
    }

    return {
      reaches,
      /** A link changed: open or leave the room, tell our key, try again */
      changed(l) {
        if (l.phase() === 'closed') stop(l.id);
        const want = x.keeper.links().some(k => k.resumable && k.phase() !== 'closed');
        if (want !== wanted) {
          wanted = want;
          if (!want) { room.stop(); for (const id of [...tries.keys()]) stop(id); }
          else if (T.profiles.active().cloud) {
            making = making || E2E.identity(KEY).then(id => { me = id; });
            making.then(() => { if (wanted) return room.start(); }).then(tell).catch(e => log('no device key', { error: String(e && e.message) }));
          }
        }
        if (l.phase() === 'on') tell();
        meet(l);
      },
    };
  }
  window.P2PCloud = { create };
})();
