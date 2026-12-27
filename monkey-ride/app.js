/* Affentour – page script: level choice, controls, game loop and camera, sounds, progress, WebMCP.
   Rules: engine.js, levels: levels.js, picture: draw.js. See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      intro: 'Laufe, springe und reite bis zur Bananenfahne. In jedem Level sind drei goldene Bananen versteckt.', play: 'Spielen', resume: 'Weiterspielen', paused: 'Pause',
      won: 'Geschafft!', allDone: 'Alle Level geschafft!', lost: 'Aua!', lostText: 'Alle Herzen sind weg. Du kannst von hier weitermachen – nur die gesammelten Bananen sind dann futsch.',
      next: 'Nächstes Level', again: 'Nochmal', goOn: 'Hier weitermachen', level: 'Level {n}', rides: 'Mit dabei: {r}', result: '{b} Bananen in {t}', bestLine: 'Meiste Bananen: {b} · Bestzeit: {t}',
      lvlL: 'Level {n}, {s}', lvlOpen: 'noch nicht geschafft', lvlLocked: 'noch gesperrt', goldL: '{n} von 3 goldenen Bananen', heartsL: '{n} Herzen', bananasL: '{n} Bananen',
      ride_boar: 'Wildschwein', ride_fish: 'Fisch', ride_cart: 'Lore', ride_bird: 'Tukan', ride_rocket: 'Rakete',
      tip_run: 'Halte den Sprungknopf für hohe Sprünge', tip_boar: 'Das Wildschwein rennt Kisten einfach um', tip_fish: 'Springen halten: auftauchen. Loslassen: sinken', tip_cart: 'Die Lore rollt von selbst – spring über Lücken', tip_bird: 'Immer wieder springen: flattern. Halten: gleiten', tip_rocket: 'Springen halten: steigen. Loslassen: sinken',
      newQ: 'Das laufende Level verlassen?', clearQ: 'Geschaffte Level, goldene Bananen und Bestzeiten löschen?', sayHurt: 'Autsch, noch {n} Herzen.', sayGold: 'Goldene Banane, {n} von 3.',
      'mcp.start': 'Level gestartet', 'mcp.set': 'Schwierigkeit eingestellt'
    },
    en: {
      title: 'Monkey Tour', pause: 'Pause', toLevels: 'Choose level', fieldL: 'Level', cvLabel: 'Level with the monkey – arrow keys to walk, space bar to jump', padL: 'Controls', left: 'Left', right: 'Right', jump: 'Jump',
      diffL: 'Difficulty', easy: 'Easy', normal: 'Normal', easyT: '5 hearts', normalT: '3 hearts', levels: 'Levels', settingsH: 'Settings', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate', clearBest: 'Delete progress',
      intro: 'Run, jump and ride to the banana flag. Three golden bananas are hidden in every level.', play: 'Play', resume: 'Resume', paused: 'Paused',
      won: 'Done!', allDone: 'All levels done!', lost: 'Ouch!', lostText: 'All hearts are gone. You can go on from here – only the bananas you collected are lost.',
      next: 'Next level', again: 'Play again', goOn: 'Go on from here', level: 'Level {n}', rides: 'With: {r}', result: '{b} bananas in {t}', bestLine: 'Most bananas: {b} · best time: {t}',
      lvlL: 'Level {n}, {s}', lvlOpen: 'not done yet', lvlLocked: 'still locked', goldL: '{n} of 3 golden bananas', heartsL: '{n} hearts', bananasL: '{n} bananas',
      ride_boar: 'wild boar', ride_fish: 'fish', ride_cart: 'mine cart', ride_bird: 'toucan', ride_rocket: 'rocket',
      tip_run: 'Hold the jump button for high jumps', tip_boar: 'The boar simply knocks crates over', tip_fish: 'Hold jump to rise, let go to sink', tip_cart: 'The cart rolls by itself – jump over the gaps', tip_bird: 'Jump again and again to flap, hold to glide', tip_rocket: 'Hold jump to climb, let go to sink',
      newQ: 'Leave the running level?', clearQ: 'Delete finished levels, golden bananas and best times?', sayHurt: 'Ouch, {n} hearts left.', sayGold: 'Golden banana, {n} of 3.',
      'mcp.start': 'level started', 'mcp.set': 'difficulty set'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.MonkeyEngine, L = window.MonkeyLevels, D = window.MonkeyDraw;
  const num = n => Tools.fmt(n, 0), time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /* ---------- Stored: settings, per level { done, gold: [part of 3], bananas, time } ---------- */
  const LS = 'monkey-ride.state.v1', DIFFS = ['easy', 'normal'];
  const state = Object.assign({ level: 0, difficulty: 'easy', levels: [], sound: true, fullscreen: true, vibrate: true }, Tools.load(LS, {}));
  if (!DIFFS.includes(state.difficulty)) state.difficulty = 'easy';
  state.levels = Array.from({ length: L.count }, (_, i) => {
    const r = (Array.isArray(state.levels) && state.levels[i]) || {};
    return { done: r.done === true, gold: [0, 1, 2].map(k => !!(Array.isArray(r.gold) && r.gold[k])), bananas: Math.max(0, Math.floor(r.bananas) || 0), time: r.time > 0 ? +r.time : null };
  });
  const save = () => { if (!Tools.save(LS, state)) Tools.notSaved(); };
  const unlocked = () => { const n = state.levels.findIndex(l => !l.done); return n < 0 ? L.count - 1 : n; };
  state.level = Tools.clamp(Math.floor(state.level) || 0, 0, unlocked());
  const golds = i => state.levels[i].gold.filter(Boolean).length;

  /* ---------- Game flow ---------- */
  let game = null, phase = 'idle', hint = 0, hintKey = 'run';
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const say = s => { $('status').textContent = s; };
  const input = { left: false, right: false, jump: false };
  const release = () => { input.left = input.right = input.jump = false; touches.clear(); for (const b of document.querySelectorAll('#pad button')) b.classList.remove('down'); };

  function load() { game = E.createGame({ level: L.get(state.level), difficulty: state.difficulty }); fx = []; camera(true); }
  function start() {
    load(); release(); tip('run');
    setPhase('play');
    Tools.diag.log('start', { level: state.level + 1, difficulty: state.difficulty });
  }
  function tip(mode) { hintKey = mode; hint = 3.5; }
  function setPhase(p) {
    phase = p; field.dataset.phase = p;
    if (p === 'play') { last = 0; loop(); Tools.wakeLock.hold('game'); } else { release(); Tools.wakeLock.release('game'); }
    document.body.classList.toggle('playing', p === 'play');
    render(); draw();
  }
  function pause() { if (phase === 'play') setPhase('paused'); }
  function finish() {
    if (game.over === 'won') {
      const r = state.levels[state.level];
      r.done = true; r.bananas = Math.max(r.bananas, game.bananas);
      if (!r.time || game.time < r.time) r.time = Math.round(game.time * 10) / 10;
      game.level.golds.forEach((id, k) => { if (game.gold.has(id)) r.gold[k] = true; });
      save();
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 170, i * 0.09)); buzz([40, 40, 40, 40, 120]);
      say(t('won'));
    } else { tone(330, 160, 0); tone(247, 180, 0.15); tone(165, 350, 0.32); say(t('lost')); }
    Tools.diag.log('finished', { level: state.level + 1, result: game.over, seconds: Math.round(game.time), falls: game.falls });
    setPhase('over');
  }

  /* ---------- Score bar and card ---------- */
  const text = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
  let hudKey = '';
  function renderHud() {
    const show = phase !== 'idle';
    $('btnPause').hidden = phase !== 'play';
    $('tapHint').hidden = phase !== 'play' || hint <= 0; text('tapHint', t('tip_' + hintKey));
    $('hudBox').hidden = !show;
    if (!show) return;
    const key = [game.hearts, game.bananas, game.gold.size, t('title')].join();
    if (key === hudKey) return;
    hudKey = key;
    const icons = (host, n, all, name) => { host.replaceChildren(...Array.from({ length: all }, (_, i) => { const s = document.createElement('span'); s.innerHTML = Tools.icon(name); if (i < n) s.className = 'on'; return s; })); };
    icons($('hearts'), game.hearts, Math.max(game.hearts, E.HEARTS[game.difficulty]), 'heart'); $('hearts').setAttribute('aria-label', t('heartsL', { n: game.hearts }));
    text('hudBananas', num(game.bananas)); $('hudBananas').setAttribute('aria-label', t('bananasL', { n: game.bananas }));
    goldRow($('hudGold'), game.gold.size);
  }
  function goldRow(host, n) {
    host.replaceChildren(...[0, 1, 2].map(i => {
      const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d');
      c.width = c.height = 24 * d; x.scale(d * 26, -d * 26); x.translate(0.46, -0.46);
      if (i >= n) c.className = 'off';
      D.banana(x, true, false); return c;
    }));
    host.setAttribute('aria-label', t('goldL', { n }));
  }
  function render() {
    renderHud();
    const show = phase !== 'play', idle = phase === 'idle', over = phase === 'over', won = over && game.over === 'won', lost = over && !won, r = state.levels[state.level];
    $('panel').hidden = !show;
    $('pad').hidden = phase !== 'play' && phase !== 'paused';
    $('panel').toggleAttribute('data-idle', idle);
    if (!show) return;
    text('panelTitle', idle ? t('title') : phase === 'paused' ? t('paused') : won ? t(state.level === L.count - 1 ? 'allDone' : 'won') : t('lost'));
    $('panelGold').hidden = !won; if (won) goldRow($('panelGold'), game.gold.size);
    text('panelText', idle ? t('intro') : won ? t('result', { b: num(game.bananas), t: time(game.time) }) : lost ? t('lostText') : ''); $('panelText').hidden = phase === 'paused';
    $('diff').hidden = $('levels').hidden = $('info').hidden = !idle;
    if (idle) {
      for (const b of document.querySelectorAll('#diff button')) b.setAttribute('aria-pressed', String(b.dataset.diff === state.difficulty));
      renderLevels();
      const list = L.rides(state.level).map(m => t('ride_' + m)).join(', ');
      text('info', `${t('level', { n: state.level + 1 })} · ${t('rides', { r: list })}` + (r.done ? '\n' + t('bestLine', { b: num(r.bananas), t: time(r.time) }) : ''));
    }
    text('startLabel', phase === 'paused' ? t('resume') : won ? t(state.level < L.count - 1 ? 'next' : 'again') : lost ? t('goOn') : t('play'));
    $('btnAgain').hidden = !over || (won && state.level === L.count - 1); $('btnLevels').hidden = idle;
  }
  function renderLevels() {
    const open = unlocked(), box = $('levels');
    box.replaceChildren(...state.levels.map((l, i) => {
      const b = document.createElement('button'), bar = document.createElement('i'), n = golds(i);
      b.type = 'button'; b.className = 'lvl'; b.disabled = i > open;
      b.setAttribute('aria-pressed', String(i === state.level));
      b.setAttribute('aria-label', t('lvlL', { n: i + 1, s: i > open ? t('lvlLocked') : l.done ? t('goldL', { n }) : t('lvlOpen') }));
      bar.dataset.n = n; b.append(String(i + 1), bar);
      b.addEventListener('click', () => { state.level = i; save(); load(); render(); draw(); box.children[i].focus({ preventScroll: true }); });
      return b;
    }));
  }
  for (const b of document.querySelectorAll('#diff button')) b.addEventListener('click', () => { state.difficulty = b.dataset.diff; save(); load(); render(); });
  function fullscreen() { unlockAudio(); const fs = Tools.fullscreen; if (state.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement); }
  $('btnStart').addEventListener('click', () => {
    fullscreen();
    if (phase === 'paused') setPhase('play');
    else if (phase === 'over' && game.over === 'lost') { E.goOn(game); hudKey = ''; tip(game.mode); camera(true); setPhase('play'); }
    else { if (phase === 'over' && state.level < L.count - 1) { state.level++; save(); } start(); }
    cv.focus({ preventScroll: true });
  });
  $('btnAgain').addEventListener('click', () => { fullscreen(); start(); cv.focus({ preventScroll: true }); });
  $('btnPause').addEventListener('click', pause);
  $('btnLevels').addEventListener('click', async () => {
    if (phase === 'paused' && !await Tools.confirm(t('newQ'), { action: 'leave' })) return;
    load(); setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    state.levels = state.levels.map(() => ({ done: false, gold: [false, false, false], bananas: 0, time: null })); state.level = 0; save(); load(); setPhase('idle'); Tools.menu.close();
  });
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', release);
  for (const [id, k] of [['optSound', 'sound'], ['optVibrate', 'vibrate'], ['optFullscreen', 'fullscreen']]) {
    $(id).checked = !!state[k];
    $(id).addEventListener('change', e => { state[k] = e.target.checked; save(); });
  }
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();

  /* ---------- Controls: a thumb may slide between left and right; touching the picture jumps too ---------- */
  const touches = new Map();
  function apply() {
    for (const k of ['left', 'right', 'jump']) { input[k] = [...touches.values()].includes(k); const b = $(k === 'jump' ? 'kJump' : k === 'left' ? 'kLeft' : 'kRight'); b.classList.toggle('down', input[k]); }
  }
  const hold = (id, k) => { if (k) touches.set(id, k); else touches.delete(id); apply(); };
  const dirs = $('dirs'), sideOf = e => { const r = dirs.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? 'left' : 'right'; };
  function press(el, key) {
    el.addEventListener('pointerdown', e => {
      if (phase !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); unlockAudio();
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      hold(e.pointerId, key(e));
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => hold(e.pointerId, null));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  press(dirs, sideOf); press($('kJump'), () => 'jump'); press(cv, () => 'jump');
  dirs.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) hold(e.pointerId, sideOf(e)); });
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,dialog'))) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); return; }
    // Space and Enter on a focused control button hold that button
    const on = e.target.closest && e.target.closest('#pad button'), k = on && (e.key === ' ' || e.key === 'Enter') ? { kLeft: 'left', kRight: 'right', kJump: 'jump' }[on.id] : KEYS[e.key];
    if (!k || (!on && e.target.closest && e.target.closest('button'))) return;
    e.preventDefault(); hold('key' + e.key.toLowerCase(), k);
  });
  document.addEventListener('keyup', e => hold('key' + e.key.toLowerCase(), null));

  /* ---------- Loop, camera, events ---------- */
  let raf = 0, last = 0, clock = 0, fx = [], cam = { x: 0, y: 0, left: 0.4 }, geo = { w: 1, h: 1, dpr: 1, T: 30 };
  function camera(jump, dt = 0) {
    const auto = game.mode === 'cart' || game.mode === 'rocket' || game.mode === 'bird', left = auto ? 0.26 : 0.4;
    const y = game.mode === 'fish' ? Math.max(-6, Math.min(-1, game.y + 1)) : Math.max(0, game.y - 3.5), k = jump ? 1 : 1 - Math.exp(-dt * 5);
    cam.x = game.x; cam.y += (y - cam.y) * k; cam.left += (left - cam.left) * (jump ? 1 : 1 - Math.exp(-dt * 2));
  }
  const SOUND = { jump: [330, 560, 110], land: [150, 110, 50], banana: [880, 1175, 70], gold: [659, 1319, 350], stomp: [240, 120, 120], crate: [190, 90, 130], spring: [260, 900, 260], swim: [260, 390, 90], flap: [300, 230, 70], heart: [523, 1047, 300], ride: [392, 784, 260], hurt: [300, 110, 260] };
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; clock += dt; hint = Math.max(0, hint - dt);
    for (const ev of E.step(game, { dir: (input.right ? 1 : 0) - (input.left ? 1 : 0), jump: input.jump }, dt)) {
      const s = SOUND[ev.type];
      if (s && state.sound) Tools.audio.tone({ freq: s[0], to: s[1], ms: s[2], type: 'triangle', vol: ev.type === 'land' || ev.type === 'flap' ? 0.05 : 0.1 });
      if (['banana', 'gold', 'stomp', 'crate', 'spring'].includes(ev.type)) fx.push({ type: ev.type, x: ev.x, y: ev.y, t: 0 });
      if (ev.type === 'ride') tip(ev.mode);
      if (ev.type === 'hurt') { buzz([60, 40, 60]); say(t('sayHurt', { n: game.hearts })); if (ev.fall && !game.over) camera(true); }
      if (ev.type === 'gold') { buzz(40); say(t('sayGold', { n: game.gold.size })); }
    }
    fx = fx.filter(f => (f.t += dt) < 0.6);
    camera(false, dt);
    if (game.over) { finish(); return; }
    renderHud(); draw(); loop();
  }
  function unlockAudio() { if (state.sound) Tools.audio.unlock(); }
  function tone(freq, ms, at) { if (state.sound) Tools.audio.tone({ freq, ms, at, type: 'triangle', vol: 0.1 }); }
  function buzz(p) { if (state.vibrate) Tools.vibrate(p); }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    geo = { w: r.width, h: r.height, dpr, T: Tools.clamp(Math.min(r.height / 10.5, r.width / 11.5), 16, 72) };
    draw();
  }
  function draw() {
    if (!game) return;
    ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    D.scene(ctx, game, { ...geo, camX: cam.x, camY: cam.y, left: cam.left, base: geo.h > geo.w ? 0.74 : 0.72, clock, fx, calm: calm.matches });
  }
  load(); render(); resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.onLang(() => { hudKey = ''; render(); draw(); });
  Tools.diag.info(() => ({ phase, level: state.level + 1, difficulty: game.difficulty, ride: game.mode, x: Math.round(game.x * 10) / 10, y: Math.round(game.y * 10) / 10, hearts: game.hearts, bananas: game.bananas, gold: game.gold.size, tile: Math.round(geo.T), unlocked: unlocked() + 1 }));

  /* ---------- WebMCP ---------- */
  const RIDES = { run: 'on foot', boar: 'wild boar', fish: 'fish', cart: 'mine cart', bird: 'toucan', rocket: 'rocket' };
  const view = () => ({
    phase, level: state.level + 1, difficulty: phase === 'idle' ? state.difficulty : game.difficulty, ride: phase === 'idle' ? null : RIDES[game.mode],
    hearts: phase === 'idle' ? null : game.hearts, bananas: phase === 'idle' ? null : game.bananas, golden_bananas: phase === 'idle' ? null : game.gold.size,
    progress_percent: phase === 'idle' ? null : Math.min(100, Math.round(game.x / game.level.goal * 100)), result: game.over,
    levels: state.levels.map((l, i) => ({ level: i + 1, rides: L.rides(i).map(m => RIDES[m]), unlocked: i <= unlocked(), finished: l.done, golden_bananas: golds(i), most_bananas: l.done ? l.bananas : null, best_seconds: l.time }))
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read the game', readOnly: true,
    description: 'Reads the monkey platform game: phase (idle, play, paused, over), level, difficulty (easy: 5 hearts, normal: 3), current ride, hearts, bananas, golden bananas found (of 3), way done in percent, result (won or lost) and for every level its rides, whether it is unlocked and finished, and the best results.',
    execute: view
  });
  Tools.mcp.register({
    name: 'set_difficulty', title: 'Set the difficulty', label: 'mcp.set',
    description: 'Sets the difficulty for the next level, as on the start card. A running level is not changed. Returns the state.',
    inputSchema: { type: 'object', properties: { difficulty: { type: 'string', enum: DIFFS, description: 'easy: 5 hearts, normal: 3 hearts.' } }, required: ['difficulty'], additionalProperties: false },
    execute: ({ difficulty }) => { state.difficulty = difficulty; save(); if (phase === 'idle') { load(); render(); } return view(); }
  });
  Tools.mcp.register({
    name: 'start_level', title: 'Start a level', label: 'mcp.start',
    description: 'Starts an unlocked level, as if the user pressed Play. The user then steers; the agent cannot. Fails while a level is running or paused. Returns the state.',
    inputSchema: { type: 'object', properties: { level: { type: 'integer', minimum: 1, maximum: L.count, description: 'Level number.' } }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => {
      if (phase === 'play' || phase === 'paused') throw new Error('A level is being played. The user has to leave it first.');
      if (level > unlocked() + 1) throw new Error(`Level ${level} is still locked; the highest open level is ${unlocked() + 1}.`);
      state.level = level - 1; save(); start();
      return view();
    }
  });
})();
