/* A game survives a lost connection – window.P2PLink. Used by p2p-connect.js (option "resume" of session() and
   room(), described there); a page only loads it, before p2p-connect.js.

   A link is the connection to one other device as the game sees it: the same calls as a peer of p2p.js, but the
   WebRTC connection below it may break and be replaced. Both sides count the messages of the game (one ordered
   channel, so counting is enough), confirm them, and keep what is not confirmed. On a new connection each says how
   far it got and the other sends the rest – the game notices nothing.
     new → on ⇄ hold (short gap: waits, sending goes on) → lost (seat is kept) → on (new connection) | closed

   Messages of the link itself have a type starting with "~" and never reach the game:
     ~hi  { v, link, got, resumed, dev }   first message of a connection. Guest first ("link": the one it wants to
                                           continue, or ''), the host answers with the id that counts from now on.
                                           The id is random and known only to the two devices: it is the seat ticket.
     ~ack { n }                            n messages of the game arrived and are saved
     ~dev { id, pub }                      device key for reconnecting through the account (p2p-cloud.js)
   Older versions of the apps send no ~hi: the game works with them as before, without continuing after a break.

   The keeper holds the links of the page, the notice about them, and a snapshot of the game with the state of the
   links (saved after every message), so that a game also survives a reload: <app>.local.<host|guest>.v1 – ".local."
   keys stay on this device (never in a backup). */
