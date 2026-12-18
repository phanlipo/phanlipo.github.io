/* Glibber-Volleyball – page script: game flow, buttons and keyboard, computer player, drawing, sounds, record, WebMCP.
   Physics and computer player without DOM: engine.js (window.VolleyEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      you: 'Du', computer: 'Computer', green: 'Grün', red: 'Rot',
      point: 'Punkt!', against: 'Punkt verloren', won: 'Gewonnen!', lost: 'Verloren', touches: 'Zu oft berührt',
      winsTwo: '{who} gewinnt', paused: 'Pause', resume: 'Weiterspielen', again: 'Nochmal',
      levelName_easy: 'Leicht', levelName_medium: 'Mittel', levelName_hard: 'Schwer',
      record: 'Bilanz ({level}): {w} {wW} · {l} {lW}', recordNone: 'Noch keine Spiele gegen „{level}“.',
      win1: 'Sieg', winN: 'Siege', loss1: 'Niederlage', lossN: 'Niederlagen',
      introCpu: 'Du spielst links. Laufen mit den Pfeilen, springen mit dem Knopf rechts.',
      introTwo: 'Gerät quer halten: Grün links, Rot rechts – jeder mit seinen drei Knöpfen.',
      scoreSay: '{a} {sa} : {sb} {b}', pointSay: 'Punkt für {who}. ', firstTo: 'Wer zuerst {n} Punkte hat, gewinnt.',
      clearQ: 'Bilanz gegen den Computer löschen?', cleared: 'Bilanz gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Jelly Volleyball', pause: 'Pause', newGame: 'New game', courtL: 'Court', cvLabel: 'Volleyball court with two blobs', scoreLabel: 'Score',
      modeL: 'Mode', cpu: 'Against computer', two: 'Two of us', levelL: 'Computer strength', easy: 'Easy', medium: 'Medium', hard: 'Hard',
      play: 'Play', padL: 'Controls', leftL: 'Left', rightL: 'Right', jumpL: 'Jump', jump1L: 'Red jump', left1L: 'Red left', right1L: 'Red right',
      settingsH: 'Settings', pointsL: 'Points to win', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate on points', clearRecord: 'Delete record',
      you: 'You', computer: 'Computer', green: 'Green', red: 'Red',
      point: 'Point!', against: 'Point lost', won: 'You won!', lost: 'You lost', touches: 'Too many touches',
      winsTwo: '{who} wins', paused: 'Paused', resume: 'Resume', again: 'Play again',
      levelName_easy: 'Easy', levelName_medium: 'Medium', levelName_hard: 'Hard',
      record: 'Record ({level}): {w} {wW} · {l} {lW}', recordNone: 'No games against “{level}” yet.',
      win1: 'win', winN: 'wins', loss1: 'loss', lossN: 'losses',
      introCpu: 'You play on the left. Run with the arrows, jump with the button on the right.',
      introTwo: 'Hold the device sideways: green on the left, red on the right – each with their three buttons.',
      scoreSay: '{a} {sa} : {sb} {b}', pointSay: 'Point for {who}. ', firstTo: 'First to {n} points wins.',
      clearQ: 'Delete your record against the computer?', cleared: 'Record deleted', newQ: 'Abandon the running game and start again?',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.VolleyEngine;
  const { W, NET_X, NET_H, NET_R, BLOB_R, BALL_R, DT } = E;
  const VIEW_H = 230;   // least height of sky shown (more on a tall screen); a ball above it gets a marker at the top

  /* ---------- Stored settings and record ---------- */
  const LS = 'jelly-volleyball.settings.v1';
  const POINTS = [5, 10, 15, 21], LEVELS = ['easy', 'medium', 'hard'];
  const settings = Object.assign({ mode: 'cpu', level: 'medium', points: 10, sound: true, fullscreen: true, vibrate: true, record: {} }, Tools.load(LS, {}));
  if (!['cpu', 'two'].includes(settings.mode)) settings.mode = 'cpu';
  if (!LEVELS.includes(settings.level)) settings.level = 'medium';
  if (!POINTS.includes(settings.points)) settings.points = 10;
  if (!settings.record || typeof settings.record !== 'object') settings.record = {};
  const save = () => Tools.save(LS, settings);
  const rec = l => { const r = settings.record[l] || {}; return { w: Math.max(0, Math.floor(r.w) || 0), l: Math.max(0, Math.floor(r.l) || 0) }; };

  /* ---------- Game state ---------- */
  let game = E.createGame({ pointsToWin: settings.points }), phase = 'idle', mode = settings.mode, level = settings.level;
  let ai = {}, flash = null;
  const cv = $('cv'), ctx = cv.getContext('2d'), court = $('court');
  const keys = [{ left: false, right: false, jump: false }, { left: false, right: false, jump: false }];
  const fromButtons = [{}, {}], fromKeys = [{}, {}];

  function newGame() {
    mode = settings.mode; level = settings.level;
    game = E.createGame({ pointsToWin: settings.points });
    ai = {}; flash = null; clearInput();
    setPhase('play');
    Tools.diag.log('new game', { mode, level, points: settings.points });
    say(t('firstTo', { n: settings.points }));
  }
  function setPhase(p) {
    phase = p;
    court.dataset.phase = p;
    if (p === 'play') { last = 0; startLoop(); Tools.wakeLock.hold('game'); } else { stopLoop(); Tools.wakeLock.release('game'); clearInput(); }
    document.body.classList.toggle('playing', p === 'play');
    renderPanel(); renderHud(); renderPad(); draw();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }
  const names = () => mode === 'cpu' ? [t('you'), t('computer')] : [t('green'), t('red')];
  const say = s => { $('status').textContent = s; };
  function gameOver() {
    if (mode === 'cpu') {
      const r = rec(level);
      if (game.winner === 0) r.w++; else r.l++;
      settings.record[level] = r; save();
    }
    Tools.diag.log('game over', { mode, level, score: game.score.slice() });
    setPhase('over');
    buzz([60, 60, 120]);
    if (game.winner === 0 || mode === 'two') [523, 659, 784].forEach((f, i) => beep(f, 0.15, 0.1, i * 0.12));
    else { beep(330, 0.2, 0.1); beep(247, 0.3, 0.1, 0.18); }
  }

  /* ---------- Panel, score bar, pad ---------- */
  function renderHud() {
    const show = phase !== 'idle', [a, b] = names();
    $('hudS0').textContent = show ? Tools.fmt(game.score[0], 0) : '';
    $('hudSep').textContent = show ? ' : ' : '';
    $('hudS1').textContent = show ? Tools.fmt(game.score[1], 0) : '';
    $('hudLeft').textContent = show ? a : '';
    $('hudRight').textContent = show ? b : '';
    $('btnPause').hidden = phase !== 'play';
  }
  function renderPanel() {
    const panel = $('panel'), show = phase !== 'play';
    panel.hidden = !show;
    if (!show) return;
    const over = phase === 'over', paused = phase === 'paused', choose = phase === 'idle' || over;
    let title = t('title');
    if (over) title = mode === 'cpu' ? (game.winner === 0 ? t('won') : t('lost')) : t('winsTwo', { who: names()[game.winner] });
    else if (paused) title = t('paused');
    $('panelTitle').textContent = title;
    $('panelScore').hidden = phase === 'idle';
    $('panelScore').textContent = Tools.fmt(game.score[0], 0) + ' : ' + Tools.fmt(game.score[1], 0);
    const text = choose ? (settings.mode === 'cpu' ? t('introCpu') : t('introTwo')) : '';
    $('panelText').textContent = text; $('panelText').hidden = !text;
    $('modes').hidden = !choose;
    $('levels').hidden = !choose || settings.mode !== 'cpu';
    for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', String(b.dataset.mode === settings.mode));
    for (const b of document.querySelectorAll('#levels button')) b.setAttribute('aria-pressed', String(b.dataset.level === settings.level));
    const r = rec(settings.level), lv = t('levelName_' + settings.level);
    $('record').hidden = !choose || settings.mode !== 'cpu';
    $('record').textContent = r.w + r.l ? t('record', { level: lv, w: Tools.fmt(r.w, 0), l: Tools.fmt(r.l, 0), wW: t(r.w === 1 ? 'win1' : 'winN'), lW: t(r.l === 1 ? 'loss1' : 'lossN') }) : t('recordNone', { level: lv });
    $('startLabel').textContent = paused ? t('resume') : over ? t('again') : t('play');
  }
  // One player: run buttons left, jump right (two thumbs). Two players: three buttons each on their own side.
  function renderPad() {
    const two = (phase === 'idle' ? settings.mode : mode) === 'two';
    $('pad').classList.toggle('two', two);
    $('g1').hidden = !two; $('gJump').hidden = two; $('jump0b').hidden = !two;
  }
  function renderSettings() {
    for (const b of document.querySelectorAll('#optPoints button')) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === settings.points));
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { settings.mode = b.dataset.mode; save(); renderPanel(); renderPad(); draw(); });
  for (const b of document.querySelectorAll('#levels button')) b.addEventListener('click', () => { settings.level = b.dataset.level; save(); renderPanel(); });
  for (const b of document.querySelectorAll('#optPoints button')) b.addEventListener('click', () => {
    settings.points = Number(b.dataset.v); save(); renderSettings();
    if (phase === 'idle') game.pointsToWin = settings.points;
  });
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });

  function enterFullscreen() {
    const fs = Tools.fullscreen;
    if (settings.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
  }
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  $('btnStart').addEventListener('click', () => {
    unlockAudio();
    enterFullscreen();
    if (phase === 'paused') { setPhase('play'); Tools.diag.log('resumed'); } else newGame();
    cv.focus({ preventScroll: true });
  });
  $('btnPause').addEventListener('click', pause);
  $('btnNew').addEventListener('click', async () => {
    Tools.menu.close();
    if ((phase === 'play' || phase === 'paused') && game.score[0] + game.score[1] > 0) {
      pause();
      if (!await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    }
    game = E.createGame({ pointsToWin: settings.points }); flash = null;
    setPhase('idle');
  });
  $('btnClearRecord').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.record = {}; save(); renderPanel(); Tools.toast(t('cleared')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Input: buttons (multi-touch, held), keyboard ---------- */
  function merge(i) {
    for (const k of ['left', 'right', 'jump']) keys[i][k] = !!(fromButtons[i][k] || fromKeys[i][k]);
  }
  function clearInput() {
    for (const i of [0, 1]) { fromButtons[i] = {}; fromKeys[i] = {}; merge(i); }
    for (const b of document.querySelectorAll('#pad .btn.on')) b.classList.remove('on');
  }
  for (const b of document.querySelectorAll('#pad button')) {
    const i = Number(b.dataset.p), k = b.dataset.k;
    const set = on => { fromButtons[i][k] = on; b.classList.toggle('on', on); merge(i); };
    b.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      unlockAudio();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      set(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KEYMAP = {
    a: [0, 'left'], A: [0, 'left'], d: [0, 'right'], D: [0, 'right'], w: [0, 'jump'], W: [0, 'jump'],
    ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'],
  };
  function keyTarget(e) {
    const m = KEYMAP[e.key];
    if (!m) return null;
    // Against the computer both key sets steer you (left)
    return [mode === 'cpu' ? 0 : m[0], m[1]];
  }
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && phase === 'play') { e.preventDefault(); pause(); return; }
    const m = keyTarget(e);
    if (!m || phase !== 'play') return;
    e.preventDefault();
    fromKeys[m[0]][m[1]] = true; merge(m[0]);
  });
  document.addEventListener('keyup', e => { const m = keyTarget(e); if (m) { fromKeys[m[0]][m[1]] = false; merge(m[0]); } });
  window.addEventListener('blur', clearInput);

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, acc = 0;
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : DT;
    last = now; acc += dt;
    while (acc >= DT && phase === 'play') { tick(); acc -= DT; }
    draw();
    if (phase === 'play') raf = requestAnimationFrame(frame);
  }
  function tick() {
    E.setInput(game, 0, { ...keys[0], speed: 1 });
    if (mode === 'cpu') E.setInput(game, 1, E.aiInput(game, 1, level, ai));
    else E.setInput(game, 1, { ...keys[1], speed: 1 });
    for (const ev of E.step(game)) onEvent(ev);
  }
  function onEvent(ev) {
    if (ev === 'hit0' || ev === 'hit1') { beep(ev === 'hit0' ? 392 : 330, 0.07, 0.1); squish[Number(ev[3])] = 1; }
    else if (ev === 'wall' || ev === 'net') beep(220, 0.04, 0.05);
    else if (ev === 'point0' || ev === 'point1') {
      const s = Number(ev[5]);
      flash = { scorer: s, why: game.lastPoint.why, until: game.time + E.PAUSE_POINT };
      const good = s === 0 || mode === 'two';
      beep(good ? 660 : 260, 0.16, 0.1); beep(good ? 880 : 200, 0.22, 0.1, 0.14);
      buzz(60);
      const [a, b] = names();
      say(t('pointSay', { who: names()[s] }) + t('scoreSay', { a, b, sa: Tools.fmt(game.score[0], 0), sb: Tools.fmt(game.score[1], 0) }));
      renderHud();
      Tools.diag.log('point', { scorer: s, why: game.lastPoint.why, score: game.score.slice() });
    } else if (ev === 'over') gameOver();
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing ---------- */
  let P = null, geo = { s: 1, vh: VIEW_H, ox: 0, oy: 0, dpr: 1 };
  const squish = [0, 0];   // wobble after a hit, fades out
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    P = { sky: v('--sky'), sky2: v('--sky-2'), sand: v('--sand'), sand2: v('--sand-2'), net: v('--net'), mesh: v('--mesh'), ball: v('--ball'), seam: v('--seam'),
      p: [v('--p0'), v('--p1')], eye: v('--eye'), pupil: v('--pupil'), text: v('--text'), font: v('--font') };
  }
  const GROUND = 18;   // sand below y = 0, in court units
  function resize() {
    const r = court.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const s = Math.max(0.1, Math.min(r.width / W, r.height / (VIEW_H + GROUND)));
    const vh = Math.min(420, Math.max(VIEW_H, r.height / s - GROUND));   // a tall screen shows more sky
    geo = { s, vh, ox: (r.width - W * s) / 2, oy: (r.height - (vh + GROUND) * s) / 2 + vh * s, dpr };
    draw();
  }
  function text(txt, x, y, size, color, weight = 800) {
    ctx.save(); ctx.translate(x, -y); ctx.scale(1, 1);
    ctx.font = `${weight} ${size}px ${P.font || 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(txt, 0, 0); ctx.restore();
  }
  // A blob: a jelly dome with a flat base that squashes when it lands and stretches when it jumps, eyes towards the ball
  function blob(b, i) {
    const col = P.p[i], up = b.vy / E.JUMP_V, wob = squish[i] * Math.sin(game.time * 40) * 0.08;
    const sx = 1 + 0.12 * Math.max(0, -up) - 0.08 * Math.max(0, up) + wob, sy = 1 - 0.1 * Math.max(0, -up) + 0.12 * Math.max(0, up) - wob;
    const base = b.y - BLOB_R, w = BLOB_R * 1.12 * sx, h = BLOB_R * 2.05 * sy;
    ctx.save(); ctx.translate(b.x, -base);
    // Shadow on the sand when in the air
    if (base > 0.5) { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(0, base + 1, w * Math.max(0.3, 1 - base / 120), 3, 0, 0, 2 * Math.PI); ctx.fill(); }
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.bezierCurveTo(-w * 1.05, -h * 0.55, -w * 0.62, -h, 0, -h);
    ctx.bezierCurveTo(w * 0.62, -h, w * 1.05, -h * 0.55, w, 0);
    ctx.quadraticCurveTo(0, 4, -w, 0);
    ctx.closePath();
    ctx.fillStyle = col; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    // Shine
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.ellipse(-w * 0.38, -h * 0.68, w * 0.16, h * 0.1, -0.5, 0, 2 * Math.PI); ctx.fill();
    // Eyes looking at the ball
    const ball = game.ball, ex = Math.max(-1, Math.min(1, (ball.x - b.x) / 60)), ey = Math.max(-1, Math.min(1, (ball.y - b.y) / 60));
    for (const s of [-1, 1]) {
      const x = s * w * 0.3 + (i === 0 ? 3 : -3), y = -h * 0.6;
      ctx.fillStyle = P.eye; ctx.beginPath(); ctx.ellipse(x, y, 5, 6, 0, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = P.pupil; ctx.beginPath(); ctx.arc(x + ex * 2.2, y - ey * 2.5, 2.6, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  function draw() {
    if (!P) palette();
    const { s, ox, oy, dpr, vh } = geo;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);   // court units, y = 0 on the ground, drawn with −y
    // Sky and sand
    const sky = ctx.createLinearGradient(0, -vh, 0, 0);
    sky.addColorStop(0, P.sky); sky.addColorStop(1, P.sky2);
    ctx.fillStyle = sky; ctx.fillRect(0, -vh, W, vh);
    ctx.fillStyle = P.sand; ctx.fillRect(0, 0, W, GROUND);
    ctx.fillStyle = P.sand2; ctx.fillRect(0, 0, W, 2);
    // Touch dots above each side: how often that side has touched the ball in a row
    if (phase !== 'idle' && game.lastSide !== null && game.phase === 'rally') {
      const i = game.lastSide, cx = i === 0 ? NET_X / 2 : NET_X * 1.5;
      for (let k = 0; k < E.MAX_TOUCHES; k++) {
        ctx.fillStyle = P.p[i]; ctx.globalAlpha = k < game.touches ? 0.85 : 0.2;
        ctx.beginPath(); ctx.arc(cx + (k - 1) * 10, -vh + 10, 3.2, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Score in the sky, faint
    if (phase !== 'idle') {
      ctx.globalAlpha = 0.18;
      text(Tools.fmt(game.score[0], 0), NET_X / 2, 150, 44, P.p[0]);
      text(Tools.fmt(game.score[1], 0), NET_X * 1.5, 150, 44, P.p[1]);
      ctx.globalAlpha = 1;
    }
    // Net: post with a round top and a little mesh
    ctx.strokeStyle = P.mesh; ctx.lineWidth = 1;
    for (let y = 8; y < NET_H; y += 8) { ctx.beginPath(); ctx.moveTo(NET_X - 6, -y); ctx.lineTo(NET_X + 6, -y); ctx.stroke(); }
    ctx.fillStyle = P.net;
    ctx.fillRect(NET_X - NET_R, -NET_H, 2 * NET_R, NET_H);
    ctx.beginPath(); ctx.arc(NET_X, -NET_H, NET_R + 0.6, 0, 2 * Math.PI); ctx.fill();
    // Blobs
    for (let i = 0; i < 2; i++) { blob(game.blobs[i], i); squish[i] = Math.max(0, squish[i] - 0.03); }
    // Ball (or a marker at the top when it flies above the court)
    const b = game.ball;
    if (b.y - BALL_R > vh) {
      ctx.fillStyle = P.ball; ctx.strokeStyle = P.seam; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.x, -vh + 2); ctx.lineTo(b.x - 6, -vh + 11); ctx.lineTo(b.x + 6, -vh + 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      if (b.y > BALL_R + 1) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(b.x, 2, BALL_R * Math.max(0.3, 1 - b.y / 200), 2, 0, 0, 2 * Math.PI); ctx.fill(); }
      ctx.save(); ctx.translate(b.x, -b.y); ctx.rotate(b.x / BALL_R);
      ctx.fillStyle = P.ball; ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = P.seam; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, BALL_R - 0.7, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(-BALL_R * 0.9, -BALL_R * 0.2, BALL_R, -0.9, 0.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(BALL_R * 0.6, BALL_R * 0.9, BALL_R, 3.6, 5.2); ctx.stroke();
      ctx.restore();
    }
    // Point message
    if (flash && game.phase === 'point' && phase !== 'idle') {
      const two = mode === 'two', good = flash.scorer === 0;
      const msg = flash.why === 'touches' ? t('touches') : two ? t('pointSay', { who: names()[flash.scorer] }).trim() : good ? t('point') : t('against');
      text(msg, W / 2, 120, 20, two ? P.p[flash.scorer] : good ? P.p[0] : P.p[1]);
    }
    if (phase === 'over') text(mode === 'cpu' ? '' : t('winsTwo', { who: names()[game.winner] }), W / 2, 200, 16, P.p[game.winner]);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(court); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { renderPanel(); renderHud(); draw(); });
  renderSettings(); renderPanel(); renderHud(); renderPad(); resize();

  Tools.diag.info(() => ({ phase, mode, level, points: settings.points, score: game.score.slice(), rally: game.phase, tempo: Math.round(game.tempo * 100) / 100,
    blobs: game.blobs.map(b => [Math.round(b.x), Math.round(b.y)]), ball: [Math.round(game.ball.x), Math.round(game.ball.y)],
    keys: keys.map(k => ['left', 'right', 'jump'].filter(n => k[n]).join('+') || '-'), maxTouchPoints: navigator.maxTouchPoints || 0 }));

  /* ---------- WebMCP ---------- */
  const modeName = m => m === 'cpu' ? 'computer' : 'two_players';
  const state = () => ({
    phase, mode: modeName(phase === 'idle' ? settings.mode : mode), level: phase === 'idle' ? settings.level : level,
    points_to_win: phase === 'idle' ? settings.points : game.pointsToWin,
    score: phase === 'idle' ? null : { green: game.score[0], red: game.score[1] },
    winner: phase === 'over' ? (game.winner === 0 ? 'green' : 'red') : null,
    next_game: { mode: modeName(settings.mode), level: settings.level, points_to_win: settings.points },
    record_against_computer: Object.fromEntries(LEVELS.map(l => { const r = rec(l); return [l, { wins: r.w, losses: r.l }]; })),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the jelly volleyball game: phase (idle, play, paused, over), mode (computer = the user plays green on the left against the computer as red; two_players = two people on one device), computer strength, points needed to win, current score (green and red), winner, the settings for the next game and the record of wins and losses against the computer per strength.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets mode, computer strength and/or points needed to win for the next game, as on the start card and in the settings. A running game is not changed; the settings apply when the next game starts. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      mode: { type: 'string', enum: ['computer', 'two_players'], description: 'computer: one person against the computer; two_players: two people on one device.' },
      level: { type: 'string', enum: LEVELS, description: 'Strength of the computer player.' },
      points_to_win: { type: 'integer', enum: POINTS, description: 'Points needed to win the game.' }
    }, additionalProperties: false },
    execute: ({ mode: m, level: l, points_to_win: p } = {}) => {
      if (m) settings.mode = m === 'computer' ? 'cpu' : 'two';
      if (l) settings.level = l;
      if (p) { settings.points = p; if (phase === 'idle') game.pointsToWin = p; }
      save(); renderSettings(); renderPanel(); renderPad(); draw();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The players then play with the buttons; the agent cannot move the blobs. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
