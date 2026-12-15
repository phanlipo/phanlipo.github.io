/* Hausfunk network – window.IntercomNet. No DOM; the page (index.html) keeps chat, talking and screens.
   Architecture: README.md in this folder.

   Every device of the house network has a direct WebRTC connection ("link", a P2P.peer) to every other one.
   Only the first link of a new device is made with QR codes (P2PConnect.room: an invitation from any member).
   The links to all other members are signalled through that first link: the members pass the same
   offer/answer codes (O1~…/A1~…, p2p.js) to each other as messages instead of QR codes – so a device scans
   once and is connected to everyone. Leaving the inviter later does not split the network.

   Who connects to whom: when a member gets a new link it tells the newcomer about everyone else ("peers") and
   everyone else about the newcomer ("joined"). Of two devices that are not linked yet the one with the smaller
   id makes the offer, the other one answers – so exactly one of them starts, whoever heard first.

   Messages of the network itself (everything else goes to onMessage):
     {t:'hello', app:'intercom', v:1, id, name}    first message on every link, both ways
     {t:'peers', list:[{id,name}]}                  inviter → newcomer: the other members
     {t:'joined', id, name}                         inviter → other members: there is a newcomer
     {t:'sig', to, from, kind:'O'|'A', code}        offer/answer for a link between two members, relayed once
     {t:'bye'}                                      leaving (the link closes right after)

   Other ways to pass offers and answers (intercom/room.js: devices of a shared profile find each other in a
   Realtime room of the account and send them sealed through it): net.connect(member, relay, extra) makes the
   offer for a member known from there, net.signal(sig, relay, extra) takes a {t:'sig'} that came that way.
   relay.send(sig) carries the reply; extra (e.g. { account, device }) is kept on the link, and the link must
   then greet with exactly the id it was made for.

   const net = IntercomNet.create({
     name(), stun(),                 // own device name, also connect over the internet (setting)
     onChange(),                     // members or link states changed
     onMember(link), onGone(link),   // a member is linked (after hello) / its link closed
     onMessage(link, msg),           // any other message of a member
     onTrack(link, ev),              // audio/video of a member (ev from peer 'track')
     onBinary(link, arrayBuffer),    // binary data of a member (file chunks, after hello only)
   });
   net.adopt(peer, invitedByMe)      a link made with QR codes (open); invitedByMe: this device showed the invitation
   net.connect({ id }, relay, extra), net.signal(sig, relay, extra) → see above; net.linking(id) → a link to it is being made
   net.members() → [link]            linked members: { id, name, peer }
   net.send(id, msg), net.broadcast(msg) → number of members reached
   net.leave()                       bye to everyone, close all links
   net.id(), net.state() (for the diagnostics, no names) */
