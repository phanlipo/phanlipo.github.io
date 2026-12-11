/* Schlange – page script: game flow, swipes, arrow buttons and keyboard, drawing, sounds, best scores, WebMCP.
   Rules without DOM: engine.js (window.SnakeEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterspielen', again: 'Nochmal', over: 'Zusammengestoßen', won: 'Feld voll – gewonnen!', newBest: 'Neuer Bestwert!',
      introSolid: 'Wische in die Richtung, in die die Schlange kriechen soll. Nicht gegen Wand oder Schwanz stoßen!',
      introWrap: 'Wische in die Richtung, in die die Schlange kriechen soll. Am Rand kommt sie gegenüber wieder heraus.',
      best: 'Bestwert ({speed}, {walls}): {s}', bestNone: 'Noch kein Bestwert ({speed}, {walls}).', bestShort: 'Best {s}',
      speedName_slow: 'Langsam', speedName_normal: 'Mittel', speedName_fast: 'Schnell', wallsName_solid: 'Wände', wallsName_wrap: 'Offen',
      overSay: 'Spiel vorbei: {s} Punkte.', eatSay: '{s} Punkte.',
      clearQ: 'Alle Bestwerte löschen?', cleared: 'Bestwerte gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Snake', pause: 'Pause', newGame: 'New game', fieldL: 'Field', cvLabel: 'Field with the snake',
      speedL: 'Speed', scoreLabel: 'Points', bestLabel: 'Best score', slow: 'Slow', normal: 'Medium', fast: 'Fast', wallsL: 'Edge', solid: 'Walls', wrap: 'Open',
      play: 'Play', padL: 'Controls', upL: 'Up', leftL: 'Left', downL: 'Down', rightL: 'Right',
      settingsH: 'Settings', buttons: 'Show arrow buttons under the field', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)',
      vibrate: 'Vibrate when eating and crashing', clearBest: 'Delete best scores',
      paused: 'Paused', resume: 'Resume', again: 'Play again', over: 'Crashed', won: 'Field full – you won!', newBest: 'New best score!',
      introSolid: 'Swipe in the direction the snake should crawl. Don’t hit the wall or the tail!',
      introWrap: 'Swipe in the direction the snake should crawl. At the edge it comes out on the opposite side.',
      best: 'Best ({speed}, {walls}): {s}', bestNone: 'No best score yet ({speed}, {walls}).', bestShort: 'Best {s}',
      speedName_slow: 'slow', speedName_normal: 'medium', speedName_fast: 'fast', wallsName_solid: 'walls', wallsName_wrap: 'open',
      overSay: 'Game over: {s} points.', eatSay: '{s} points.',
      clearQ: 'Delete all best scores?', cleared: 'Best scores deleted', newQ: 'Abandon the running game and start again?',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.SnakeEngine;
  const { COLS, ROWS } = E;

  /* ---------- Stored settings and best scores (per speed and edge: { 'normal-solid': n, … }) ---------- */
  const LS = 'snake.settings.v1';
  const SPEEDS = ['slow', 'normal', 'fast'], WALLS = ['solid', 'wrap'];
  const settings = Object.assign({ speed: 'normal', walls: 'solid', buttons: true, sound: true, fullscreen: true, vibrate: true, best: {} }, Tools.load(LS, {}));
  if (!SPEEDS.includes(settings.speed)) settings.speed = 'normal';
  if (!WALLS.includes(settings.walls)) settings.walls = 'solid';
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  const save = () => Tools.save(LS, settings);
  const best = (s, w) => Math.max(0, Math.floor(settings.best[s + '-' + w]) || 0);

  /* ---------- Game state ---------- */
  let game = E.createGame({ speed: settings.speed, walls: settings.walls }), phase = 'idle', newRecord = false;
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const pts = n => Tools.fmt(n, 0);
  const say = s => { $('status').textContent = s; };

  function newGame() {
    game = E.createGame({ speed: settings.speed, walls: settings.walls });
    newRecord = false; swipe = null;
    setPhase('play');
    Tools.diag.log('new game', { speed: game.speed, walls: game.walls });
  }
  function setPhase(p) {
    phase = p;
    field.dataset.phase = p;
    if (p === 'play') { last = 0; startLoop(); Tools.wakeLock.hold('game'); } else { stopLoop(); Tools.wakeLock.release('game'); }
    document.body.classList.toggle('playing', p === 'play');
    renderPanel(); renderHud(); draw();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }
  function gameOver() {
    const k = game.speed + '-' + game.walls;
    newRecord = game.score > best(game.speed, game.walls);
    if (newRecord) { settings.best[k] = game.score; save(); }
    Tools.diag.log('game over', { score: game.score, won: game.won, moves: game.moves });
    say(t('overSay', { s: pts(game.score) }));
    setPhase('over');
    if (game.won) { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.15, 0.1, i * 0.1)); buzz([40, 40, 40, 40, 120]); }
    else { beep(200, 0.25, 0.12); beep(140, 0.35, 0.12, 0.18); buzz([80, 60, 160]); }
  }

  /* ---------- Panel and score bar ---------- */
  function renderHud() {
    const show = phase !== 'idle';
    $('hudScore').textContent = show ? pts(game.score) : '';
    $('hudSpeed').textContent = show ? t('speedName_' + game.speed) : '';
    const b = best(game.speed, game.walls);
    $('hudBest').textContent = show && b ? t('bestShort', { s: pts(Math.max(b, game.score)) }) : '';
    $('btnPause').hidden = phase !== 'play';
  }
  function renderPanel() {
    const panel = $('panel'), show = phase !== 'play';
    panel.hidden = !show;
    $('pad').hidden = !settings.buttons;
    if (!show) return;
    const over = phase === 'over', paused = phase === 'paused', choose = phase === 'idle' || over;
    $('panelTitle').textContent = over ? (game.won ? t('won') : newRecord ? t('newBest') : t('over')) : paused ? t('paused') : t('title');
    $('panelScore').hidden = phase === 'idle';
    $('panelScore').textContent = pts(game.score);
    $('panelText').textContent = phase === 'idle' ? t(settings.walls === 'wrap' ? 'introWrap' : 'introSolid') : '';
    $('panelText').hidden = phase !== 'idle';
    $('speeds').hidden = !choose; $('walls').hidden = !choose;
    for (const b of document.querySelectorAll('#speeds button')) b.setAttribute('aria-pressed', String(b.dataset.speed === settings.speed));
    for (const b of document.querySelectorAll('#walls button')) b.setAttribute('aria-pressed', String(b.dataset.walls === settings.walls));
    const sp = paused ? game.speed : settings.speed, wl = paused ? game.walls : settings.walls, b = best(sp, wl);
    const names = { speed: t('speedName_' + sp), walls: t('wallsName_' + wl) };
    $('best').textContent = b ? t('best', { ...names, s: pts(b) }) : t('bestNone', names);
    $('startLabel').textContent = paused ? t('resume') : over ? t('again') : t('play');
  }
  function renderSettings() {
    $('optButtons').checked = settings.buttons;
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  function idleGame() { if (phase === 'idle') game = E.createGame({ speed: settings.speed, walls: settings.walls }); }
  for (const b of document.querySelectorAll('#speeds button')) b.addEventListener('click', () => { settings.speed = b.dataset.speed; save(); idleGame(); renderPanel(); });
  for (const b of document.querySelectorAll('#walls button')) b.addEventListener('click', () => { settings.walls = b.dataset.walls; save(); idleGame(); renderPanel(); draw(); });
  $('optButtons').addEventListener('change', e => { settings.buttons = e.target.checked; save(); renderPanel(); });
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
    if ((phase === 'play' || phase === 'paused') && game.score > 0) {
      pause();
      if (!await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    }
    game = E.createGame({ speed: settings.speed, walls: settings.walls });
    setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = {}; save(); renderPanel(); renderHud(); Tools.toast(t('cleared')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Steering: buttons, keys, swipes ---------- */
  function steer(dir) {
    if (phase !== 'play') return;
    unlockAudio();
    if (E.turn(game, dir)) beep(330, 0.03, 0.04);
  }
  for (const b of document.querySelectorAll('#pad button')) {
    // On touch down, not on release: a turn must come at once
    b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); steer(b.dataset.dir); });
    b.addEventListener('click', e => { if (e.detail === 0) steer(b.dataset.dir); });
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape' || e.key === ' ') && phase === 'play') { e.preventDefault(); pause(); return; }
    const dir = KEYS[e.key];
    if (!dir || phase !== 'play') return;
    e.preventDefault();
    steer(dir);
  });
  // Swipe: as soon as the finger has moved far enough, its main direction counts; then the next swipe starts
  // from there, so a finger can steer several turns without lifting
  let swipe = null;
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointermove', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, min = Math.max(18, geo.cell * 0.8);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    swipe.x = e.clientX; swipe.y = e.clientY;
  });
  const endSwipe = e => { if (swipe && e.pointerId === swipe.id) swipe = null; };
  cv.addEventListener('pointerup', endSwipe);
  cv.addEventListener('pointercancel', endSwipe);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- Loop ---------- */
  let raf = 0, last = 0;
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    for (const ev of E.step(game, dt)) {
      if (ev === 'eat') { beep(660, 0.06, 0.08); beep(880, 0.08, 0.08, 0.05); buzz(30); say(t('eatSay', { s: pts(game.score) })); renderHud(); }
      else if (ev === 'over') { gameOver(); return; }
    }
    draw();
    if (phase === 'play') raf = requestAnimationFrame(frame);
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'triangle', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing ---------- */
  let P = null, geo = { cell: 20, ox: 0, oy: 0, dpr: 1 };
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    P = { field: v('--field'), field2: v('--field-2'), frame: v('--frame'), snake: v('--snake'), snake2: v('--snake-2'), eye: v('--eye'), pupil: v('--pupil'),
      food: v('--food'), leaf: v('--leaf') };
  }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const pad = 8, cell = Math.max(4, Math.floor(Math.min((r.width - 2 * pad) / COLS, (r.height - 2 * pad) / ROWS)));
    geo = { cell, ox: Math.round((r.width - COLS * cell) / 2), oy: Math.round((r.height - ROWS * cell) / 2), dpr };
    draw();
  }
  function draw() {
    if (!P) palette();
    const { cell: c, ox, oy, dpr } = geo;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
    // Field: chequered grass; solid walls as a thick frame, the open edge dashed
    const wrap = (phase === 'idle' ? settings.walls : game.walls) === 'wrap';
    ctx.fillStyle = P.field; ctx.fillRect(ox, oy, COLS * c, ROWS * c);
    ctx.fillStyle = P.field2;
    for (let y = 0; y < ROWS; y++) for (let x = (y % 2); x < COLS; x += 2) ctx.fillRect(ox + x * c, oy + y * c, c, c);
    ctx.strokeStyle = P.frame; ctx.lineWidth = wrap ? 2 : 5;
    ctx.setLineDash(wrap ? [6, 6] : []);
    ctx.strokeRect(ox - ctx.lineWidth / 2, oy - ctx.lineWidth / 2, COLS * c + ctx.lineWidth, ROWS * c + ctx.lineWidth);
    ctx.setLineDash([]);
    // Food: a round fruit with a leaf
    if (game.food) {
      const [fx, fy] = game.food, cx = ox + (fx + 0.5) * c, cy = oy + (fy + 0.55) * c;
      const pulse = phase === 'play' ? 1 + 0.06 * Math.sin(game.time * 8) : 1;
      ctx.fillStyle = P.food; ctx.beginPath(); ctx.arc(cx, cy, c * 0.36 * pulse, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(cx - c * 0.12, cy - c * 0.1, c * 0.09, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = P.leaf; ctx.beginPath(); ctx.ellipse(cx + c * 0.1, cy - c * 0.38, c * 0.14, c * 0.07, -0.6, 0, 2 * Math.PI); ctx.fill();
    }
    // Body: thick rounded strokes between neighbouring cells (no stroke across the open edge), tail thinner
    const body = game.body, n = body.length, ctr = ([x, y]) => [ox + (x + 0.5) * c, oy + (y + 0.5) * c];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = n - 1; i > 0; i--) {
      const a = body[i], b = body[i - 1];
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) continue;
      const k = i / n;
      ctx.strokeStyle = i % 2 ? P.snake : P.snake2;
      ctx.lineWidth = c * (0.78 - 0.3 * k);
      ctx.beginPath(); ctx.moveTo(...ctr(a)); ctx.lineTo(...ctr(b)); ctx.stroke();
    }
    for (let i = n - 1; i >= 0; i--) {   // a dot on every cell, so a lone cell after the edge is round too
      const k = i / n;
      ctx.fillStyle = i % 2 ? P.snake : P.snake2;
      ctx.beginPath(); ctx.arc(...ctr(body[i]), c * (0.39 - 0.15 * k), 0, 2 * Math.PI); ctx.fill();
    }
    // Head with eyes looking ahead
    const [hx, hy] = ctr(body[0]), [dx, dy] = E.DIRS[game.dir];
    ctx.fillStyle = P.snake; ctx.beginPath(); ctx.arc(hx, hy, c * 0.44, 0, 2 * Math.PI); ctx.fill();
    for (const s of [-1, 1]) {
      const ex = hx + dx * c * 0.14 - dy * s * c * 0.2, ey = hy + dy * c * 0.14 + dx * s * c * 0.2;
      ctx.fillStyle = P.eye; ctx.beginPath(); ctx.arc(ex, ey, c * 0.13, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = P.pupil; ctx.beginPath(); ctx.arc(ex + dx * c * 0.05, ey + dy * c * 0.05, c * 0.065, 0, 2 * Math.PI); ctx.fill();
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { renderPanel(); renderHud(); draw(); });
  renderSettings(); renderPanel(); renderHud(); resize();

  Tools.diag.info(() => ({ phase, speed: game.speed, walls: game.walls, score: game.score, length: game.body.length, dir: game.dir,
    head: game.body[0], food: game.food, buttons: settings.buttons, cell: geo.cell }));

  /* ---------- WebMCP ---------- */
  const state = () => ({
    phase, score: phase === 'idle' ? null : game.score, length: phase === 'idle' ? null : game.body.length,
    speed: phase === 'idle' ? settings.speed : game.speed, edge: phase === 'idle' ? settings.walls : game.walls,
    result: phase === 'over' ? (game.won ? 'won' : 'crashed') : null,
    next_game: { speed: settings.speed, edge: settings.walls },
    best_scores: SPEEDS.flatMap(s => WALLS.map(w => ({ speed: s, edge: w, score: best(s, w) || null }))),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the snake game: phase (idle, play, paused, over), points (food eaten), length of the snake, speed (slow, normal, fast), edge (solid = the game ends at the walls, wrap = the snake comes out on the other side), the result of a finished game (crashed or won), the settings for the next game and the best score per speed and edge.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets speed and/or edge for the next game, as on the start card. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      speed: { type: 'string', enum: SPEEDS, description: 'How fast the snake crawls at the start.' },
      edge: { type: 'string', enum: WALLS, description: 'solid: the game ends at the walls; wrap: the snake comes out on the opposite side.' }
    }, additionalProperties: false },
    execute: ({ speed, edge } = {}) => {
      if (speed) settings.speed = speed;
      if (edge) settings.walls = edge;
      save(); idleGame(); renderPanel(); draw();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The user then steers; the agent cannot. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
