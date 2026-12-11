/* Fallende Blöcke – page script: game flow, swipes, buttons and keyboard, drawing, sounds, best scores, WebMCP.
   Rules without DOM: engine.js (window.BlocksEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterspielen', again: 'Nochmal', over: 'Spiel vorbei', newBest: 'Neuer Bestwert!',
      intro: 'Wischen: schieben, tippen: drehen, nach unten wischen: fallen lassen.',
      best: 'Bestwert: {s}', bestNone: 'Noch kein Bestwert.',
      level: 'Stufe {n}', lines: '{n} Reihen', line1: '1 Reihe',
      overSay: 'Spiel vorbei: {s} Punkte, {l}.', clearSay: '{n} Reihen weg. {s} Punkte.', levelSay: 'Stufe {n}.',
      next: 'Nächste', holdBox: 'Ablage',
      bestRow: '{s} Punkte · {l} · Stufe {lv}', bestEmpty: 'Noch keine Spiele.',
      clearQ: 'Bestenliste löschen?', cleared: 'Bestenliste gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Falling Blocks', pause: 'Pause', newGame: 'New game', wellL: 'Board', cvLabel: 'Board with falling blocks',
      levelLabel: 'Level', scoreLabel: 'Points', linesLabel: 'Rows', play: 'Play', padL: 'Controls',
      holdL: 'Hold', leftL: 'Move left', rotateL: 'Turn', rightL: 'Move right', softL: 'Fall faster', dropL: 'Drop',
      settingsH: 'Settings', startLevelL: 'Starting level', ghost: 'Show the landing spot as a shadow', buttons: 'Show buttons under the board',
      sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate on full rows',
      bestH: 'Best scores', bestEmpty: 'No games yet.', clearBest: 'Delete best scores',
      paused: 'Paused', resume: 'Resume', again: 'Play again', over: 'Game over', newBest: 'New best score!',
      intro: 'Swipe: shift, tap: turn, swipe down: drop.',
      best: 'Best: {s}', bestNone: 'No best score yet.',
      level: 'Level {n}', lines: '{n} rows', line1: '1 row',
      overSay: 'Game over: {s} points, {l}.', clearSay: '{n} rows gone. {s} points.', levelSay: 'Level {n}.',
      next: 'Next', holdBox: 'Hold',
      bestRow: '{s} points · {l} · level {lv}',
      clearQ: 'Delete the best scores?', cleared: 'Best scores deleted', newQ: 'Abandon the running game and start again?',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.BlocksEngine;
  const { COLS, ROWS } = E;

  /* ---------- Stored settings and best scores ---------- */
  const LS = 'falling-blocks.settings.v1';
  const LEVELS = [1, 5, 10, 15], KEEP_BEST = 10;
  const settings = Object.assign({ startLevel: 1, ghost: true, buttons: true, sound: true, fullscreen: true, vibrate: true, best: [] }, Tools.load(LS, {}));
  if (!LEVELS.includes(settings.startLevel)) settings.startLevel = 1;
  if (!Array.isArray(settings.best)) settings.best = [];
  settings.best = settings.best.filter(b => b && Number.isFinite(b.score)).slice(0, KEEP_BEST);
  const save = () => Tools.save(LS, settings);
  const topScore = () => settings.best.length ? settings.best[0].score : 0;

  /* ---------- Game state ---------- */
  // phase: 'idle' (start card), 'play', 'paused', 'over'
  let game = E.createGame({ startLevel: settings.startLevel }), phase = 'idle', newRecord = false;
  const cv = $('cv'), ctx = cv.getContext('2d'), well = $('well');
  const pts = n => Tools.fmt(n, 0);
  const linesText = n => n === 1 ? t('line1') : t('lines', { n: pts(n) });
  const say = s => { $('status').textContent = s; };

  function newGame() {
    game = E.createGame({ startLevel: settings.startLevel });
    newRecord = false; held.clear(); drag = null;
    setPhase('play');
    Tools.diag.log('new game', { startLevel: settings.startLevel });
  }
  function setPhase(p) {
    phase = p;
    well.dataset.phase = p;
    if (p === 'play') { last = 0; startLoop(); Tools.wakeLock.hold('game'); } else { stopLoop(); Tools.wakeLock.release('game'); E.setSoft(game, false); held.clear(); }
    document.body.classList.toggle('playing', p === 'play');
    renderPanel(); renderHud(); draw();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }

  function gameOver() {
    const entry = { score: game.score, lines: game.lines, level: game.level, date: new Date().toISOString() };
    newRecord = game.score > 0 && game.score > topScore();
    if (game.score > 0) {
      settings.best.push(entry);
      settings.best.sort((a, b) => b.score - a.score);
      settings.best = settings.best.slice(0, KEEP_BEST);
      save();
    }
    Tools.diag.log('game over', { score: game.score, lines: game.lines, level: game.level, pieces: game.pieces });
    say(t('overSay', { s: pts(game.score), l: linesText(game.lines) }));
    setPhase('over');
    renderBest();
    buzz([60, 60, 120]);
    beep(330, 0.2, 0.1); beep(220, 0.35, 0.1, 0.2);
  }

  /* ---------- Panel, score bar, best list ---------- */
  function renderHud() {
    const show = phase !== 'idle';
    $('hudScore').textContent = show ? pts(game.score) : '';
    $('hudLevel').textContent = show ? t('level', { n: pts(game.level) }) : '';
    $('hudLines').textContent = show ? linesText(game.lines) : '';
    $('btnPause').hidden = phase !== 'play';
  }
  function renderPanel() {
    const panel = $('panel'), show = phase !== 'play';
    panel.hidden = !show;
    $('pad').hidden = !settings.buttons;
    if (!show) return;
    const over = phase === 'over', paused = phase === 'paused';
    $('panelTitle').textContent = over ? (newRecord ? t('newBest') : t('over')) : paused ? t('paused') : t('title');
    $('panelScore').hidden = phase === 'idle';
    $('panelScore').textContent = pts(game.score);
    $('panelText').textContent = phase === 'idle' ? t('intro') : over ? linesText(game.lines) + ' · ' + t('level', { n: pts(game.level) }) : '';
    $('panelText').hidden = paused;
    $('best').textContent = topScore() ? t('best', { s: pts(topScore()) }) : t('bestNone');
    $('startLabel').textContent = paused ? t('resume') : over ? t('again') : t('play');
  }
  function renderBest() {
    const list = $('bestList');
    list.textContent = '';
    for (const b of settings.best) {
      const li = document.createElement('li'), box = document.createElement('span'), name = document.createElement('span'), meta = document.createElement('span');
      const d = new Date(b.date);
      box.style.cssText = 'flex:1;min-width:0';
      name.className = 'name'; name.textContent = t('bestRow', { s: pts(b.score), l: linesText(b.lines), lv: pts(b.level) });
      meta.className = 'meta'; meta.textContent = isNaN(d) ? '' : d.toLocaleString(Tools.locale(), { dateStyle: 'medium', timeStyle: 'short' });
      box.append(name, meta); li.append(box); list.append(li);
    }
    if (!settings.best.length) {
      const li = document.createElement('li');
      li.className = 'muted'; li.textContent = t('bestEmpty');
      list.append(li);
    }
  }
  function renderSettings() {
    for (const b of document.querySelectorAll('#optLevel button')) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === settings.startLevel));
    $('optGhost').checked = settings.ghost;
    $('optButtons').checked = settings.buttons;
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  for (const b of document.querySelectorAll('#optLevel button')) b.addEventListener('click', () => {
    settings.startLevel = Number(b.dataset.v); save(); renderSettings();
    if (phase === 'idle') game = E.createGame({ startLevel: settings.startLevel });
  });
  $('optGhost').addEventListener('change', e => { settings.ghost = e.target.checked; save(); draw(); });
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
    game = E.createGame({ startLevel: settings.startLevel });
    setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = []; save(); renderBest(); renderPanel(); Tools.toast(t('cleared')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Actions (buttons, keys, swipes all end here) ---------- */
  function act(a) {
    if (phase !== 'play') return;
    let ev = [];
    if (a === 'left' || a === 'right') { if (E.move(game, a === 'left' ? -1 : 1)) beep(240, 0.03, 0.04); }
    else if (a === 'rotate' || a === 'rotateBack') { if (E.rotate(game, a === 'rotate' ? 1 : -1)) beep(420, 0.04, 0.05); }
    else if (a === 'drop') ev = E.hardDrop(game);
    else if (a === 'hold') { if (E.hold(game)) beep(500, 0.05, 0.05); }
    handle(ev);
    renderHud(); draw();
  }
  // One row down by hand (swipe, keyboard-activated button): 1 point like the soft drop
  function downOne() {
    if (phase !== 'play' || !game.piece) return;
    const p = game.piece;
    if (E.fits(game, p.type, p.rot, p.x, p.y + 1)) { p.y++; game.score++; renderHud(); draw(); }
  }
  // Held buttons and keys: left/right repeat after a short wait, soft drop while held
  const held = new Map();   // action → { t: seconds held, next: time of the next repeat }
  const DAS = 0.17, ARR = 0.05;
  function press(a) {
    if (phase !== 'play' || held.has(a)) return;
    unlockAudio();
    if (a === 'soft') { E.setSoft(game, true); held.set(a, { t: 0 }); return; }
    act(a);
    if (a === 'left' || a === 'right') { held.delete(a === 'left' ? 'right' : 'left'); held.set(a, { t: 0, next: DAS }); }
  }
  function releaseKey(a) {
    held.delete(a);
    if (a === 'soft') E.setSoft(game, false);
  }
  function heldStep(dt) {
    for (const [a, h] of held) {
      h.t += dt;
      if (a === 'left' || a === 'right') while (h.t >= h.next) { act(a); h.next += ARR; }
    }
  }
  for (const b of document.querySelectorAll('#pad button')) {
    const a = b.dataset.key;
    b.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      press(a);
    });
    const up = () => releaseKey(a);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
    // Enter/space on a focused button (keyboard, switch access): one step
    b.addEventListener('click', e => { if (e.detail === 0) { if (a === 'soft') downOne(); else act(a); } });
  }
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'soft', ArrowUp: 'rotate', x: 'rotate', X: 'rotate', z: 'rotateBack', Z: 'rotateBack',
    ' ': 'drop', c: 'hold', C: 'hold', Shift: 'hold' };
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog,.menu-sheet,[role="dialog"]')) return;
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && phase === 'play') { e.preventDefault(); pause(); return; }
    const a = KEYS[e.key];
    if (!a || phase !== 'play') return;
    e.preventDefault();
    if (e.repeat) return;
    if (a === 'left' || a === 'right' || a === 'soft') press(a); else act(a);
  });
  document.addEventListener('keyup', e => { const a = KEYS[e.key]; if (a) releaseKey(a); });
  window.addEventListener('blur', () => { for (const a of [...held.keys()]) releaseKey(a); });

  /* ---------- Swipes on the board ---------- */
  let drag = null;   // { id, x0, y0, x, y, t0, cols, rows, moved }
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play' || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    unlockAudio();
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, t0: e.timeStamp, dx: 0, dy: 0, moved: false, vy: 0 };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || phase !== 'play') return;
    const c = geo.cell || 20;
    // Sideways: one cell per cell width moved; down: one row per cell height (soft drop by hand)
    const tx = Math.trunc((e.clientX - drag.x0) / c);
    while (drag.dx < tx) { drag.dx++; act('right'); drag.moved = true; }
    while (drag.dx > tx) { drag.dx--; act('left'); drag.moved = true; }
    const ty = Math.trunc((e.clientY - drag.y0) / c);
    while (drag.dy < ty) {
      drag.dy++; drag.moved = true;
      downOne();
    }
    if (ty < drag.dy) drag.dy = ty;
    const dt = Math.max(1, e.timeStamp - drag.lt);
    drag.vy = (e.clientY - drag.ly) / dt;
    drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = e.timeStamp;
    renderHud(); draw();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (phase !== 'play' || e.type === 'pointercancel') return;
    const dist = Math.hypot(e.clientX - d.x0, e.clientY - d.y0), c = geo.cell || 20;
    // Quick swipe down: drop all the way
    if (e.clientY - d.y0 > c * 1.5 && d.vy > 0.8 && Math.abs(e.clientX - d.x0) < (e.clientY - d.y0)) { act('drop'); return; }
    // Short tap without moving: turn
    if (!d.moved && dist < Math.max(10, c * 0.5) && e.timeStamp - d.t0 < 400) act('rotate');
  }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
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
    heldStep(dt);
    const score = game.score;
    if (phase === 'play') handle(E.step(game, dt));
    if (game.score !== score) renderHud();
    draw();
    if (phase === 'play') raf = requestAnimationFrame(frame);
  }
  function handle(events) {
    for (const ev of events) {
      if (ev === 'lock') beep(180, 0.05, 0.06);
      else if (ev.startsWith('clear')) {
        const n = Number(ev.slice(5));
        [523, 659, 784, 1047].slice(0, n).forEach((f, i) => beep(f, 0.12, 0.1, i * 0.07));
        buzz(n === 4 ? [40, 40, 80] : 40);
        say(t('clearSay', { n: pts(n), s: pts(game.score) }));
        Tools.diag.log('rows', { n, lines: game.lines });
      } else if (ev === 'level') { say(t('levelSay', { n: pts(game.level) })); Tools.diag.log('level', { level: game.level }); }
      else if (ev === 'over') { gameOver(); return; }
    }
    if (events.length) renderHud();
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'square', vol: vol * 0.6, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing ---------- */
  let P = null, geo = { cell: 20, ox: 0, oy: 0, ty: 0, m: 9, fs: 11, dpr: 1 };
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    P = { well: v('--well'), grid: v('--grid'), frame: v('--frame'), text: v('--text'), muted: v('--muted'), font: v('--font'),
      blocks: [1, 2, 3, 4, 5, 6, 7].map(i => v('--b' + i)), dark: Tools.theme.dark() };
  }
  function resize() {
    const r = well.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    // Hold and preview in a strip above the board, so the board gets the whole width:
    // strip = label (fs) + gap + box of two mini rows (2m + 10), mini cell m = 0.42 cell
    const pad = 6, fs = 11, label = fs + 4, MINI = 0.42;
    const cell = Math.max(4, Math.floor(Math.min((r.height - 2 * pad - label - 10) / (ROWS + 2 * MINI + 0.3), (r.width - 2 * pad) / COLS)));
    const m = Math.floor(cell * MINI), strip = label + 2 * m + 10 + Math.round(cell * 0.3);
    const ox = Math.round((r.width - COLS * cell) / 2), ty = Math.round((r.height - strip - ROWS * cell) / 2);
    geo = { cell, ox, oy: ty + strip, ty, m, fs, dpr };
    draw();
  }
  function block(x, y, c, color, alpha = 1) {
    const g = Math.max(1, c * 0.06), r = c * 0.18;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x + g, y + g, c - 2 * g, c - 2 * g, r); ctx.fill();
    // Soft light on top, a little shade at the bottom – flat tiles with a bit of depth
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.roundRect(x + c * 0.2, y + c * 0.16, c * 0.6, c * 0.16, c * 0.08); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function ghost(x, y, c, color) {
    const g = Math.max(1, c * 0.1);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, c * 0.08); ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.roundRect(x + g, y + g, c - 2 * g, c - 2 * g, c * 0.16); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function mini(type, cx, cy, c, alpha = 1) {   // a piece centred in a box (preview, hold)
    const cells = E.cellsOf(type, 0);
    const xs = cells.map(p => p[0]), ys = cells.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    for (const [x, y] of cells) block(cx + (x - Math.min(...xs) - w / 2) * c, cy + (y - Math.min(...ys) - h / 2) * c, c, P.blocks[E.TYPES.indexOf(type)], alpha);
  }
  function draw() {
    if (!P) palette();
    if (!ctx.roundRect) ctx.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
    const { cell: c, ox, oy, ty, m, fs, dpr } = geo;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
    // Well with a light grid
    ctx.fillStyle = P.frame; ctx.beginPath(); ctx.roundRect(ox - 4, oy - 4, COLS * c + 8, ROWS * c + 8, 8); ctx.fill();
    ctx.fillStyle = P.well; ctx.fillRect(ox, oy, COLS * c, ROWS * c);
    ctx.strokeStyle = P.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < COLS; x++) { ctx.moveTo(ox + x * c + 0.5, oy); ctx.lineTo(ox + x * c + 0.5, oy + ROWS * c); }
    for (let y = 1; y < ROWS; y++) { ctx.moveTo(ox, oy + y * c + 0.5); ctx.lineTo(ox + COLS * c, oy + y * c + 0.5); }
    ctx.stroke();
    // Stack
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const v = E.at(game, x, y);
      if (v) block(ox + x * c, oy + y * c, c, P.blocks[v - 1], phase === 'over' ? 0.55 : 1);
    }
    // Flash where rows just vanished
    if (game.lastClear && game.time - game.lastClear.at < 0.3 && phase === 'play') {
      ctx.globalAlpha = 0.6 * (1 - (game.time - game.lastClear.at) / 0.3);
      ctx.fillStyle = P.dark ? '#fff' : '#fff8d6';
      for (const y of game.lastClear.rows) ctx.fillRect(ox, oy + y * c, COLS * c, c);
      ctx.globalAlpha = 1;
    }
    // Falling piece and where it would land
    const p = game.piece;
    if (p && phase !== 'idle') {
      const color = P.blocks[E.TYPES.indexOf(p.type)], cells = E.cellsOf(p.type, p.rot);
      if (settings.ghost && phase === 'play') {
        const gy = E.ghostY(game);
        if (gy !== p.y) for (const [x, y] of cells) if (gy + y >= 0) ghost(ox + (p.x + x) * c, oy + (gy + y) * c, c, color);
      }
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, COLS * c, ROWS * c); ctx.clip();
      for (const [x, y] of cells) if (p.y + y >= 0) block(ox + (p.x + x) * c, oy + (p.y + y) * c, c, color);
      ctx.restore();
    }
    // Strip above the board: hold on the left, the next three on the right
    const bh = 2 * m + 10, by = ty + fs + 4, hw = 4 * m + 14, nw = COLS * c - hw - 10, nx = ox + hw + 10;
    ctx.font = `600 ${fs}px ${P.font || 'sans-serif'}`; ctx.textBaseline = 'top'; ctx.fillStyle = P.muted;
    ctx.textAlign = 'left'; ctx.fillText(t('holdBox'), ox + 2, ty);
    ctx.fillText(t('next'), nx + 2, ty);
    ctx.strokeStyle = P.frame; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(ox, by, hw, bh, 8); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(nx, by, nw, bh, 8); ctx.stroke();
    if (phase !== 'idle') {
      if (game.hold) mini(game.hold, ox + hw / 2, by + bh / 2, m, game.holdUsed ? 0.4 : 1);
      game.queue.slice(0, 3).forEach((type, i) => mini(type, nx + (i + 0.5) * nw / 3, by + bh / 2, i ? m * 0.85 : m, i ? 0.75 : 1));
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(well); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { renderPanel(); renderHud(); renderBest(); draw(); });
  renderSettings(); renderPanel(); renderHud(); renderBest(); resize();

  Tools.diag.info(() => ({ phase, score: game.score, lines: game.lines, level: game.level, startLevel: settings.startLevel,
    piece: game.piece ? [game.piece.type, game.piece.x, game.piece.y, game.piece.rot] : null,
    filled: game.board.filter(Boolean).length, hold: game.hold, buttons: settings.buttons, cell: geo.cell }));

  /* ---------- WebMCP ---------- */
  const state = () => ({
    phase, score: phase === 'idle' ? null : game.score, rows: phase === 'idle' ? null : game.lines, level: phase === 'idle' ? null : game.level,
    next_game: { starting_level: settings.startLevel, show_shadow: settings.ghost },
    best_scores: settings.best.map(b => ({ score: b.score, rows: b.lines, level: b.level, date: b.date })),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the falling blocks game: phase (idle, play, paused, over), current points, cleared rows and level, the settings for the next game (starting level, landing shadow) and the list of best games (points, rows, level, date), best first.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets the starting level and/or whether the landing spot is shown as a shadow, as in the settings. The starting level applies when the next game starts. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      starting_level: { type: 'integer', enum: LEVELS, description: 'Level the next game starts at (higher = faster).' },
      show_shadow: { type: 'boolean', description: 'Show where the falling block will land.' }
    }, additionalProperties: false },
    execute: ({ starting_level: l, show_shadow: s } = {}) => {
      if (l) { settings.startLevel = l; if (phase === 'idle') game = E.createGame({ startLevel: l }); }
      if (typeof s === 'boolean') settings.ghost = s;
      save(); renderSettings(); renderPanel(); draw();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The user then plays; the agent cannot move the blocks. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