(function () {
  'use strict';
  const log = (...a) => { try { window.Tools.diag.log(...a); } catch (_) { /* no diagnostics */ } };
  const ID = /^[a-z0-9]{12}$/;
  const OWN = new Set(['hello', 'peers', 'joined', 'sig', 'bye']);
  const cleanName = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  function rid() {
    const b = new Uint8Array(12); crypto.getRandomValues(b);
    return [...b].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
  }

  function create(o) {
    const me = rid();
    const members = new Map();        // id → link (after hello)
    const loose = new Set();          // links before hello
    const outgoing = new Map();       // id → peer: own offer sent, waiting for the answer
    const incoming = new Map();       // id → peer: answered, waiting for the channel
    let left = false;

    const hello = () => ({ t: 'hello', app: 'intercom', v: 1, id: me, name: cleanName(o.name()) });
    const roster = except => [...members.values()].filter(l => l.id !== except).map(l => ({ id: l.id, name: l.name }));

    function adopt(peer, invitedByMe, extra) {
      const link = Object.assign({ id: null, name: '', peer, invitedByMe: !!invitedByMe, since: Date.now() }, extra || {});
      loose.add(link);
      peer.on('message', m => onLinkMessage(link, m));
      peer.on('track', ev => o.onTrack(link, ev));
      peer.on('binary', b => { if (link.id && !left && o.onBinary) o.onBinary(link, b); });
      peer.on('close', () => gone(link));
      if (peer.isOpen()) peer.send(hello()); else peer.on('open', () => peer.send(hello()));
      return link;
    }
    function gone(link) {
      loose.delete(link);
      if (link.id && members.get(link.id) === link) {
        members.delete(link.id);
        log('member gone', { members: members.size });
        o.onGone(link); o.onChange();
      }
    }
    function drop(link, why) {
      log('link dropped', why);
      loose.delete(link);
      link.peer.close();
    }

    function onLinkMessage(link, m) {
      if (left) return;
      if (m.t === 'hello') return onHello(link, m);
      if (!link.id) return;                      // nothing before hello
      switch (m.t) {
        case 'peers': if (Array.isArray(m.list)) for (const p of m.list.slice(0, 16)) meet(p, link); return;
        case 'joined': meet(m, link); return;
        case 'sig': onSig(link, m); return;
        case 'bye': link.peer.close(); gone(link); return;
        default: if (!OWN.has(m.t)) o.onMessage(link, m);
      }
    }
    function onHello(link, m) {
      if (link.id) return;
      if (m.app !== 'intercom' || !ID.test(m.id)) { drop(link, 'other app'); return; }
      if (m.id === me) { drop(link, 'own id'); return; }
      if (link.expect && m.id !== link.expect) { drop(link, 'unexpected id'); return; }
      const old = members.get(m.id);
      if (old && old.peer.isOpen()) { drop(link, 'already linked'); return; }
      loose.delete(link);
      link.id = m.id; link.name = cleanName(m.name);
      members.set(link.id, link);
      outgoing.delete(link.id); incoming.delete(link.id);
      log('member linked', { members: members.size, qr: !link.invitedByMe && !link.mesh ? 'guest' : link.mesh ? 'mesh' : 'host' });
      // A newcomer from my invitation: it gets to know everybody, everybody gets to know it
      if (link.invitedByMe) {
        link.peer.send({ t: 'peers', list: roster(link.id) });
        for (const l of members.values()) if (l !== link) l.peer.send({ t: 'joined', id: link.id, name: link.name });
      }
      o.onMember(link); o.onChange();
    }

    /* ---------- Links between members, signalled through a member both know ---------- */
    const meet = (p, via) => connect(p, { send: m => via.peer.send(m) });
    async function connect(p, relay, extra) {
      if (!p || !ID.test(p.id) || p.id === me || members.has(p.id) || outgoing.has(p.id) || incoming.has(p.id)) return false;
      if (me > p.id) return false;               // the other one makes the offer
      let peer;
      try { peer = P2P.peer({ stun: !!o.stun(), label: 'intercom' }); } catch (e) { log('mesh peer', e); return false; }
      outgoing.set(p.id, peer);
      watch(p.id, peer, outgoing, extra);
      try {
        const code = await peer.offer();
        if (outgoing.get(p.id) !== peer) return false;
        relay.send({ t: 'sig', to: p.id, from: me, kind: 'O', code });
        log('mesh offer sent', { via: extra ? 'room' : 'member' });
        return true;
      } catch (e) { log('mesh offer failed', e); outgoing.delete(p.id); peer.close(); return false; }
    }
    /** Gives up a link that does not open in time (e.g. the two devices cannot reach each other) */
    function watch(id, peer, map, extra) {
      const l = adopt(peer, false, Object.assign({ expect: id }, extra || {})); l.mesh = true;
      setTimeout(() => {
        if (map.get(id) === peer && !peer.isOpen()) { log('mesh link timeout', peer.state()); map.delete(id); loose.delete(l); peer.close(); }
      }, 25000);
    }
    function onSig(link, m) {
      if (typeof m.code !== 'string' || m.code.length > 4000 || !ID.test(m.from) || !ID.test(m.to)) return;
      if (m.to !== me) {                         // relay once to the member it is meant for
        const target = members.get(m.to);
        if (target && link.id === m.from) target.peer.send({ t: 'sig', to: m.to, from: m.from, kind: m.kind, code: m.code });
        else log('sig not relayed');
        return;
      }
      signal(m, { send: x => link.peer.send(x) });
    }
    async function signal(m, relay, extra) {
      if (!m || m.t !== 'sig' || typeof m.code !== 'string' || m.code.length > 4000 || !ID.test(m.from) || m.to !== me) return;
      if (m.kind === 'O') {
        if (members.has(m.from) || incoming.has(m.from) || m.from > me) return;   // the smaller id offers
        let peer;
        try { peer = P2P.peer({ stun: !!o.stun(), label: 'intercom' }); } catch (e) { log('mesh peer', e); return; }
        incoming.set(m.from, peer);
        watch(m.from, peer, incoming, extra);
        try {
          const code = await peer.answer(m.code);
          if (incoming.get(m.from) !== peer) return;
          relay.send({ t: 'sig', to: m.from, from: me, kind: 'A', code });
          log('mesh answer sent');
        } catch (e) { log('mesh answer failed', e); incoming.delete(m.from); peer.close(); }
      } else if (m.kind === 'A') {
        const peer = outgoing.get(m.from);
        if (!peer) return;
        try { await peer.accept(m.code); log('mesh answer set'); } catch (e) { log('mesh accept failed', e); outgoing.delete(m.from); peer.close(); }
      }
    }

    function send(id, msg) {
      const l = members.get(id);
      return l && l.peer.send(msg) ? 1 : 0;
    }
    function broadcast(msg) {
      let n = 0;
      for (const l of members.values()) if (l.peer.send(msg)) n++;
      return n;
    }
    function leave() {
      left = true;
      for (const l of [...members.values(), ...loose]) { l.peer.send({ t: 'bye' }); l.peer.close(); }
      for (const p of [...outgoing.values(), ...incoming.values()]) p.close();
      members.clear(); loose.clear(); outgoing.clear(); incoming.clear();
      log('left the network');
      left = false;
      o.onChange();
    }
    return {
      adopt, connect, signal, send, broadcast, leave,
      linking: id => members.has(id) || outgoing.has(id) || incoming.has(id),
      id: () => me,
      members: () => [...members.values()],
      state: () => ({ members: members.size, linking: loose.size, channels: [...members.values()].map(l => l.peer.state().channel).join(',') || '-' }),
    };
  }

  window.IntercomNet = { create, cleanName };
})();
