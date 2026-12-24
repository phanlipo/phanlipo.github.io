/* Connecting devices for a game – window.P2PConnect. The part all multi-device apps share, on top of
   P2P (p2p.js): codes, QR codes, the scanner, copying and sharing codes, and the texts for all of it.
   The page keeps its own screens, its game and what happens on a game link (#join=…).

   Texts: P2PConnect.texts.de / .en – put them into the page's Tools.i18n call before its own texts
   (a page may override single keys). The page adds shareTitle (title when sharing a code).
   P2PConnect.errText(error) → text for a failed P2P.peer() / offer / answer.

   1. P2PConnect.codes(o): handling the codes – for every app (also one host with several guests).
      Elements by id: #btnJoin #offerIn #btnOfferIn #lobbyStatus · #btnScanAnswer #answerIn #btnAnswerIn
      · #btnCopyOffer #btnShareOffer #btnCopyAnswer #btnShareAnswer · #video #h-scan #scanStatus #btnScanCancel
        const codes = P2PConnect.codes({
          status(id, text, cls),       // writes a status line (#scanStatus …); cls 'err' for errors
          showScan(), back(expect),    // show the scanner screen / leave it (cancel) to the screen before
          onOffer(code), onAnswer(code),          // a valid game code (guest) / reply code (host) came in
          offerCode(), answerCode(),              // the code to copy/share: own game link (host) / own reply (guest)
          answerStatus: 'hostStatus',             // where errors of a pasted reply code are shown
        });
        codes.useCode(text, expect) → { ok } | { ok: false, msg }   (scanned, pasted or from a link)
        codes.startScan(expect), stopScan(), cancelScan(), scanning(), scanExpect(), scanEngine()

   2. P2PConnect.session(o): one host and one guest (rock-paper-scissors, sea-battle, file-transfer) – codes() plus the peer.
      Also uses #btnHost, #qrOffer, #qrAnswer and the status lines #hostStatus, #guestStatus.
        const conn = P2PConnect.session({
          label: 'sea-battle',              // for the diagnostics
          stun: () => settings.stun,        // also connect over the internet (setting of the app)
          show(step),                       // 'lobby' | 'host' | 'guest' | 'scan': the page shows that screen
          status(id, text, cls),
          onOpen(), onMessage(msg), onLost(reason)   // reason 'disconnected'; not called after conn.close()
          onBinary(arrayBuffer),            // optional: binary data (peer.sendBinary, file-transfer)
        });
        conn.connected(), conn.role() ('host' | 'guest' | null), conn.peer(), conn.send(msg), conn.close()
        and everything of codes(): conn.useCode(…), conn.startScan(…) …

   3. P2PConnect.room(o): one host, several guests (card-games, quartet) – codes() plus invitations.
      The page keeps its seats, game and messages (also the hello it sends first). Also uses #qrOffer
      (invite screen, status #inviteStatus) and #qrAnswer (guest screen, status #answerStatus).
        const room = P2PConnect.room({
          label, stun, status,               // as in session()
          show(step),                        // 'invite' | 'answer' | 'scan': the page shows that screen
          back(expect),                      // scanner cancelled: show the screen before (room.inviting() helps)
          beforeJoin(),                      // a game code came in: end what runs (the page's "close all")
          canJoin(), onFull(),               // host: is a seat free? if not the guest gets {t:'bye'} and the toast "full"
          onGuest(peer),                     // host: a guest is connected – the page adds the seat and listens to it
          onGuestPeer(peer),                 // guest: the connection to the host was created (still connecting)
          onHostOpen(peer), onHostMessage(msg), onHostLost(reason),   // guest: open / message / lost ('disconnected')
        });
        room.invite(), room.cancelInvite(), room.inviting(), room.close() (invitation and own guest connection;
        sends {t:'bye'} to the host) and everything of codes()

   Going on after a lost connection (session and room; the games use it). The page also loads p2p-link.js (before this
   file) and passes "resume"; peers it gets are then links (p2p-link.js) that outlive a WebRTC connection: onLost /
   'close' come only when someone gives up. A notice says who is missing and offers "Wieder verbinden" (one new pair
   of codes, the seat stays the same); after a reload "Fortsetzen". With p2p-cloud.js it reconnects by itself in a
   shared profile.
        resume: {
          key: 'card-games',                 // storage prefix of the app
          save(),                            // → the game as JSON-able data (links by link.id), null = nothing to keep
          restore(data, find, role),         // after a reload: put it back and show it; find(id) → link (host: listen to it again),
                                             // find.guest() → the link of a guest
          screen(), show(id),                // the page's screen now / go back to it and draw it
          changed(),                         // optional: a link was interrupted, lost or is back
          inGame(),                          // room: a game runs (giving up a seat means: the computer takes over)
        }
        conn.interrupted(), conn.reconnecting(), conn.changed() (something worth saving changed without a message)
        conn.cancelReconnect()               // first thing in the page's back/cancel buttons: true = that was it
        conn.holdScreen(id)                  // first thing in the page's show(id): true = not now, a code is shown
*/
(function () {
  'use strict';
  const texts = {
    de: {
      lead: 'Zwei Handys, ein Spiel: Die Verbindung entsteht über zwei QR-Codes und läuft danach direkt von Gerät zu Gerät.',
      host: 'Neues Spiel',
      join: 'Beitreten',
      pasteOffer: 'Spiel-Code von Hand eingeben',
      pasteOfferLbl: 'Spiel-Code oder Link des anderen (z. B. per Nachricht geschickt):',
      connect: 'Verbinden',
      step1: 'Handy A tippt auf „Neues Spiel“.',
      step2: 'Handy B tippt auf „Beitreten“ und scannt den Code von A.',
      step3: 'Handy A scannt den Antwort-Code von B – fertig.',
      hostH1: '1. Das andere Handy scannt diesen Code',
      qrOffer: 'QR-Code zum Beitreten',
      copyCode: 'Code kopieren',
      share: 'Teilen …',
      'tb.copy': 'Kopieren', 'tb.share': 'Teilen',   // short words under the icons (.toolbar)
      hostH2: '2. Dann den Antwort-Code scannen',
      scanAnswer: 'Antwort-Code scannen',
      pasteAnswer: 'Antwort-Code von Hand eingeben',
      pasteAnswerLbl: 'Antwort-Code des anderen:',
      guestH: 'Jetzt scannt das andere Handy diesen Antwort-Code',
      qrAnswer: 'QR-Code mit der Antwort',
      cancel: 'Abbrechen',
      scanH: 'scanH',
      scanOfferH: 'Spiel-Code des anderen scannen',
      scanAnswerH: 'Antwort-Code des anderen scannen',
      preparing: 'Verbindung wird vorbereitet …',
      noRtc: 'Dieser Browser kann keine Direktverbindung (WebRTC).',
      noCandidates: 'Keine Netzwerkverbindung gefunden. WLAN oder Hotspot einschalten.',
      waitAnswer: 'Warte auf den Antwort-Code …',
      waitHost: 'Warte, bis das andere Handy den Code scannt …',
      connecting: 'Verbinde …',
      connected: 'Verbunden!',
      connectFail: 'Keine Verbindung. Beide im selben WLAN? Beide Seiten neu starten.',
      badCode: 'Das ist kein gültiger Code.',
      isAnswer: 'Das ist ein Antwort-Code – den scannt das Handy, das das Spiel erstellt hat.',
      isOffer: 'Das ist ein Spiel-Code – hier wird der Antwort-Code gebraucht.',
      noCam: 'Keine Kamera verfügbar. Code von Hand eingeben.',
      camDenied: 'Kamera nicht erlaubt. Code von Hand eingeben oder Kamera in den Browser-Einstellungen erlauben.',
      camFail: 'Kamera-Fehler: {e}',
      noDecoder: 'Dieser Browser kann keine QR-Codes lesen. Code von Hand eingeben.',
      scanHint: 'QR-Code in den Rahmen halten.',
      copiedOk: 'Code kopiert',
      copyFail: 'Kopieren nicht möglich',
      disconnected: 'Verbindung getrennt.',
      // Going on after a lost connection (option "resume")
      'link.other': 'dem anderen Handy',
      'link.hold': 'Verbindung zu {p} unterbrochen. Einen Moment, das Spiel wartet …',
      'link.lostHost': 'Verbindung zu {p} getrennt. Der Platz bleibt frei.',
      'link.lostGuest': 'Verbindung zu {p} getrennt. Erst dort, dann hier „Wieder verbinden“ antippen.',
      'link.auto': 'Verbindung zu {p} getrennt. Sie wird über das geteilte Profil von selbst wiederhergestellt …',
      'link.again': 'Wieder verbinden',
      'link.toBot': 'Computer übernimmt',
      'link.remove': 'Entfernen',
      'link.end': 'Spiel beenden',
      'link.offer': 'Ein Spiel mit anderen Handys wurde unterbrochen (Stand {d} Uhr).',
      'link.continue': 'Fortsetzen',
      'link.discard': 'Verwerfen',
    },
    en: {
      lead: 'Two phones, one game: the connection is made with two QR codes and then runs directly from device to device.',
      host: 'New game',
      join: 'Join',
      pasteOffer: 'Enter game code manually',
      pasteOfferLbl: 'Game code or link of the other player (e.g. sent by message):',
      connect: 'Connect',
      step1: 'Phone A taps “New game”.',
      step2: 'Phone B taps “Join” and scans A’s code.',
      step3: 'Phone A scans B’s reply code – done.',
      hostH1: '1. The other phone scans this code',
      qrOffer: 'QR code to join',
      copyCode: 'Copy code',
      share: 'Share …',
      'tb.copy': 'Copy', 'tb.share': 'Share',
      hostH2: '2. Then scan the reply code',
      scanAnswer: 'Scan reply code',
      pasteAnswer: 'Enter reply code manually',
      pasteAnswerLbl: 'Reply code of the other player:',
      guestH: 'Now the other phone scans this reply code',
      qrAnswer: 'QR code with the reply',
      cancel: 'Cancel',
      scanH: 'scanH',
      scanOfferH: 'Scan the other player’s game code',
      scanAnswerH: 'Scan the other player’s reply code',
      preparing: 'Preparing the connection …',
      noRtc: 'This browser cannot make direct connections (WebRTC).',
      noCandidates: 'No network connection found. Switch on Wi-Fi or a hotspot.',
      waitAnswer: 'Waiting for the reply code …',
      waitHost: 'Waiting for the other phone to scan the code …',
      connecting: 'Connecting …',
      connected: 'Connected!',
      connectFail: 'No connection. Both in the same Wi-Fi? Start again on both sides.',
      badCode: 'This is not a valid code.',
      isAnswer: 'This is a reply code – it is scanned by the phone that created the game.',
      isOffer: 'This is a game code – the reply code is needed here.',
      noCam: 'No camera available. Enter the code manually.',
      camDenied: 'Camera not allowed. Enter the code manually or allow the camera in the browser settings.',
      camFail: 'Camera error: {e}',
      noDecoder: 'This browser cannot read QR codes. Enter the code manually.',
      scanHint: 'Hold the QR code inside the frame.',
      copiedOk: 'Code copied',
      copyFail: 'Copying not possible',
      disconnected: 'Connection lost.',
      'link.other': 'the other phone',
      'link.hold': 'Connection to {p} interrupted. One moment, the game waits …',
      'link.lostHost': 'Connection to {p} lost. The seat is kept.',
      'link.lostGuest': 'Connection to {p} lost. Tap “Reconnect” there first, then here.',
      'link.auto': 'Connection to {p} lost. It is being restored by itself through the shared profile …',
      'link.again': 'Reconnect',
      'link.toBot': 'Computer takes over',
      'link.remove': 'Remove',
      'link.end': 'End the game',
      'link.offer': 'A game with other phones was interrupted (state of {d}).',
      'link.continue': 'Continue',
      'link.discard': 'Discard',
    },
  };

  const $ = id => document.getElementById(id), t = (k, p) => Tools.t(k, p), log = (...a) => Tools.diag.log(...a);
  const errText = e => e && (e.message === 'noRtc' || e.message === 'noCandidates') ? t(e.message) : t('connectFail');

  function codes(o) {
    let scanExpect = null, lastHint = 0;
    /** Scanned, pasted or linked text: decides what to do with it */
    function useCode(text, expect) {
      const r = P2P.check(text, expect);
      if (!r.ok) return { ok: false, msg: t(r.why) };
      if (r.kind === 'offer') o.onOffer(r.code); else o.onAnswer(r.code);
      return { ok: true };
    }
    // Scanner (P2P.scanner: BarcodeDetector → zxing-wasm)
    const scanner = P2P.scanner($('video'), {
      onText(text) {
        const r = useCode(text, scanExpect);
        if (r.ok) { log('code scanned', { expect: scanExpect }); return true; }
        if (Date.now() - lastHint > 1500) { lastHint = Date.now(); o.status('scanStatus', r.msg, 'err'); }
        return false;
      },
      onStatus(code, detail) {
        if (code === 'hint') o.status('scanStatus', t('scanHint'));
        else o.status('scanStatus', code === 'camFail' ? t('camFail', { e: detail }) : t(code), 'err');
      },
    });
    const scanTitle = () => { $('h-scan').textContent = t(scanExpect === 'offer' ? 'scanOfferH' : 'scanAnswerH'); };
    function startScan(expect) {
      scanExpect = expect;
      scanTitle();
      o.showScan(); o.status('scanStatus', '');
      scanner.start();
    }
    const stopScan = () => scanner.stop();
    function cancelScan() { stopScan(); o.back(scanExpect); }
    Tools.onLang(() => { if (scanner.active()) scanTitle(); });

    $('btnJoin').addEventListener('click', () => startScan('offer'));
    $('btnScanAnswer').addEventListener('click', () => startScan('answer'));
    $('btnScanCancel').addEventListener('click', cancelScan);
    $('btnOfferIn').addEventListener('click', () => {
      const r = useCode($('offerIn').value, 'offer');
      if (!r.ok) o.status('lobbyStatus', r.msg, 'err'); else $('offerIn').value = '';
    });
    $('btnAnswerIn').addEventListener('click', () => {
      const r = useCode($('answerIn').value, 'answer');
      if (!r.ok) o.status(o.answerStatus, r.msg, 'err');
    });
    const copy = async text => { if (text) Tools.toast(t((await Tools.copyText(text)) ? 'copiedOk' : 'copyFail')); };
    $('btnCopyOffer').addEventListener('click', () => copy(o.offerCode()));
    $('btnCopyAnswer').addEventListener('click', () => copy(o.answerCode()));
    if (navigator.share) for (const [id, get] of [['btnShareOffer', o.offerCode], ['btnShareAnswer', o.answerCode]]) {
      $(id).hidden = false;
      $(id).addEventListener('click', () => { const c = get(); if (c) Tools.share({ title: t('shareTitle'), text: c }); });
    }
    return { useCode, startScan, stopScan, cancelScan, scanning: () => scanner.active(), scanExpect: () => scanExpect, scanEngine: () => scanner.engine() };
  }

  /* The part of session() and room() that lets a game go on after a lost connection (option "resume", p2p-link.js).
     x: { host(link) shows a new game code for this seat, scan() scans the host's, stopScan(), newPeer(),
          arrived(p, hi, first) host: a device is there, guestOpen(p, old) guest: connected, cancel() pending codes,
          bind(link) after a reload } */
  function resuming(o, many, x) {
    let before = null, showing = false, relay = null;
    const K = P2PLink.keeper({ resume: o.resume, many, reconnect, bind: x.bind, get relay() { return relay; } });
    /** A connection screen – while reconnecting, the game stays where it was in the meantime */
    function show(step) { showing = true; try { o.show(step); } finally { showing = false; } }
    function begin() { if (before === null) { before = o.resume.screen(); K.hide(true); } }
    function end() {
      if (before === null) return;
      const b = before; before = null;
      K.hide(false); x.stopScan(); o.resume.show(b);
    }
    function reconnect(link) {
      log('reconnect', { role: link.role });
      begin();
      if (link.role === 'host') x.host(link); else x.scan();
    }
    if (window.P2PCloud) relay = P2PCloud.create({ keeper: K, label: o.label, newPeer: x.newPeer, arrived: x.arrived, answered: x.guestOpen });
    return {
      K, show, begin, end, active: () => before !== null,
      /** Guest side of a new connection: say who we are, and go on with the old game if the host still has it */
      hello(p, old, fresh) {
        if (!old) { p.send(K.hi('', 0)); fresh(null); return; }
        K.greet(p, hi => {
          if (hi && hi.resumed && hi.link === old.id) {
            if (!old.link) K.restore('guest', old.rec);
            log('game continued', { role: 'guest' });
            x.cancel();
            K.find(old.id).attach(p, hi.got);
            end();
          } else { log('other game: old one ended'); before = null; K.hide(false); K.forget('guest'); K.clearOffer(); fresh(hi); }
        });
        p.send(K.hi(old.id, old.link ? old.link.got() : old.rec.links[0].got));
      },
      /** Host side: → the link that goes on, or null (a new device; "seat": the link whose place it takes) */
      welcome(p, hi, seat) {
        const l = hi && isText(hi.link) ? K.find(hi.link) : null;
        if (!l || (!seat && l.phase() === 'on')) return null;
        p.send(K.hi(l.id, l.got(), true));
        x.cancel();
        l.attach(p, hi.got);
        log('game continued', { role: 'host' });
        end();
        return l;
      },
      /** Host side: a new link on this connection (not to be continued with an older version of the app) */
      open(p, hi) {
        const l = K.add('host');
        l.resumable = !!hi;
        if (hi) p.send(K.hi(l.id, 0));
        return l;
      },
      /** For the page */
      api: {
        interrupted: () => K.links().some(l => l.phase() === 'hold' || l.phase() === 'lost'),
        reconnecting: () => before !== null,
        /** The page wants to show a screen of the game while a connection screen is open: remembered for later */
        holdScreen(id) { if (before === null || showing) return false; before = id; return true; },
        cancelReconnect() { if (before === null) return false; x.cancel(); end(); return true; },
        changed: () => K.touch(),
      },
    };
  }
  const isText = s => typeof s === 'string' && s !== '';
  const noResume = { interrupted: () => false, reconnecting: () => false, holdScreen: () => false, cancelReconnect: () => false, changed() {} };

  function session(o) {
    let peer = null, role = null, myCode = '', connectTimer = null, link = null, seat = null;
    const connected = () => link ? ['on', 'hold', 'lost'].includes(link.phase()) : !!peer && peer.isOpen();
    const clearQr = id => { $(id).getContext('2d').clearRect(0, 0, 9999, 9999); delete $(id).dataset.text; };
    const show = step => { if (re) re.show(step); else o.show(step); };
    const makePeer = () => P2P.peer({ stun: !!o.stun(), label: o.label });

    function dropPeer() { clearTimeout(connectTimer); const p = peer; peer = null; myCode = ''; if (p) p.close(); }
    function close() {
      dropPeer(); role = null; seat = null;
      const l = link; link = null;
      if (l) l.close();
      if (re) re.end();
    }
    /** The game talks to the link from now on, the peer below it may change */
    function bind(l) {
      link = l; role = l.role;
      l.on('message', m => { if (l === link) o.onMessage(m); });
      l.on('close', () => { if (l === link) { link = null; role = null; dropPeer(); if (re.active()) re.api.cancelReconnect(); o.onLost('disconnected'); } });
    }
    function begin(l, p) { bind(l); l.attach(p, 0); o.onOpen(); }
    function arrived(p, hi, first) {
      const s = seat; seat = null;
      if (p === peer) peer = null;
      if (!re.welcome(p, hi, s)) {
        if (link) link.close();                       // another device than before: a new game
        re.end();
        begin(re.open(p, hi), p);
        if (first && link) link.receive(first);
      }
    }
    function guestOpen(p, old) {
      if (p === peer) peer = null;
      re.hello(p, old, hi => {
        if (link) link.close();
        const l = re.K.add('guest');
        if (hi) l.receive(hi);
        begin(l, p);
      });
    }
    function newPeer(r, old) {
      if (re && (old || seat)) dropPeer(); else close();
      const p = makePeer();
      peer = p; if (!link) role = r;
      p.on('open', () => {
        if (p !== peer) return;
        clearTimeout(connectTimer); log('channel open', { role: r });
        if (!re) o.onOpen();
        else if (r === 'host') re.K.greet(p, (hi, first) => { if (p === peer) arrived(p, hi, first); });
        else guestOpen(p, old);
      });
      if (!re) {
        p.on('message', m => { if (p === peer) o.onMessage(m); });
        p.on('binary', b => { if (p === peer && o.onBinary) o.onBinary(b); });
      }
      p.on('close', () => {
        if (p !== peer) return;
        if (re && (old || seat)) o.status(r === 'host' ? 'hostStatus' : 'guestStatus', t('connectFail'), 'err');
        else o.onLost('disconnected');
      });
      return p;
    }
    async function startHost(l) {
      if (re) { seat = l || null; if (!seat) re.K.clearOffer(); }
      show('host'); o.status('hostStatus', t('preparing'));
      clearQr('qrOffer'); $('answerIn').value = '';
      try {
        const p = newPeer('host');
        const code = await p.offer();
        if (p !== peer) return;
        myCode = P2P.link(code);
        P2P.drawQr($('qrOffer'), myCode);
        o.status('hostStatus', t('waitAnswer'));
      } catch (e) { log('host failed', e); o.status('hostStatus', errText(e), 'err'); }
    }
    async function acceptOffer(code) {
      const old = re ? re.K.waiting() : null;
      if (old) re.begin();
      show('guest'); o.status('guestStatus', t('preparing'));
      clearQr('qrAnswer');
      try {
        const p = newPeer('guest', old);
        const answer = await p.answer(code);
        if (p !== peer) return;
        myCode = answer;
        P2P.drawQr($('qrAnswer'), answer);
        if (!p.isOpen()) o.status('guestStatus', t('waitHost'));
      } catch (e) { log('join failed', e); o.status('guestStatus', errText(e), 'err'); }
    }
    async function acceptAnswer(code) {
      show('host');
      const p = peer;
      if (!p || role !== 'host') { o.status('hostStatus', t('connectFail'), 'err'); return; }
      try {
        await p.accept(code);
        o.status('hostStatus', t('connecting'));
        clearTimeout(connectTimer);
        connectTimer = setTimeout(() => {
          if (p === peer && !p.isOpen()) { log('connect timeout', p.state()); o.status('hostStatus', t('connectFail'), 'err'); }
        }, 20000);
      } catch (e) { log('answer failed', e); o.status('hostStatus', t('connectFail'), 'err'); }
    }
    const c = codes({
      status: o.status, showScan: () => show('scan'),
      back(expect) {
        if (expect === 'answer' && peer) show('host');
        else if (!re || !re.api.cancelReconnect()) o.show('lobby');
      },
      onOffer: acceptOffer, onAnswer: acceptAnswer, offerCode: () => myCode, answerCode: () => myCode, answerStatus: 'hostStatus',
    });
    const re = o.resume ? resuming(o, false, { host: startHost, scan: () => c.startScan('offer'), stopScan: c.stopScan, newPeer: makePeer, arrived, guestOpen, bind,
      cancel() { seat = null; dropPeer(); if (!link) role = null; } }) : null;
    $('btnHost').addEventListener('click', () => startHost());
    return Object.assign(c, re ? re.api : noResume, { connected, role: () => role, peer: () => link || peer, close,
      send: msg => { const p = link || peer; if (p) p.send(msg); } });
  }

  function room(o) {
    let invite = null, inviteCode = '', guest = null, joining = null, answerCode = '', connectTimer = null, seat = null;
    const clearQr = id => { $(id).getContext('2d').clearRect(0, 0, 9999, 9999); delete $(id).dataset.text; };
    const newPeer = () => P2P.peer({ stun: !!o.stun(), label: o.label });
    const show = step => { if (re) re.show(step); else o.show(step); };

    /* Host: invite one phone at a time */
    function cancelInvite() { clearTimeout(connectTimer); seat = null; if (invite) { invite.close(); invite = null; } }
    async function startInvite(l) {
      cancelInvite();
      if (re) seat = l || null;
      show('invite'); o.status('inviteStatus', t('preparing'));
      clearQr('qrOffer'); $('answerIn').value = ''; inviteCode = '';
      let p;
      try { p = newPeer(); } catch (e) { o.status('inviteStatus', errText(e), 'err'); return; }
      invite = p;
      p.on('open', () => { if (invite === p) guestOpen(p); });
      p.on('close', () => { if (invite === p) { invite = null; o.status('inviteStatus', t('connectFail'), 'err'); } });
      try {
        const code = await p.offer();
        if (invite !== p) return;
        inviteCode = P2P.link(code);
        P2P.drawQr($('qrOffer'), inviteCode);
        o.status('inviteStatus', t('waitAnswer'));
      } catch (e) { log('invite failed', e); if (invite === p) o.status('inviteStatus', errText(e), 'err'); }
    }
    async function acceptAnswer(code) {
      show('invite');
      if (!invite) { o.status('inviteStatus', t('connectFail'), 'err'); return; }
      const p = invite;
      try {
        await p.accept(code);
        o.status('inviteStatus', t('connecting'));
        clearTimeout(connectTimer);
        connectTimer = setTimeout(() => {
          if (invite === p && !p.isOpen()) { log('connect timeout', p.state()); o.status('inviteStatus', t('connectFail'), 'err'); }
        }, 20000);
      } catch (e) { log('answer failed', e); o.status('inviteStatus', t('connectFail'), 'err'); }
    }
    function guestOpen(p) {
      clearTimeout(connectTimer);
      if (re) { re.K.greet(p, (hi, first) => { if (invite === p) arrived(p, hi, first); }); return; }
      invite = null;
      if (!o.canJoin()) { full(p); return; }
      o.onGuest(p);
    }
    function full(p) { p.send({ t: 'bye' }); p.close(); Tools.toast(t('full')); o.onFull(); }
    function arrived(p, hi, first) {
      const s = seat;
      if (invite === p) { invite = null; seat = null; }
      if (re.welcome(p, hi, s)) return;
      if (s && s.phase() !== 'closed') {              // the seat goes to another phone (or one that lost its game)
        s.reset();
        s.resumable = !!hi;
        if (hi) p.send(re.K.hi(s.id, 0));
        s.attach(p, 0);
        if (first) s.receive(first);
        re.end();
        return;
      }
      re.end();
      if (!o.canJoin()) { full(p); return; }
      const l = re.open(p, hi);
      l.attach(p, 0);
      o.onGuest(l);
      if (first) l.receive(first);
    }

    /* Guest: join with a game code */
    function leave() {
      const p = guest; guest = null; joining = null;
      if (p) { p.send({ t: 'bye' }); p.close(); }
    }
    function bindGuest(g) {
      guest = g;
      g.on('message', m => { if (guest === g) o.onHostMessage(m); });
      g.on('close', () => { if (guest === g) { guest = null; if (re && re.active()) re.api.cancelReconnect(); o.onHostLost('disconnected'); } });
    }
    async function join(code) {
      const old = re ? re.K.waiting() : null;
      if (old) { re.begin(); if (joining) joining.close(); } else { o.beforeJoin(); leave(); }
      show('answer'); o.status('answerStatus', t('preparing'));
      clearQr('qrAnswer'); answerCode = '';
      let p;
      try { p = newPeer(); } catch (e) { o.status('answerStatus', errText(e), 'err'); return; }
      joining = p;
      if (!re) { bindGuest(p); o.onGuestPeer(p); p.on('open', () => { if (guest === p) { log('connected to host'); o.onHostOpen(p); } }); }
      else {
        if (!old) { const l = re.K.add('guest'); bindGuest(l); o.onGuestPeer(l); }
        p.on('open', () => { if (joining === p) hostOpen(p, old); });
        p.on('close', () => { if (joining === p) { joining = null; if (old || !guest) o.status('answerStatus', t('connectFail'), 'err'); else guest.abandon(); } });
      }
      try {
        const ans = await p.answer(code);
        if (joining !== p) return;
        answerCode = ans;
        P2P.drawQr($('qrAnswer'), ans);
        if (!p.isOpen()) o.status('answerStatus', t('waitHost'));
      } catch (e) { log('join failed', e); if (joining === p) o.status('answerStatus', errText(e), 'err'); }
    }
    function hostOpen(p, old) {
      if (joining === p) joining = null;
      log('connected to host');
      re.hello(p, old, hi => {
        if (old) { o.beforeJoin(); const l = re.K.add('guest'); bindGuest(l); o.onGuestPeer(l); }
        const g = guest;
        if (hi) g.receive(hi);
        g.attach(p, 0);
        o.onHostOpen(g);
      });
    }

    const c = codes({
      status: o.status, showScan: () => show('scan'),
      back(expect) {
        if (re && re.active()) { if (expect === 'answer' && invite) show('invite'); else re.api.cancelReconnect(); } else o.back(expect);
      },
      onOffer: join, onAnswer: acceptAnswer, offerCode: () => inviteCode, answerCode: () => answerCode, answerStatus: 'inviteStatus',
    });
    const re = o.resume ? resuming(o, true, { host: startInvite, scan: () => c.startScan('offer'), stopScan: c.stopScan, newPeer, arrived, guestOpen: hostOpen,
      bind(l) { if (l.role === 'guest') bindGuest(l); },
      cancel() { cancelInvite(); const p = joining; joining = null; if (p) p.close(); } }) : null;
    return Object.assign(c, re ? re.api : noResume, { invite: () => startInvite(), cancelInvite, inviting: () => !!invite,
      close() { cancelInvite(); const p = joining; joining = null; if (p && p !== guest) p.close(); leave(); if (re) re.end(); } });
  }

  window.P2PConnect = { texts, errText, codes, session, room };
})();
