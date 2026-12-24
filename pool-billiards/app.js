/* Poolbillard – page script: game flow, aiming and the power bar, computer turns, drawing, sounds, settings, the
   saved game, WebMCP. Physics, rules and the computer's planning without DOM: engine.js (window.PoolEngine).
   See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      you: 'Du', computer: 'Computer', player1: 'Spieler 1', player2: 'Spieler 2',
      solids: 'Volle', stripes: 'Halbe', eight: 'Acht', left: '{g}: {n}', open: 'Tisch offen',
      turnYou: 'Du bist dran.', turnOther: '{who} ist dran.', contYou: 'Du bist weiter dran.', contOther: '{who} ist weiter dran.',
      assignedYou: 'Du spielst die {g}.', assignedOther: '{who} spielt die {g}.',
      inHandYou: 'Du hast Ball in der Hand.', inHandOther: '{who} hat Ball in der Hand.',
      breakHint: 'Anstoß: Weiße hinter der Linie hinlegen, zielen und stoßen.', breakCpu: 'Der Computer stößt an.',
      foul_scratch: 'Foul: Weiße versenkt.', foul_nohit: 'Foul: keine Kugel getroffen.', foul_wrong: 'Foul: zuerst die falsche Kugel getroffen.',
      respot8: 'Die Acht fiel beim Anstoß und steht wieder auf dem Punkt.', thinking: 'Computer überlegt …', resumed: 'Spiel fortgesetzt.',
      won: 'Gewonnen!', lost: 'Verloren', winsTwo: '{who} gewinnt',
      why_eight_you: 'Du hast die Acht versenkt.', why_eight_other: '{who} hat die Acht versenkt.',
      why_eightEarly_you: 'Du hast die Acht zu früh versenkt.', why_eightEarly_other: '{who} hat die Acht zu früh versenkt.',
      why_eightFoul_you: 'Du hast die Acht mit Foul versenkt.', why_eightFoul_other: '{who} hat die Acht mit Foul versenkt.',
      again: 'Nochmal', intro: 'Tippen zum Zielen, auf der Leiste unten ziehen und loslassen zum Stoßen. Du stößt an.',
      introTwo: 'Ihr stoßt abwechselnd am selben Gerät. Spieler 1 stößt an.',
      levelName_easy: 'Leicht', levelName_medium: 'Mittel', levelName_hard: 'Schwer',
      record: 'Bilanz ({level}): {w} {wW} · {l} {lW}', recordNone: 'Noch keine Spiele gegen „{level}“.',
      win1: 'Sieg', winN: 'Siege', loss1: 'Niederlage', lossN: 'Niederlagen',
      clearQ: 'Bilanz gegen den Computer löschen?', cleared: 'Bilanz gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      powerPct: '{n} %', release: 'Loslassen: {n} %',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Pool Billiards', newGame: 'New game', tableL: 'Pool table', cvLabel: 'Pool table seen from above – tap to aim, the arrow keys turn the cue',
      modeL: 'Mode', cpu: 'Against computer', two: 'Two of us', levelL: 'Computer strength', easy: 'Easy', medium: 'Medium', hard: 'Hard', play: 'Play',
      fineL: 'Turn the cue finely anticlockwise', fineR: 'Turn the cue finely clockwise', powerL: 'Power: drag and let go', pull: 'Drag and let go',
      settingsH: 'Settings', aimL: 'Aiming line', aimShort: 'Short', aimLong: 'Long', sound: 'Sounds', vibrate: 'Vibrate when a ball drops', clearRecord: 'Delete record',
      you: 'You', computer: 'Computer', player1: 'Player 1', player2: 'Player 2',
      solids: 'solids', stripes: 'stripes', eight: 'the 8', left: '{g}: {n}', open: 'Table open',
      turnYou: 'Your turn.', turnOther: '{who}’s turn.', contYou: 'You go on.', contOther: '{who} goes on.',
      assignedYou: 'You play the {g}.', assignedOther: '{who} plays the {g}.',
      inHandYou: 'You have ball in hand.', inHandOther: '{who} has ball in hand.',
      breakHint: 'Break: place the cue ball behind the line, aim and shoot.', breakCpu: 'The computer breaks.',
      foul_scratch: 'Foul: cue ball pocketed.', foul_nohit: 'Foul: no ball hit.', foul_wrong: 'Foul: wrong ball hit first.',
      respot8: 'The 8 dropped on the break and is back on its spot.', thinking: 'Computer is thinking …', resumed: 'Game resumed.',
      won: 'You won!', lost: 'You lost', winsTwo: '{who} wins',
      why_eight_you: 'You pocketed the 8.', why_eight_other: '{who} pocketed the 8.',
      why_eightEarly_you: 'You pocketed the 8 too early.', why_eightEarly_other: '{who} pocketed the 8 too early.',
      why_eightFoul_you: 'You pocketed the 8 with a foul.', why_eightFoul_other: '{who} pocketed the 8 with a foul.',
      again: 'Play again', intro: 'Tap to aim, drag on the bar at the bottom and let go to shoot. You break.',
      introTwo: 'You take turns on the same device. Player 1 breaks.',
      levelName_easy: 'Easy', levelName_medium: 'Medium', levelName_hard: 'Hard',
      record: 'Record ({level}): {w} {wW} · {l} {lW}', recordNone: 'No games against “{level}” yet.',
      win1: 'win', winN: 'wins', loss1: 'loss', lossN: 'losses',
      clearQ: 'Delete your record against the computer?', cleared: 'Record deleted', newQ: 'Abandon the running game and start again?',
      powerPct: '{n} %', release: 'Let go: {n} %',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.PoolEngine;
  const { W, H, R, DT, HEAD_Y, FOOT } = E;
  const RAIL = 6.5;                        // wooden rail around the playing surface, drawn only
  const FINE = Math.PI / 1800;            // 0.1° per tap of a turn button

  /* ---------- Stored settings, record and the running game ---------- */
  const LS = 'pool-billiards.settings.v1', LS_GAME = 'pool-billiards.game.v1';
  const LEVELS = ['easy', 'medium', 'hard'];
  const settings = Object.assign({ mode: 'cpu', level: 'medium', aim: 'long', sound: true, vibrate: true, record: {} }, Tools.load(LS, {}));
  if (!['cpu', 'two'].includes(settings.mode)) settings.mode = 'cpu';
  if (!LEVELS.includes(settings.level)) settings.level = 'medium';
  if (!['short', 'long'].includes(settings.aim)) settings.aim = 'long';
  if (!settings.record || typeof settings.record !== 'object') settings.record = {};
  const save = () => Tools.save(LS, settings);
  const rec = l => { const r = settings.record[l] || {}; return { w: Math.max(0, Math.floor(r.w) || 0), l: Math.max(0, Math.floor(r.l) || 0) }; };

  /* ---------- Game state ---------- */
  // phase: 'idle' (start card), 'play', 'over'; the engine has its own phases (aim, roll, over)
  let g = E.createGame(), phase = 'idle', mode = settings.mode, level = settings.level;
  let aim = -Math.PI / 2, power = 0, powering = null, cpu = null, cpuTimer = 0, msg = '';
  const cv = $('cv'), ctx = cv.getContext('2d'), table = $('table');
  const names = () => mode === 'cpu' ? [t('you'), t('computer')] : [t('player1'), t('player2')];
  const isCpu = i => mode === 'cpu' && i === 1;
  const humanTurn = () => phase === 'play' && g.phase === 'aim' && !isCpu(g.turn) && !cpu;
  const you = i => mode === 'cpu' && i === 0;
  const groupName = gr => gr === 'solid' ? t('solids') : t('stripes');

  function newGame() {
    stopCpu();
    mode = settings.mode; level = settings.level;
    g = E.createGame();
    powerReset();
    setPhase('play');
    aimDefault();
    msg = t('breakHint');
    saveGame();
    Tools.diag.log('new game', { mode, level });
    render();
  }
  function setPhase(p) {
    phase = p;
    table.dataset.phase = p;
    if (p === 'play') Tools.wakeLock.hold('game'); else Tools.wakeLock.release('game');
    render();
  }
  function saveGame() {
    if (phase === 'play' && g.phase === 'aim') Tools.save(LS_GAME, { mode, level, game: E.serialize(g) });
    else if (phase !== 'play') Tools.remove(LS_GAME);
  }
  function resumeGame() {
    const s = Tools.load(LS_GAME, null);
    const rg = s && E.restore(s.game);
    if (!rg) { if (s) Tools.remove(LS_GAME); return false; }
    g = rg;
    mode = s.mode === 'two' ? 'two' : 'cpu';
    level = LEVELS.includes(s.level) ? s.level : 'medium';
    setPhase('play');
    aimDefault();
    msg = t('resumed') + ' ' + turnText(false);
    Tools.diag.log('game resumed', { mode, level, shots: g.shots });
    return true;
  }

  // The cue points at the nearest ball the player may hit (for the break: the apex)
  function aimDefault() {
    const c = g.balls[0], list = E.legalTargets(g).map(n => g.balls[n]);
    if (!list.length) return;
    const b = list.reduce((a, b) => Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? b : a);
    aim = Math.atan2(b.y - c.y, b.x - c.x);
  }
  function turnText(cont) {
    const i = g.turn;
    let s = you(i) ? t(cont ? 'contYou' : 'turnYou') : t(cont ? 'contOther' : 'turnOther', { who: names()[i] });
    if (g.inHand && g.inHand !== 'kitchen') s += ' ' + (you(i) ? t('inHandYou') : t('inHandOther', { who: names()[i] }));
    return s;
  }

  /* ---------- A shot: start, roll, result ---------- */
  function shoot(p) {
    if (g.phase !== 'aim' || phase !== 'play') return;
    E.shoot(g, aim, p);
    Tools.diag.log('shot', { player: g.turn, cpu: isCpu(g.turn), power: Math.round(p * 100) / 100 });
    beep(900, 0.03, 0.08 + p * 0.15);
    msg = '';
    powerReset();
    render();
    startLoop();
  }
  function afterShot() {
    const r = g.last;
    Tools.diag.log('shot end', { foul: r.foul, potted: r.potted, assigned: r.assigned, cont: r.cont, turn: g.turn });
    if (g.phase === 'over') return gameOver();
    const parts = [];
    if (r.foul) parts.push(t('foul_' + r.foul));
    if (r.respot8) parts.push(t('respot8'));
    if (r.assigned) {
      const gr = groupName(g.groups[r.player]);
      parts.push(you(r.player) ? t('assignedYou', { g: gr }) : t('assignedOther', { who: names()[r.player], g: gr }));
    }
    parts.push(turnText(r.cont));
    msg = parts.join(' ');
    if (r.foul) buzz([40, 60, 40]);
    aimDefault();
    saveGame();
    render();
    if (isCpu(g.turn)) startCpu();
  }
  function gameOver() {
    if (mode === 'cpu') {
      const rr = rec(level);
      if (g.winner === 0) rr.w++; else rr.l++;
      settings.record[level] = rr; save();
    }
    Tools.diag.log('game over', { mode, level, winner: g.winner, reason: g.winReason, shots: g.shots });
    msg = whyText();
    setPhase('over');
    saveGame();
    if (mode === 'two' || g.winner === 0) { buzz([60, 60, 120]); beep(660, 0.16, 0.1); beep(880, 0.25, 0.1, 0.18); }
    else beep(260, 0.3, 0.1);
  }
  function whyText() {
    const p = g.last ? g.last.player : g.winner;
    return you(p) ? t('why_' + g.winReason + '_you') : t('why_' + g.winReason + '_other', { who: names()[p] });
  }

  /* ---------- Computer: think, place the cue ball, turn the cue, pull back, shoot ---------- */
  function startCpu() {
    stopCpu();
    msg = g.brk ? t('breakCpu') : msg;
    cpu = { stage: 'think' };
    render();
    cpuTimer = setTimeout(() => {
      cpuTimer = 0;
      if (!cpu || phase !== 'play') return;
      const plan = E.aiPlan(g, level);
      Tools.diag.log('computer plan', { kind: plan.kind, ball: plan.n, place: !!plan.place });
      const c = g.balls[0], d = ((plan.angle - aim) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
      cpu = { stage: 'move', plan, t0: 0, from: { x: c.x, y: c.y, aim, turn: d } };
      startLoop();
    }, 500);
  }
  function stopCpu() { if (cpuTimer) clearTimeout(cpuTimer); cpuTimer = 0; cpu = null; }
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  // Durations (s): place the cue ball, turn the cue, pull back
  const CPU_T = { place: 0.45, turn: 0.7, pull: 0.5 };
  function cpuFrame(now) {
    if (!cpu || cpu.stage !== 'move') return;
    if (!cpu.t0) cpu.t0 = now;
    const { plan, from } = cpu, tt = (now - cpu.t0) / 1000;
    const tp = plan.place ? CPU_T.place : 0;
    if (plan.place) {
      const k = ease(Math.min(1, tt / tp));
      Object.assign(g.balls[0], { x: from.x + (plan.place.x - from.x) * k, y: from.y + (plan.place.y - from.y) * k });
      if (k >= 1) E.placeCue(g, plan.place.x, plan.place.y);
    }
    const kt = ease(Math.min(1, Math.max(0, tt - tp) / CPU_T.turn));
    aim = from.aim + from.turn * kt;
    const kp = Math.min(1, Math.max(0, tt - tp - CPU_T.turn) / CPU_T.pull);
    power = plan.power * kp;
    if (kp >= 1) { aim = plan.angle; cpu = null; shoot(plan.power); }
  }

  /* ---------- Loop: fixed physics steps while balls roll, animation of the computer ---------- */
  let raf = 0, last = 0, acc = 0;
  function startLoop() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    if (g.phase === 'roll') {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : DT;
      last = now; acc += dt;
      const sound = { hit: 0, rail: 0, pocket: 0 };
      while (acc >= DT && g.phase === 'roll') {
        acc -= DT;
        for (const ev of E.step(g)) {
          if (ev.t === 'hit') sound.hit = Math.max(sound.hit, ev.v);
          else if (ev.t === 'rail') sound.rail = Math.max(sound.rail, ev.v);
          else if (ev.t === 'pocket') { sound.pocket++; if (ev.n !== 0 && !isCpu(g.turn)) buzz(30); }
        }
      }
      if (sound.hit > 8) beep(1500, 0.03, Math.min(0.22, sound.hit / 500));
      if (sound.rail > 10) beep(180, 0.05, Math.min(0.18, sound.rail / 700), 0, 'sine');
      if (sound.pocket) tone({ freq: 160, to: 80, ms: 180, type: 'sine', vol: 0.25 });
      if (g.phase !== 'roll') { acc = 0; afterShot(); }
    } else { acc = 0; last = now; }
    cpuFrame(now);
    draw();
    if (g.phase === 'roll' || (cpu && cpu.stage === 'move')) raf = requestAnimationFrame(frame);
  }

  /* ---------- Panel (start, result), players, message ---------- */
  function render() {
    renderPanel(); renderPlayers(); renderBar();
    $('msg').textContent = msg;
    draw();
  }
  function renderPanel() {
    const show = phase !== 'play';
    $('panel').hidden = !show;
    if (!show) return;
    const over = phase === 'over';
    let title = t('title'), text = settings.mode === 'cpu' ? t('intro') : t('introTwo');
    if (over) {
      title = mode === 'cpu' ? (g.winner === 0 ? t('won') : t('lost')) : t('winsTwo', { who: names()[g.winner] });
      text = whyText();
    }
    $('panelTitle').textContent = title;
    $('panelText').textContent = text;
    for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', String(b.dataset.mode === settings.mode));
    for (const b of document.querySelectorAll('#levels button')) b.setAttribute('aria-pressed', String(b.dataset.level === settings.level));
    $('levels').hidden = settings.mode !== 'cpu';
    const r = rec(settings.level), lv = t('levelName_' + settings.level);
    $('record').hidden = settings.mode !== 'cpu';
    $('record').textContent = r.w + r.l ? t('record', { level: lv, w: Tools.fmt(r.w, 0), l: Tools.fmt(r.l, 0), wW: t(r.w === 1 ? 'win1' : 'winN'), lW: t(r.l === 1 ? 'loss1' : 'lossN') }) : t('recordNone', { level: lv });
    $('startLabel').textContent = over ? t('again') : t('play');
  }
  function renderPlayers() {
    const nm = phase === 'idle' ? (settings.mode === 'cpu' ? [t('you'), t('computer')] : [t('player1'), t('player2')]) : names();
    [0, 1].forEach(i => {
      const el = $('pl' + i), gr = phase === 'idle' ? null : g.groups[i];
      el.querySelector('.pl-name').textContent = nm[i];
      el.setAttribute('aria-current', String(phase === 'play' && g.turn === i));
      let label = '', balls = [];
      if (phase !== 'idle') {
        if (!gr) label = i === 0 ? t('open') : '';
        else {
          balls = g.balls.filter(b => b.on && E.groupOf(b.n) === gr).map(b => b.n);
          if (!balls.length && g.balls[8].on) balls = [8];
          label = balls.length === 1 && balls[0] === 8 ? t('left', { g: groupName(gr), n: t('eight') }) : t('left', { g: groupName(gr), n: Tools.fmt(balls.length, 0) });
        }
      }
      el.querySelector('.pl-group').textContent = label;
      const box = el.querySelector('.pl-balls');
      box.replaceChildren(...balls.map(n => {
        const s = document.createElement('span');
        s.className = 'mb' + (n > 8 ? ' stripe' : '');
        s.style.setProperty('--c', `var(--b${n > 8 ? n - 8 : n})`);
        return s;
      }));
    });
  }
  function renderBar() {
    const on = humanTurn();
    $('cueBar').setAttribute('aria-disabled', String(!on));
    $('power').setAttribute('aria-disabled', String(!on));
    $('btnLeft').disabled = $('btnRight').disabled = !on;
    renderPower();
  }
  function renderPower() {
    const n = Math.round(power * 100);
    $('powerFill').style.width = n + '%';
    $('power').setAttribute('aria-valuenow', String(n));
    $('power').setAttribute('aria-valuetext', t('powerPct', { n: Tools.fmt(n, 0) }));
    $('powerLabel').textContent = powering || (n && !cpu) ? t('release', { n: Tools.fmt(n, 0) }) : t('pull');
  }
  function powerReset() { power = 0; powering = null; renderPower(); }

  for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { settings.mode = b.dataset.mode; save(); render(); });
  for (const b of document.querySelectorAll('#levels button')) b.addEventListener('click', () => { settings.level = b.dataset.level; save(); renderPanel(); });
  for (const b of document.querySelectorAll('#optAim button')) b.addEventListener('click', () => { settings.aim = b.dataset.v; save(); renderSettings(); draw(); });
  function renderSettings() {
    for (const b of document.querySelectorAll('#optAim button')) b.setAttribute('aria-pressed', String(b.dataset.v === settings.aim));
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
  }
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('btnStart').addEventListener('click', () => { unlockAudio(); newGame(); cv.focus({ preventScroll: true }); });
  $('btnNew').addEventListener('click', async () => {
    if (phase === 'play' && g.shots > 0) {
      if (!await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    }
    stopCpu();
    if (phase === 'play') Tools.remove(LS_GAME);
    g = E.createGame(); msg = ''; powerReset();
    setPhase('idle');
  });
  $('btnClearRecord').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.record = {}; save(); renderPanel(); Tools.toast(t('cleared')); Tools.menu.close();
  });

  /* ---------- Aiming on the table, moving the cue ball in hand ---------- */
  let geo = { s: 1, ox: 0, oy: 0, rot: false, dpr: 1 }, drag = null;
  const RW = W + 2 * RAIL, RH = H + 2 * RAIL;
  // Screen point → table coordinates (playing surface)
  function toTable(e) {
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, { s, ox, oy, rot } = geo;
    const p = rot ? { x: RW - (sy - oy) / s, y: (sx - ox) / s } : { x: (sx - ox) / s, y: (sy - oy) / s };
    return { x: p.x - RAIL, y: p.y - RAIL };
  }
  function aimAt(p) {
    const c = g.balls[0];
    if (Math.hypot(p.x - c.x, p.y - c.y) > 0.5) { aim = Math.atan2(p.y - c.y, p.x - c.x); draw(); }
  }
  cv.addEventListener('pointerdown', e => {
    if (!humanTurn() || powering) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    unlockAudio();
    const p = toTable(e), c = g.balls[0];
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    // Ball in hand: a finger on (or right next to) the cue ball moves it
    const grab = R + Math.max(3, 20 / geo.s);
    if (g.inHand && Math.hypot(p.x - c.x, p.y - c.y) < grab) {
      drag = { id: e.pointerId, kind: 'ball', dx: c.x - p.x, dy: c.y - p.y };
      return;
    }
    drag = { id: e.pointerId, kind: 'aim' };
    aimAt(p);
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId || !humanTurn()) return;
    const p = toTable(e);
    if (drag.kind === 'ball') { E.placeCue(g, p.x + drag.dx, p.y + drag.dy); draw(); } else aimAt(p);
  });
  const endDrag = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.kind === 'ball') { Tools.diag.log('cue ball placed'); saveGame(); }
    drag = null;
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('lostpointercapture', endDrag);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // Keyboard on the table: arrows turn the cue (Shift: finer)
  cv.addEventListener('keydown', e => {
    if (!humanTurn()) return;
    const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!k) return;
    e.preventDefault();
    turn(k * (e.shiftKey ? 1 : 10));
  });
  function turn(steps) { aim += steps * FINE; draw(); }

  // Fine turn buttons: one step per tap, keep turning (faster and faster) while held
  for (const [id, dir] of [['btnLeft', -1], ['btnRight', 1]]) {
    const b = $(id);
    let timer = 0, n = 0;
    const stop = () => { if (timer) clearTimeout(timer); timer = 0; };
    const rep = () => { n++; turn(dir * Math.min(10, 1 + Math.floor(n / 8))); timer = setTimeout(rep, 50); };
    b.addEventListener('pointerdown', e => {
      if (!humanTurn()) return;
      e.preventDefault();
      turn(dir); n = 0; stop(); timer = setTimeout(rep, 350);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    // Keyboard (click without a pointer)
    b.addEventListener('click', e => { if (e.detail === 0 && humanTurn()) turn(dir); });
  }

  /* ---------- Power bar: put a finger down, drag sideways (the cue goes back), let go ---------- */
  const pw = $('power');
  pw.addEventListener('pointerdown', e => {
    if (!humanTurn()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    unlockAudio();
    try { pw.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    powering = { id: e.pointerId, x: e.clientX };
    power = 0; renderPower(); draw();
  });
  pw.addEventListener('pointermove', e => {
    if (!powering || powering.id !== e.pointerId) return;
    const w = pw.getBoundingClientRect().width * 0.8;
    power = Math.min(1, Math.abs(e.clientX - powering.x) / Math.max(40, w));
    renderPower(); draw();
  });
  pw.addEventListener('pointerup', e => {
    if (!powering || powering.id !== e.pointerId) return;
    const p = power;
    powering = null;
    if (p >= 0.02 && humanTurn()) shoot(p); else { powerReset(); draw(); }
  });
  for (const ev of ['pointercancel', 'lostpointercapture']) pw.addEventListener(ev, e => {
    if (powering && powering.id === e.pointerId) { powerReset(); draw(); }
  });
  pw.addEventListener('keydown', e => {
    if (!humanTurn()) return;
    const step = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2 }[e.key];
    if (step !== undefined) { e.preventDefault(); power = Math.min(1, Math.max(0, Math.round((power + step) * 100) / 100)); }
    else if (e.key === 'Home') { e.preventDefault(); power = 0; }
    else if (e.key === 'End') { e.preventDefault(); power = 1; }
    else if ((e.key === 'Enter' || e.key === ' ') && power >= 0.02) { e.preventDefault(); shoot(power); return; }
    else return;
    renderPower(); draw();
  });

  /* ---------- Sounds (Tools.audio, generated – no files) and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function tone(o) { if (settings.sound) Tools.audio.tone(o); }
  function beep(freq, dur, vol, delay = 0, type = 'triangle') { tone({ freq, ms: dur * 1000, type, vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }   // at least 30 ms each, see common.js

  /* ---------- Drawing ---------- */
  let P = null;
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    P = { felt: v('--felt'), feltLine: v('--felt-line'), cushion: v('--cushion'), rail: v('--rail'), railEdge: v('--rail-edge'), pocket: v('--pocket'),
      diamond: v('--diamond'), cue: v('--cue'), cueTip: v('--cue-tip'), aim: v('--aim'), ghost: v('--ghost'), warn: v('--warn'), shadow: v('--shadow'),
      font: v('--font'), b: Array.from({ length: 9 }, (_, i) => v('--b' + i)) };
  }
  function resize() {
    const r = table.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const rot = r.width > r.height * 1.1;   // wide screen: lay the table sideways (break from the right)
    const tw = rot ? RH : RW, th = rot ? RW : RH;
    const s = Math.max(0.1, Math.min(r.width / tw, r.height / th));
    geo = { s, ox: (r.width - tw * s) / 2, oy: (r.height - th * s) / 2, rot, dpr };
    draw();
  }
  function disc(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill(); }
  function ball(n, x, y) {
    const col = n === 0 ? P.b[0] : P.b[n > 8 ? n - 8 : n];
    disc(x + 0.35, y + 0.55, R, P.shadow);
    if (n > 8) {
      disc(x, y, R, P.b[0]);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, 2 * Math.PI); ctx.clip();
      ctx.fillStyle = col; ctx.fillRect(x - R, y - R * 0.56, 2 * R, R * 1.12);
      ctx.restore();
    } else disc(x, y, R, col);
    if (n > 0 && R * geo.s >= 6) {
      disc(x, y, R * 0.5, P.b[0]);
      ctx.save(); ctx.translate(x, y); if (geo.rot) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#111'; ctx.font = `700 ${R * (n > 9 ? 0.5 : 0.62)}px ${P.font || 'sans-serif'}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(n), 0, R * 0.04);
      ctx.restore();
    }
    ctx.globalAlpha = 0.45; disc(x - R * 0.35, y - R * 0.4, R * 0.28, '#fff'); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(x, y, R, 0, 2 * Math.PI); ctx.lineWidth = 0.15; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
  }
  function drawTable() {
    const lw = 1 / geo.s;
    // Rail (wood) and the cloth below the cushions; pockets as holes in the corners and at the sides
    ctx.fillStyle = P.railEdge; roundRect(-RAIL, -RAIL, RW, RH, 5); ctx.fill();
    ctx.fillStyle = P.rail; roundRect(-RAIL + 0.8, -RAIL + 0.8, RW - 1.6, RH - 1.6, 4.4); ctx.fill();
    ctx.fillStyle = P.felt; ctx.fillRect(-3, -3, W + 6, H + 6);
    for (const [x, y, r] of [[-1.8, -1.8, 5.6], [W + 1.8, -1.8, 5.6], [-1.8, H + 1.8, 5.6], [W + 1.8, H + 1.8, 5.6], [-3.4, H / 2, 5.3], [W + 3.4, H / 2, 5.3]]) disc(x, y, r, P.pocket);
    // Cushions between the jaws, angled at the pockets
    const { CG, SG } = E, B = 3;
    ctx.fillStyle = P.cushion;
    const quad = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
    quad([[CG, 0], [W - CG, 0], [W - CG + 1.6, -B], [CG - 1.6, -B]]);
    quad([[CG, H], [W - CG, H], [W - CG + 1.6, H + B], [CG - 1.6, H + B]]);
    for (const [x0, xb] of [[0, -B], [W, W + B]]) {
      quad([[x0, CG], [x0, H / 2 - SG], [xb, H / 2 - SG + 1.2], [xb, CG - 1.6]]);
      quad([[x0, H / 2 + SG], [x0, H - CG], [xb, H - CG + 1.6], [xb, H / 2 + SG - 1.2]]);
    }
    // Diamonds on the rails
    for (let k = 1; k < 8; k++) if (k !== 4) { disc(-RAIL / 2 - 1.5, H * k / 8, 0.7, P.diamond); disc(W + RAIL / 2 + 1.5, H * k / 8, 0.7, P.diamond); }
    for (let k = 1; k < 4; k++) { disc(W * k / 4, -RAIL / 2 - 1.5, 0.7, P.diamond); disc(W * k / 4, H + RAIL / 2 + 1.5, 0.7, P.diamond); }
    // Head string and spots
    ctx.strokeStyle = P.feltLine; ctx.lineWidth = Math.max(0.25, lw);
    ctx.beginPath(); ctx.moveTo(0, HEAD_Y); ctx.lineTo(W, HEAD_Y); ctx.stroke();
    disc(FOOT.x, FOOT.y, 0.6, P.feltLine); disc(W / 2, HEAD_Y, 0.6, P.feltLine);
    if (phase === 'play' && g.phase === 'aim' && g.inHand === 'kitchen') {
      ctx.fillStyle = P.feltLine; ctx.globalAlpha = 0.35; ctx.fillRect(0, HEAD_Y, W, H - HEAD_Y); ctx.globalAlpha = 1;
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  function drawAim() {
    const c = g.balls[0], tr = E.traceAim(g, aim), lw = 1 / geo.s;
    const legal = tr.type !== 'ball' || E.legalTargets(g).includes(tr.n);
    ctx.save();
    ctx.strokeStyle = P.aim; ctx.lineWidth = Math.max(0.3, 1.3 * lw);
    ctx.setLineDash([2, 1.6]);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(tr.x, tr.y); ctx.stroke();
    ctx.setLineDash([]);
    if (tr.type === 'ball') {
      const len = settings.aim === 'long' ? 40 : 12, b = g.balls[tr.n];
      ctx.strokeStyle = legal ? P.ghost : P.warn; ctx.lineWidth = Math.max(0.35, 1.6 * lw);
      ctx.beginPath(); ctx.arc(tr.x, tr.y, R, 0, 2 * Math.PI); ctx.stroke();
      if (legal) {
        ctx.strokeStyle = P.aim; ctx.lineWidth = Math.max(0.3, 1.3 * lw);
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + tr.obj.x * len, b.y + tr.obj.y * len); ctx.stroke();
        if (tr.cue.x || tr.cue.y) {
          ctx.globalAlpha = 0.6; ctx.setLineDash([1.2, 1.2]);
          ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.lineTo(tr.x + tr.cue.x * len * 0.6, tr.y + tr.cue.y * len * 0.6); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function drawCue() {
    const c = g.balls[0], dx = Math.cos(aim), dy = Math.sin(aim);
    const tip = R + 1 + power * 16, len = 120;
    const at = d => [c.x - dx * d, c.y - dy * d];
    const seg = (d0, d1, w0, w1, col) => {
      const [x0, y0] = at(d0), [x1, y1] = at(d1), nx = -dy, ny = dx;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
      ctx.lineTo(x1 - nx * w1, y1 - ny * w1); ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    ctx.globalAlpha = 0.5; ctx.save(); ctx.translate(0.5, 0.8); seg(tip, tip + len, 0.55, 1.2, P.shadow); ctx.restore(); ctx.globalAlpha = 1;
    seg(tip, tip + 0.8, 0.5, 0.52, P.cueTip);
    seg(tip + 0.8, tip + 2.2, 0.52, 0.55, P.b[0]);
    seg(tip + 2.2, tip + len * 0.7, 0.55, 0.95, P.cue);
    seg(tip + len * 0.7, tip + len, 0.95, 1.2, P.railEdge);
  }
  function draw() {
    if (!P) palette();
    const { s, ox, oy, rot, dpr } = geo;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (rot) ctx.setTransform(0, -dpr * s, dpr * s, 0, dpr * ox, dpr * (oy + RW * s));
    else ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
    ctx.translate(RAIL, RAIL);
    drawTable();
    for (const b of g.balls) if (b.on) ball(b.n, b.x, b.y);
    const aiming = phase === 'play' && g.phase === 'aim' && (humanTurn() || (cpu && cpu.stage === 'move'));
    if (aiming) {
      const c = g.balls[0];
      if (g.inHand && humanTurn()) {
        ctx.save(); ctx.strokeStyle = P.ghost; ctx.lineWidth = Math.max(0.3, 1.4 / s); ctx.setLineDash([1.4, 1.2]);
        ctx.beginPath(); ctx.arc(c.x, c.y, R + 2.2, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
      }
      if (humanTurn()) drawAim();
      drawCue();
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(table); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => {
    // Rebuild the message in the new language where it can be (else keep it empty rather than in the old language)
    if (phase === 'over') msg = whyText();
    else if (phase === 'play' && g.phase === 'aim') msg = cpu ? t('thinking') : g.brk ? (isCpu(g.turn) ? t('breakCpu') : t('breakHint')) : turnText(false);
    render();
  });
  renderSettings();
  if (resumeGame() && isCpu(g.turn)) startCpu();
  render(); resize();

  Tools.diag.info(() => ({ phase, mode, level, engine: g.phase, turn: g.turn, open: g.open, groups: g.groups.slice(), inHand: g.inHand, shots: g.shots,
    onTable: g.balls.filter(b => b.on).length, rotated: geo.rot, cpu: cpu ? cpu.stage : null, aim: Math.round(aim * 1e5) / 1e5 }));

  /* ---------- WebMCP ---------- */
  const modeName = m => m === 'cpu' ? 'computer' : 'two_players';
  const playerName = i => mode === 'cpu' ? (i === 0 ? 'you' : 'computer') : (i === 0 ? 'player_1' : 'player_2');
  const grName = gr => gr === 'solid' ? 'solids' : gr === 'stripe' ? 'stripes' : null;
  const state = () => {
    const live = phase !== 'idle';
    return {
      phase, mode: modeName(live ? mode : settings.mode), level: live ? level : settings.level,
      turn: phase === 'play' ? playerName(g.turn) : null,
      players: live ? [0, 1].map(i => ({ name: playerName(i), group: grName(g.groups[i]), balls_left: g.groups[i] ? E.remaining(g, i) : null })) : null,
      table_open: live ? g.open : null, break_shot: phase === 'play' ? g.brk : null,
      ball_in_hand: phase === 'play' && !!g.inHand,
      balls_on_table: live ? g.balls.filter(b => b.on && b.n !== 0).map(b => b.n) : null,
      winner: phase === 'over' ? playerName(g.winner) : null, win_reason: phase === 'over' ? g.winReason : null,
      message: msg,
      next_game: { mode: modeName(settings.mode), level: settings.level },
      record_against_computer: Object.fromEntries(LEVELS.map(l => { const r = rec(l); return [l, { wins: r.w, losses: r.l }]; })),
    };
  };
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the 8-ball pool game: phase (idle, play, over), mode (computer = the user plays against the computer; two_players = two people take turns on one device), computer strength, whose turn it is, each player\'s group (solids 1–7 or stripes 9–15, null while the table is open) and balls left, whether it is the break and whether the player has ball in hand, the numbers of the object balls still on the table, winner and reason, the last message, the settings for the next game and the record of wins and losses against the computer per strength.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets mode and/or computer strength for the next game, as on the start card. A running game is not changed; the settings apply when the next game starts. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      mode: { type: 'string', enum: ['computer', 'two_players'], description: 'computer: one person against the computer; two_players: two people taking turns on one device.' },
      level: { type: 'string', enum: LEVELS, description: 'Strength of the computer player.' }
    }, additionalProperties: false },
    execute: ({ mode: m, level: l } = {}) => {
      if (m) settings.mode = m === 'computer' ? 'cpu' : 'two';
      if (l) settings.level = l;
      save(); render();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Racks the balls and starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The players then shoot themselves; the agent cannot aim or shoot. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