(function () {
  'use strict';
  const T = window.Tools, t = (k, p) => T.t(k, p);
  const log = (...a) => { try { T.diag.log(...a); } catch (_) { /* no diagnostics */ } };
  const HOLD = 20000;                 // a gap longer than this counts as lost
  const KEEP = 24 * 3600 * 1000;      // a game can be continued for a day
  const MAX_BUFFER = 1000;
  const isId = s => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
  const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const count = n => Number.isInteger(n) && n >= 0 ? n : 0;

  function makeLink(keeper, role, rec) {
    const handlers = { open: [], message: [], close: [] };
    const emit = (type, arg) => { for (const fn of handlers[type].slice()) { try { fn(arg); } catch (e) { log('link handler', e); } } };
    let peer = null, phase = rec ? 'lost' : 'new', timer = null;
    let sent = rec ? count(rec.sent) : 0, got = rec ? count(rec.got) : 0, acked = got;
    let buffer = rec && Array.isArray(rec.buffer) ? rec.buffer.filter(b => Array.isArray(b) && typeof b[1] === 'string') : [];
    let legacy = false;               // the other side is an older version
    const raw = m => { if (peer && peer.isOpen()) peer.send(m); };
    const set = p => { if (phase !== p) { phase = p; log('link', { role, phase: p }); keeper.changed(link); } };
    const confirm = n => { buffer = buffer.filter(b => b[0] > n); };

    function receive(m) {
      if (phase === 'closed') return;
      if (typeof m.t === 'string' && m.t[0] === '~') {
        if (m.t === '~hi' && role === 'guest' && isId(m.link)) { link.id = m.link; link.resumable = true; keeper.changed(link); keeper.touch(); }
        else if (m.t === '~ack') confirm(count(m.n));
        else if (m.t === '~dev') { link.dev = m; keeper.touch(); }
        return;
      }
      if (!link.resumable && !legacy) { legacy = true; buffer = []; }
      got++;
      emit('message', m);
      keeper.touch();
    }
    function lose(why) {
      clearTimeout(timer);
      if (phase === 'closed') return;
      const p = peer; peer = null;
      if (p) p.close();
      if (link.resumable) set('lost'); else { log('link not resumable', why); link.abandon(); }
    }
    const link = {
      id: rec ? rec.id : '', resumable: !!rec, dev: rec && rec.dev || null, name: rec && typeof rec.name === 'string' ? rec.name : '',
      role, phase: () => phase, got: () => got,
      on(type, fn) { if (handlers[type]) handlers[type].push(fn); return link; },
      /** Goes on with a new connection; "theirs": how many of our messages the other side has */
      attach(p, theirs) {
        clearTimeout(timer);
        const old = peer; peer = p;
        if (old && old !== p) old.close();
        confirm(count(theirs));
        p.on('message', m => { if (peer === p) receive(m); });
        p.on('close', why => { if (peer === p) lose(why); });
        p.on('hold', on => {
          if (peer !== p || phase === 'closed') return;
          clearTimeout(timer);
          if (on) { set('hold'); timer = setTimeout(() => lose('hold'), HOLD); } else set('on');
        });
        for (const [, text] of buffer) p.send(JSON.parse(text));
        set('on');
        keeper.touch();
      },
      receive,
      /** The other side has nothing left of this link (another device takes the seat): counts start again */
      reset() { sent = got = acked = 0; buffer = []; link.id = newId(); link.dev = null; },
      send(obj) {
        if (phase === 'closed') return false;
        sent++;
        if (!legacy) buffer.push([sent, JSON.stringify(obj)]);   // text: the game may go on changing the object
        if (buffer.length > MAX_BUFFER) { log('link buffer full'); link.abandon(); return false; }
        raw(obj);
        keeper.touch();
        return true;
      },
      raw,
      ack() { if (link.resumable && peer && got > acked) { acked = got; raw({ t: '~ack', n: got }); } },
      isOpen: () => phase === 'on' || phase === 'hold',
      state: () => Object.assign(peer ? peer.state() : { pc: '-', ice: '-', channel: '-' }, { link: phase, waiting: buffer.length }),
      /** Given up: the game is told that this device is gone */
      abandon() { if (phase === 'closed') return; link.close(); emit('close', 'disconnected'); },
      close() { clearTimeout(timer); if (phase === 'closed') return; set('closed'); const p = peer; peer = null; if (p) p.close(); keeper.drop(link); },
      record: () => ({ id: link.id, sent, got, buffer, dev: link.dev, name: link.name }),
    };
    return link;
  }

  /** o: { resume (see p2p-connect.js), reconnect(link), many: host with several guests, bind(link) after a reload,
           relay: p2p-cloud.js or null } */
  function keeper(o) {
    const R = o.resume, links = new Set();
    let hidden = false, offer = null, scheduled = false, unlock = null;
    const key = role => `${R.key}.local.${role}.v1`;

    /* ---------- Saving ---------- */
    function save() {
      const list = [...links].filter(l => l.resumable);
      if (!list.length) return;
      let data = null;
      try { data = R.save(); } catch (e) { log('game not saved', e); }
      if (data) T.save(key(list[0].role), { v: 1, at: Date.now(), links: list.map(l => l.record()), data });
    }
    // After the handler of a message is through: save first, then confirm what arrived
    function touch() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => { scheduled = false; save(); for (const l of links) l.ack(); });
    }
    function load(role) {
      const r = T.load(key(role), null);
      return r && r.v === 1 && r.data && Array.isArray(r.links) && r.links.some(l => l && isId(l.id)) && Date.now() - r.at < KEEP ? r : null;
    }
    const forget = role => T.remove(key(role));
    // A game that runs in another tab is not offered here
    function hold() {
      if (unlock || !navigator.locks) return;
      unlock = () => {};
      const role = [...links][0].role;
      navigator.locks.request(key(role), () => new Promise(res => { if (links.size) unlock = res; else { unlock = null; res(); } })).catch(() => {});
    }
    async function running(role) {
      if (!navigator.locks) return false;
      try { return (await navigator.locks.query()).held.some(l => l.name === key(role)); } catch (_) { return false; }
    }
    // (only over what is there: "delete all data" must not be undone while the page reloads)
    const late = () => { const l = [...links][0]; if (l && load(l.role)) save(); };
    window.addEventListener('pagehide', late);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') late(); });

    /* ---------- Links ---------- */
    function add(role, rec) {
      const l = makeLink(api, role, rec);
      if (role === 'host' && !rec) l.id = newId();
      links.add(l);
      offer = null;
      hold();
      return l;
    }
    function drop(l) {
      if (!links.delete(l)) return;
      if (!links.size) { forget(l.role); if (unlock) { unlock(); unlock = null; } } else touch();
      render();
    }
    const find = id => [...links].find(l => l.id === id) || null;
    find.guest = () => [...links].find(l => l.role === 'guest') || null;
    function restore(role, rec) {
      offer = null;
      for (const r of rec.links) if (r && isId(r.id)) { const l = add(role, r); if (o.bind) o.bind(l); }
      try { R.restore(rec.data, find, role); }
      catch (e) { log('saved game not usable', e); for (const l of [...links]) l.abandon(); }
      for (const l of [...links]) api.changed(l);
      render();
    }

    /* ---------- Notice: which device is missing, and what to do ---------- */
    const box = document.createElement('div');
    box.id = 'connNotice'; box.className = 'conn-notice'; box.hidden = true; box.setAttribute('role', 'status');
    document.querySelector('main').prepend(box);
    function row(icon, text, buttons) {
      const n = document.createElement('div'); n.className = 'notice warn';
      n.innerHTML = T.icon(icon);
      const body = document.createElement('div'), p = document.createElement('p'), line = document.createElement('div');
      p.textContent = text; line.className = 'row';
      for (const [label, primary, fn] of buttons) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn' + (primary ? ' primary' : ''); b.textContent = label;
        b.addEventListener('click', fn); line.append(b);
      }
      body.append(p); if (buttons.length) body.append(line);
      n.append(body); box.append(n);
    }
    function render() {
      box.innerHTML = '';
      if (offer) {
        const { role, rec } = offer;
        row('refresh', t('link.offer', { d: new Date(rec.at).toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' }) }), [
          [t('link.continue'), true, () => { offer = null; log('game continued after reload', { role }); restore(role, rec); }],
          [t('link.discard'), false, () => { offer = null; forget(role); render(); }],
        ]);
      }
      for (const l of links) {
        const p = l.phase(), name = l.name || t('link.other');
        if (p === 'hold') row('refresh', t('link.hold', { p: name }), []);
        else if (p === 'lost') {
          const auto = o.relay && o.relay.reaches(l);
          row('refresh', auto ? t('link.auto', { p: name }) : t(l.role === 'host' ? 'link.lostHost' : 'link.lostGuest', { p: name }), [
            [t('link.again'), true, () => o.reconnect(l)],
            [o.many && l.role === 'host' ? t(R.inGame() ? 'link.toBot' : 'link.remove') : t('link.end'), false, () => { log('link given up'); l.abandon(); }],
          ]);
        }
      }
      box.hidden = hidden || !box.childElementCount;
    }
    T.onLang(render);
    (async () => {
      for (const role of ['host', 'guest']) {
        const rec = load(role);
        if (rec && !await running(role) && !links.size && !offer) { offer = { role, rec }; render(); }
      }
    })();
    const api = {
      add, drop, find, touch, render, restore, forget,
      links: () => [...links],
      changed(l) { render(); if (R.changed) R.changed(); if (o.relay) o.relay.changed(l); },
      hide(on) { hidden = on; render(); },
      /** The guest's game that a scanned code may continue: the lost link, else the one from before a reload */
      waiting() {
        const l = [...links].find(x => x.role === 'guest');
        if (l) return l.phase() === 'new' || l.phase() === 'closed' ? null : { id: l.id, link: l };
        const rec = links.size ? null : load('guest');
        return rec ? { id: rec.links[0].id, rec } : null;
      },
      clearOffer() { if (offer) { offer = null; render(); } },
      /** First message of a new connection (host side): the ~hi of the guest, or what an older version sent */
      greet(p, cb) {
        let done = false;
        const go = (hi, first) => { if (done) return; done = true; clearTimeout(to); cb(hi, first); };
        const to = setTimeout(() => go(null, null), 4000);
        p.on('message', m => { if (!done) { if (m.t === '~hi') go(m, null); else go(null, m); } });
        p.on('close', () => { done = true; clearTimeout(to); });
      },
      hi: (id, got, resumed) => ({ t: '~hi', v: 1, link: id, got, ...(resumed ? { resumed: true } : {}) }),
    };
    return api;
  }

  window.P2PLink = { keeper };
})();
