/* Retro-Handheld – page script: the console (boot, game list, play, pause, game over), buttons, D-pad,
   keyboard, drawing the LCD buffer in the chosen palette, sounds, best scores, WebMCP.
   LCD buffer and font: screen.js (window.RetroScreen); games without DOM: games.js (window.RetroGames). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      g_runner: 'Läufer', g_bricks: 'Mauerbrecher', g_meteors: 'Meteorregen', g_cave: 'Höhlenflug',
      c1_runner: 'A springen', c2_runner: '↓ ducken', c1_bricks: '←→ Schläger', c2_bricks: 'A abschlagen',
      c1_meteors: '←→ fliegen', c2_meteors: 'A schießen', c1_cave: 'A halten = steigen', c2_cave: 'loslassen = sinken',
      lcdGames: 'Spiele', lcdPlay: 'A: spielen', lcdPause: 'Pause', lcdResume: 'Start: weiter', lcdMenu: 'Select: Menü',
      lcdOver: 'Spiel vorbei', lcdScore: 'Punkte', lcdBest: 'Rekord', lcdNewBest: 'Neuer Rekord!', lcdAgain: 'A: nochmal  B: Menü',
      lcdCaveHint: 'A drücken', lcdServe: 'A: abschlagen',
      sMenu: 'Spieleauswahl: {game}. {c1}, {c2}. Mit ↑ und ↓ wählen, A startet.', sPlay: '{game} läuft.', sPaused: 'Pause. Start spielt weiter, Select führt zur Spieleauswahl.',
      sOver: 'Spiel vorbei: {s} Punkte.', sOverBest: 'Spiel vorbei: {s} Punkte – neuer Rekord!', sBoot: 'Die Konsole startet.',
      clearQ: 'Alle Bestwerte löschen?', cleared: 'Bestwerte gelöscht',
      'mcp.start': 'Spiel gestartet', 'mcp.pal': 'Bildschirmfarbe gewählt'
    },
    en: {
      title: 'Retro Handheld', lcdL: 'Screen', dpadL: 'D-pad', upL: 'Up', leftL: 'Left', rightL: 'Right', downL: 'Down', abL: 'Action buttons',
      aT: 'A: jump, fire, confirm', bT: 'B: back', selectT: 'Select: back to the game list (while paused)', startT: 'Start: play, pause',
      settingsH: 'Settings', paletteL: 'Screen colour', pal_green: 'Green', pal_gray: 'Grey', pal_amber: 'Amber', pal_blue: 'Blue',
      grid: 'Pixel grid like a real LCD', sound: 'Sounds', vibrate: 'Vibrate on crashes', fsOpt: 'Full screen while playing (no status and navigation bar)',
      clearBest: 'Delete best scores',
      g_runner: 'Runner', g_bricks: 'Brick Breaker', g_meteors: 'Meteor Rain', g_cave: 'Cave Flight',
      c1_runner: 'A jump', c2_runner: '↓ duck', c1_bricks: '←→ paddle', c2_bricks: 'A serve',
      c1_meteors: '←→ move', c2_meteors: 'A fire', c1_cave: 'hold A = climb', c2_cave: 'let go = sink',
      lcdGames: 'Games', lcdPlay: 'A: play', lcdPause: 'Pause', lcdResume: 'Start: resume', lcdMenu: 'Select: menu',
      lcdOver: 'Game over', lcdScore: 'Score', lcdBest: 'Best', lcdNewBest: 'New record!', lcdAgain: 'A: again  B: menu',
      lcdCaveHint: 'Press A', lcdServe: 'A: serve',
      sMenu: 'Game list: {game}. {c1}, {c2}. Choose with ↑ and ↓, A starts.', sPlay: '{game} is running.', sPaused: 'Paused. Start carries on, Select goes to the game list.',
      sOver: 'Game over: {s} points.', sOverBest: 'Game over: {s} points – new record!', sBoot: 'The console is starting.',
      clearQ: 'Delete all best scores?', cleared: 'Best scores deleted',
      'mcp.start': 'game started', 'mcp.pal': 'screen colour chosen'
    }
  });
  const t = Tools.t, $ = Tools.$, GAMES = window.RetroGames, S = window.RetroScreen;
  const IDS = GAMES.list.map(g => g.id);
  // Four shades per palette, lightest first
  const PALETTES = {
    green: ['#c8d49a', '#8ea866', '#4b6a3a', '#1c3120'],
    gray: ['#dcdccd', '#a4a496', '#5d5d55', '#222220'],
    amber: ['#ffd781', '#d6932f', '#874c12', '#2c1704'],
    blue: ['#d2e9ff', '#80b0e0', '#34609b', '#0d1e3c'],
  };

  /* ---------- Settings and best scores ---------- */
  const LS = 'retro-handheld.settings.v1';
  const settings = Object.assign({ palette: 'green', grid: true, sound: true, vibrate: true, fullscreen: true, cursor: 0, best: {} }, Tools.load(LS, {}));
  if (!PALETTES[settings.palette]) settings.palette = 'green';
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  settings.cursor = Math.min(IDS.length - 1, Math.max(0, Math.floor(settings.cursor) || 0));
  const save = () => Tools.save(LS, settings);
  const best = id => Math.max(0, Math.floor(settings.best[id]) || 0);

  /* ---------- State ---------- */
  const scr = S.create(), cv = $('lcd'), ctx = cv.getContext('2d'), img = ctx.createImageData(S.W, S.H);
  let phase = 'boot', boot = 0, game = null, gameId = null, newRecord = false, overAt = 0;
  const held = { up: false, down: false, left: false, right: false, a: false, b: false };
  let pressed = {};
  const say = s => { $('status').textContent = s; };
  const name = id => t('g_' + id);

  function setPhase(p) {
    phase = p;
    cv.dataset.phase = p;
    if (p === 'play' || p === 'boot') { last = 0; acc = 0; startLoop(); } else stopLoop();
    if (p === 'play') Tools.wakeLock.hold('game'); else Tools.wakeLock.release('game');
    announce(); render();
  }
  function announce() {
    if (phase === 'boot') say(t('sBoot'));
    else if (phase === 'menu') { const id = IDS[settings.cursor]; say(t('sMenu', { game: name(id), c1: t('c1_' + id), c2: t('c2_' + id) })); }
    else if (phase === 'play') say(t('sPlay', { game: name(gameId) }));
    else if (phase === 'paused') say(t('sPaused'));
    else if (phase === 'over') say(t(newRecord ? 'sOverBest' : 'sOver', { s: Tools.fmt(game.score, 0) }));
  }
  function toMenu() { game = null; gameId = null; setPhase('menu'); }
  function startGame(id) {
    gameId = id; game = GAMES.byId[id].create(Math.random);
    newRecord = false; pressed = {};
    setPhase('play');
    blip(440, 60); blip(880, 80, 0.07);
    Tools.diag.log('game started', { game: id });
  }
  function pause() { if (phase === 'play') { setPhase('paused'); blip(660, 40); Tools.diag.log('paused'); } }
  function gameOver() {
    newRecord = game.score > best(gameId);
    if (newRecord) { settings.best[gameId] = game.score; save(); }
    overAt = performance.now();
    Tools.diag.log('game over', { game: gameId, score: game.score, record: newRecord });
    setPhase('over');
    [523, 392, 330, 262].forEach((f, i) => blip(f, 120, i * 0.13));
    buzz([90, 60, 160]);
  }

  /* ---------- Buttons: one press handler for touch, mouse and keyboard ---------- */
  function press(key) {
    if (key in held) { if (held[key]) return; held[key] = true; pressed[key] = true; }
    unlockAudio();
    if (phase === 'boot') { boot = BOOT_END; toMenu(); return; }
    if (phase === 'menu') {
      if (key === 'up' || key === 'down') {
        settings.cursor = (settings.cursor + (key === 'up' ? -1 : 1) + IDS.length) % IDS.length; save();
        blip(660, 25); announce(); render();
      } else if (key === 'a' || key === 'start') startGame(IDS[settings.cursor]);
      return;
    }
    if (phase === 'play') { if (key === 'start') pause(); return; }
    if (phase === 'paused') {
      if (key === 'start' || key === 'a') { pressed = {}; setPhase('play'); Tools.diag.log('resumed'); }
      else if (key === 'select' || key === 'b') { blip(330, 40); toMenu(); }
      return;
    }
    if (phase === 'over') {
      if (performance.now() - overAt < 500) return;   // a tap meant for the game does not restart it at once
      if (key === 'a' || key === 'start') startGame(gameId);
      else if (key === 'b' || key === 'select') { blip(330, 40); toMenu(); }
    }
  }
  function release(key) { if (key in held) held[key] = false; }
  function releaseAll() { for (const k in held) held[k] = false; setPadDir(null); for (const b of document.querySelectorAll('.console button.on')) b.classList.remove('on'); }
  // Keyboard activation of a focused button (Enter/Space): a short tap
  function tap(key) { press(key); setTimeout(() => release(key), 90); }
  function maybeFullscreen() {
    const fs = Tools.fullscreen;
    if (phase === 'play' && settings.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
  }
  const mouseOther = e => e.pointerType === 'mouse' && e.button !== 0;

  for (const b of document.querySelectorAll('.ab button, .sys button')) {
    const key = b.dataset.key;
    b.addEventListener('pointerdown', e => {
      if (mouseOther(e)) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      b.classList.add('on'); press(key);
    });
    const up = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); release(key); maybeFullscreen(); };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('click', e => { if (e.detail === 0) { tap(key); maybeFullscreen(); } });
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // D-pad: the direction follows the thumb across the cross, so it can slide from one arrow to the next
  const dpad = $('dpad');
  let padPtr = null, padDir = null;
  function setPadDir(d) {
    if (d === padDir) return;
    if (padDir) release(padDir);
    padDir = d;
    for (const b of dpad.querySelectorAll('button')) b.classList.toggle('on', b.dataset.key === d);
    if (d) press(d);
  }
  function padMove(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < 10) return;   // dead zone in the middle: keep the direction
    setPadDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }
  dpad.addEventListener('pointerdown', e => {
    if (mouseOther(e) || padPtr !== null) return;
    e.preventDefault();
    try { dpad.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    padPtr = e.pointerId; padMove(e);
  });
  dpad.addEventListener('pointermove', e => { if (e.pointerId === padPtr) padMove(e); });
  const padUp = e => { if (e.pointerId !== padPtr) return; padPtr = null; setPadDir(null); maybeFullscreen(); };
  dpad.addEventListener('pointerup', padUp);
  dpad.addEventListener('pointercancel', padUp);
  dpad.addEventListener('contextmenu', e => e.preventDefault());
  for (const b of dpad.querySelectorAll('button')) b.addEventListener('click', e => { if (e.detail === 0) tap(b.dataset.key); });

  const KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
    x: 'a', k: 'a', ' ': 'a', z: 'b', y: 'b', j: 'b', Enter: 'start', p: 'start', Backspace: 'select'
  };
  const keyOf = e => KEYS[e.key] || KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  // Not while typing or in a dialog/the menu; Enter and Space on a focused button or link stay theirs (they press it)
  const ownKeys = e => {
    const el = e.target.closest ? e.target : document.body;
    if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input,textarea,select,dialog,.menu-sheet')) return false;
    return !((e.key === 'Enter' || e.key === ' ') && el.closest('button,a,summary'));
  };
  document.addEventListener('keydown', e => {
    if (!ownKeys(e)) return;
    if (e.key === 'Escape') { if (phase === 'play') { e.preventDefault(); pause(); } return; }
    const key = keyOf(e);
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) press(key);
  });
  document.addEventListener('keyup', e => { const key = keyOf(e); if (key) release(key); });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); pause(); } });
  // Opening the ☰ menu during a game pauses it
  document.querySelector('body > header').addEventListener('pointerdown', pause, true);
  Tools.fullscreen.onChange(active => { if (!active) pause(); });

  /* ---------- Loop: fixed steps of 1/60 s ---------- */
  const STEP = 1 / 60, BOOT_END = 150;
  let raf = 0, last = 0, acc = 0;
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play' && phase !== 'boot') return;
    acc += last ? Math.min(0.1, (now - last) / 1000) : STEP;
    last = now;
    for (let n = 0; acc >= STEP - 1e-9 && n < 6; n++) {
      acc -= STEP;
      if (phase === 'boot') { bootTick(); if (phase !== 'boot') return; continue; }
      const ev = GAMES.byId[gameId].tick(game, { held, pressed });
      pressed = {};
      sounds(ev);
      if (game.over) { gameOver(); return; }
    }
    render();
    raf = requestAnimationFrame(frame);
  }
  function bootTick() {
    boot++;
    if (boot === 62) { blip(1047, 90, 0, 0.08); blip(2093, 400, 0.09, 0.06); }
    if (boot >= BOOT_END) toMenu();
  }

  /* ---------- Sounds (square waves like an old handheld) and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function blip(freq, ms, at = 0, vol = 0.05, to = freq, type = 'square') { if (settings.sound) Tools.audio.tone({ freq, to, ms, at, vol, type }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }
  function sounds(ev) {
    for (const e of ev) {
      if (e === 'jump') blip(400, 90, 0, 0.05, 900);
      else if (e === 'point') { blip(988, 60); blip(1319, 120, 0.06); }
      else if (e === 'brick') blip(880, 40);
      else if (e === 'bump') blip(520, 30);
      else if (e === 'paddle') blip(330, 35);
      else if (e === 'wall') blip(220, 20, 0, 0.03);
      else if (e === 'launch' || e === 'start') blip(660, 50);
      else if (e === 'shot') blip(1400, 50, 0, 0.03, 500);
      else if (e === 'boom') blip(180, 140, 0, 0.06, 50, 'sawtooth');
      else if (e === 'lose') { blip(320, 300, 0, 0.06, 90); buzz(120); }
      else if (e === 'level') [523, 659, 784, 1047].forEach((f, i) => blip(f, 90, i * 0.09));
    }
  }

  /* ---------- Drawing: buffer → canvas in the palette ---------- */
  function drawMenu() {
    scr.clear(0);
    scr.text(t('lcdGames'), 80, 5, 3, 'center');
    scr.rect(16, 15, 128, 1, 2);
    IDS.forEach((id, i) => {
      const y = 22 + i * 16, on = i === settings.cursor, c = on ? 0 : 3;
      if (on) scr.rect(4, y - 3, 152, 13, 3);
      scr.text(name(id), 12, y, c);
      const b = best(id);
      if (b) scr.text(String(b), 154, y, on ? 1 : 2, 'right');
    });
    const id = IDS[settings.cursor];
    scr.text(t('c1_' + id), 80, 94, 2, 'center');
    scr.text(t('c2_' + id), 80, 104, 2, 'center');
    scr.rect(16, 120, 128, 1, 2);
    scr.text(t('lcdPlay'), 80, 128, 3, 'center');
  }
  function box(x, y, w, h) { scr.rect(x, y, w, h, 0); scr.frame(x, y, w, h, 3); scr.frame(x + 2, y + 2, w - 4, h - 4, 2); }
  function drawGame() {
    const G = GAMES.byId[gameId];
    const hint = gameId === 'cave' ? t('lcdCaveHint') : '';
    G.draw(game, scr, { best: best(gameId), hint });
    if (gameId === 'bricks' && game.ball.stuck && phase === 'play') scr.text(t('lcdServe'), 80, 112, 3, 'center');
    if (phase === 'paused') {
      box(20, 42, 120, 60);
      scr.text(t('lcdPause'), 80, 50, 3, 'center');
      scr.text(t('lcdResume'), 80, 70, 3, 'center');
      scr.text(t('lcdMenu'), 80, 82, 2, 'center');
    } else if (phase === 'over') {
      box(10, 34, 140, 78);
      scr.text(t('lcdOver'), 80, 42, 3, 'center');
      scr.text(t('lcdScore') + ' ' + game.score, 80, 60, 3, 'center');
      scr.text(newRecord ? t('lcdNewBest') : t('lcdBest') + ' ' + best(gameId), 80, 72, newRecord ? 3 : 2, 'center');
      scr.text(t('lcdAgain'), 80, 96, 3, 'center');
    }
  }
  function drawBoot() {
    scr.clear(0);
    const y = Math.min(52, -16 + boot * 1.1);
    scr.text('RETRO', 80, Math.round(y), 3, 'center', 2);
    if (boot >= 62) scr.text('HANDHELD', 80, 76, 2, 'center');
  }
  function render() {
    if (phase === 'boot') drawBoot(); else if (phase === 'menu') drawMenu(); else drawGame();
    const pal = PALETTES[settings.palette].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    const d = img.data, buf = scr.buf;
    for (let i = 0; i < buf.length; i++) { const c = pal[buf[i]], j = i * 4; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  // Size: whole multiples of 160 × 144 where possible, so every LCD pixel is equally big
  let scale = 1;
  function resize() {
    const box = $('screen').getBoundingClientRect();
    const fit = Math.min(box.width / S.W, box.height / S.H);
    scale = fit >= 2 && Math.floor(fit) / fit > 0.85 ? Math.floor(fit) : Math.max(0.5, fit);
    const w = S.W * scale, h = S.H * scale;
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const g = $('grid');
    Object.assign(g.style, { width: w + 'px', height: h + 'px', left: (box.width - w) / 2 + 'px', top: (box.height - h) / 2 + 'px' });
    g.hidden = !settings.grid || scale < 2;
    g.style.backgroundImage = 'linear-gradient(to right,rgba(0,0,0,.09) 1px,transparent 1px),linear-gradient(to bottom,rgba(0,0,0,.09) 1px,transparent 1px)';
    g.style.backgroundSize = `${scale}px ${scale}px`;
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe($('screen')); else window.addEventListener('resize', resize);

  /* ---------- Settings in the menu ---------- */
  function renderSettings() {
    for (const b of document.querySelectorAll('#palettes button')) b.setAttribute('aria-pressed', String(b.dataset.pal === settings.palette));
    $('optGrid').checked = settings.grid;
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  function setPalette(p) { settings.palette = p; save(); renderSettings(); render(); Tools.diag.log('palette', { palette: p }); }
  for (const b of document.querySelectorAll('#palettes button')) b.addEventListener('click', () => setPalette(b.dataset.pal));
  $('optGrid').addEventListener('change', e => { settings.grid = e.target.checked; save(); resize(); });
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = {}; save(); render(); Tools.toast(t('cleared')); Tools.menu.close();
  });

  Tools.onLang(() => { announce(); render(); });
  renderSettings(); resize(); setPhase('boot');
  cv.focus({ preventScroll: true });

  Tools.diag.info(() => ({ phase, game: gameId, score: game ? game.score : null, lives: game ? game.lives : null, level: game && game.level || null,
    cursor: settings.cursor, palette: settings.palette, scale, held: Object.keys(held).filter(k => held[k]).join(',') }));

  /* ---------- WebMCP ---------- */
  const state = () => ({
    phase, game: gameId, selected_game: IDS[settings.cursor],
    score: game ? game.score : null, lives: game ? game.lives : null, level: game && game.level || null,
    result: phase === 'over' ? (newRecord ? 'new record' : 'game over') : null,
    palette: settings.palette,
    games: IDS.map(id => ({ id, name: GAMES.byId[id] && t('g_' + id), best_score: best(id) || null })),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read console state', readOnly: true,
    description: 'Reads the retro handheld console: phase (boot, menu = game list, play, paused, over), the running game (runner, bricks = brick breaker, meteors = meteor rain, cave = cave flight), its score, lives and level where the game has them, the game selected in the list, the screen palette and the best score of every game.',
    execute: state
  });
  Tools.mcp.register({
    name: 'start_game', title: 'Start a game', label: 'mcp.start',
    description: 'Starts one of the games, as if the user chose it in the game list and pressed A. A running game is abandoned. The user then plays; the agent cannot. Returns the console state.',
    inputSchema: { type: 'object', properties: {
      game: { type: 'string', enum: IDS, description: 'runner: jump over rocks; bricks: brick breaker; meteors: shoot falling meteors; cave: fly through a cave.' }
    }, required: ['game'], additionalProperties: false },
    execute: ({ game: id }) => { settings.cursor = IDS.indexOf(id); save(); startGame(id); return state(); }
  });
  Tools.mcp.register({
    name: 'set_palette', title: 'Choose the screen colour', label: 'mcp.pal',
    description: 'Sets the colour of the monochrome screen (four shades of one colour), as in the settings. Returns the console state.',
    inputSchema: { type: 'object', properties: {
      palette: { type: 'string', enum: Object.keys(PALETTES), description: 'green (classic), gray, amber or blue.' }
    }, required: ['palette'], additionalProperties: false },
    execute: ({ palette }) => { setPalette(palette); return state(); }
  });
})();
