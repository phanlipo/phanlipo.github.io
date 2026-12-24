/* Glühwürmchen – page script: game flow, taps and keyboard, drawing, sounds, best scores, WebMCP.
   Rules without DOM: engine.js (window.FireflyEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterfliegen', again: 'Nochmal', crash: 'Angestoßen', dark: 'Licht erloschen', newBest: 'Neuer Bestwert!',
      intro: 'Jedes Tippen ist ein Flügelschlag. Weiche dem Fels aus und sammle Tautropfen, bevor dein Licht erlischt.',
      tapHint: 'Tippen zum Fliegen', result: 'Strecke: {m} m · Tautropfen: {d}',
      best: 'Bestwert ({level}): {s}', bestNone: 'Noch kein Bestwert ({level}).', bestShort: 'Best {s}',
      levelName_calm: 'Ruhig', levelName_normal: 'Mittel', levelName_wild: 'Wild',
      overSay: 'Spiel vorbei: {s} Punkte.', dimSay: 'Das Licht ist fast aus.',
      clearQ: 'Alle Bestwerte löschen?', cleared: 'Bestwerte gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      'mcp.set': 'Schwierigkeit eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Firefly Cave', pause: 'Pause', newGame: 'New game', fieldL: 'Cave', cvLabel: 'Cave with the firefly – tap to beat the wings',
      levelL: 'Difficulty', scoreLabel: 'Points', bestLabel: 'Best score', lightL: 'Light', calm: 'Calm', normal: 'Medium', wild: 'Wild', play: 'Play',
      settingsH: 'Settings', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)',
      vibrate: 'Vibrate on drops and crashes', clearBest: 'Delete best scores',
      paused: 'Paused', resume: 'Fly on', again: 'Play again', crash: 'Crashed', dark: 'Light gone out', newBest: 'New best score!',
      intro: 'Every tap is a wing beat. Dodge the rock and collect dewdrops before your light goes out.',
      tapHint: 'Tap to fly', result: 'Distance: {m} m · Dewdrops: {d}',
      best: 'Best ({level}): {s}', bestNone: 'No best score yet ({level}).', bestShort: 'Best {s}',
      levelName_calm: 'calm', levelName_normal: 'medium', levelName_wild: 'wild',
      overSay: 'Game over: {s} points.', dimSay: 'The light is almost gone.',
      clearQ: 'Delete all best scores?', cleared: 'Best scores deleted', newQ: 'Abandon the running game and start again?',
      'mcp.set': 'difficulty set', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.FireflyEngine;

  /* ---------- Stored settings and best scores (per difficulty) ---------- */
  const LS = 'firefly-cave.settings.v1';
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
    newRecord = false; sparks = []; beatAt = -1;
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
  // After a pause the firefly hovers until the next tap
  function pause() { if (phase === 'play') { game.flying = false; setPhase('paused'); Tools.diag.log('paused'); } }
  function gameOver() {
    const s = E.score(game);
    newRecord = s > best(game.level);
    if (newRecord) { settings.best[game.level] = s; save(); }
    overAt = performance.now();
    Tools.diag.log('game over', { score: s, drops: game.drops, reason: game.over });
    say(t('overSay', { s: pts(s) }));
    setPhase('over');
    if (game.over === 'dark') [440, 330, 247, 165].forEach((f, i) => beep(f, 0.22, 0.09, i * 0.14));
    else { beep(150, 0.12, 0.14); beep(98, 0.3, 0.12, 0.08); }
    buzz([80, 60, 160]);
  }

  /* ---------- Panel and score bar ---------- */
  function text(id, s) { const el = $(id); if (el.textContent !== s) el.textContent = s; }
  function renderHud() {
    const show = phase !== 'idle', b = best(game.level), s = E.score(game);
    text('hudScore', show ? pts(s) : '');
    text('hudBest', show && b ? t('bestShort', { s: pts(Math.max(b, s)) }) : '');
    $('light').hidden = !show;
    $('lightBar').value = Math.round(game.light * 100);
    $('light').classList.toggle('low', game.light < 0.25);
    $('btnPause').hidden = phase !== 'play';
    $('tapHint').hidden = phase !== 'play' || game.flying;
  }
  function renderPanel() {
    const show = phase !== 'play', over = phase === 'over', paused = phase === 'paused', idle = phase === 'idle';
    $('panel').hidden = !show;
    if (!show) return;
    text('panelTitle', over ? (newRecord ? t('newBest') : t(game.over)) : paused ? t('paused') : t('title'));
    $('panelScore').hidden = idle;
    text('panelScore', pts(E.score(game)));
    text('panelText', idle ? t('intro') : t('result', { m: pts(E.metres(game)), d: pts(game.drops) }));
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
    if (phase === 'paused') { setPhase('play'); Tools.diag.log('resumed'); } else newGame();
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

  /* ---------- Wing beats: tap anywhere in the cave, or keys ---------- */
  function beat() {
    if (phase !== 'play' || !E.beat(game)) return;
    unlockAudio();
    beatAt = clock;
    beep(300, 0.05, 0.035); beep(390, 0.05, 0.03, 0.03);
    renderHud();
  }
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (phase === 'play') { e.preventDefault(); beat(); }
  });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog,button,a,summary')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const wing = e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
    if (phase === 'play') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); }
      else if (wing) { e.preventDefault(); if (!e.repeat) beat(); }
    } else if (phase === 'over' && document.activeElement === cv && (e.key === ' ' || e.key === 'Enter') && !e.repeat && performance.now() - overAt > 600) {
      e.preventDefault(); start();     // not at once: the last hectic beat must not start a new game
    }
  });

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, clock = 0, beatAt = -1, sparks = [];
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now; clock += dt;
    for (const s of sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    sparks = sparks.filter(s => s.life > 0);
    for (const ev of E.step(game, dt)) {
      if (ev === 'drop') {
        beep(880, 0.08, 0.07); beep(1319, 0.14, 0.06, 0.06); buzz(30);
        if (!calm.matches) for (let i = 0; i < 9; i++) sparks.push({ x: game.x, y: game.y, vx: Math.cos(i * 0.7) * 16 + 12, vy: Math.sin(i * 0.7) * 16, life: 0.5 });
      } else if (ev === 'dim') { beep(262, 0.12, 0.08); beep(220, 0.16, 0.08, 0.14); say(t('dimSay')); }
      else if (ev === 'over') { gameOver(); return; }
    }
    renderHud(); draw();
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing (world units: the field is always 100 high) ---------- */
  let P = null, geo = { w: 60, scale: 6, dpr: 1 };
  function palette() {
    const cs = getComputedStyle(document.documentElement);
    P = {};
    for (const n of ['air', 'air-2', 'far', 'rock', 'rock-2', 'rim', 'dew', 'glow', 'body', 'wing', 'eye']) P[n] = cs.getPropertyValue('--c-' + n).trim();
  }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const scale = Math.max(0.1, r.height / E.HEIGHT);
    geo = { w: r.width / scale, scale: scale * dpr, dpr };
    draw();
  }
  // Rock above or below the passage as one shape, dripstones included
  function rock(side, x0, x1) {
    const edge = side ? E.HEIGHT + 2 : -2, xs = [x0, x1];
    for (const n of game.nodes) if (n.x > x0 && n.x < x1) xs.push(n.x);
    xs.sort((a, b) => a - b);
    ctx.beginPath(); ctx.moveTo(x0, edge);
    for (const x of xs) ctx.lineTo(x, E.passage(game, x)[side]);
    ctx.lineTo(x1, edge); ctx.closePath();
  }
  function spike(s) { ctx.beginPath(); ctx.moveTo(s.x - s.w, s.base); ctx.lineTo(s.x, s.tip); ctx.lineTo(s.x + s.w, s.base); ctx.closePath(); }
  function draw() {
    if (!P) palette();
    const W = geo.w, H = E.HEIGHT, fx = Math.min(W * 0.28, 50), x0 = game.x - fx, x1 = x0 + W;
    ctx.setTransform(geo.scale, 0, 0, geo.scale, 0, 0);
    const air = ctx.createLinearGradient(0, 0, 0, H);
    air.addColorStop(0, P.air); air.addColorStop(1, P['air-2']);
    ctx.fillStyle = air; ctx.fillRect(0, 0, W, H);
    // Columns far behind, moving slower
    ctx.fillStyle = P.far;
    const off = x0 * 0.35;
    for (let i = Math.floor(off / 27) - 1; i * 27 - off < W + 20; i++) {
      const x = i * 27 - off, w = 5 + ((i * 7) % 5 + 5) % 5;
      ctx.beginPath(); ctx.moveTo(x - w, 0); ctx.quadraticCurveTo(x, H / 2, x - w, H); ctx.lineTo(x + w, H); ctx.quadraticCurveTo(x, H / 2, x + w, 0); ctx.fill();
    }
    ctx.save();
    ctx.translate(-x0, 0);
    ctx.lineJoin = 'round';
    // Dripstones first, then the rock over their roots
    for (const s of game.spikes) {
      if (s.x + s.w < x0 || s.x - s.w > x1) continue;
      spike(s); ctx.fillStyle = P['rock-2']; ctx.fill();
      ctx.strokeStyle = P.rim; ctx.lineWidth = 0.7; ctx.stroke();
    }
    for (const side of [0, 1]) {
      rock(side, x0 - 2, x1 + 2); ctx.fillStyle = P.rock; ctx.fill();
      ctx.strokeStyle = P.rim; ctx.lineWidth = 0.9; ctx.stroke();
    }
    for (const d of game.dew) {
      if (d.x < x0 - 4 || d.x > x1 + 4) continue;
      const y = d.y + (calm.matches ? 0 : Math.sin(clock * 3 + d.x) * 0.6);
      ctx.fillStyle = P.dew;
      ctx.beginPath(); ctx.moveTo(d.x, y - 4.2); ctx.quadraticCurveTo(d.x + 3.4, y + 0.4, d.x + 2.3, y + 2);
      ctx.arc(d.x, y + 1.2, 2.45, 0.35, Math.PI - 0.35); ctx.quadraticCurveTo(d.x - 3.4, y + 0.4, d.x, y - 4.2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(d.x - 0.8, y + 0.6, 0.6, 0, 2 * Math.PI); ctx.fill();
    }
    // The dark closes in as the light fades; the way ahead stays faintly visible
    const reach = 24 + 62 * game.light, dark = ctx.createRadialGradient(game.x + 8, game.y, reach * 0.3, game.x + 8, game.y, reach);
    dark.addColorStop(0, 'rgba(4,5,14,0)'); dark.addColorStop(1, `rgba(4,5,14,${0.8 - 0.35 * game.light})`);
    ctx.fillStyle = dark; ctx.fillRect(x0, 0, W, H);
    for (const s of sparks) { ctx.globalAlpha = s.life * 2; ctx.fillStyle = P.dew; ctx.beginPath(); ctx.arc(s.x, s.y, 0.8, 0, 2 * Math.PI); ctx.fill(); }
    ctx.globalAlpha = 1;
    firefly();
    ctx.restore();
  }
  function firefly() {
    const hover = phase === 'play' && !game.flying && !calm.matches ? Math.sin(clock * 4) * 1 : 0;
    const R = E.RADIUS, flap = beatAt >= 0 && clock - beatAt < 0.22 ? Math.sin((clock - beatAt) / 0.22 * Math.PI) : 0;
    ctx.save();
    ctx.translate(game.x, game.y + hover);
    ctx.rotate(game.flying || game.over ? Math.max(-0.35, Math.min(0.6, game.vy / 110)) : 0);
    // Glow around the lantern at the tail
    const gr = 6 + 12 * game.light, glow = ctx.createRadialGradient(-R * 0.7, 0.4, 0, -R * 0.7, 0.4, gr);
    ctx.globalAlpha = 0.25 + 0.6 * game.light;
    glow.addColorStop(0, P.glow); glow.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(-R * 0.7, 0.4, gr, 0, 2 * Math.PI); ctx.fill();
    // Wings: two slim blades that swing down with a beat
    ctx.globalAlpha = 0.8; ctx.fillStyle = P.wing;
    for (const k of [0, 1]) {
      ctx.save(); ctx.translate(0.3 - k * 0.9, -1.2); ctx.rotate(1.15 - k * 0.5 - flap * 1.3);
      ctx.beginPath(); ctx.ellipse(-2.8, 0, 3.2, 1.1, 0, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Slim body: dark back, striped lantern, head with feelers
    ctx.fillStyle = P.body; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.05, R * 0.55, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = 0.35 + 0.65 * game.light;
    ctx.fillStyle = P.glow; ctx.beginPath(); ctx.ellipse(-R * 0.75, 0.3, R * 0.62, R * 0.52, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = P.body; ctx.lineWidth = 0.35;
    for (const x of [-2.9, -2, -1.1]) { ctx.beginPath(); ctx.moveTo(x, -1.1); ctx.lineTo(x, 1.6); ctx.stroke(); }
    ctx.fillStyle = P.body; ctx.beginPath(); ctx.arc(R * 0.85, -0.3, R * 0.42, 0, 2 * Math.PI); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineWidth = 0.4;
    for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(R * 0.95, -1.3); ctx.quadraticCurveTo(R * 1.1 + k, -3.2, R * 1.45 + k * 1.1, -3 + k * 0.7); ctx.stroke(); }
    ctx.fillStyle = P.eye; ctx.beginPath(); ctx.arc(R * 0.98, -0.5, 0.55, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { renderPanel(); renderHud(); });
  renderSettings(); renderPanel(); renderHud(); resize();

  Tools.diag.info(() => ({ phase, level: game.level, score: E.score(game), drops: game.drops, light: +game.light.toFixed(2), flying: game.flying,
    x: +game.x.toFixed(1), y: +game.y.toFixed(1), over: game.over }));

  /* ---------- WebMCP ---------- */
  const state = () => {
    const idle = phase === 'idle';
    return {
      phase, score: idle ? null : E.score(game), metres: idle ? null : E.metres(game), dewdrops: idle ? null : game.drops,
      light_percent: idle ? null : Math.round(game.light * 100), level: idle ? settings.level : game.level,
      result: phase === 'over' ? game.over : null, next_level: settings.level,
      best_scores: LEVELS.map(l => ({ level: l, score: best(l) || null })),
    };
  };
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the firefly game: phase (idle, play, paused, over), points (1 per metre, 5 per dewdrop), metres, dewdrops, remaining light in percent, difficulty (calm, normal, wild), the result of a finished game (crash = hit the rock, dark = light gone out), the difficulty of the next game and the best score per difficulty.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_level', title: 'Set the difficulty', label: 'mcp.set',
    description: 'Sets the difficulty for the next game, as on the start card. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      level: { type: 'string', enum: LEVELS, description: 'calm: slow and roomy; normal; wild: fast, winding and narrow.' }
    }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => { setLevel(level); return state(); }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the chosen difficulty, as if the user pressed Play. A running game is abandoned. The firefly hovers until the user taps; the agent cannot fly. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
