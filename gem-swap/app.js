/* Edelstein-Tausch – page script: level choice, swiping stones, animation of the engine's steps, sounds, progress,
   WebMCP. Rules: engine.js (window.GemEngine), levels: levels.js (generated). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      intro: 'Tausche zwei Nachbarn, sodass drei oder mehr gleiche Steine in einer Reihe liegen.', introEndless: 'Ohne Zugzahl und ohne Ziel: einfach tauschen, solange du magst.',
      level: 'Level {n}', next: 'Nächstes Level', again: 'Nochmal', play: 'Spielen', resume: 'Weiterspielen', paused: 'Pause',
      won: 'Geschafft!', lost: 'Keine Züge mehr', allDone: 'Alle Level geschafft!', left: '{n} Züge übrig', short: 'Es fehlte nicht viel – versuch es noch einmal.',
      movesHud: 'Züge {n}', endlessHud: 'Ohne Ende', bestHud: 'Best {s}', goalScore: '{n} Punkte', goalIce: 'Eis', done: 'erledigt',
      goalMoves: '{n} Züge', starsL: '{n} von 3 Sternen', lvlL: 'Level {n}, {s}', lvlOpen: 'noch nicht geschafft', lvlLocked: 'noch gesperrt',
      best: 'Bestwert: {s}', bestNone: 'Noch kein Bestwert.', goalsL: 'Noch nötig', shuffled: 'Kein Zug möglich – neu gemischt',
      color0: 'Rubin', color1: 'Bernstein', color2: 'Smaragd', color3: 'Saphir', color4: 'Amethyst', color5: 'Perle',
      moveSay: '{p} Punkte, noch {m} Züge.', moveSayFree: '{p} Punkte.', newQ: 'Das laufende Spiel verlassen?', newFreeQ: 'Das Spiel ohne Ende neu beginnen? Die Punkte ({s}) gehen auf null.',
      clearQ: 'Sterne, freigeschaltete Level und Bestwert löschen?', 'mcp.swap': 'Steine getauscht', 'mcp.start': 'Level gestartet'
    },
    en: {
      title: 'Gem Swap', pause: 'Pause', toLevels: 'Choose level', fieldL: 'Board', cvLabel: 'Board with gems – swipe a gem or use arrow keys and space bar',
      modeL: 'Game', levels: 'Levels', endless: 'Endless', restart: 'Start endless game again', settingsH: 'Settings', hints: 'Show a possible move after a while', sound: 'Sounds',
      fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate', clearBest: 'Delete progress',
      intro: 'Swap two neighbours so that three or more equal gems lie in a row.', introEndless: 'No limit and no goal: just swap for as long as you like.',
      level: 'Level {n}', next: 'Next level', again: 'Play again', play: 'Play', resume: 'Resume', paused: 'Paused',
      won: 'Done!', lost: 'Out of moves', allDone: 'All levels done!', left: '{n} moves left', short: 'That was close – give it another try.',
      movesHud: 'Moves {n}', endlessHud: 'Endless', bestHud: 'Best {s}', goalScore: '{n} points', goalIce: 'Ice', done: 'done',
      goalMoves: '{n} moves', starsL: '{n} of 3 stars', lvlL: 'Level {n}, {s}', lvlOpen: 'not done yet', lvlLocked: 'still locked',
      best: 'Best score: {s}', bestNone: 'No best score yet.', goalsL: 'Still needed', shuffled: 'No move possible – shuffled',
      color0: 'Ruby', color1: 'Amber', color2: 'Emerald', color3: 'Sapphire', color4: 'Amethyst', color5: 'Pearl',
      moveSay: '{p} points, {m} moves left.', moveSayFree: '{p} points.', newQ: 'Leave the running game?', newFreeQ: 'Start the endless game again? The points ({s}) go back to zero.',
      clearQ: 'Delete stars, unlocked levels and best score?', 'mcp.swap': 'gems swapped', 'mcp.start': 'level started'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.GemEngine, LEVELS = window.GemLevels;
  const num = n => Tools.fmt(n, 0);

  /* ---------- Stored: settings, stars per level, endless game ---------- */
  const LS = 'gem-swap.state.v1';
  const state = Object.assign({ mode: 'levels', level: 0, stars: [], endless: null, best: 0, hints: true, sound: true, fullscreen: true, vibrate: true }, Tools.load(LS, {}));
  if (!['levels', 'endless'].includes(state.mode)) state.mode = 'levels';
  state.stars = Array.isArray(state.stars) ? state.stars.slice(0, LEVELS.length).map(s => Tools.clamp(Math.floor(s) || 0, 0, 3)) : [];
  state.best = Math.max(0, Math.floor(state.best) || 0);
  const okBoard = e => e && Array.isArray(e.board) && e.board.length === 56 && Number.isInteger(e.score) && e.score >= 0
    && e.board.every(p => Array.isArray(p) && Number.isInteger(p[0]) && p[0] >= -1 && p[0] < E.COLORS && [null, 'row', 'col', 'bomb', 'star'].includes(p[1]) && (p[0] >= 0 || p[1] === 'star'));
  if (!okBoard(state.endless)) state.endless = null;
  const save = () => { if (!Tools.save(LS, state)) Tools.notSaved(); };
  // Levels open one after the other
  const unlocked = () => { let n = 0; while (n < LEVELS.length - 1 && state.stars[n] > 0) n++; return n; };
  state.level = Tools.clamp(Math.floor(state.level) || 0, 0, unlocked());

  /* ---------- Game flow ---------- */
  let game = null, phase = 'idle', playing = 'levels', picked = null, cursor = null, idle = 0;
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const say = s => { $('status').textContent = s; };

  function preview() {   // the board behind the start card
    game = state.mode === 'endless' ? endlessGame() : E.createGame({ level: LEVELS[state.level] });
    playing = state.mode; adopt();
  }
  function endlessGame() {
    const e = state.endless, g = E.createGame(e ? { board: e.board } : {});
    if (e) { g.score = e.score; g.used = Math.floor(e.used) || 0; }
    return g;
  }
  function start() {
    preview();
    picked = null; cursor = null; idle = 0;
    setPhase('play');
    Tools.diag.log('start', { mode: playing, level: playing === 'levels' ? state.level + 1 : undefined });
  }
  function setPhase(p) {
    phase = p; field.dataset.phase = p;
    if (p === 'play') { last = 0; loop(); Tools.wakeLock.hold('game'); } else Tools.wakeLock.release('game');
    document.body.classList.toggle('playing', p === 'play');
    render(); draw();
  }
  function pause() { if (phase === 'play') { while (queue.length) finishStep(); if (phase === 'play') setPhase('paused'); } }
  function finish() {
    if (game.over === 'won') {
      const s = E.stars(game);
      state.stars[state.level] = Math.max(state.stars[state.level] || 0, s);
      for (let i = 0; i < state.level; i++) state.stars[i] = state.stars[i] || 0;
      save();
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 170, i * 0.1)); buzz([40, 40, 40, 40, 120]);
    } else { tone(262, 200, 0); tone(196, 350, 0.18); buzz(150); }
    Tools.diag.log('finished', { level: state.level + 1, result: game.over, used: game.used });
    say(game.over === 'won' ? t('won') : t('lost'));
    setPhase('over');
  }

  /* ---------- Moves ---------- */
  function trySwap(a, b) {
    if (phase !== 'play' || queue.length || game.over) return false;
    const r = E.swap(game, a, b);
    picked = null; idle = 0;
    queue.push(...r.steps);
    if (!r.ok) { tone(180, 90, 0); draw(); return false; }
    tone(520, 50, 0);
    if (playing === 'endless') { state.endless = E.freeze(game); state.best = Math.max(state.best, game.score); save(); }
    say(playing === 'endless' ? t('moveSayFree', { p: num(game.score) }) : t('moveSay', { p: num(game.score), m: game.moves - game.used }));
    return true;
  }

  /* ---------- Animation: views of the stones follow the steps of the engine ---------- */
  let views = new Map(), queue = [], step = null, flashes = [], ice = [], hud = { score: 0 }, raf = 0, last = 0, clock = 0;
  function adopt() {
    queue = []; step = null; flashes = [];
    views = new Map(); ice = [...game.ice]; hud = { score: game.score };
    game.cells.forEach((p, i) => { if (p) views.set(p.id, { c: p.c, s: p.s, x: i % game.w, y: Math.floor(i / game.w), k: 1 }); });
  }
  const xy = i => [i % game.w, Math.floor(i / game.w)];
  const viewAt = i => { const [x, y] = xy(i); for (const v of views.values()) if (Math.abs(v.x - x) < 0.01 && Math.abs(v.y - y) < 0.01) return v; return null; };
  function beginStep() {
    const s = queue[0], quick = calm.matches ? 0.4 : 1;
    step = { s, t: 0, len: 0.16, tweens: [] };
    if (s.type === 'swap' || s.type === 'back') {
      const a = viewAt(s.a), b = viewAt(s.b), [ax, ay] = xy(s.a), [bx, by] = xy(s.b), half = s.type === 'back' ? 0.35 : 1;
      if (a) step.tweens.push([a, ax, ay, ax + (bx - ax) * half, ay + (by - ay) * half]);
      if (b) step.tweens.push([b, bx, by, bx + (ax - bx) * half, by + (ay - by) * half]);
    } else if (s.type === 'clear') {
      step.len = 0.24;
      for (const f of s.fx) flashes.push({ ...f, t: 0 });
      s.gone.forEach((g, i) => { if (i < 12) flashes.push({ s: 'spark', cell: g.cell, c: g.c, t: 0 }); });
      flashes.push({ s: 'text', cell: (s.gone[Math.floor(s.gone.length / 2)] || { cell: 0 }).cell, text: '+' + num(s.points), t: 0 });
      tone(440 * Math.pow(1.122, Math.min(9, s.mult * 2)), 130, 0);
      if (s.fx.length) { tone(160, 200, 0, 'sawtooth'); buzz(40); }
    } else if (s.type === 'fall') {
      let far = 1;
      for (const m of s.moved) { const v = views.get(m.id), [x, y] = xy(m.to); far = Math.max(far, y - v.y); step.tweens.push([v, v.x, v.y, x, y]); }
      const rise = {};
      for (const b of s.born) rise[b.cell % game.w] = Math.max(rise[b.cell % game.w] || 0, b.above);
      for (const b of s.born) {
        const [x, y] = xy(b.cell), v = { c: b.c, s: null, x, y: -b.above, k: 1 };
        views.set(b.id, v); far = Math.max(far, y - v.y); step.tweens.push([v, x, v.y, x, y]);
      }
      step.len = 0.1 + 0.055 * far;
    } else step.len = 0.3;
    step.len *= quick;
  }
  function finishStep() {
    if (!step) beginStep();
    const s = step.s;
    queue.shift();
    if (s.type === 'clear') {
      for (const g of s.gone) views.delete(g.id);
      for (const i of s.ice) ice[i]--;
      for (const m of s.made) { const [x, y] = xy(m.cell); views.set(m.id, { c: m.c, s: m.s, x, y, k: 1 }); }
      hud.score += s.points;
    } else if (s.type === 'back') { for (const w of step.tweens) { w[0].x = w[1]; w[0].y = w[2]; } }
    else if (s.type === 'shuffle') { const keep = hud.score; adopt(); hud.score = keep; Tools.toast(t('shuffled')); }
    else for (const w of step.tweens) { w[0].x = w[3]; w[0].y = w[4]; }
    step = null;
    if (!queue.length) { adopt(); if (game.over) { finish(); return; } }
    renderHud();
  }
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now; clock += dt; idle += dt;
    if (queue.length) {
      if (!step) beginStep();
      step.t += dt; idle = 0;
      const k = Math.min(1, step.t / step.len);
      for (const [v, x0, y0, x1, y1] of step.tweens) {
        const e = step.s.type === 'back' ? Math.sin(k * Math.PI) : step.s.type === 'fall' ? k * k : k * (2 - k);
        v.x = x0 + (x1 - x0) * e; v.y = y0 + (y1 - y0) * e;
      }
      if (step.s.type === 'clear') for (const g of step.s.gone) { const v = views.get(g.id); if (v) v.k = 1 - k; }
      if (k >= 1) finishStep();
    }
    flashes = flashes.filter(f => (f.t += dt) < (f.s === 'text' ? 0.8 : 0.4));
    draw();
    if (phase === 'play') loop();
  }

  /* ---------- Score bar, goals, start card ---------- */
  const text = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
  function goalItems(left, level) {
    const out = [];
    if (level.score) out.push({ kind: 'score', n: left ? left.score : level.score, label: t('goalScore', { n: num(left ? left.score : level.score) }) });
    for (const c of Object.keys(level.collect || {})) out.push({ kind: 'gem', c: +c, n: left ? left.collect[c] : level.collect[c], label: t('color' + c) });
    const total = level.map.join('').split('').reduce((a, ch) => a + (+ch || 0), 0);
    if (total) out.push({ kind: 'ice', n: left ? left.ice : total, label: t('goalIce') });
    return out;
  }
  function renderGoals(host, items) {
    host.replaceChildren(...items.map(it => {
      const li = document.createElement('li');
      if (it.kind !== 'score') {
        const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d');
        c.width = c.height = 26 * d; x.scale(d, d);
        if (it.kind === 'gem') gem(x, 13, 13, 24, { c: it.c, s: null }); else iceCell(x, 2, 2, 22, 1);
        li.append(c);
      }
      const b = document.createElement('b');
      b.textContent = it.n ? (it.kind === 'score' ? it.label : num(it.n)) : '';
      if (!it.n) b.innerHTML = Tools.icon('check');
      li.append(b);
      li.setAttribute('aria-label', `${it.label}: ${it.n ? num(it.n) : t('done')}`);
      return li;
    }));
  }
  let goalKey = '';
  function renderHud() {
    const show = phase !== 'idle', free = playing === 'endless';
    $('btnPause').hidden = phase !== 'play';
    text('hudMoves', !show ? '' : free ? t('endlessHud') : t('movesHud', { n: game.moves - game.used }));
    text('hudScore', show ? num(hud.score) : '');
    text('hudRight', !show ? '' : free ? t('bestHud', { s: num(state.best) }) : t('level', { n: state.level + 1 }));
    $('goals').hidden = !show || free;
    if (!show || free) return;
    const items = goalItems(E.goalsLeft(game), LEVELS[state.level]), key = JSON.stringify(items);
    if (key !== goalKey) { goalKey = key; renderGoals($('goals'), items); }
  }
  function starRow(host, n) {
    host.replaceChildren(...[0, 1, 2].map(i => { const s = document.createElement('span'); s.innerHTML = Tools.icon('star'); s.className = i < n ? 'on' : ''; return s; }));
    host.setAttribute('aria-label', t('starsL', { n }));
  }
  function render() {
    renderHud();
    const show = phase !== 'play', isIdle = phase === 'idle', over = phase === 'over', free = state.mode === 'endless', won = over && game.over === 'won';
    $('panel').hidden = !show;
    if (!show) return;
    text('panelTitle', isIdle ? t('title') : phase === 'paused' ? t('paused') : won ? (state.level === LEVELS.length - 1 ? t('allDone') : t('won')) : t('lost'));
    $('mode').hidden = !isIdle;
    for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    $('panelStars').hidden = !won;
    if (won) starRow($('panelStars'), E.stars(game));
    const left = won ? game.moves - game.used : 0;
    text('panelText', isIdle ? t(free ? 'introEndless' : 'intro') : won ? t('left', { n: left }) : over ? t('short') : '');
    $('panelText').hidden = !$('panelText').textContent;
    $('levels').hidden = !isIdle || free;
    $('preview').hidden = free || won || phase === 'paused';
    if (!$('levels').hidden) renderLevels();
    if (!$('preview').hidden) {
      const l = LEVELS[state.level];
      text('pvName', `${t('level', { n: state.level + 1 })} · ${t('goalMoves', { n: l.moves })}`);
      renderGoals($('pvGoals'), goalItems(null, l));
    }
    $('best').hidden = !isIdle || !free;
    text('best', state.best ? t('best', { s: num(state.best) }) : t('bestNone'));
    text('startLabel', phase === 'paused' ? t('resume') : won && state.level < LEVELS.length - 1 ? t('next') : over ? t('again') : free && state.endless ? t('resume') : t('play'));
    $('btnLevels').hidden = isIdle;
    $('btnRestart').disabled = !state.endless;
  }
  function renderLevels() {
    const open = unlocked();
    $('levels').replaceChildren(...LEVELS.map((_, i) => {
      const b = document.createElement('button'), s = state.stars[i] || 0;
      b.type = 'button'; b.className = 'lvl'; b.disabled = i > open;
      b.setAttribute('aria-pressed', String(i === state.level));
      b.setAttribute('aria-label', t('lvlL', { n: i + 1, s: i > open ? t('lvlLocked') : s ? t('starsL', { n: s }) : t('lvlOpen') }));
      const dots = document.createElement('i'); dots.dataset.n = s;
      b.append(String(i + 1), dots);
      b.addEventListener('click', () => { choose(i); const n = $('levels').children[i]; if (n) n.focus({ preventScroll: true }); });
      return b;
    }));
    const el = $('levels').children[state.level], box = $('levels');
    if (el) box.scrollTop = el.offsetTop - box.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2;
  }
  function choose(i) { state.level = i; save(); preview(); render(); draw(); }

  function setMode(m) { state.mode = m; save(); preview(); render(); draw(); }
  for (const b of document.querySelectorAll('#mode button')) b.addEventListener('click', () => setMode(b.dataset.mode));
  $('btnStart').addEventListener('click', () => {
    unlockAudio();
    const fs = Tools.fullscreen;
    if (state.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
    if (phase === 'paused') setPhase('play');
    else { if (phase === 'over' && game.over === 'won' && state.level < LEVELS.length - 1) { state.level++; save(); } start(); }
    cv.focus({ preventScroll: true });
  });
  $('btnPause').addEventListener('click', pause);
  const toIdle = () => { preview(); setPhase('idle'); };
  $('btnLevels').addEventListener('click', async () => {
    if (phase === 'paused' && playing === 'levels' && game.used && !await Tools.confirm(t('newQ'), { action: 'leave' })) return;
    toIdle();
  });
  $('btnRestart').addEventListener('click', async () => {
    if (!await Tools.confirm(t('newFreeQ', { s: num(state.endless ? state.endless.score : 0) }), { action: 'reset' })) return;
    state.endless = null; save(); toIdle(); Tools.menu.close();
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    state.stars = []; state.best = 0; state.level = 0; save(); toIdle(); Tools.menu.close();
  });
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  for (const [id, k] of [['optHints', 'hints'], ['optSound', 'sound'], ['optVibrate', 'vibrate'], ['optFullscreen', 'fullscreen']]) {
    $(id).checked = !!state[k];
    $(id).addEventListener('change', e => { state[k] = e.target.checked; save(); });
  }
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();

  /* ---------- Input: swipe, tap two neighbours, or arrow keys with space bar ---------- */
  let drag = null;
  function cellAt(e) {
    const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - geo.ox) / geo.c), y = Math.floor((e.clientY - r.top - geo.oy) / geo.c);
    return x < 0 || y < 0 || x >= game.w || y >= game.h || !game.cells[y * game.w + x] ? null : y * game.w + x;
  }
  const beside = (i, dx, dy) => { const x = i % game.w + dx, y = Math.floor(i / game.w) + dy; return x < 0 || y < 0 || x >= game.w || y >= game.h ? null : y * game.w + x; };
  const near = (a, b) => Math.abs(a % game.w - b % game.w) + Math.abs(Math.floor(a / game.w) - Math.floor(b / game.w)) === 1;
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play' || queue.length || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); unlockAudio();
    cv.focus({ preventScroll: true });
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const i = cellAt(e);
    cursor = null;
    if (i === null) { picked = null; return; }
    if (picked !== null && near(picked, i)) { trySwap(picked, i); return; }
    picked = i; idle = 0;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cell: i };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < geo.c * 0.4) return;
    const to = Math.abs(dx) > Math.abs(dy) ? beside(drag.cell, Math.sign(dx), 0) : beside(drag.cell, 0, Math.sign(dy)), from = drag.cell;
    drag = null; picked = null;
    if (to !== null && game.cells[to]) trySwap(from, to);
  });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, e => { if (drag && e.pointerId === drag.id) drag = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || (e.target.closest && e.target.closest('input,textarea,select,dialog,button'))) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); return; }
    const d = ARROWS[e.key];
    if (!d && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (queue.length) return;
    if (cursor === null) { cursor = game.cells.findIndex((p, i) => p && i >= game.w * 3); return; }
    if (!d) { picked = picked === cursor ? null : cursor; return; }
    const to = beside(cursor, ...d);
    if (to === null) return;
    if (picked !== null) { const from = picked; if (game.cells[to] && trySwap(from, to)) cursor = to; picked = null; } else cursor = to;
  });

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (state.sound) Tools.audio.unlock(); }
  function tone(freq, ms, at, type = 'triangle') { if (state.sound) Tools.audio.tone({ freq, ms, at, type, vol: type === 'sawtooth' ? 0.05 : 0.1 }); }
  function buzz(p) { if (state.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing: every colour has its own shape ---------- */
  const GEMS = [['#e0364f', '#ff8fa0', '#9c1730'], ['#f39c1f', '#ffd27a', '#a85f00'], ['#1fa866', '#83e6b3', '#0b6a3c'], ['#2f7de0', '#9cc9ff', '#164b94'], ['#9449d6', '#d5a6ff', '#5b2290'], ['#e4e7ee', '#ffffff', '#8d95a5']];
  const SHAPES = [
    [[0, -0.42], [0.42, 0], [0, 0.42], [-0.42, 0]],                                                      // ruby: diamond
    [[0, -0.4], [0.43, 0.34], [-0.43, 0.34]],                                                            // amber: triangle
    [[-0.22, -0.38], [0.22, -0.38], [0.38, -0.22], [0.38, 0.22], [0.22, 0.38], [-0.22, 0.38], [-0.38, 0.22], [-0.38, -0.22]],   // emerald: square with cut corners
    [[0, -0.42], [0.37, -0.21], [0.37, 0.21], [0, 0.42], [-0.37, 0.21], [-0.37, -0.21]],                 // sapphire: hexagon
    [[-0.26, -0.32], [0.26, -0.32], [0.43, -0.06], [0, 0.42], [-0.43, -0.06]],                           // amethyst: cut stone
    null                                                                                                 // pearl: round
  ];
  function outline(x, cx, cy, d, c, k = 1) {
    x.beginPath();
    if (!SHAPES[c]) x.arc(cx, cy, d * 0.38 * k, 0, 2 * Math.PI);
    else SHAPES[c].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * d * k, cy + b * d * k));
    x.closePath();
  }
  function gem(x, cx, cy, d, v) {
    x.save();
    x.lineJoin = 'round';
    if (v.c < 0) {   // rainbow stone
      for (let i = 0; i < 6; i++) { x.fillStyle = GEMS[i][0]; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, d * 0.4, i * Math.PI / 3 + clock, (i + 1) * Math.PI / 3 + clock); x.fill(); }
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, d * 0.17, 0, 2 * Math.PI); x.fill();
      x.strokeStyle = 'rgba(20,20,40,.55)'; x.lineWidth = d * 0.04; x.beginPath(); x.arc(cx, cy, d * 0.4, 0, 2 * Math.PI); x.stroke();
      x.restore(); return;
    }
    const [base, light, dark] = GEMS[v.c], grad = x.createLinearGradient(cx - d * 0.3, cy - d * 0.4, cx + d * 0.3, cy + d * 0.4);
    grad.addColorStop(0, light); grad.addColorStop(0.45, base); grad.addColorStop(1, dark);
    outline(x, cx, cy, d, v.c); x.fillStyle = grad; x.fill();
    x.strokeStyle = dark; x.lineWidth = d * 0.045; x.stroke();
    outline(x, cx, cy, d, v.c, 0.58); x.fillStyle = light; x.globalAlpha = 0.45; x.fill(); x.globalAlpha = 1;
    x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(cx - d * 0.11, cy - d * 0.13, d * 0.075, d * 0.04, -0.7, 0, 2 * Math.PI); x.fill();
    if (v.s) {
      x.strokeStyle = '#1d2130'; x.lineWidth = d * 0.17; x.lineCap = 'round';
      const mark = () => {
        x.beginPath();
        if (v.s === 'bomb') x.arc(cx, cy, d * 0.17, 0, 2 * Math.PI);
        else for (const s of [-1, 1]) {   // double arrow along the line it clears
          const p = (a, b) => v.s === 'row' ? [cx + a * d, cy + b * d] : [cx + b * d, cy + a * d];
          x.moveTo(...p(0, 0)); x.lineTo(...p(0.27 * s, 0)); x.moveTo(...p(0.16 * s, -0.11)); x.lineTo(...p(0.27 * s, 0)); x.lineTo(...p(0.16 * s, 0.11));
        }
        x.stroke();
      };
      mark(); x.strokeStyle = '#fff'; x.lineWidth = d * 0.08; mark();
      if (v.s === 'bomb') { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, d * 0.06, 0, 2 * Math.PI); x.fill(); }
    }
    x.restore();
  }
  function iceCell(x, px, py, c, layers) {
    x.fillStyle = layers > 1 ? 'rgba(96,178,232,.85)' : 'rgba(150,212,246,.7)';
    x.fillRect(px, py, c, c);
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = Math.max(1, c * 0.04);
    x.strokeRect(px + c * 0.05, py + c * 0.05, c * 0.9, c * 0.9);
    x.beginPath(); x.moveTo(px + c * 0.12, py + c * 0.32); x.lineTo(px + c * 0.32, py + c * 0.12);
    if (layers > 1) { x.moveTo(px + c * 0.68, py + c * 0.88); x.lineTo(px + c * 0.88, py + c * 0.68); x.moveTo(px + c * 0.52, py + c * 0.88); x.lineTo(px + c * 0.88, py + c * 0.52); }
    x.stroke();
  }
  let geo = { c: 40, ox: 0, oy: 0, w: 1, h: 1, dpr: 1 }, P = {};
  function palette() { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim(); P = { a: v('--cell'), b: v('--cell-2'), frame: v('--frame'), text: v('--text'), accent: v('--accent') }; }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    geo = { ...geo, w: r.width, h: r.height, dpr };
    draw();
  }
  function draw() {
    if (!game) return;
    const c = Math.max(8, Math.floor(Math.min((geo.w - 12) / game.w, (geo.h - 12) / game.h, 84)));
    geo.c = c; geo.ox = Math.round((geo.w - c * game.w) / 2); geo.oy = Math.round((geo.h - c * game.h) / 2);
    const { ox, oy, dpr } = geo, X = i => ox + (i % game.w) * c, Y = i => oy + Math.floor(i / game.w) * c;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, geo.w, geo.h);
    ctx.fillStyle = P.frame;
    for (let i = 0; i < game.cells.length; i++) if (!game.hole[i]) ctx.fillRect(X(i) - 3, Y(i) - 3, c + 6, c + 6);
    for (let i = 0; i < game.cells.length; i++) {
      if (game.hole[i]) continue;
      ctx.fillStyle = (i % game.w + Math.floor(i / game.w)) % 2 ? P.b : P.a;
      ctx.fillRect(X(i), Y(i), c, c);
      if (ice[i] > 0) iceCell(ctx, X(i), Y(i), c, ice[i]);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 3, oy - 3, c * game.w + 6, c * game.h + 6); ctx.clip();
    const tip = phase === 'play' && state.hints && idle > 7 && !queue.length ? E.hint(game) : null;
    for (const v of views.values()) {
      if (v.y < -1) continue;
      const cell = Math.round(v.y) * game.w + Math.round(v.x);
      let dy = 0, k = v.k;
      if (tip && tip.includes(cell)) dy = Math.abs(Math.sin(clock * 5)) * -c * 0.08;
      if (picked === cell && !queue.length) k *= 1.12;
      if (k > 0.02) gem(ctx, ox + (v.x + 0.5) * c, oy + (v.y + 0.5) * c + dy, c * 0.98 * k, v);
    }
    ctx.lineWidth = 3;
    const ring = (i, col, dash) => { ctx.strokeStyle = col; ctx.setLineDash(dash); ctx.strokeRect(X(i) + 2, Y(i) + 2, c - 4, c - 4); ctx.setLineDash([]); };
    if (picked !== null) ring(picked, P.text, []);
    if (cursor !== null && cursor !== picked) ring(cursor, P.accent, [6, 4]);
    for (const f of flashes) {
      const k = f.t / (f.s === 'text' ? 0.8 : 0.4), cx = X(f.cell) + c / 2, cy = Y(f.cell) + c / 2;
      ctx.globalAlpha = Math.max(0, 1 - k);
      if (f.s === 'text') {
        ctx.font = `800 ${Math.round(c * 0.42)}px system-ui,sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#1d2130'; ctx.fillStyle = '#fff';
        ctx.strokeText(f.text, cx, cy - k * c * 0.7); ctx.fillText(f.text, cx, cy - k * c * 0.7);
      } else if (f.s === 'spark') {
        ctx.fillStyle = f.c >= 0 ? GEMS[f.c][1] : '#fff';
        for (let i = 0; i < 5; i++) { const a = i * 1.257 + f.cell; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * c * 0.75 * k, cy + Math.sin(a) * c * 0.75 * k, c * 0.07 * (1 - k), 0, 2 * Math.PI); ctx.fill(); }
      } else if (f.s === 'row' || f.s === 'col') {
        ctx.fillStyle = '#fff'; const th = c * 0.5 * (1 - k);
        if (f.s === 'row') ctx.fillRect(ox, cy - th / 2, c * game.w, th); else ctx.fillRect(cx - th / 2, oy, th, c * game.h);
      } else { ctx.strokeStyle = '#fff'; ctx.lineWidth = c * 0.25 * (1 - k); ctx.beginPath(); ctx.arc(cx, cy, c * (0.4 + (f.s === 'star' ? 3 : 1.4) * k), 0, 2 * Math.PI); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  palette(); preview(); render(); resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { goalKey = ''; render(); draw(); });
  Tools.diag.info(() => ({ phase, mode: playing, level: state.level + 1, score: game.score, used: game.used, busy: queue.length > 0, cell: geo.c, origin: [geo.ox, geo.oy], hint: E.hint(game), unlocked: unlocked() + 1 }));

  /* ---------- WebMCP ---------- */
  const NAMES = ['ruby', 'amber', 'emerald', 'sapphire', 'amethyst', 'pearl'];
  const view = () => ({
    phase, mode: playing, level: playing === 'levels' ? state.level + 1 : null, levels_unlocked: unlocked() + 1, levels_total: LEVELS.length,
    score: game.score, moves_left: game.moves === null ? null : game.moves - game.used, result: game.over,
    goals_left: playing === 'endless' ? null : { score: E.goalsLeft(game).score, ice: E.goalsLeft(game).ice, gems: Object.fromEntries(Object.entries(E.goalsLeft(game).collect || {}).map(([c, n]) => [NAMES[c], n])) },
    board: Array.from({ length: game.h }, (_, y) => Array.from({ length: game.w }, (_, x) => { const p = game.cells[y * game.w + x]; return p ? (p.c < 0 ? 'rainbow' : NAMES[p.c] + (p.s ? '+' + p.s : '')) : null; })),
    best_endless_score: state.best || null
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read the board', readOnly: true,
    description: 'Reads the match-three game: phase (idle, play, paused, over), mode (levels or endless), level, score, moves left, goals still open and the board as rows from top to bottom (null = hole; "+row", "+col", "+bomb" mark special gems, "rainbow" clears a whole colour).',
    execute: view
  });
  Tools.mcp.register({
    name: 'start_level', title: 'Start a level', label: 'mcp.start',
    description: 'Starts an unlocked level, or the endless game (level 0), as if the user pressed Play. Fails while a level with moves already made is running. Returns the state.',
    inputSchema: { type: 'object', properties: { level: { type: 'integer', minimum: 0, maximum: LEVELS.length, description: 'Level number from 1, or 0 for the endless game.' } }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => {
      if ((phase === 'play' || phase === 'paused') && playing === 'levels' && game.used) throw new Error('A level is being played. The user has to leave it first.');
      if (level > unlocked() + 1) throw new Error(`Level ${level} is still locked; the highest open level is ${unlocked() + 1}.`);
      if (level) { state.mode = 'levels'; state.level = level - 1; } else state.mode = 'endless';
      save(); start();
      return view();
    }
  });
  Tools.mcp.register({
    name: 'swap_gems', title: 'Swap two gems', label: 'mcp.swap',
    description: 'Swaps a gem with a neighbour in the running game, as if the user swiped it. Only swaps that line up at least three equal gems (or use a special gem) count; each costs a move. Returns the state after everything has fallen.',
    inputSchema: { type: 'object', properties: {
      column: { type: 'integer', minimum: 1, maximum: 7, description: 'Column of the gem, from the left.' }, row: { type: 'integer', minimum: 1, maximum: 8, description: 'Row of the gem, from the top.' },
      direction: { type: 'string', enum: ['left', 'right', 'up', 'down'] } }, required: ['column', 'row', 'direction'], additionalProperties: false },
    execute: ({ column, row, direction }) => {
      if (phase !== 'play') throw new Error('No game is running. Use start_level or let the user press Play.');
      while (queue.length) finishStep();
      if (phase !== 'play') return view();
      const from = (row - 1) * game.w + column - 1, d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction], to = beside(from, ...d);
      if (to === null || !E.valid(game, from, to)) throw new Error('This swap lines up nothing.');
      trySwap(from, to);
      return view();
    }
  });
})();
