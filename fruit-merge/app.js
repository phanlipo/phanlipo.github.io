/* Obstkorb – page script: aiming with the finger, drawing the fruit, sounds, saved game, best score, WebMCP.
   Rules and physics: engine.js (window.FruitEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      intro: 'Finger über den Korb ziehen und loslassen. Zwei gleiche Früchte werden zu einer größeren – wie weit kommst du, bevor der Korb überläuft?',
      play: 'Spielen', resume: 'Weiterspielen', again: 'Nochmal', paused: 'Pause', over: 'Der Korb ist voll', newBest: 'Neuer Bestwert!',
      best: 'Bestwert: {s}', bestNone: 'Noch kein Bestwert.', bestShort: 'Best {s}', result: 'Größte Frucht: {f}', nextL: 'Danach: {f}',
      f0: 'Johannisbeere', f1: 'Heidelbeere', f2: 'Erdbeere', f3: 'Pflaume', f4: 'Mandarine', f5: 'Kiwi', f6: 'Apfel', f7: 'Pfirsich', f8: 'Kokosnuss', f9: 'Honigmelone', f10: 'Wassermelone',
      mergeSay: '{f}, {s} Punkte.', overSay: 'Spiel vorbei: {s} Punkte.', newQ: 'Laufendes Spiel abbrechen und neu beginnen?', clearQ: 'Bestwert löschen?',
      'mcp.drop': 'Frucht fallen gelassen', 'mcp.new': 'neues Spiel'
    },
    en: {
      title: 'Fruit Basket', pause: 'Pause', newGame: 'New game', fieldL: 'Basket', cvLabel: 'Basket with fruit – drag and let go, or use arrow keys and space bar', scoreLabel: 'Points', orderL: 'Order of the fruit',
      settingsH: 'Settings', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate', clearBest: 'Delete best score', nextT: 'Next',
      intro: 'Drag your finger over the basket and let go. Two equal fruits become a bigger one – how far do you get before the basket overflows?',
      play: 'Play', resume: 'Resume', again: 'Play again', paused: 'Paused', over: 'The basket is full', newBest: 'New best score!',
      best: 'Best score: {s}', bestNone: 'No best score yet.', bestShort: 'Best {s}', result: 'Biggest fruit: {f}', nextL: 'Next: {f}',
      f0: 'Redcurrant', f1: 'Blueberry', f2: 'Strawberry', f3: 'Plum', f4: 'Mandarin', f5: 'Kiwi', f6: 'Apple', f7: 'Peach', f8: 'Coconut', f9: 'Honeydew melon', f10: 'Watermelon',
      mergeSay: '{f}, {s} points.', overSay: 'Game over: {s} points.', newQ: 'Abandon the running game and start again?', clearQ: 'Delete the best score?',
      'mcp.drop': 'fruit dropped', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.FruitEngine, num = n => Tools.fmt(n, 0);

  /* ---------- Stored: settings, best score, running game ---------- */
  const LS = 'fruit-merge.state.v1';
  const state = Object.assign({ best: 0, game: null, sound: true, fullscreen: true, vibrate: true }, Tools.load(LS, {}));
  state.best = Math.max(0, Math.floor(state.best) || 0);
  if (!E.okSaved(state.game)) state.game = null;
  const save = () => { if (!Tools.save(LS, state)) Tools.notSaved(); };

  let game = E.createGame({ saved: state.game }), phase = state.game ? 'paused' : 'idle', newRecord = false;
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const say = s => { $('status').textContent = s; };

  /* ---------- Game flow ---------- */
  function keep() { state.game = game.over ? null : E.freeze(game); save(); }
  function newGame() { game = E.createGame(); newRecord = false; puffs = []; aiming = false; setPhase('play'); Tools.diag.log('new game'); }
  function setPhase(p) {
    phase = p; field.dataset.phase = p;
    if (p === 'play') { last = 0; loop(); Tools.wakeLock.hold('game'); } else Tools.wakeLock.release('game');
    document.body.classList.toggle('playing', p === 'play');
    render(); draw();
  }
  function pause() { if (phase === 'play') { aiming = false; keep(); setPhase('paused'); } }
  function gameOver() {
    newRecord = game.score > state.best;
    if (newRecord) state.best = game.score;
    keep();
    Tools.diag.log('game over', { score: game.score, merges: game.merges, biggest: game.biggest });
    say(t('overSay', { s: num(game.score) }));
    tone(262, 200, 0); tone(196, 350, 0.18); buzz([80, 60, 160]);
    setPhase('over');
  }
  function dropNow() {
    if (phase !== 'play') return false;
    const f = E.drop(game);
    if (!f) return false;
    tone(300, 60, 0); renderHud();
    return true;
  }

  /* ---------- Panel and score bar ---------- */
  const text = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
  let shownNext = '';
  function renderHud() {
    const show = phase !== 'idle';
    $('btnPause').hidden = phase !== 'play';
    text('hudScore', show ? num(game.score) : '');
    text('hudBest', show && state.best ? t('bestShort', { s: num(Math.max(state.best, game.score)) }) : '');
    $('nextBox').hidden = !show;
    const key = game.next + t('title');
    if (show && key !== shownNext) { shownNext = key; $('nextBox').setAttribute('aria-label', t('nextL', { f: t('f' + game.next) })); icon($('nextCv'), 34, game.next); }
  }
  function icon(c, px, k) {
    const d = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d');
    c.width = c.height = px * d; x.scale(d, d);
    x.translate(px / 2, px / 2); fruit(x, k, px * 0.43);
  }
  function render() {
    renderHud();
    const show = phase !== 'play', idle = phase === 'idle', over = phase === 'over';
    $('panel').hidden = !show;
    if (!show) return;
    text('panelTitle', idle ? t('title') : over ? t(newRecord ? 'newBest' : 'over') : t('paused'));
    $('panelScore').hidden = idle; text('panelScore', num(game.score));
    text('panelText', idle ? t('intro') : t('result', { f: t('f' + game.biggest) }));
    text('best', state.best ? t('best', { s: num(state.best) }) : t('bestNone'));
    text('startLabel', idle ? t('play') : over ? t('again') : t('resume'));
    $('order').hidden = !idle;
  }
  const names = () => [...$('order').children].forEach((li, k) => { li.setAttribute('aria-label', t('f' + k)); li.title = t('f' + k); });

  $('btnStart').addEventListener('click', () => {
    unlockAudio();
    const fs = Tools.fullscreen;
    if (state.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
    if (phase === 'paused') setPhase('play'); else newGame();
    cv.focus({ preventScroll: true });
  });
  $('btnPause').addEventListener('click', pause);
  $('btnNew').addEventListener('click', async () => {
    pause();
    if (phase === 'paused' && game.fruit.length && !await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    game = E.createGame(); state.game = null; save(); setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    state.best = 0; save(); render(); Tools.menu.close();
  });
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  for (const [id, k] of [['optSound', 'sound'], ['optVibrate', 'vibrate'], ['optFullscreen', 'fullscreen']]) {
    $(id).checked = !!state[k];
    $(id).addEventListener('change', e => { state[k] = e.target.checked; save(); });
  }
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();

  /* ---------- Input ---------- */
  let aiming = false, pointer = null;
  const held = { ArrowLeft: false, ArrowRight: false };
  const toX = e => (e.clientX - cv.getBoundingClientRect().left - geo.ox) / geo.u;
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); unlockAudio(); cv.focus({ preventScroll: true });
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    pointer = e.pointerId; aiming = true; E.aim(game, toX(e));
  });
  cv.addEventListener('pointermove', e => { if (phase === 'play' && (e.pointerId === pointer || (pointer === null && e.pointerType === 'mouse'))) E.aim(game, toX(e)); });
  cv.addEventListener('pointerup', e => { if (e.pointerId !== pointer) return; pointer = null; if (aiming) { E.aim(game, toX(e)); dropNow(); } aiming = false; });
  cv.addEventListener('pointercancel', e => { if (e.pointerId === pointer) { pointer = null; aiming = false; } });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || (e.target.closest && e.target.closest('input,textarea,select,dialog,button'))) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); return; }
    if (e.key in held) { e.preventDefault(); if (!e.repeat) E.aim(game, game.x + (e.key === 'ArrowLeft' ? -0.2 : 0.2)); held[e.key] = true; }
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) dropNow(); }
  });
  document.addEventListener('keyup', e => { if (e.key in held) held[e.key] = false; });
  window.addEventListener('blur', () => { held.ArrowLeft = held.ArrowRight = false; });

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, puffs = [];
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (held.ArrowLeft !== held.ArrowRight) E.aim(game, game.x + (held.ArrowLeft ? -8 : 8) * dt);
    for (const ev of E.step(game, dt)) {
      if (ev.type === 'over') { gameOver(); return; }
      puffs.push({ ...ev, t: 0 });
      const k = ev.k === null ? E.KINDS : ev.k;
      tone(330 * Math.pow(1.0595, k * 2), 120, 0); tone(330 * Math.pow(1.0595, k * 2 + 7), 140, 0.05);
      buzz(30 + k * 5);
      say(ev.k === null ? num(game.score) : t('mergeSay', { f: t('f' + ev.k), s: num(game.score) }));
      renderHud();
    }
    puffs = puffs.filter(p => (p.t += dt) < 0.7);
    draw();
    loop();
  }
  function unlockAudio() { if (state.sound) Tools.audio.unlock(); }
  function tone(freq, ms, at) { if (state.sound) Tools.audio.tone({ freq, ms, at, type: 'triangle', vol: 0.1 }); }
  function buzz(p) { if (state.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing ---------- */
  const TAU = Math.PI * 2;
  const COL = [['#d7263d', '#ff7a88'], ['#3d5a9e', '#8fa9e6'], ['#e2304a', '#ff8896'], ['#6d3a94', '#b487d6'], ['#f08a1c', '#ffc070'], ['#8a6a3b', '#b8d65a'], ['#c9302c', '#ff8a6b'], ['#f29b6d', '#ffd2ad'], ['#74502f', '#a67c52'], ['#e3c33c', '#fff0a0'], ['#2f8f46', '#7fd07f']];
  const dot = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  // A fruit around the origin; everything stays inside the circle except the leaf, so what you see is what collides
  function fruit(x, k, r) {
    const [base, light] = COL[k], grad = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    grad.addColorStop(0, light); grad.addColorStop(0.65, base); grad.addColorStop(1, base);
    x.save();
    x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = grad; x.fill();
    x.save(); x.clip();
    x.lineCap = 'round';
    if (k === 0) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = r * 0.07; for (const s of [-0.5, 0, 0.5]) { x.beginPath(); x.ellipse(0, 0, Math.abs(s) * r + 0.01, r * 0.9, 0, 0, TAU); x.stroke(); } }
    else if (k === 1) { x.fillStyle = '#22366b'; x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 0.16 : 0.34, a = i * TAU / 10; x.lineTo(Math.sin(a) * r * q, -r * 0.62 - Math.cos(a) * r * q * 0.7); } x.fill(); }
    else if (k === 2) { x.fillStyle = '#ffe08a'; for (let i = 0; i < 14; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.8) / 14) * 0.85; x.beginPath(); x.ellipse(Math.cos(a) * r * q, Math.sin(a) * r * q, r * 0.05, r * 0.08, 0, 0, TAU); x.fill(); } }
    else if (k === 3 || k === 7) { x.strokeStyle = k === 3 ? 'rgba(45,15,70,.55)' : 'rgba(190,85,45,.6)'; x.lineWidth = r * 0.07; x.beginPath(); x.moveTo(0, -r); x.quadraticCurveTo(r * 0.55, -r * 0.1, r * 0.1, r); x.stroke(); if (k === 7) { x.fillStyle = 'rgba(226,70,60,.28)'; dot(x, r * 0.55, r * 0.3, r * 0.6); } }
    else if (k === 4) { x.fillStyle = 'rgba(180,85,0,.4)'; for (let i = 0; i < 20; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 20) * 0.92; dot(x, Math.cos(a) * r * q, Math.sin(a) * r * q, r * 0.035); } }
    else if (k === 5) {
      x.fillStyle = '#93c93e'; dot(x, 0, 0, r * 0.88); x.fillStyle = '#f3f5d0'; dot(x, 0, 0, r * 0.3);
      x.strokeStyle = 'rgba(243,245,208,.6)'; x.lineWidth = r * 0.04; for (let i = 0; i < 14; i++) { const a = i * TAU / 14; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); x.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); x.stroke(); }
      x.fillStyle = '#26220f'; for (let i = 0; i < 14; i++) { const a = (i + 0.5) * TAU / 14; x.beginPath(); x.ellipse(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46, r * 0.075, r * 0.035, a, 0, TAU); x.fill(); }
    } else if (k === 6) { x.fillStyle = 'rgba(170,205,70,.55)'; x.beginPath(); x.ellipse(-r * 0.5, r * 0.25, r * 0.5, r * 0.75, 0.3, 0, TAU); x.fill(); x.fillStyle = 'rgba(80,15,10,.5)'; x.beginPath(); x.ellipse(0, -r * 0.86, r * 0.3, r * 0.12, 0, 0, TAU); x.fill(); }
    else if (k === 8) { x.strokeStyle = 'rgba(40,22,8,.5)'; x.lineWidth = r * 0.03; for (let i = 0; i < 30; i++) { const a = i * 2.4, q = Math.sqrt(i / 30) * 0.95; x.beginPath(); x.moveTo(Math.cos(a) * r * q, Math.sin(a) * r * q); x.lineTo(Math.cos(a) * r * q + r * 0.12, Math.sin(a) * r * q + r * 0.05); x.stroke(); } x.fillStyle = '#3c2613'; for (const [a, b] of [[-0.18, -0.66], [0.18, -0.66], [0, -0.42]]) dot(x, a * r, b * r, r * 0.085); }
    else if (k === 9) { x.strokeStyle = 'rgba(255,250,215,.8)'; x.lineWidth = r * 0.03; for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(i * r * 0.28 - r, -r); x.lineTo(i * r * 0.28 + r, r); x.stroke(); x.beginPath(); x.moveTo(i * r * 0.28 + r, -r); x.lineTo(i * r * 0.28 - r, r); x.stroke(); } }
    else if (k === 10) { x.strokeStyle = '#17572a'; x.lineWidth = r * 0.13; for (const s of [-0.78, -0.4, 0, 0.4, 0.78]) { x.beginPath(); x.moveTo(s * r * 0.2, -r); x.bezierCurveTo(s * r * 1.5, -r * 0.4, s * r * 1.1, r * 0.4, s * r * 0.2, r); x.stroke(); } }
    // A small face
    if (k !== 5) {
      const e = r * 0.3, y = k === 8 ? r * 0.15 : r * 0.05;
      if (k >= 8) { x.fillStyle = 'rgba(255,255,255,.88)'; dot(x, -e, y, r * 0.13); dot(x, e, y, r * 0.13); }
      x.fillStyle = k === 1 || k === 3 ? '#0f0a1c' : '#2a1408'; dot(x, -e, y, r * 0.08); dot(x, e, y, r * 0.08);
      x.strokeStyle = x.fillStyle; x.lineWidth = r * 0.055; x.beginPath(); x.arc(0, y + r * 0.08, r * 0.16, 0.3, Math.PI - 0.3); x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.ellipse(-r * 0.45, -r * 0.52, r * 0.2, r * 0.1, -0.7, 0, TAU); x.fill();
    x.restore();
    x.strokeStyle = 'rgba(30,15,10,.45)'; x.lineWidth = Math.max(1, r * 0.05); x.beginPath(); x.arc(0, 0, r - x.lineWidth / 2, 0, TAU); x.stroke();
    if ([2, 4, 6, 7].includes(k)) {
      x.fillStyle = '#4c9a35';
      for (const s of k === 2 ? [-1, 0, 1] : [1]) { x.beginPath(); x.ellipse(s * r * 0.26 + (k === 2 ? 0 : r * 0.02), -r * 0.95, r * 0.24, r * 0.1, k === 2 ? s * 0.5 : -0.5, 0, TAU); x.fill(); }
    }
    x.restore();
  }
  let geo = { u: 30, ox: 0, oy: 0, w: 1, h: 1, dpr: 1 }, P = {};
  function palette() { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim(); P = { in: v('--basket-in'), wood: v('--basket'), wood2: v('--basket-2'), line: v('--rim'), text: v('--text') }; }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const u = Math.max(4, Math.min((r.width - 28) / E.W, (r.height - 22) / E.H));
    geo = { u, ox: (r.width - u * E.W) / 2, oy: Math.max(2, (r.height - u * E.H - 16) / 2), w: r.width, h: r.height, dpr };
    draw();
  }
  function draw() {
    const { u, ox, oy, dpr } = geo, X = x => ox + x * u, Y = y => oy + y * u, wall = 10;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, geo.w, geo.h);
    // Basket: woven walls below the rim
    const top = Y(E.LINE), bottom = Y(E.H);
    ctx.fillStyle = P.in; ctx.fillRect(X(0), top, E.W * u, bottom - top);
    ctx.fillStyle = P.wood; ctx.beginPath(); ctx.roundRect(X(0) - wall, top - 4, wall, bottom - top + wall + 4, [6, 0, 0, 8]); ctx.roundRect(X(E.W), top - 4, wall, bottom - top + wall + 4, [0, 6, 8, 0]); ctx.rect(X(0), bottom, E.W * u, wall); ctx.fill();
    ctx.fillStyle = P.wood2;
    for (let y = top + 4, i = 0; y < bottom; y += 12, i++) { ctx.fillRect(X(0) - wall + (i % 2 ? 1 : 5), y, 4, 9); ctx.fillRect(X(E.W) + (i % 2 ? 1 : 5), y, 4, 9); }
    for (let x = X(0) + 4, i = 0; x < X(E.W) - 8; x += 14, i++) ctx.fillRect(x, bottom + (i % 2 ? 1 : 5), 10, 4);
    const alarm = game.danger > 0.15, blink = alarm && !calm.matches ? 0.5 + 0.5 * Math.sin(game.time * 14) : 1;
    ctx.strokeStyle = P.line; ctx.globalAlpha = alarm ? blink : 0.45; ctx.lineWidth = alarm ? 4 : 2; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(X(0), top); ctx.lineTo(X(E.W), top); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // The fruit in the hand with a line down to where it lands
    if (phase === 'play' && !game.over) {
      const r = E.R[game.cur];
      let land = E.H - r;
      for (const f of game.fruit) { const d = E.R[f.k] + r, dx = f.x - game.x; if (Math.abs(dx) < d) land = Math.min(land, f.y - Math.sqrt(d * d - dx * dx)); }
      ctx.globalAlpha = game.wait > 0 ? 0.15 : 0.4; ctx.strokeStyle = P.text; ctx.lineWidth = 2; ctx.setLineDash([3, 7]);
      ctx.beginPath(); ctx.moveTo(X(game.x), Y(E.DROP_Y + r)); ctx.lineTo(X(game.x), Math.max(Y(E.DROP_Y + r), Y(land))); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = game.wait > 0 ? 0.35 : 1;
      ctx.save(); ctx.translate(X(game.x), Y(E.DROP_Y)); fruit(ctx, game.cur, r * u); ctx.restore(); ctx.globalAlpha = 1;
    }
    for (const f of game.fruit) {
      const grow = f.age < 0.45 && f.age >= 0.3 && f.vy < 3 && !calm.matches ? 0.85 + (f.age - 0.3) : 1;
      ctx.save(); ctx.translate(X(f.x), Y(f.y)); ctx.rotate(f.a); fruit(ctx, f.k, E.R[f.k] * u * grow); ctx.restore();
    }
    for (const p of puffs) {
      const k = p.t / 0.7, r = p.k === null ? 4 : E.R[p.k];
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = COL[p.k === null ? 10 : p.k][1];
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; dot(ctx, X(p.x + Math.cos(a) * (r + k * 1.2)), Y(p.y + Math.sin(a) * (r + k * 1.2)), u * 0.14 * (1 - k)); }
      ctx.font = `800 ${Math.round(u * 0.7)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#2a1408'; ctx.fillStyle = '#fff';
      ctx.strokeText('+' + num(p.points), X(p.x), Y(p.y - k * 1.5)); ctx.fillText('+' + num(p.points), X(p.x), Y(p.y - k * 1.5));
      ctx.globalAlpha = 1;
    }
  }
  for (let k = 0; k < E.KINDS; k++) { const li = document.createElement('li'), c = document.createElement('canvas'); li.append(c); $('order').append(li); icon(c, 30, k); }
  palette(); names(); field.dataset.phase = phase; render(); resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { names(); render(); draw(); });
  Tools.diag.info(() => ({ phase, score: game.score, fruit: game.fruit.length, current: game.cur, next: game.next, biggest: game.biggest, x: Math.round(game.x * 100) / 100, unit: geo.u, left: geo.ox }));

  /* ---------- WebMCP ---------- */
  const NAMES = ['redcurrant', 'blueberry', 'strawberry', 'plum', 'mandarin', 'kiwi', 'apple', 'peach', 'coconut', 'honeydew', 'watermelon'];
  const view = () => ({
    phase, score: phase === 'idle' ? null : game.score, best_score: state.best || null, current_fruit: NAMES[game.cur], next_fruit: NAMES[game.next], can_drop: phase === 'play' && game.wait <= 0,
    basket: { width: E.W, height: E.H, rim_y: E.LINE }, order: NAMES,
    fruit: game.fruit.map(f => ({ kind: NAMES[f.k], x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10 }))
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read the basket', readOnly: true,
    description: 'Reads the fruit merging game: phase (idle, play, paused, over), score, best score, the fruit to drop now and the next one, the order in which fruits grow and every fruit in the basket with its centre (x from the left 0–10, y from the top 0–13.5).',
    execute: view
  });
  Tools.mcp.register({
    name: 'drop_fruit', title: 'Drop the fruit', label: 'mcp.drop',
    description: 'Drops the current fruit at a horizontal position in the running game, as if the user let go there. Fails while the fruit before is still falling (about half a second). Returns the state right after letting go.',
    inputSchema: { type: 'object', properties: { x: { type: 'number', minimum: 0, maximum: 10, description: 'Position from the left wall (0) to the right wall (10).' } }, required: ['x'], additionalProperties: false },
    execute: ({ x }) => {
      if (phase !== 'play') throw new Error('No game is running. The user can press Play, or use new_game.');
      if (game.wait > 0) throw new Error('The fruit before is still falling. Try again in half a second.');
      E.aim(game, x); dropNow();
      return view();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game, as if the user pressed Play. Fails while a game with fruit in the basket is running or paused. Returns the state.',
    execute: () => {
      if ((phase === 'play' || phase === 'paused') && game.fruit.length) throw new Error('A game is in progress. The user has to finish or restart it.');
      newGame();
      return view();
    }
  });
})();
