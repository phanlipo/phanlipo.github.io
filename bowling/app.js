/* Bowling & Kegeln – page script: throwing, turns, score sheet, drawing, sounds, WebMCP.
   Ball and pins: engine.js (window.BowlEngine); scoring: rules.js (window.BowlRules). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      aim: 'Zielen', throw: 'Werfen', you: 'Du', player: 'Spieler {n}',
      rulesBowling: 'Zehn Frames, zehn Pins', rulesKegeln: '10 Würfe in die Vollen, 10 Abräumen',
      best: 'Bestwert: {n}', bestNone: 'Noch kein Bestwert', newBest: 'Neuer Bestwert!',
      points: '{n} Punkte', wood: '{n} Holz', won: 'Gewonnen!', lost: 'Verloren', draw: 'Unentschieden', wins: '{who} gewinnt', again: 'Nochmal',
      hint: 'Hochwischen wirft, seitlich ziehen verschiebt.', short: 'Schneller nach oben wischen, um zu werfen.',
      turn: '{who}: {what}', frame: 'Frame {n}, Wurf {k}', full: 'in die Vollen, Wurf {n} von 20', clear: 'Abräumen, Wurf {n} von 20', cpuTurn: 'Der Computer wirft …', resumed: 'Spiel fortgesetzt.',
      strike: 'Strike!', double: 'Double!', turkey: 'Turkey!', strikes: '{n} Strikes!', spare: 'Spare!', nine: 'Alle Neune!', wreath: 'Kranz!', cleared: 'Abgeräumt!',
      gutter: 'Rinne!', pudel: 'Pudel!', miss: 'Vorbei!',
      pins1: '1 Pin', pinsN: '{n} Pins', kegel1: '1 Kegel', kegelN: '{n} Kegel', said: '{who}: {what}',
      rackL: 'Es stehen {n}: {list}', sheetL: '{who}, {list}', sheetFrame: 'Frame {n}: {m}', sheetFull: 'Volle {n}', sheetClear: 'Abräumen {n}', fullShort: 'Volle', clearShort: 'Abr.',
      newQ: 'Laufendes Spiel abbrechen und neu beginnen?', clearQ: 'Bestwerte löschen?', clearedBest: 'Bestwerte gelöscht',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Bowling & Ninepins', newGame: 'New game', laneL: 'Lane', cvLabel: 'Lane with ball – swipe up to throw, arrow keys move the ball, Space aims and throws',
      gameL: 'Game', bowling: 'Bowling', kegeln: 'Ninepins', modeL: 'Players', solo: 'Alone', computer: 'Computer', group: 'Group', levelL: 'Computer strength', easy: 'Easy', medium: 'Medium', hard: 'Hard',
      countL: 'Number of players', play: 'Play', padL: 'Throw', left: 'left', spin: 'Spin', right: 'right', settingsH: 'Settings',
      bumpers: 'Bumpers instead of gutters (for kids; does not count as a best result)', sound: 'Sounds', vibrate: 'Vibrate when the ball hits', namesH: 'Names in the group', clearBest: 'Delete best results',
      aim: 'Aim', throw: 'Throw', you: 'You', player: 'Player {n}',
      rulesBowling: 'Ten frames, ten pins', rulesKegeln: '10 throws at all nine, 10 clearing',
      best: 'Best: {n}', bestNone: 'No best result yet', newBest: 'New best result!',
      points: '{n} points', wood: '{n} pins', won: 'You won!', lost: 'You lost', draw: 'A draw', wins: '{who} wins', again: 'Play again',
      hint: 'Swipe up to throw, drag sideways to move the ball.', short: 'Swipe up faster to throw.',
      turn: '{who}: {what}', frame: 'frame {n}, throw {k}', full: 'all nine, throw {n} of 20', clear: 'clearing, throw {n} of 20', cpuTurn: 'The computer is throwing …', resumed: 'Game continued.',
      strike: 'Strike!', double: 'Double!', turkey: 'Turkey!', strikes: '{n} strikes!', spare: 'Spare!', nine: 'All nine!', wreath: 'Wreath!', cleared: 'Cleared!',
      gutter: 'Gutter!', pudel: 'Gutter!', miss: 'Missed!',
      pins1: '1 pin', pinsN: '{n} pins', kegel1: '1 pin', kegelN: '{n} pins', said: '{who}: {what}',
      rackL: '{n} standing: {list}', sheetL: '{who}, {list}', sheetFrame: 'frame {n}: {m}', sheetFull: 'full {n}', sheetClear: 'clearing {n}', fullShort: 'Full', clearShort: 'Clear',
      newQ: 'Abandon the running game and start again?', clearQ: 'Delete the best results?', clearedBest: 'Best results deleted',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.BowlEngine, R = window.BowlRules, n0 = n => Tools.fmt(n, 0);

  /* ---------- Stored settings, best results and the running game ---------- */
  const LS = 'bowling.settings.v1', LS_GAME = 'bowling.game.v1';
  const GAMES = ['bowling', 'kegeln'], MODES = ['solo', 'cpu', 'group'], LEVELS = ['easy', 'medium', 'hard'];
  const settings = Object.assign({ game: 'bowling', mode: 'solo', level: 'medium', count: 2, names: [], bumpers: false, sound: true, vibrate: true, best: {} }, Tools.load(LS, {}));
  if (!GAMES.includes(settings.game)) settings.game = 'bowling';
  if (!MODES.includes(settings.mode)) settings.mode = 'solo';
  if (!LEVELS.includes(settings.level)) settings.level = 'medium';
  if (![2, 3, 4].includes(settings.count)) settings.count = 2;
  settings.names = Array.from({ length: 4 }, (_, i) => String((Array.isArray(settings.names) && settings.names[i]) || '').slice(0, 20));
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  const save = () => Tools.save(LS, settings);
  const bestOf = game => Math.max(0, Math.floor(settings.best[game]) || 0);

  /* ---------- Game ---------- */
  // phase: 'idle' (start card), 'play', 'over'. act within a game: 'aim', 'swing' (line swings, the button throws), 'roll', 'show' (result)
  let match = R.create('bowling', 1), mode = 'solo', level = 'medium', bumped = false, phase = 'idle', act = 'aim';
  let world = null, x = 0, drag = null, wait = 0, swing = 0, cam = 0, last = null, message = '', isBest = false;
  const spin = () => Number($('spin').value) / 100;
  const lane = () => E.GAMES[match.game];
  const isCpu = i => mode === 'cpu' && i === 1;
  const human = () => phase === 'play' && !isCpu(match.turn) && (act === 'aim' || act === 'swing');
  const nameOf = i => mode === 'group' ? settings.names[i].trim() || t('player', { n: n0(i + 1) }) : t(isCpu(i) ? 'computer' : 'you');

  function setPhase(p) {
    phase = p;
    if (p === 'play') Tools.wakeLock.hold('game'); else Tools.wakeLock.release('game');
    $('main').classList.toggle('setup', p !== 'play');
  }
  function newGame() {
    mode = settings.mode; level = settings.level; bumped = false; isBest = false;
    match = R.create(settings.game, mode === 'solo' ? 1 : mode === 'cpu' ? 2 : settings.count);
    $('spin').value = '0'; x = 0;
    setPhase('play'); saveGame();
    Tools.diag.log('new game', { game: match.game, mode, level, players: match.players.length });
    ready(t('hint'));
  }
  const saveGame = () => { if (phase === 'play' && !R.over(match)) Tools.save(LS_GAME, { mode, level, bumped, match }); else Tools.remove(LS_GAME); };
  function resumeGame() {
    const s = Tools.load(LS_GAME, null);
    if (!s) return;
    const want = { solo: n => n === 1, cpu: n => n === 2, group: n => n >= 2 }[s.mode];
    if (!R.valid(s.match) || !want || !want(s.match.players.length)) { Tools.remove(LS_GAME); return; }
    match = s.match; mode = s.mode; level = LEVELS.includes(s.level) ? s.level : 'medium'; bumped = !!s.bumped;
    setPhase('play');
    Tools.diag.log('game resumed', { game: match.game, mode });
    ready(t('resumed'));
  }
  function turnText() {
    const p = match.players[match.turn], n = p.rolls.length;
    let what;
    if (match.game === 'kegeln') what = t(n < R.FULL_THROWS ? 'full' : 'clear', { n: n0(n + 1) });
    else { const f = R.frames(p.rolls), k = f.findIndex(q => !q.done); what = t('frame', { n: n0(k + 1), k: n0(f[k].rolls.length + 1) }); }
    return t('turn', { who: nameOf(match.turn), what });
  }
  // The next throw: pins set up again, ball at the foul line
  function ready(hint = '') {
    world = null; act = 'aim'; drag = null; cam = 0; last = null; wait = 0;
    message = hint;
    if (isCpu(match.turn)) { wait = 0.9; startLoop(); }
    render(); draw();
  }
  function throwBall(shot) {
    const bumpers = settings.bumpers && !isCpu(match.turn);
    if (bumpers) bumped = true;
    // The deviation the player cannot control; the computer's is part of its plan
    world = E.createThrow(match.game, match.players[match.turn].left, isCpu(match.turn) ? shot : E.scatter(shot, 0.015, Math.random), bumpers);
    x = world.ball.x; act = 'roll'; drag = null; message = '';
    Tools.diag.log('throw', { x: r2(shot.x), target: r2(shot.target), spin: r2(shot.spin), speed: r2(shot.speed), cpu: isCpu(match.turn) });
    tone(90, 120, 0.12);
    render(); startLoop();
  }
  const r2 = v => Math.round(v * 100) / 100;
  function onEvent(e) {
    if (e.type === 'pin') { if (clicks++ < 3) tone(700 + Math.random() * 700, 45, Math.min(0.12, 0.02 + e.speed / 60), 'triangle'); }
    else if (e.type === 'gutter' || e.type === 'bumper') tone(110, 160, 0.12);
    else if (e.type === 'pit') tone(70, 200, 0.1);
    else if (e.type === 'done') result(e.knocked);
    if (settings.vibrate && e.type === 'pin' && !buzzed) { buzzed = true; Tools.vibrate(60); }
  }
  function wordFor(r, gutter) {
    if (r.kind === 'strike') return r.strikes > 3 ? t('strikes', { n: n0(r.strikes) }) : t(['strike', 'double', 'turkey'][r.strikes - 1]);
    if (r.kind === 'miss') return t(!gutter ? 'miss' : match.game === 'kegeln' ? 'pudel' : 'gutter');
    if (r.kind !== 'pins') return t(r.kind);
    return t((match.game === 'kegeln' ? 'kegel' : 'pins') + (r.n === 1 ? '1' : 'N'), { n: n0(r.n) });
  }
  function result(down) {
    const who = match.turn, r = R.enter(match, down);
    const gutter = world.ball.gutter;
    last = { who, down, word: () => wordFor(r, gutter) };
    act = 'show'; wait = r.kind === 'pins' ? 1.3 : 1.9;
    message = '';
    if (['strike', 'spare', 'nine', 'wreath', 'cleared'].includes(r.kind)) [523, 659, 784, 1047].forEach((f, i) => tone(f, 160, 0.1, 'triangle', i * 0.09));
    saveGame(); render();
  }
  function proceed() {
    if (!R.over(match)) { ready(); return; }
    const top = Math.max(...match.players.filter((_, i) => !isCpu(i)).map(p => R.score(match.game, p.rolls)));
    isBest = !bumped && top > bestOf(match.game);
    if (isBest) { settings.best[match.game] = top; save(); }
    Tools.diag.log('game over', { game: match.game, scores: match.players.map(p => R.score(match.game, p.rolls)) });
    world = null; last = null; act = 'aim'; cam = 0;
    setPhase('over'); render(); draw();
  }

  /* ---------- Score sheet, message, start card ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function renderSheet() {
    // While the result is shown the sheet stays with the player who threw
    const i = last ? last.who : match.turn, rolls = match.players[i].rolls, say = [], sheet = $('sheet');
    sheet.classList.toggle('frames', match.game === 'bowling');
    let cells;
    if (match.game === 'bowling') {
      const list = R.frames(rolls), now = list.findIndex(f => !f.done);
      cells = list.map((f, k) => {
        const m = R.marks(f.rolls);
        if (m.length) say.push(t('sheetFrame', { n: n0(k + 1), m: m.join(' ') + (f.total === null ? '' : ' = ' + n0(f.total)) }));
        return [m.join(' '), f.total === null ? '' : n0(f.total), k === now, n0(k + 1)];
      });
    } else {
      cells = R.blocks(rolls).map((b, k) => {
        const text = b.rolls.map(n => n ? n0(n) : '–').join(' ');
        if (b.rolls.length) say.push(t(b.full ? 'sheetFull' : 'sheetClear', { n: n0(k % 2 + 1) }) + ': ' + text + ' = ' + n0(b.sum));
        return [text, b.rolls.length ? n0(b.sum) : '', k === Math.floor(rolls.length / R.BLOCK), t(b.full ? 'fullShort' : 'clearShort') + ' ' + n0(k % 2 + 1)];
      });
    }
    sheet.replaceChildren(...cells.map(([m, s, now, no]) => { const d = el('div', now ? 'now' : ''); d.append(el('div', m ? 'marks' : 'marks no', m || no), el('div', 'sum', s)); return d; }));
    sheet.setAttribute('aria-label', t('sheetL', { who: nameOf(i), list: say.join('; ') || '–' }));
    $('players').classList.toggle('many', match.players.length > 2);
    $('players').replaceChildren(...match.players.map((p, k) => {
      const d = el('div', 'pl'); d.setAttribute('aria-current', String(k === i));
      d.append(el('span', 'name', nameOf(k)), el('b', '', n0(R.score(match.game, p.rolls))));
      return d;
    }));
  }
  // Pins still standing: in the throw that is shown, otherwise before the throw
  const standing = () => { const all = world ? world.pins.map(p => p.i) : match.players[match.turn].left; return last ? all.filter(i => !last.down.includes(i)) : all; };
  function renderRack() {
    const g = lane(), up = standing(), s = 34 / g.back / (match.game === 'bowling' ? 1.15 : 1);
    $('rack').innerHTML = g.spots.map(([px, py], i) => `<circle cx="${(26 + px * s).toFixed(1)}" cy="${(40 - py * s).toFixed(1)}" r="4"${up.includes(i) ? ' class="up"' : ''}/>`).join('');
    $('rack').setAttribute('aria-label', t('rackL', { n: n0(up.length), list: up.map(i => n0(i + 1)).join(', ') || '–' }));
  }
  function press(id, value) { for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === String(value))); }
  function renderPanel() {
    $('panel').hidden = phase === 'play';
    if (phase === 'play') return;
    const over = phase === 'over', places = R.ranking(match), unit = match.game === 'kegeln' ? 'wood' : 'points';
    let title = t('title');
    if (over) {
      const tie = places.length > 1 && places[1].place === 1;
      title = mode === 'solo' ? t(unit, { n: n0(places[0].score) }) : tie ? t('draw') : mode === 'cpu' ? t(places[0].i === 0 ? 'won' : 'lost') : t('wins', { who: nameOf(places[0].i) });
    }
    $('panelTitle').textContent = title;
    $('places').hidden = !over || mode === 'solo';
    $('places').replaceChildren(...(over ? places : []).map(p => { const li = el('li'); li.append(el('span', '', n0(p.place) + '.'), el('span', 'name', nameOf(p.i)), el('b', '', n0(p.score))); return li; }));
    press('games', settings.game); press('modes', settings.mode); press('levels', settings.level); press('counts', settings.count);
    $('levels').hidden = settings.mode !== 'cpu';
    $('counts').hidden = settings.mode !== 'group';
    $('rules').textContent = t(settings.game === 'bowling' ? 'rulesBowling' : 'rulesKegeln');
    const b = bestOf(settings.game);
    $('best').textContent = over && isBest && match.game === settings.game ? t('newBest') : b ? t('best', { n: n0(b) }) : t('bestNone');
    $('startLabel').textContent = t(over ? 'again' : 'play');
  }
  function render() {
    $('lane').dataset.phase = phase; $('lane').dataset.act = act;
    renderPanel(); renderSheet(); renderRack(); renderPad();
    const text = phase !== 'play' ? '' : last ? t('said', { who: nameOf(last.who), what: last.word() }) : isCpu(match.turn) ? t('cpuTurn') : act === 'roll' ? '' : message || turnText();
    if ($('msg').textContent !== text) $('msg').textContent = text;
    $('flash').hidden = !last;
    $('flash').textContent = last ? last.word() : '';
  }
  function renderPad() {
    $('btnThrow').disabled = !human();
    $('spin').disabled = !human();
    $('throwLabel').textContent = t(act === 'swing' ? 'throw' : 'aim');
  }
  for (const [id, key] of [['games', 'game'], ['modes', 'mode'], ['levels', 'level'], ['counts', 'count']]) for (const b of $(id).children) b.addEventListener('click', () => {
    settings[key] = key === 'count' ? Number(b.dataset.v) : b.dataset.v; save(); renderPanel();
    if (phase === 'idle') { match = R.create(settings.game, 1); draw(); }
  });
  $('btnStart').addEventListener('click', () => { unlock(); newGame(); cv.focus({ preventScroll: true }); });
  $('btnNew').addEventListener('click', async () => {
    if (phase === 'play' && match.players.some(p => p.rolls.length) && !await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    Tools.menu.close();
    stopLoop(); world = null; last = null; act = 'aim'; cam = 0; drag = null;
    setPhase('idle'); saveGame(); match = R.create(settings.game, 1); render(); draw();
  });
  for (const [id, key] of [['optBumpers', 'bumpers'], ['optSound', 'sound'], ['optVibrate', 'vibrate']]) {
    $(id).checked = settings[key];
    $(id).addEventListener('change', e => { settings[key] = e.target.checked; save(); draw(); });
  }
  for (let i = 0; i < 4; i++) {
    const d = el('div', 'form-field'), l = el('label'), f = el('input');
    l.htmlFor = f.id = 'name' + (i + 1); f.type = 'text'; f.maxLength = 20; f.autocomplete = 'off'; f.value = settings.names[i];
    f.addEventListener('input', () => { settings.names[i] = f.value; save(); render(); });
    d.append(l, f); $('names').append(d);
  }
  const renderNames = () => document.querySelectorAll('#names label').forEach((l, i) => { l.textContent = t('player', { n: n0(i + 1) }); });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = {}; save(); render(); Tools.toast(t('clearedBest')); Tools.menu.close();
  });

  /* ---------- Input: sideways moves the ball, a swipe up throws; or the button: line swings, second press throws ---------- */
  const cv = $('cv'), ctx = cv.getContext('2d');
  const TAP = 10, SHORT = 40, MEDIUM = 8;   // px: until the direction of the finger is clear; shorter swipes don't throw; m/s
  const unlock = () => { if (settings.sound) Tools.audio.unlock(); };
  const limit = () => lane().width / 2 - lane().ball.r;
  function moveTo(v) { x = Math.max(-limit(), Math.min(limit(), v)); draw(); }
  // The line from the ball in the direction of the finger, on the screen, up to the row of the front pin
  function swipeTarget() {
    const dx = drag.now.x - drag.x, dy = drag.now.y - drag.y, from = project(x, 0, 0), to = project(0, lane().len, 0);
    return Math.max(-2, Math.min(2, (from.x + dx / Math.min(-1, dy) * (to.y - from.y) - to.x) / to.s));
  }
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    unlock();
    if (!human() || act !== 'aim' || drag) return;
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const p = { x: e.clientX, y: e.clientY, at: performance.now() };
    drag = { id: e.pointerId, x: p.x, y: p.y, from: x, kind: '', now: p, trail: [p] };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = drag.now = { x: e.clientX, y: e.clientY, at: performance.now() }, dx = now.x - drag.x, dy = now.y - drag.y;
    drag.trail.push(now);
    while (drag.trail.length > 2 && now.at - drag.trail[1].at > 100) drag.trail.shift();
    if (!drag.kind) { if (Math.hypot(dx, dy) < TAP) return; drag.kind = Math.abs(dx) > Math.abs(dy) ? 'move' : 'throw'; }
    if (drag.kind === 'move') moveTo(drag.from + dx / project(0, 0, 0).s); else draw();
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, target = d.kind === 'throw' ? swipeTarget() : 0, a = d.trail[0], ms = performance.now() - a.at;
    drag = null;
    if (d.kind !== 'throw') return;
    if (d.y - d.now.y < SHORT) { message = t('short'); render(); draw(); return; }
    // Speed over the last tenth of a second, relative to the height of the lane on the screen
    const v = ms > 0 ? Math.hypot(d.now.x - a.x, d.now.y - a.y) / ms * 600 / geo.h : 1;
    throwBall({ x, target, spin: spin(), speed: E.SPEED_MIN + (v - 0.3) * 3.2 });
  });
  cv.addEventListener('pointercancel', () => { drag = null; draw(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // One sweep there and back takes 2.6 s and starts at the left
  const swingTarget = () => -Math.cos(swing * 2 * Math.PI / 2.6) * lane().width * 0.6;
  function pressThrow() {
    unlock();
    if (!human() || drag) return;
    if (act === 'aim') { act = 'swing'; swing = 0; message = ''; render(); startLoop(); }
    else throwBall({ x, target: swingTarget(), spin: spin(), speed: MEDIUM });
  }
  $('btnThrow').addEventListener('click', pressThrow);
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: -0.04, ArrowRight: 0.04 }[e.key];
    if (k && human()) { e.preventDefault(); moveTo(x + k); }
    else if (e.key === ' ' && phase === 'play') { e.preventDefault(); if (!e.repeat) pressThrow(); }
  });

  /* ---------- Loop: runs only while something moves ---------- */
  let raf = 0, before = 0, acc = 0, clicks = 0, buzzed = false, rumble = 0;
  function startLoop() { if (!raf) { before = 0; acc = 0; raf = requestAnimationFrame(frame); } }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    const dt = before ? Math.min(0.05, Math.max(0, (now - before) / 1000)) : E.DT;
    before = now;
    if (act === 'swing') swing += dt;
    else if (act === 'roll') {
      if (!world.time) { buzzed = false; rumble = 0; }
      acc += dt; clicks = 0;
      while (acc >= E.DT && act === 'roll') { acc -= E.DT; for (const e of E.step(world)) onEvent(e); }
      if (world.ball.on && world.time > rumble) { rumble = world.time + 0.09; tone(55 + Math.random() * 12, 110, 0.05); }
    } else if (wait > 0) {
      wait -= dt;
      if (wait <= 0) { if (act === 'show') proceed(); else if (phase === 'play' && isCpu(match.turn)) throwBall(E.plan(match.game, match.players[match.turn].left, level, Math.random)); }
    }
    moveCamera(dt);
    draw();
    if (act !== 'aim' || wait > 0) startNext();
  }
  const startNext = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function tone(freq, ms, vol, type = 'sine', at = 0) { if (settings.sound) Tools.audio.tone({ freq, ms, type, vol, at }); }

  /* ---------- Drawing: perspective from behind the foul line ----------
     The long way to the pins is drawn shortened (SHRINK), otherwise they would be tiny on a phone; from 1 m before the
     front pin on everything is to scale. The camera follows the ball and stops in front of the pins. */
  const SHRINK = 0.3, NEAR = 2.6;
  let colors = {}, geo = { w: 1, h: 1, dpr: 1, f: 1, H: 1, top: 0 };
  const col = name => colors[name] ??= getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const along = y => { const k = lane().len - 1; return y < k ? y * SHRINK : k * SHRINK + y - k; };
  function project(px, py, z) {
    const s = geo.f / Math.max(0.6, NEAR + along(py) - cam);
    return { x: geo.w / 2 + px * s, y: geo.top + (geo.H - z) * s, s };
  }
  function moveCamera(dt) {
    if (act !== 'roll' || !world) return;
    const end = along(lane().len) - 1, to = Math.max(0, Math.min(end, along(world.ball.y) - 0.5));
    // Without motion: one cut shortly before the pins
    if (Tools.reducedMotion()) cam = world.ball.y > lane().len * 0.8 ? end : 0;
    else cam += (to - cam) * Math.min(1, dt * 7);
  }
  function resize() {
    const r = $('lane').getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    geo = { w: Math.max(1, r.width), h: Math.max(1, r.height), dpr };
    draw();
  }
  function quad(points, fill) {
    ctx.beginPath();
    points.forEach(([a, b, c = 0], i) => { const p = project(a, b, c); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  const strip = (a, b, y0, y1, fill) => quad([[a, y0], [a, y1], [b, y1], [b, y0]], fill);
  function drawHall() {
    const g = lane(), e = g.width / 2, out = e + g.gutter, end = g.len + g.back + E.PIT, y0 = -6, back = project(0, end, 0);
    const wall = ctx.createLinearGradient(0, 0, 0, back.y);
    wall.addColorStop(0, col('--hall')); wall.addColorStop(1, col('--hall-2'));
    ctx.fillStyle = wall; ctx.fillRect(0, 0, geo.w, back.y);
    ctx.fillStyle = col('--floor'); ctx.fillRect(0, back.y, geo.w, geo.h - back.y);
    // Pit behind the pins and the panel above it
    quad([[-out, end], [out, end], [out, end, 0.75], [-out, end, 0.75]], col('--pit'));
    quad([[-out - 0.12, end, 0.68], [out + 0.12, end, 0.68], [out + 0.12, end, 1.2], [-out - 0.12, end, 1.2]], col('--mask'));
    for (let i = -2; i <= 2; i++) { const p = project(i * out * 0.42, end, 0.94); ctx.beginPath(); ctx.arc(p.x, p.y, 0.09 * p.s, 0, 2 * Math.PI); ctx.fillStyle = col('--mask-2'); ctx.fill(); }
    for (const s of [-1, 1]) {
      strip(s * e, s * out, 0, end, col('--gutter'));
      strip(s * (e + g.gutter * 0.3), s * (e + g.gutter * 0.7), 0, end, col('--gutter-2'));
      // Side walls next to the pins
      quad([[s * out, g.len - 0.5], [s * out, end], [s * out, end, 0.68], [s * out, g.len - 0.5, 0.3]], col('--pit'));
    }
    strip(-e, e, y0, end, col('--lane'));
    const boards = 10;
    for (let i = 0; i < boards; i += 2) strip(-e + i * g.width / boards, -e + (i + 1) * g.width / boards, y0, end, col('--lane-2'));
    strip(-out, out, -0.12, 0, col('--lane-line'));
    for (let i = -3; i <= 3; i++) {
      const ax = i * g.width / 8, ay = 7 - Math.abs(i) * 0.7;
      quad([[ax - 0.025, ay], [ax, ay + 1.3], [ax + 0.025, ay]], col('--lane-line'));
    }
    if (phase === 'play' && settings.bumpers) for (const s of [-1, 1]) quad([[s * e, 0], [s * e, g.len - 0.3], [s * e, g.len - 0.3, 0.12], [s * e, 0, 0.12]], col('--bumper'));
  }
  // Outline of a pin: [height, radius] from the foot to the head, m
  const SHAPES = {
    bowling: { h: 0.38, head: 0.345, belly: 0.115, band: [0.262, 0.285], pts: [[0, 0.027], [0.05, 0.044], [0.115, 0.06], [0.18, 0.048], [0.245, 0.025], [0.3, 0.027], [0.345, 0.032], [0.375, 0.018]] },
    kegeln: { h: 0.4, head: 0.36, belly: 0.13, band: [0.19, 0.225], pts: [[0, 0.032], [0.06, 0.046], [0.13, 0.052], [0.21, 0.042], [0.29, 0.02], [0.32, 0.022], [0.36, 0.034], [0.395, 0.018]] },
  };
  function drawPin(p) {
    const k = SHAPES[match.game], g = lane().pin, s = Math.sin(p.tilt), c = Math.cos(p.tilt), ux = Math.cos(p.a), uy = Math.sin(p.a);
    const fx = p.x - ux * g.low * s, fy = p.y - uy * g.low * s, lift = 0.05 * s;
    const at = z => project(fx + ux * z * s, fy + uy * z * s, lift + z * c);
    const foot = at(0), top = at(k.h), l = Math.hypot(top.x - foot.x, top.y - foot.y) || 1, nx = -(top.y - foot.y) / l, ny = (top.x - foot.x) / l;
    const sh = project(p.x, p.y, 0);
    ctx.fillStyle = col('--shadow'); ctx.beginPath(); ctx.ellipse(sh.x, sh.y, (0.06 + 0.1 * s * Math.abs(ux)) * sh.s, 0.03 * sh.s, 0, 0, 2 * Math.PI); ctx.fill();
    const path = new Path2D(), left = [], right = [];
    for (const [z, r] of k.pts) { const q = at(z); left.push([q.x + nx * r * q.s, q.y + ny * r * q.s]); right.unshift([q.x - nx * r * q.s, q.y - ny * r * q.s]); }
    left.concat(right).forEach(([a, b], i) => i ? path.lineTo(a, b) : path.moveTo(a, b)); path.closePath();
    const round = new Path2D();
    for (const [z, r] of [[k.belly, 0.057], [k.head, 0.034]]) { const q = at(z); round.moveTo(q.x + r * q.s, q.y); round.arc(q.x, q.y, r * q.s, 0, 2 * Math.PI); }
    ctx.lineJoin = 'round'; ctx.strokeStyle = col('--pin-edge'); ctx.lineWidth = Math.max(1.5, 0.012 * foot.s);
    ctx.stroke(path); ctx.stroke(round);
    ctx.fillStyle = col(match.game === 'kegeln' && p.i === E.KING ? '--king' : '--pin'); ctx.fill(path); ctx.fill(round);
    ctx.strokeStyle = col('--pin-band'); ctx.lineWidth = Math.max(1, 0.011 * foot.s); ctx.beginPath();
    for (const z of k.band) { const q = at(z), r = 0.023 + (match.game === 'kegeln' ? 0.018 : 0); ctx.moveTo(q.x + nx * r * q.s, q.y + ny * r * q.s); ctx.lineTo(q.x - nx * r * q.s, q.y - ny * r * q.s); }
    ctx.stroke();
  }
  function drawBall(bx, by, roll, gutter) {
    const r = lane().ball.r, q = project(bx, by, gutter ? r * 0.4 : r), R0 = r * q.s, name = match.game === 'kegeln' ? '--kball' : '--ball', f = project(bx, by, 0);
    if (!gutter) { ctx.fillStyle = col('--shadow'); ctx.beginPath(); ctx.ellipse(f.x, f.y, R0, R0 * 0.35, 0, 0, 2 * Math.PI); ctx.fill(); }
    const shine = ctx.createRadialGradient(q.x - R0 * 0.35, q.y - R0 * 0.4, R0 * 0.1, q.x, q.y, R0);
    shine.addColorStop(0, col(name + '-2')); shine.addColorStop(1, col(name));
    ctx.fillStyle = shine; ctx.beginPath(); ctx.arc(q.x, q.y, R0, 0, 2 * Math.PI); ctx.fill();
    // Finger holes turn with the ball: visible while they face the camera
    ctx.fillStyle = col('--hole');
    for (const [hx, ha] of [[-0.18, 0], [0.18, 0], [0, 0.45]]) {
      const a = 0.7 + ha - roll, front = Math.cos(a);
      if (front > 0.1) { ctx.beginPath(); ctx.ellipse(q.x + hx * R0, q.y - Math.sin(a) * R0 * 0.95, R0 * 0.1, R0 * 0.1 * front, 0, 0, 2 * Math.PI); ctx.fill(); }
    }
  }
  function drawAim(target) {
    const g = lane(), n = 16;
    ctx.fillStyle = col('--aim');
    for (let i = 1; i <= n; i++) {
      // Evenly spaced on the screen: straight from the ball to the row of the front pin
      const a = project(x, 0, 0), b = project(target, g.len, 0), u = i / n;
      ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, i === n ? 6 : 3.2 - u, 0, 2 * Math.PI); ctx.fill();
    }
  }
  function draw() {
    const { w, h, dpr } = geo, g = lane();
    // The foul line at 80 % of the height; the lane with its gutters fills a phone held upright
    geo.f = Math.min(w / (g.width + 2 * g.gutter + 0.3), h / 1.5) * NEAR;
    geo.H = Math.max(0.9, Math.min(2.2, h * 0.64 * NEAR / geo.f)); geo.top = h * 0.8 - geo.H * geo.f / NEAR;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawHall();
    const pins = world ? world.pins.filter(p => p.on) : (phase === 'play' ? match.players[match.turn].left : E.all(match.game)).map(i => ({ i, x: g.spots[i][0], y: g.len + g.spots[i][1], tilt: 0, a: 0 }));
    const things = pins.map(p => ({ y: p.y, fn: () => drawPin(p) }));
    if (world ? world.ball.on : phase === 'play') { const b = world ? world.ball : { x, y: 0, roll: 0, gutter: 0 }; things.push({ y: b.y, fn: () => drawBall(b.x, b.y, b.roll, b.gutter) }); }
    if (act === 'swing') drawAim(swingTarget()); else if (drag?.kind === 'throw' && drag.y - drag.now.y >= SHORT) drawAim(swipeTarget());
    things.sort((a, b) => b.y - a.y).forEach(o => o.fn());
  }

  renderNames(); resumeGame(); render();
  if (phase === 'idle') match = R.create(settings.game, 1);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe($('lane')); else window.addEventListener('resize', resize);
  resize();
  Tools.theme.onChange(() => { colors = {}; draw(); });
  Tools.onLang(() => { renderNames(); message = ''; render(); });
  Tools.diag.info(() => ({ phase, act, game: match.game, mode, level, turn: match.turn, rolls: match.players.map(p => p.rolls.length), ballX: r2(x), spin: spin(), bumpers: settings.bumpers, size: [geo.w, geo.h].map(Math.round) }));

  /* ---------- WebMCP ---------- */
  const GAME_NAMES = { bowling: 'bowling', kegeln: 'ninepins' }, MODE_NAMES = { solo: 'alone', cpu: 'computer', group: 'group' };
  const keyOf = (o, v) => Object.keys(o).find(k => o[k] === v);
  const playerName = i => mode === 'group' ? 'player_' + (i + 1) : isCpu(i) ? 'computer' : 'you';
  const state = () => {
    const live = phase !== 'idle';
    return {
      phase, game: GAME_NAMES[live ? match.game : settings.game], mode: MODE_NAMES[live ? mode : settings.mode], level: live ? level : settings.level,
      turn: phase === 'play' ? playerName(match.turn) : null, ball_rolling: act === 'roll',
      pins_standing: phase === 'play' ? standing().map(i => i + 1) : null,
      players: live ? match.players.map((p, i) => ({ name: playerName(i), score: R.score(match.game, p.rolls), throws: p.rolls.slice() })) : null,
      winners: phase === 'over' ? R.ranking(match).filter(r => r.place === 1).map(r => playerName(r.i)) : null,
      next_game: { game: GAME_NAMES[settings.game], mode: MODE_NAMES[settings.mode], level: settings.level, players: settings.count },
      best: { bowling: bestOf('bowling') || null, ninepins: bestOf('kegeln') || null },
    };
  };
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the bowling game: phase (idle, play, over), game (bowling = ten frames; ninepins = German Kegeln, 10 throws at all nine pins and 10 clearing), mode (alone, computer = the user plays against the computer, group = people taking turns on one device), whose turn it is, numbers of the pins that stand (1 = front), score and pins per throw of each player, winners, the settings for the next game and the best results.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets game, mode, computer strength and/or number of players in a group for the next game, as on the start card. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      game: { type: 'string', enum: Object.values(GAME_NAMES), description: 'bowling (ten pins) or ninepins (German Kegeln).' },
      mode: { type: 'string', enum: Object.values(MODE_NAMES), description: 'alone, computer or group.' },
      level: { type: 'string', enum: LEVELS, description: 'Strength of the computer player.' },
      players: { type: 'integer', minimum: 2, maximum: 4, description: 'Number of players in mode group.' }
    }, additionalProperties: false },
    execute: ({ game: g, mode: m, level: l, players: n } = {}) => {
      if (g) settings.game = keyOf(GAME_NAMES, g);
      if (m) settings.mode = keyOf(MODE_NAMES, m);
      if (l) settings.level = l;
      if (n) settings.count = n;
      save(); if (phase === 'idle') match = R.create(settings.game, 1);
      render(); draw();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The players then throw themselves; the agent cannot throw. Returns the game state.',
    execute: () => { stopLoop(); newGame(); return state(); }
  });
})();
