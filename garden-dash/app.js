/* Gartenflitzer – page script: game flow, swipes, taps and keyboard, drawing, sounds, best scores, WebMCP.
   Rules without DOM: engine.js (window.GardenEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterlaufen', again: 'Nochmal', newBest: 'Neuer Bestwert!',
      over_pot: 'Topf erwischt', over_stone: 'Gestolpert', over_ivy: 'Im Efeu verheddert',
      over_pumpkin: 'Vom Kürbis überrollt', over_mower: 'Mähroboter erwischt', over_deck: 'Gegen den Steg gelaufen',
      intro: 'Weiche Blumentöpfen aus, spring über Steine, duck dich unter dem Efeu und sammle Beeren.',
      tapHint: 'Wischen: ausweichen, springen, ducken', result: 'Strecke: {m} m · Beeren: {d}',
      best: 'Bestwert ({level}): {s}', bestNone: 'Noch kein Bestwert ({level}).', bestShort: 'Best {s}',
      levelName_calm: 'Ruhig', levelName_normal: 'Mittel', levelName_wild: 'Wild',
      overSay: 'Spiel vorbei: {s} Punkte.', bumpSay: 'Das Kleeblatt hat dich geschützt.',
      got_clover: 'Kleeblatt: schützt einmal', got_puff: 'Pusteblume: flieg den Beeren nach', got_magnet: 'Magnet: zieht Beeren an',
      got_honey: 'Honig: Beeren zählen doppelt', got_snail: 'Schnecke: alles langsamer',
      choice: 'Such dir eins aus!', got_cheese: 'Käse: renn alles um!', got_hopper: 'Grashüpfer: spring in der Luft nochmal', got_bloom: 'Zauberblüte: Hindernisse werden Beeren',
      clearQ: 'Alle Bestwerte löschen?', cleared: 'Bestwerte gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      'mcp.set': 'Schwierigkeit eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Garden Dash', pause: 'Pause', newGame: 'New game', fieldL: 'Garden path',
      cvLabel: 'Garden path with the mouse – swipe or use the arrow keys to dodge, jump and duck',
      levelL: 'Difficulty', scoreLabel: 'Points', bestLabel: 'Best score', cloverL: 'Clover protects you', floatL: 'Dandelion', magnetL: 'Berry magnet',
      honeyL: 'Honey pot: berries count double', snailL: 'Snail: slower', cheeseL: 'Cheese: run everything over', hopperL: 'Grasshopper: double jump',
      calm: 'Calm', normal: 'Medium', wild: 'Wild', play: 'Play',
      settingsH: 'Settings', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)',
      vibrate: 'Vibrate when collecting and bumping', clearBest: 'Delete best scores',
      paused: 'Paused', resume: 'Run on', again: 'Play again', newBest: 'New best score!',
      over_pot: 'Hit a flowerpot', over_stone: 'Tripped', over_ivy: 'Tangled in the ivy',
      over_pumpkin: 'Rolled over by a pumpkin', over_mower: 'Hit a robot mower', over_deck: 'Ran into the deck',
      intro: 'Dodge flowerpots, jump over stones, duck under the ivy and collect berries.',
      tapHint: 'Swipe to dodge, jump and duck', result: 'Distance: {m} m · Berries: {d}',
      best: 'Best ({level}): {s}', bestNone: 'No best score yet ({level}).', bestShort: 'Best {s}',
      levelName_calm: 'calm', levelName_normal: 'medium', levelName_wild: 'wild',
      overSay: 'Game over: {s} points.', bumpSay: 'The clover protected you.',
      got_clover: 'Clover: protects you once', got_puff: 'Dandelion: fly after the berries', got_magnet: 'Magnet: pulls in berries',
      got_honey: 'Honey: berries count double', got_snail: 'Snail: everything slower',
      choice: 'Pick one!', got_cheese: 'Cheese: run everything over!', got_hopper: 'Grasshopper: jump again in the air', got_bloom: 'Blossom: obstacles turn into berries',
      clearQ: 'Delete all best scores?', cleared: 'Best scores deleted', newQ: 'Abandon the running game and start again?',
      'mcp.set': 'difficulty set', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.GardenEngine;

  /* ---------- Stored settings and best scores (per difficulty) ---------- */
  const LS = 'garden-dash.settings.v1';
  const LEVELS = Object.keys(E.LEVELS);
  const settings = Object.assign({ level: 'normal', sound: true, fullscreen: true, vibrate: true, best: {} }, Tools.load(LS, {}));
  if (!LEVELS.includes(settings.level)) settings.level = 'normal';
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  const save = () => Tools.save(LS, settings);
  const best = l => Math.max(0, Math.floor(settings.best[l]) || 0);

  /* ---------- Game state ---------- */
  let game = E.createGame({ level: settings.level }), phase = 'idle', newRecord = false, overAt = 0;
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pts = n => Tools.fmt(n, 0);
  const say = s => { $('status').textContent = s; };

  function newGame() {
    game = E.createGame({ level: settings.level });
    newRecord = false; sparks = []; hold = 0; hint = 4; note = 'tapHint'; lift = 0; grow = 0;
    setPhase('play');
    Tools.diag.log('new game', { level: game.level });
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
    const s = E.score(game);
    newRecord = s > best(game.level);
    if (newRecord) { settings.best[game.level] = s; save(); }
    overAt = performance.now();
    Tools.diag.log('game over', { score: s, berries: game.berries, reason: game.over });
    say(t('overSay', { s: pts(s) }));
    setPhase('over');
    beep(196, 0.12, 0.14); beep(131, 0.3, 0.12, 0.09);
    buzz([80, 60, 160]);
  }

  /* ---------- Panel and score bar ---------- */
  function text(id, s) { const el = $(id); if (el.textContent !== s) el.textContent = s; }
  function renderHud() {
    const show = phase !== 'idle', b = best(game.level), s = E.score(game);
    text('hudScore', show ? pts(s) : '');
    text('hudBest', show && b ? t('bestShort', { s: pts(Math.max(b, s)) }) : '');
    $('pwClover').hidden = !show || !game.clover;
    for (const [id, left, all] of [['pwFloat', game.float, E.FLOAT_T], ['pwMagnet', game.magnet, E.MAGNET_T], ['pwHoney', game.honey, E.HONEY_T], ['pwSnail', game.snail, E.SNAIL_T],
      ['pwCheese', game.cheese, E.CHEESE_T], ['pwHopper', game.hopper, E.HOPPER_T]]) {
      $(id).hidden = !show || left <= 0;
      $(id).lastElementChild.style.width = Math.round(left / all * 100) + '%';
    }
    text('tapHint', t(note));
    $('btnPause').hidden = phase !== 'play';
    $('tapHint').hidden = phase !== 'play' || hint <= 0;
  }
  function renderPanel() {
    const show = phase !== 'play', over = phase === 'over', paused = phase === 'paused', idle = phase === 'idle';
    $('panel').hidden = !show;
    if (!show) return;
    text('panelTitle', over ? (newRecord ? t('newBest') : t('over_' + game.over)) : paused ? t('paused') : t('title'));
    $('panel').toggleAttribute('data-idle', idle);
    $('panelScore').hidden = idle;
    text('panelScore', pts(E.score(game)));
    text('panelText', idle ? t('intro') : t('result', { m: pts(E.metres(game)), d: pts(game.berries) }));
    $('levels').hidden = paused;
    for (const b of document.querySelectorAll('#levels button')) b.setAttribute('aria-pressed', String(b.dataset.level === settings.level));
    const l = paused ? game.level : settings.level, b = best(l), level = t('levelName_' + l);
    text('best', b ? t('best', { level, s: pts(b) }) : t('bestNone', { level }));
    text('startLabel', paused ? t('resume') : over ? t('again') : t('play'));
  }
  function renderSettings() {
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  function setLevel(l) {
    settings.level = l; save();
    if (phase === 'idle') { game = E.createGame({ level: l }); draw(); }
    renderPanel();
  }
  for (const b of document.querySelectorAll('#levels button')) b.addEventListener('click', () => setLevel(b.dataset.level));
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });

  function start() {
    const fs = Tools.fullscreen;
    unlockAudio();
    if (settings.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
    if (phase === 'paused') { hold = 1; setPhase('play'); Tools.diag.log('resumed'); } else newGame();
    cv.focus({ preventScroll: true });
  }
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  $('btnStart').addEventListener('click', start);
  $('btnPause').addEventListener('click', pause);
  $('btnNew').addEventListener('click', async () => {
    if (phase === 'paused' && E.score(game) > 0 && !await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    game = E.createGame({ level: settings.level });
    setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = {}; save(); renderPanel(); renderHud(); Tools.toast(t('cleared')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Moves: swipes, taps (single-touch alternative) and keys ---------- */
  function act(what) {
    if (phase !== 'play' || hold > 0) return;
    unlockAudio();
    if (what === 'left' || what === 'right') { if (E.move(game, what === 'left' ? -1 : 1)) beep(330, 0.04, 0.03); }
    else if (what === 'jump') { if (E.jump(game)) { const up = game.twice ? 1.5 : 1; beep(392 * up, 0.07, 0.05); beep(587 * up, 0.08, 0.04, 0.05); if (game.twice) burst('#7cc44a', 6); } }
    else if (E.duck(game)) beep(220, 0.08, 0.05);
    if (note === 'tapHint' && hint > 1.2) hint = 1.2;
  }
  const SWIPE = 24;                     // px; a swipe counts while the finger is still moving, one per direction change
  let touch = null;
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play' || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, done: '' };
    try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
  });
  cv.addEventListener('pointermove', e => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    const what = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'duck');
    touch.x = e.clientX; touch.y = e.clientY;
    if (what !== touch.done) { touch.done = what; act(what); }
  });
  cv.addEventListener('pointerup', e => {
    if (!touch || e.pointerId !== touch.id) return;
    if (!touch.done) {
      const r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      act(fx < 0.3 ? 'left' : fx > 0.7 ? 'right' : fy < 0.55 ? 'jump' : 'duck');
    }
    touch = null;
  });
  cv.addEventListener('pointercancel', () => { touch = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', ArrowDown: 'duck', s: 'duck' };
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog,button,a,summary')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (phase === 'play') {
      if (key === 'p' || key === 'Escape') { e.preventDefault(); pause(); }
      else if (KEYS[key]) { e.preventDefault(); if (!e.repeat) act(KEYS[key]); }
    } else if (phase === 'over' && document.activeElement === cv && (key === ' ' || key === 'Enter') && !e.repeat && performance.now() - overAt > 600) {
      e.preventDefault(); start();     // not at once: the last hectic jump must not start a new game
    }
  });

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, clock = 0, sparks = [], hold = 0;   // hold: seconds until the mouse runs on after a pause
  let hint = 0, note = 'tapHint', lift = 0, grow = 0;  // text over the picture and its seconds; camera height gained in flight; cheese size 0–1
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (hold > 0) hold = Math.max(0, hold - dt);
    else {
      clock += dt; hint = Math.max(0, hint - dt);
      lift += ((game.float > 0 ? 2.4 : game.floor * 0.8) - lift) * Math.min(1, dt * 4);
      grow += ((game.cheese > 0 ? 1 : 0) - grow) * Math.min(1, dt * 8);
      for (const s of sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; }
      sparks = sparks.filter(s => s.life > 0);
      for (const ev of E.step(game, dt)) {
        if (ev === 'choice') { note = 'choice'; hint = 2.5; say(t(note)); beep(659, 0.1, 0.05); beep(880, 0.14, 0.05, 0.1); }
        if (GOT.includes(ev)) { note = 'got_' + ev; hint = 2; say(t(note)); }
        if (ev === 'berry') { const k = game.berries % 5; beep(660 + k * 70, 0.06, 0.05); burst('#c8325a', 4); }
        else if (ev === 'clover') { beep(523, 0.08, 0.07); beep(784, 0.14, 0.07, 0.08); buzz(30); burst('#4fae3a', 8); }
        else if (ev === 'puff') { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.1, 0.06, i * 0.06)); buzz(30); burst('#ffffff', 10); }
        else if (ev === 'magnet') { beep(330, 0.1, 0.07); beep(494, 0.16, 0.07, 0.09); buzz(30); burst('#d8433b', 8); }
        else if (ev === 'honey') { beep(587, 0.08, 0.07); beep(880, 0.14, 0.06, 0.08); buzz(30); burst('#f0a92a', 8); }
        else if (ev === 'snail') { beep(494, 0.12, 0.07); beep(330, 0.2, 0.07, 0.12); buzz(30); burst('#b98a5a', 8); }
        else if (ev === 'cheese') { [392, 494, 587].forEach((f, i) => beep(f, 0.12, 0.08, i * 0.07)); buzz([40, 40, 40]); burst('#f6c945', 10); }
        else if (ev === 'hopper') { beep(784, 0.06, 0.06); beep(1175, 0.08, 0.06, 0.08); buzz(30); burst('#7cc44a', 8); }
        else if (ev === 'bloom') { [659, 784, 988, 1319].forEach((f, i) => beep(f, 0.12, 0.05, i * 0.07)); buzz(30); burst('#e88bd0', 12); }
        else if (ev === 'smash') { beep(165, 0.1, 0.12); beep(110, 0.12, 0.1, 0.04); buzz(40); burst('#c5562b', 10); }
        else if (ev === 'bump') { beep(247, 0.1, 0.1); beep(370, 0.14, 0.08, 0.1); buzz([60, 40, 60]); burst('#4fae3a', 10); say(t('bumpSay')); }
        else if (ev === 'over') { gameOver(); return; }
      }
    }
    renderHud(); draw();
    raf = requestAnimationFrame(frame);
  }
  const GOT = ['clover', 'puff', 'magnet', 'honey', 'snail', 'cheese', 'hopper', 'bloom'];
  // Sparks live in lane/height units beside the mouse
  function burst(color, n) {
    if (calm.matches) return;
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; sparks.push({ x: game.x, y: game.y + 0.6, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.8 + 0.6, life: 0.4, color }); }
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing: flat shapes, only their size and place follow the distance ----------
     World: x in lanes, y in metres above the path, z in metres in front of the mouse. */
  const CAM = 4.2, LANE = 1.15, FAR = 62, HORIZON = 0.3, FEET = 0.82;
  let geo = { w: 1, h: 1, f: 1, cam: 3.4, dpr: 1 };
  // Morning, noon, evening, night: every 400 m the light turns to the next one
  const SKIES = [
    { top: [120, 190, 235], low: [225, 242, 250], hill: [122, 170, 120], shade: [20, 40, 60, 0] },
    { top: [84, 160, 225], low: [200, 232, 250], hill: [104, 158, 96], shade: [20, 40, 60, 0] },
    { top: [110, 84, 150], low: [255, 186, 120], hill: [112, 104, 96], shade: [90, 30, 60, 0.14] },
    { top: [16, 24, 62], low: [62, 74, 130], hill: [36, 54, 72], shade: [10, 16, 60, 0.34] },
  ];
  let sky = SKIES[0];
  function mixSky(d) {
    const p = d / 400, i = Math.floor(p), k = Math.max(0, (p - i - 0.7) / 0.3), a = SKIES[i % 4], b = SKIES[(i + 1) % 4];
    const mix = n => a[n].map((v, j) => v + (b[n][j] - v) * k);
    sky = { top: mix('top'), low: mix('low'), hill: mix('hill'), shade: mix('shade') };
  }
  const rgb = c => `rgb(${c.map(Math.round).join(',')})`;
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, r.width), h = Math.max(1, r.height);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    // Three lanes always fit the width; on tall screens the camera looks from higher up
    const drop = (FEET - HORIZON) * h, unit = Math.min(drop / 2.9, w / (3.3 * LANE));
    geo = { w, h, f: unit * CAM, cam: drop / unit, dpr };
    draw();
  }
  const at = (x, y, z) => {
    const s = geo.f / (z + CAM);
    return { s, x: geo.w / 2 + (x - game.x * 0.45) * LANE * s, y: geo.h * HORIZON + (geo.cam + lift - y) * s };
  };
  // Shapes are drawn in metres around a point on the path, y up is negative
  function place(x, y, z, fn) {
    const p = at(x, y, z);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); fn(); ctx.restore();
  }
  const fill = c => { ctx.fillStyle = c; ctx.fill(); };
  const oval = (x, y, rx, ry, c, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 2 * Math.PI); fill(c); };
  const poly = (c, ...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); fill(c); };
  const shadow = r => oval(0, 0, r, r * 0.22, 'rgba(30,25,15,.28)');
  // A strip of ground across the path between two distances
  function strip(x0, x1, z0, z1, c) {
    const a = at(x0, 0, z0), b = at(x1, 0, z0), e = at(x1, 0, z1), d = at(x0, 0, z1);
    poly(c, a.x, a.y, b.x, b.y, e.x, e.y, d.x, d.y);
  }

  const SHAPES = {
    pot() {
      shadow(0.6);
      oval(-0.24, -1.72, 0.2, 0.42, '#3f8a34', -0.4); oval(0.24, -1.72, 0.2, 0.42, '#3f8a34', 0.4);
      for (const [x, y] of [[-0.26, -2], [0.26, -2], [0, -2.18]]) { oval(x, y, 0.2, 0.2, '#f4c430'); oval(x, y, 0.08, 0.08, '#8a4b12'); }
      poly('#c5562b', -0.44, -1.2, 0.44, -1.2, 0.32, 0, -0.32, 0);
      poly('#a94420', 0.12, -1.2, 0.44, -1.2, 0.32, 0, 0.1, 0);
      poly('#de6f3f', -0.52, -1.42, 0.52, -1.42, 0.5, -1.12, -0.5, -1.12);
    },
    stone() {
      shadow(0.58);
      oval(-0.24, -0.2, 0.3, 0.24, '#7d828c'); oval(0.25, -0.18, 0.28, 0.21, '#8d929c'); oval(0, -0.3, 0.32, 0.27, '#a4a9b3');
      oval(-0.08, -0.4, 0.14, 0.07, '#c9cdd5');
    },
    ivy() {
      poly('#6b4a2a', -0.56, -2.2, -0.49, -2.2, -0.49, 0, -0.56, 0); poly('#6b4a2a', 0.49, -2.2, 0.56, -2.2, 0.56, 0, 0.49, 0);
      poly('#1f5a2a', -0.58, -2.3, 0.58, -2.3, 0.58, -1.25, 0.38, -0.95, 0.19, -1.2, 0, -0.9, -0.19, -1.2, -0.38, -0.95, -0.58, -1.25);
      for (let i = 0; i < 9; i++) oval(-0.46 + (i % 5) * 0.23, -2.05 + (i % 3) * 0.33, 0.13, 0.1, i % 2 ? '#37853f' : '#2b6f35', i);
      for (const [x, y] of [[-0.35, -1.75], [0.1, -1.4], [0.38, -1.95]]) oval(x, y, 0.075, 0.075, '#f3a6c8');
    },
    // The two rolling things turn with the distance still to go
    pumpkin(o) {
      shadow(0.62);
      const turn = calm.matches ? 0 : o.z * 1.6;
      oval(0, -0.68, 0.64, 0.66, '#d9691e');
      for (let i = 0; i < 5; i++) {                    // ribs moving down over the front
        const a = ((turn + i * Math.PI / 5) % Math.PI + Math.PI) % Math.PI, y = -0.68 - Math.cos(a) * 0.62;
        ctx.beginPath(); ctx.ellipse(0, y, 0.62 * Math.sin(a), 0.07, 0, 0, Math.PI); ctx.strokeStyle = '#a84a10'; ctx.lineWidth = 0.05; ctx.stroke();
      }
      oval(-0.22, -0.95, 0.16, 0.1, '#f39a4e', -0.5);
    },
    mower(o) {
      shadow(0.62);
      ctx.fillStyle = '#22262c'; ctx.fillRect(-0.58, -0.3, 0.16, 0.3); ctx.fillRect(0.42, -0.3, 0.16, 0.3);
      poly('#d8dde3', -0.5, -0.14, -0.46, -0.44, -0.3, -0.58, 0.3, -0.58, 0.46, -0.44, 0.5, -0.14);
      poly('#2d6cb5', -0.36, -0.5, -0.28, -0.6, 0.28, -0.6, 0.36, -0.5);
      ctx.fillStyle = '#22262c'; ctx.fillRect(-0.34, -0.36, 0.68, 0.14);
      const on = calm.matches || Math.sin(o.z * 2) > -0.3 ? '#ffe45c' : '#8a7a30';
      oval(-0.22, -0.29, 0.06, 0.05, on); oval(0.22, -0.29, 0.06, 0.05, on);
    },
    berry() {
      oval(0, 0, 0.2, 0.2, '#c8325a'); oval(-0.06, -0.06, 0.06, 0.05, '#ff9db5');
      poly('#3f8a34', -0.13, -0.24, 0, -0.14, 0.13, -0.24, 0.05, -0.1, -0.05, -0.1);
    },
    clover() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      poly('#2f7d2b', -0.03, 0, 0.03, 0, 0.1, 0.36, 0.03, 0.36);
      for (const [x, y] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.13], [0.14, 0.13]]) oval(x, y, 0.15, 0.15, '#4fae3a');
    },
    puff() {
      oval(0, 0, 0.44, 0.44, 'rgba(70,120,190,.55)');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.035; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 0.32, Math.sin(a) * 0.32); }
      ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; oval(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.06, 0.06, '#ffffff'); }
      oval(0, 0, 0.08, 0.08, '#8a6a3a');
    },
    magnet() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      ctx.lineWidth = 0.15; ctx.lineCap = 'butt'; ctx.strokeStyle = '#d8433b';
      ctx.beginPath(); ctx.moveTo(-0.19, -0.12); ctx.lineTo(-0.19, 0.04); ctx.arc(0, 0.04, 0.19, Math.PI, 0, true); ctx.lineTo(0.19, -0.12); ctx.stroke();
      ctx.fillStyle = '#5b6470'; ctx.fillRect(-0.265, -0.26, 0.15, 0.14); ctx.fillRect(0.115, -0.26, 0.15, 0.14);
    },
    honey() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      oval(0, 0.06, 0.27, 0.24, '#f0a92a'); poly('#8a4b12', -0.2, -0.24, 0.2, -0.24, 0.2, -0.14, -0.2, -0.14);
      oval(-0.1, -0.08, 0.06, 0.12, '#ffd772');
    },
    snail() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      oval(0, 0.2, 0.31, 0.08, '#d9b27a'); oval(0.25, 0.04, 0.07, 0.17, '#d9b27a');
      oval(-0.05, -0.02, 0.22, 0.22, '#b5673a'); oval(-0.05, 0, 0.13, 0.13, '#e0a070'); oval(-0.05, 0.02, 0.06, 0.06, '#b5673a');
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.23, -0.1); ctx.lineTo(0.19, -0.25); ctx.moveTo(0.28, -0.1); ctx.lineTo(0.33, -0.24); ctx.stroke();
    },
    cheese() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      poly('#ffdf7a', -0.3, -0.02, 0.2, -0.26, 0.3, -0.02); poly('#f0b52e', -0.3, -0.02, 0.3, -0.02, 0.3, 0.24, -0.3, 0.24);
      oval(-0.14, 0.12, 0.06, 0.06, '#c98a14'); oval(0.12, 0.08, 0.075, 0.07, '#c98a14'); oval(0.1, -0.12, 0.05, 0.03, '#d9a02a');
    },
    hopper() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      ctx.strokeStyle = '#3f7d22'; ctx.lineWidth = 0.05; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-0.02, 0.08); ctx.lineTo(-0.2, -0.24); ctx.lineTo(-0.3, 0.24); ctx.moveTo(0.1, 0.1); ctx.lineTo(0.12, 0.24);
      ctx.moveTo(0.24, -0.06); ctx.quadraticCurveTo(0.26, -0.24, 0.12, -0.3); ctx.stroke();
      oval(-0.03, 0.06, 0.27, 0.09, '#6fb83c', -0.15); oval(0.23, 0, 0.1, 0.11, '#7cc44a'); oval(0.26, -0.02, 0.03, 0.03, '#1c2a10');
    },
    bloom() {
      oval(0, 0, 0.44, 0.44, 'rgba(255,255,255,.75)');
      for (let i = 0; i < 6; i++) oval(Math.cos(i * 1.047) * 0.2, Math.sin(i * 1.047) * 0.2, 0.13, 0.13, i % 2 ? '#e88bd0' : '#b06be0');
      oval(0, 0, 0.12, 0.12, '#ffe45c');
    },
    // Beside the path: seen from a mouse, the flowers are as tall as trees
    side0() { for (let i = -2; i < 3; i++) poly(i % 2 ? '#4d9438' : '#3d7f2e', i * 0.22 - 0.1, 0, i * 0.22 + 0.1, 0, i * 0.4, -1.5 - (i & 1) * 0.6); },
    side1() { poly('#3d7f2e', -0.06, 0, 0.06, 0, 0.04, -2.8, -0.04, -2.8); oval(0.3, -1.2, 0.34, 0.12, '#4d9438', -0.5); for (let i = 0; i < 6; i++) oval(Math.cos(i * 1.047) * 0.36, -2.8 + Math.sin(i * 1.047) * 0.36, 0.25, 0.25, '#f4f0ff'); oval(0, -2.8, 0.24, 0.24, '#f4c430'); },
    side2() { poly('#f0e6d2', -0.18, 0, 0.18, 0, 0.13, -0.9, -0.13, -0.9); ctx.beginPath(); ctx.ellipse(0, -0.85, 0.68, 0.62, 0, Math.PI, 0); fill('#b5472f'); oval(-0.28, -1.12, 0.1, 0.08, '#f7e9da'); oval(0.2, -1.22, 0.12, 0.09, '#f7e9da'); },
    side3() { poly('#3d7f2e', -0.05, 0, 0.05, 0, 0.04, -2.1, -0.04, -2.1); oval(-0.26, -0.9, 0.32, 0.11, '#4d9438', 0.5); poly('#7a5bd0', -0.36, -2.6, -0.18, -2.35, 0, -2.75, 0.18, -2.35, 0.36, -2.6, 0.28, -1.95, 0, -1.8, -0.28, -1.95); },
  };

  // A piece of a deck or its ramp between two distances: side, front board and planks on top
  function plank(o) {
    const cam = game.x * 0.45, l = o.x - 0.48, r = o.x + 0.48, q = (x, y, z) => { const p = at(x, y, z); return [p.x, p.y]; };
    const face = l > cam ? l : r < cam ? r : null;
    if (face !== null) poly('#8a5f35', ...q(face, 0, o.z0), ...q(face, o.h0, o.z0), ...q(face, o.h1, o.z), ...q(face, 0, o.z));
    if (o.front) {
      poly('#a87542', ...q(l, 0, o.z0), ...q(r, 0, o.z0), ...q(r, o.h0, o.z0), ...q(l, o.h0, o.z0));
      for (const k of [1 / 3, 2 / 3]) poly('#7a522c', ...q(l, o.h0 * k, o.z0), ...q(r, o.h0 * k, o.z0), ...q(r, o.h0 * k + 0.04, o.z0), ...q(l, o.h0 * k + 0.04, o.z0));
    }
    poly(o.ramp ? '#f0c078' : o.odd ? '#cf9a5c' : '#d8a668', ...q(l, o.h0, o.z0), ...q(r, o.h0, o.z0), ...q(r, o.h1, o.z), ...q(l, o.h1, o.z));
    if (o.ramp) for (const k of [0.3, 0.7]) {          // arrow-like cleats: this way up
      const z = o.z0 + (o.z - o.z0) * k, h = o.h0 + (o.h1 - o.h0) * k, zb = z - 0.25, hb = Math.max(0, h - 0.11);
      poly('#a87542', ...q(l + 0.1, hb, zb), ...q(o.x, h, z), ...q(r - 0.1, hb, zb), ...q(r - 0.1, h - 0.06, zb + 0.12), ...q(o.x, h + 0.05, z + 0.12), ...q(l + 0.1, h - 0.06, zb + 0.12));
    }
  }
  // Cut into pieces by distance, so that things beside and on top are covered correctly
  function deckPieces(o, d, near, list) {
    const cut = [];
    if (o.ramp) cut.push(o.z - o.ramp, o.z - o.ramp / 2);
    for (let z = o.z; z < o.z + o.len; z += 1.5) cut.push(z);
    cut.push(o.z + o.len);
    const h = z => E.DECK_H * (o.ramp ? Math.max(0, Math.min(1, (z - o.z + o.ramp) / o.ramp)) : 1);
    for (let i = 0; i < cut.length - 1; i++) {
      const a = Math.max(cut[i], d + near), b = Math.min(cut[i + 1], d + FAR);
      if (b > a) list.push({ type: 'deck', x: o.lane, y: 0, z: b - d, z0: a - d, h0: h(a), h1: h(b), ramp: b <= o.z, odd: i % 2, front: !o.ramp && a === o.z });
    }
  }

  function draw() {
    const { w, h } = geo, hy = h * HORIZON, d = game.d;
    mixSky(d);
    ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, hy);
    grad.addColorStop(0, rgb(sky.top)); grad.addColorStop(1, rgb(sky.low));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, hy + 1);
    const day = (d / 400) % 4, sun = hy * (0.25 + 0.16 * (day % 3));
    oval(w * 0.78, sun, h * 0.035, h * 0.035, day > 2.85 ? '#eef0ff' : '#fff2b8');
    // Hedges on the horizon
    for (let i = -1; i < 9; i++) oval(((i + 0.5) / 7) * w - game.x * 5, hy + 3, w / 11, h * (0.035 + 0.02 * ((i * 5 + 5) % 3)), rgb(sky.hill));
    ctx.fillStyle = '#6fae4c'; ctx.fillRect(0, hy, w, h - hy);
    // Mown stripes and the path with its slabs, moving towards the viewer
    const near = -CAM + 0.9, band = 4;
    for (let i = Math.floor((d + near) / band); i * band < d + FAR; i++) {
      const z0 = Math.max(near, i * band - d), z1 = Math.min(FAR, (i + 1) * band - d);
      if (z1 <= z0) continue;
      if (i % 2) strip(-40, 40, z0, z1, '#66a545');
      strip(-1.68, 1.68, z0, z1, '#b89a68');
      strip(-1.6, 1.6, z0, z1, i % 2 ? '#e2c994' : '#dabf88');
    }
    for (const x of [-0.5, 0.5]) strip(x - 0.02, x + 0.02, near, FAR, '#c4a66f');
    // Everything standing, from far to near; the mouse in between
    const list = game.items.filter(o => o.type !== 'deck' && o.z - d < FAR && o.z - d > near).map(o => ({ z: o.z - d, x: o.lane, y: o.y || 0, type: o.type }));
    for (let i = Math.ceil((d + near) / 3); i * 3 < d + FAR; i++) for (const side of [-1, 1]) {
      const n = Math.abs(Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
      list.push({ z: i * 3 - d, x: side * (2.35 + n * 1.8), y: 0, type: 'side' + Math.floor(n * 997) % 4 });
    }
    for (const o of game.items) if (o.type === 'deck') deckPieces(o, d, near, list);
    list.push({ z: 0, type: 'mouse' });
    list.sort((a, b) => b.z - a.z);
    for (const o of list) {
      if (o.type === 'mouse') { mouse(); continue; }
      if (o.type === 'deck') { ctx.globalAlpha = Math.min(1, (FAR - o.z0) / 10); plank(o); continue; }
      const loose = o.type === 'berry' || GOT.includes(o.type);
      ctx.globalAlpha = Math.min(1, (FAR - o.z) / 10) * (o.z < -0.45 && Math.abs(o.x) < 2 ? Math.max(0, 0.5 + (o.z + 0.45) * 0.7) : 1);   // passed: out of sight quickly
      if (loose && o.y < 1) place(o.x, 0, o.z, () => shadow(0.16));
      place(o.x, o.y + (loose && !calm.matches ? Math.sin(clock * 5 + o.x) * 0.05 : 0), o.z, () => SHAPES[o.type](o));
    }
    ctx.globalAlpha = 1;
    for (const s of sparks) { const p = at(s.x, s.y, 0); ctx.globalAlpha = Math.min(1, s.life * 3); oval(p.x, p.y, 0.09 * p.s, 0.09 * p.s, s.color); }
    ctx.globalAlpha = 1;
    if (sky.shade[3] > 0.01) { ctx.fillStyle = `rgba(${sky.shade.slice(0, 3).map(Math.round).join(',')},${sky.shade[3].toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
  }
  // The mouse from behind: round body, big ears, scarf, swinging tail
  function mouse() {
    const run = phase === 'play' && !calm.matches ? Math.sin(clock * 22) : 0, down = game.duck > 0 && !game.air, air = game.air;
    place(game.x, game.floor, 0, () => { ctx.scale(1 - Math.min(0.5, (game.y - game.floor) * 0.15), 1); shadow(0.46); });
    if (game.safe > 0 && game.float <= 0 && Math.sin(clock * 30) > 0.2) ctx.globalAlpha = 0.45;      // cannot be hit just now
    place(game.x, game.y + (air ? 0 : Math.abs(run) * 0.05), 0, () => {
      ctx.rotate((game.lane - game.x) * 0.22);
      ctx.scale(1 + grow * 0.35, 1 + grow * 0.35);
      if (down) ctx.scale(1.2, 0.58);
      if (game.float > 0) {                                                                          // riding on the dandelion, so the way ahead stays free
        ctx.save(); ctx.translate(0, 0.3); ctx.scale(1.6, 1.3); SHAPES.puff(); ctx.restore();
      }
      const feet = game.hopper > 0 ? '#5fae34' : '#e79aa2';                                          // grasshopper: green feet
      const step = air ? 0.05 : run * 0.1;
      oval(-0.2, -0.06 - Math.max(0, step), 0.13, 0.08, feet); oval(0.2, -0.06 - Math.max(0, -step), 0.13, 0.08, feet);
      oval(-0.27, -1.22, 0.24, 0.24, '#6d5a4e'); oval(0.27, -1.22, 0.24, 0.24, '#6d5a4e');
      oval(-0.27, -1.21, 0.15, 0.15, '#e9b3b0'); oval(0.27, -1.21, 0.15, 0.15, '#e9b3b0');
      oval(0, -0.46, 0.38, 0.42, '#86705f'); oval(0, -0.98, 0.3, 0.27, '#927b69');
      if (game.clover) {                                                                             // protection, worn between the ears
        poly('#2f7d2b', -0.03, -1.42, 0.03, -1.42, 0.03, -1.2, -0.03, -1.2);
        for (const [x, y] of [[-0.12, -1.62], [0.12, -1.62], [-0.12, -1.4], [0.12, -1.4]]) { oval(x, y, 0.145, 0.145, '#2f7d2b'); oval(x, y, 0.115, 0.115, '#63c94c'); }
      }
      oval(0, -0.76, 0.3, 0.1, '#2f6fc4'); poly('#2f6fc4', 0.12, -0.78, 0.42 + run * 0.05, -0.6, 0.34, -0.42, 0.1, -0.68);
      ctx.strokeStyle = '#e79aa2'; ctx.lineWidth = 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -0.22); ctx.quadraticCurveTo(-0.35 - run * 0.15, 0, -0.2 + run * 0.25, 0.22); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.onLang(() => { renderPanel(); renderHud(); });
  renderSettings(); renderPanel(); renderHud(); resize();

  Tools.diag.info(() => ({ phase, level: game.level, score: E.score(game), berries: game.berries, metres: +game.d.toFixed(1),
    lane: game.lane, y: +game.y.toFixed(2), ducked: game.duck > 0, clover: game.clover, float: +game.float.toFixed(1), magnet: +game.magnet.toFixed(1), honey: +game.honey.toFixed(1), snail: +game.snail.toFixed(1), cheese: +game.cheese.toFixed(1), hopper: +game.hopper.toFixed(1), over: game.over }));

  /* ---------- WebMCP ---------- */
  const state = () => {
    const idle = phase === 'idle';
    return {
      phase, score: idle ? null : E.score(game), metres: idle ? null : E.metres(game), berries: idle ? null : game.berries,
      clover: idle ? null : game.clover, active: idle ? [] : [['dandelion', game.float], ['magnet', game.magnet], ['honey', game.honey], ['snail', game.snail], ['cheese', game.cheese], ['grasshopper', game.hopper]].filter(p => p[1] > 0).map(p => p[0]), level: idle ? settings.level : game.level,
      result: phase === 'over' ? game.over : null, next_level: settings.level,
      best_scores: LEVELS.map(l => ({ level: l, score: best(l) || null })),
    };
  };
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the running game: phase (idle, play, paused, over), points (1 per metre, 5 per berry, 10 with honey), metres, berries, whether a clover absorbs the next collision, the active finds (dandelion: flying, magnet: pulls in berries, honey: berries count double, snail: slower, cheese: runs obstacles over for 10 points each, grasshopper: double jump), difficulty (calm, normal, wild), what ended a finished game (pot, stone, ivy, pumpkin, mower, deck), the difficulty of the next game and the best score per difficulty.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_level', title: 'Set the difficulty', label: 'mcp.set',
    description: 'Sets the difficulty for the next game, as on the start card. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      level: { type: 'string', enum: LEVELS, description: 'calm: slow with more room between obstacles; normal; wild: fast and dense.' }
    }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => { setLevel(level); return state(); }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the chosen difficulty, as if the user pressed Play. A running game is abandoned. The mouse starts running at once; the user steers, the agent cannot. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
