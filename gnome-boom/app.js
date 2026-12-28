/* Wichtel-Wumms – page script: game flow, steering cross, keyboard, sounds, best scores, WebMCP.
   Rules without DOM: engine.js (window.GnomeEngine), picture: draw.js (window.GnomeDraw). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      introAdventure: 'Sprenge Kisten, erwische alle Monster und finde die Tür.', introCpu: 'Wer als Letzter steht, gewinnt die Runde.',
      introTwo: 'Zwei an einem Gerät: Blau links, Rot rechts.',
      levelN: 'Level {n}', roundN: 'Runde {n}', wallsIn: 'Mauern in {n} s', wallsNow: 'Mauern fallen',
      paused: 'Pause', resume: 'Weiterspielen', again: 'Nochmal', nextLevel: 'Nächstes Level', nextRound: 'Nächste Runde',
      cleared: 'Level geschafft!', gameOver: 'Spiel vorbei', roundTo: 'Runde an {who}', roundYou: 'Runde gewonnen!', draw: 'Unentschieden', matchTo: '{who} gewinnt', won: 'Gewonnen!', lost: 'Verloren',
      points: '{n} Punkte', bestLine: 'Bestwert: {n} Punkte', newBest: 'Neuer Bestwert!', noBest: 'Noch kein Bestwert.',
      record: 'Bilanz ({level}): {w} gewonnen, {l} verloren', recordNone: 'Noch keine Spiele gegen „{level}“.', firstTo: 'Wer zuerst {n} Runden hat, gewinnt.', firstTo1: 'Eine Runde entscheidet.',
      blue: 'Blau', red: 'Rot', yellow: 'Gelb', green: 'Grün', you: 'Du', winsL: '{who}: {n}',
      livesL: 'Leben: {n}', lifeLost: 'Leben verloren, noch {n}', doorOpen: 'Alle Monster weg – die Tür ist offen.',
      bombsL: 'Bomben: {n}', rangeL: 'Reichweite: {n}', speedL: 'Tempo: {n}',
      newQ: 'Laufendes Spiel abbrechen und neu beginnen?', clearQ: 'Bestwert, erreichtes Level und Bilanz löschen?', clearedBest: 'Bestwerte gelöscht',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Gnome Boom', pause: 'Pause', newGame: 'New game', fieldL: 'Playing field', cvLabel: 'Maze with gnomes, crates and bombs', scoreLabel: 'Score',
      modeL: 'Mode', adventure: 'Adventure', cpu: 'Computer', two: 'Two of us', strengthL: 'Computer strength', easy: 'Easy', medium: 'Medium', hard: 'Hard',
      foesL: 'Computer opponents', startL: 'Start', play: 'Play', padL: 'Controls', upL: 'Up', leftL: 'Left', downL: 'Down', rightL: 'Right', bombL: 'Place bomb',
      up1L: 'Red up', left1L: 'Red left', down1L: 'Red down', right1L: 'Red right', bomb1L: 'Red places bomb', statsL: 'Your equipment',
      settingsH: 'Settings', roundsL: 'Rounds needed to win (duel)', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate when hit', clearBest: 'Delete best scores',
      introAdventure: 'Blow up crates, catch all monsters and find the door.', introCpu: 'The last one standing wins the round.',
      introTwo: 'Two on one device: blue on the left, red on the right.',
      levelN: 'Level {n}', roundN: 'Round {n}', wallsIn: 'Walls in {n} s', wallsNow: 'Walls falling',
      paused: 'Paused', resume: 'Resume', again: 'Play again', nextLevel: 'Next level', nextRound: 'Next round',
      cleared: 'Level cleared!', gameOver: 'Game over', roundTo: 'Round to {who}', roundYou: 'Round won!', draw: 'Draw', matchTo: '{who} wins', won: 'You won!', lost: 'You lost',
      points: '{n} points', bestLine: 'Best: {n} points', newBest: 'New best score!', noBest: 'No best score yet.',
      record: 'Record ({level}): {w} won, {l} lost', recordNone: 'No games against “{level}” yet.', firstTo: 'First to {n} rounds wins.', firstTo1: 'One round decides.',
      blue: 'Blue', red: 'Red', yellow: 'Yellow', green: 'Green', you: 'You', winsL: '{who}: {n}',
      livesL: 'Lives: {n}', lifeLost: 'Life lost, {n} left', doorOpen: 'All monsters gone – the door is open.',
      bombsL: 'Bombs: {n}', rangeL: 'Range: {n}', speedL: 'Speed: {n}',
      newQ: 'Abandon the running game and start again?', clearQ: 'Delete best score, level reached and record?', clearedBest: 'Best scores deleted',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.GnomeEngine, D = window.GnomeDraw, num = n => Tools.fmt(n, 0);
  const all = sel => document.querySelectorAll(sel);

  /* ---------- Stored settings and best scores ---------- */
  const LS = 'gnome-boom.settings.v1';
  const MODES = ['adventure', 'cpu', 'two'], LEVELS = ['easy', 'medium', 'hard'], ROUNDS = [1, 3, 5];
  const settings = Object.assign({ mode: 'adventure', strength: 'easy', foes: 2, foesTwo: 0, rounds: 3, fromReached: false, sound: true, fullscreen: true, vibrate: true, best: 0, reached: 1, record: {} }, Tools.load(LS, {}));
  const whole = (v, min, max, def) => Number.isInteger(v) && v >= min && v <= max ? v : def;
  if (!MODES.includes(settings.mode)) settings.mode = 'adventure';
  if (!LEVELS.includes(settings.strength)) settings.strength = 'easy';
  if (!ROUNDS.includes(settings.rounds)) settings.rounds = 3;
  settings.foes = whole(settings.foes, 1, 3, 2); settings.foesTwo = whole(settings.foesTwo, 0, 2, 0);
  settings.best = whole(settings.best, 0, 1e9, 0); settings.reached = whole(settings.reached, 1, 9999, 1);
  if (!settings.record || typeof settings.record !== 'object') settings.record = {};
  const save = () => { if (!Tools.save(LS, settings)) Tools.notSaved(); };
  const rec = l => { const r = settings.record[l] || {}; return { w: whole(r.w, 0, 1e9, 0), l: whole(r.l, 0, 1e9, 0) }; };
  const foes = () => settings.mode === 'two' ? settings.foesTwo : settings.foes;

  /* ---------- Game state ---------- */
  const cv = $('cv'), field = $('field');
  // Phases: idle → play ⇄ paused → between (level cleared or round over) → play … → over
  let phase = 'idle', match = null, game = null, newBest = false;
  // The longer side of the maze follows the longer side of the free area
  const size = () => { const r = field.getBoundingClientRect(); return r.width > r.height ? { w: 13, h: 11 } : { w: 11, h: 13 }; };
  function makeGame() {
    if (match.mode === 'adventure') return E.createAdventure({ ...size(), level: match.start });
    const people = match.mode === 'two' ? 2 : 1;
    return E.createDuel({ ...size(), players: Array.from({ length: people + match.foes }, (_, i) => ({ bot: i < people ? null : match.strength })) });
  }
  const newMatch = () => ({ mode: settings.mode, strength: settings.strength, foes: foes(), rounds: settings.rounds, start: settings.fromReached ? settings.reached : 1,
    round: 1, wins: Array((settings.mode === 'two' ? 2 : 1) + foes()).fill(0) });
  function begin(next) { game = next; clearInput(); resize(); setPhase('play'); }
  function newGame() {
    match = newMatch(); newBest = false;
    begin(makeGame());
    Tools.diag.log('new game', { mode: match.mode, strength: match.strength, foes: match.foes, rounds: match.rounds, start: match.start });
    say(match.mode === 'adventure' ? t('levelN', { n: num(game.level) }) : match.rounds === 1 ? t('firstTo1') : t('firstTo', { n: num(match.rounds) }));
  }
  function goOn() {
    if (match.mode === 'adventure') { begin(E.nextLevel(game)); say(t('levelN', { n: num(game.level) })); }
    else { match.round++; begin(makeGame()); say(t('roundN', { n: num(match.round) })); }
  }
  function setPhase(p) {
    phase = p; field.dataset.phase = p;
    if (p === 'play') { last = 0; if (!raf) raf = requestAnimationFrame(frame); Tools.wakeLock.hold('game'); }
    else { if (raf) cancelAnimationFrame(raf); raf = 0; Tools.wakeLock.release('game'); clearInput(); }
    document.body.classList.toggle('playing', p === 'play');
    render();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }
  const say = s => { $('status').textContent = s; };
  const COLORS = ['blue', 'red', 'yellow', 'green'];
  const nameOf = i => match.mode === 'cpu' && i === 0 ? t('you') : t(COLORS[i]);

  function finished() {
    let p = 'over';
    if (match.mode === 'adventure') {
      const won = game.winner === 0;
      if (game.score > settings.best) { settings.best = game.score; newBest = true; }
      settings.reached = Math.max(settings.reached, game.level + (won ? 1 : 0));
      save();
      if (won) p = 'between';
      melody(won ? [523, 659, 784, 1047] : [392, 330, 262]);
      Tools.diag.log(won ? 'level cleared' : 'game over', { level: game.level, score: game.score });
    } else {
      if (game.winner !== null) match.wins[game.winner]++;
      if (game.winner === null || match.wins[game.winner] < match.rounds) p = 'between';
      else if (match.mode === 'cpu') {
        const r = rec(match.strength);
        if (game.winner === 0) r.w++; else r.l++;
        settings.record[match.strength] = r; save();
      }
      melody(game.winner === null ? [330, 330] : game.winner === 0 || match.mode === 'two' ? [523, 659, 784] : [392, 330, 262]);
      Tools.diag.log('round over', { winner: game.winner, wins: match.wins.slice() });
    }
    setPhase(p);
    say($('panelTitle').textContent);
  }

  /* ---------- Score line, equipment, panel ---------- */
  const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  function renderHud() {
    const on = phase !== 'idle', adv = on && match.mode === 'adventure';
    $('btnPause').hidden = phase !== 'play';
    $('hudScore').hidden = on && !adv; $('hudWins').hidden = !on || adv; $('hudLives').hidden = !adv; $('hudRight').hidden = adv;
    setText($('hudLeft'), !on ? '' : adv ? t('levelN', { n: num(game.level) }) : t('roundN', { n: num(match.round) }));
    setText($('hudScore'), adv ? num(game.score) : '');
    setText($('livesN'), adv ? num(game.lives) : '');
    if (adv) $('hudLives').title = t('livesL', { n: num(game.lives) });
    const left = on && !adv ? Math.ceil(E.SHRINK_AT - game.time) : 0;
    setText($('hudRight'), !on || adv ? '' : left > 0 ? t('wallsIn', { n: num(left) }) : t('wallsNow'));
    all('#hudWins .win').forEach((el, i) => {
      el.hidden = !on || adv || i >= match.wins.length;
      if (el.hidden) return;
      setText(el.querySelector('b'), num(match.wins[i]));
      el.classList.toggle('out', !game.actors[i].alive);
      el.title = t('winsL', { who: nameOf(i), n: num(match.wins[i]) });
    });
    const a = on ? game.actors[0] : { bombs: 1, range: 2, speed: 0 };
    setText($('stBombs'), num(a.bombs)); setText($('stRange'), num(a.range)); setText($('stSpeed'), num(a.speed + 1));
    $('stBombs').parentElement.title = t('bombsL', { n: num(a.bombs) }); $('stRange').parentElement.title = t('rangeL', { n: num(a.range) }); $('stSpeed').parentElement.title = t('speedL', { n: num(a.speed + 1) });
  }
  const press = (sel, key, value) => { for (const b of all(sel)) b.setAttribute('aria-pressed', String(b.dataset[key] === String(value))); };
  function renderPanel() {
    $('panel').hidden = phase === 'play';
    if (phase === 'play') return;
    const choose = phase === 'idle' || phase === 'over', adv = settings.mode === 'adventure', was = phase !== 'idle' && match.mode === 'adventure';
    let title = t('title'), big = '';
    if (phase === 'paused') title = t('paused');
    else if (phase === 'between') title = was ? t('cleared') : game.winner === null ? t('draw') : match.mode === 'cpu' && game.winner === 0 ? t('roundYou') : t('roundTo', { who: nameOf(game.winner) });
    else if (phase === 'over') title = was ? t('gameOver') : match.mode === 'cpu' ? t(game.winner === 0 ? 'won' : 'lost') : t('matchTo', { who: nameOf(game.winner) });
    if (phase !== 'idle') big = was ? t('points', { n: num(game.score) }) : match.wins.map(num).join(' : ');
    $('panelTitle').textContent = title;
    $('panelScore').hidden = !big; $('panelScore').textContent = big;
    $('panelText').hidden = phase !== 'idle'; $('panelText').textContent = t(adv ? 'introAdventure' : settings.mode === 'cpu' ? 'introCpu' : 'introTwo');
    $('modes').hidden = !choose; press('#modes button', 'mode', settings.mode);
    $('strength').hidden = !choose || adv || !foes(); press('#strength button', 'level', settings.strength);
    $('foesRow').hidden = !choose || adv; press('#foes button', 'n', foes());
    for (const b of all('#foes button')) b.hidden = settings.mode === 'two' ? b.dataset.n === '3' : b.dataset.n === '0';
    $('starts').hidden = !choose || !adv || settings.reached < 2; press('#starts button', 'reached', settings.fromReached);
    $('start1').textContent = t('levelN', { n: num(1) }); $('startN').textContent = t('levelN', { n: num(settings.reached) });
    const r = rec(settings.strength), level = t(settings.strength);
    $('best').hidden = !choose || settings.mode === 'two';
    $('best').textContent = !adv ? r.w + r.l ? t('record', { level, w: num(r.w), l: num(r.l) }) : t('recordNone', { level })
      : phase === 'over' && was && newBest ? t('newBest') : settings.best ? t('bestLine', { n: num(settings.best) }) : t('noBest');
    $('startLabel').textContent = phase === 'paused' ? t('resume') : phase === 'between' ? t(was ? 'nextLevel' : 'nextRound') : phase === 'over' ? t('again') : t('play');
  }
  function renderPad() {
    const two = (phase === 'idle' || phase === 'over' ? settings.mode : match.mode) === 'two';
    $('pad').classList.toggle('two', two); $('pad1').hidden = !two; $('stats').hidden = two;
  }
  function renderSettings() {
    press('#optRounds button', 'v', settings.rounds);
    $('optSound').checked = settings.sound; $('optVibrate').checked = settings.vibrate; $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  function render() { renderPanel(); renderHud(); renderPad(); paint(); }

  const choice = (sel, fn) => { for (const b of all(sel)) b.addEventListener('click', () => { fn(b.dataset); save(); renderSettings(); render(); }); };
  choice('#modes button', d => { settings.mode = d.mode; });
  choice('#strength button', d => { settings.strength = d.level; });
  choice('#foes button', d => { settings[settings.mode === 'two' ? 'foesTwo' : 'foes'] = Number(d.n); });
  choice('#starts button', d => { settings.fromReached = d.reached === 'true'; });
  choice('#optRounds button', d => { settings.rounds = Number(d.v); });
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlock(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });

  Tools.fullscreen.onChange(active => { if (!active) pause(); });
  $('btnStart').addEventListener('click', () => {
    unlock();
    const fs = Tools.fullscreen;
    if (settings.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement);
    if (phase === 'paused') { setPhase('play'); Tools.diag.log('resumed'); } else if (phase === 'between') goOn(); else newGame();
    cv.focus({ preventScroll: true });
  });
  $('btnPause').addEventListener('click', pause);
  $('btnNew').addEventListener('click', async () => {
    Tools.menu.close();
    pause();
    if ((phase === 'paused' || phase === 'between') && !await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    demo(); setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    Object.assign(settings, { best: 0, reached: 1, fromReached: false, record: {} }); save(); render(); Tools.toast(t('clearedBest')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Input: steering cross (thumb slides from arrow to arrow), bomb buttons, keyboard ---------- */
  const touch = [-1, -1], held = [[], []], wantBomb = [false, false];
  function clearInput() {
    for (const i of [0, 1]) { touch[i] = -1; held[i] = []; wantBomb[i] = false; }
    for (const b of all('#pad .btn.on')) b.classList.remove('on');
  }
  const input = i => ({ dir: touch[i] >= 0 ? touch[i] : held[i].length ? held[i][held[i].length - 1] : -1, bomb: wantBomb[i] });
  for (const cross of all('.cross')) {
    const i = Number(cross.dataset.p), arrows = [...cross.querySelectorAll('[data-d]')].sort((a, b) => a.dataset.d - b.dataset.d);
    let pointer = null;
    const set = d => { if (d !== touch[i]) { touch[i] = d; arrows.forEach((b, k) => b.classList.toggle('on', k === d)); } };
    // The arrow whose centre is nearest to the finger counts, also while sliding and outside the cross
    const aim = e => {
      let best = 0, min = Infinity;
      arrows.forEach((b, k) => { const r = b.getBoundingClientRect(), dist = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2); if (dist < min) { min = dist; best = k; } });
      set(best);
    };
    cross.addEventListener('pointerdown', e => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || !e.target.closest('[data-d]')) return;
      e.preventDefault(); unlock();
      pointer = e.pointerId;
      try { cross.setPointerCapture(pointer); } catch { /* pointer already gone */ }
      aim(e);
    });
    cross.addEventListener('pointermove', e => { if (e.pointerId === pointer) aim(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) cross.addEventListener(type, e => { if (e.pointerId === pointer) { pointer = null; set(-1); } });
    cross.addEventListener('contextmenu', e => e.preventDefault());
  }
  for (const b of all('.bomb-btn')) {
    b.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); unlock(); b.classList.add('on');
      if (phase === 'play') wantBomb[Number(b.dataset.p)] = true;
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, () => b.classList.remove('on'));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KEYS = { KeyW: [0, 0], KeyD: [0, 1], KeyS: [0, 2], KeyA: [0, 3], Space: [0, 'bomb'], ArrowUp: [1, 0], ArrowRight: [1, 1], ArrowDown: [1, 2], ArrowLeft: [1, 3], Enter: [1, 'bomb'] };
  // One person may use both sets of keys
  const keyOf = e => { const k = KEYS[e.code]; return k && phase === 'play' ? [match.mode === 'two' ? k[0] : 0, k[1]] : null; };
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && phase === 'play') { e.preventDefault(); pause(); return; }
    const k = keyOf(e);
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    if (k[1] === 'bomb' && e.target.closest && e.target.closest('button')) return;   // Space/Enter on a focused button presses it
    e.preventDefault();
    if (e.repeat) return;
    if (k[1] === 'bomb') wantBomb[k[0]] = true;
    else held[k[0]] = [...held[k[0]].filter(d => d !== k[1]), k[1]];
  });
  document.addEventListener('keyup', e => { const k = keyOf(e); if (k) held[k[0]] = held[k[0]].filter(d => d !== k[1]); });
  window.addEventListener('blur', clearInput);

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, acc = 0;
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    acc += last ? Math.min(0.1, (now - last) / 1000) : E.DT;
    last = now;
    while (acc >= E.DT && phase === 'play') {
      acc -= E.DT;
      // You are out: the computer players finish the round three times as fast
      const speed = match.mode === 'cpu' && !game.actors[0].alive && !game.ending ? 3 : 1;
      for (let k = 0; k < speed && phase === 'play'; k++) tick();
    }
    if (phase !== 'play') return;
    renderHud(); paint();
    raf = requestAnimationFrame(frame);
  }
  function tick() {
    const inputs = [input(0), input(1)];
    wantBomb[0] = wantBomb[1] = false;
    for (const ev of E.step(game, inputs)) onEvent(ev);
  }
  const person = id => !game.actors[id].bot;
  function onEvent(ev) {
    if (ev.type === 'boom') { tone(110, 35, 0.35, 0.3, 'sawtooth'); tone(70, 30, 0.45, 0.35, 'triangle'); }
    else if (ev.type === 'place') tone(300, 200, 0.06, 0.08);
    else if (ev.type === 'kick') tone(200, 500, 0.09, 0.12);
    else if (ev.type === 'item' && person(ev.id)) { tone(660, 660, 0.07, 0.12); tone(990, 990, 0.1, 0.12, 'sine', 0.07); }
    else if (ev.type === 'shield' && person(ev.id)) { tone(880, 440, 0.25, 0.15); buzz(60); }
    else if (ev.type === 'monster') tone(500, 120, 0.2, 0.15, 'square');
    else if (ev.type === 'wall') tone(90, 60, 0.05, 0.15, 'square');
    else if (ev.type === 'open') { melody([659, 880]); say(t('doorOpen')); }
    else if (ev.type === 'die') { tone(400, 80, 0.5, 0.2, 'triangle'); if (person(ev.id)) buzz([80, 60, 120]); }
    else if (ev.type === 'respawn') say(t('lifeLost', { n: num(game.lives) }));
    else if (ev.type === 'over') finished();
  }

  /* ---------- Sounds and vibration ---------- */
  function unlock() { if (settings.sound) Tools.audio.unlock(); }
  function tone(freq, to, dur, vol, type = 'sine', at = 0) { if (settings.sound) Tools.audio.tone({ freq, to, ms: dur * 1000, vol, type, at }); }
  function melody(list) { list.forEach((f, i) => tone(f, f, 0.15, 0.12, 'sine', i * 0.13)); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Picture ---------- */
  const HAT = 0.25;   // room above the first row, where the hats stick out
  let geo = { s: 1, ox: 0, oy: 0 };
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const s = Math.max(1, Math.floor(Math.min(cv.width / game.w, cv.height / (game.h + HAT))));
    geo = { s, ox: Math.round((cv.width - s * game.w) / 2), oy: Math.round((cv.height - s * (game.h + HAT)) / 2 + s * HAT) };
    paint();
  }
  // At the start of a round an arrow shows which gnome is yours
  const paint = () => D.draw(cv, game, geo, phase !== 'idle' && match.mode !== 'adventure' && game.time < 3 ? game.actors.filter(a => !a.bot).map(a => a.id) : []);
  // Behind the start card: a maze that is only looked at
  function demo() { game = E.createDuel({ ...size(), players: [{}, {}, {}, {}] }); resize(); }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { D.palette(); paint(); });
  Tools.onLang(render);
  demo(); renderSettings(); render();

  Tools.diag.info(() => ({ phase, mode: match ? match.mode : settings.mode, size: [game.w, game.h], clock: Math.round(game.time * 10) / 10, level: game.level, lives: game.lives, score: game.score,
    wins: match ? match.wins : [], gnomes: game.actors.map(a => [Math.round(a.x * 100) / 100, Math.round(a.y * 100) / 100, a.alive ? 1 : 0]), bombs: game.bombs.length, monsters: game.monsters.filter(m => m.alive).length }));

  /* ---------- WebMCP ---------- */
  const modeName = { adventure: 'adventure', cpu: 'computer', two: 'two_players' };
  const state = () => {
    const on = phase !== 'idle', adv = on && match.mode === 'adventure';
    return {
      phase, mode: on ? modeName[match.mode] : null,
      level: adv ? game.level : null, lives: adv ? game.lives : null, score: adv ? game.score : null, monsters_left: adv ? game.monsters.filter(m => m.alive).length : null,
      round: on && !adv ? match.round : null, rounds_won: on && !adv ? Object.fromEntries(match.wins.map((n, i) => [COLORS[i], n])) : null,
      next_game: { mode: modeName[settings.mode], computer_strength: settings.strength, computer_opponents: settings.mode === 'adventure' ? 0 : foes(), rounds_to_win: settings.rounds },
      best_score: settings.best, highest_level: settings.reached,
      record_against_computer: Object.fromEntries(LEVELS.map(l => { const r = rec(l); return [l, { wins: r.w, losses: r.l }]; })),
    };
  };
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the bomb maze game: phase (idle, play, paused, between = level cleared or round over, over), mode (adventure = one person against monsters, computer = last one standing against computer players, two_players = two people on one device), in the adventure level, lives, score and monsters left, in a duel the round and the rounds won per gnome (blue = the user), the settings for the next game, best score, highest level reached and the record against the computer per strength.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets mode, computer strength, number of computer opponents and/or rounds needed to win for the next game, as on the start card and in the settings. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      mode: { type: 'string', enum: Object.values(modeName), description: 'adventure: levels with monsters; computer: duel against computer players; two_players: two people on one device.' },
      computer_strength: { type: 'string', enum: LEVELS, description: 'Strength of the computer players in a duel.' },
      computer_opponents: { type: 'integer', minimum: 0, maximum: 3, description: 'Computer players in a duel: 1 to 3 in mode computer, 0 to 2 in mode two_players; not used in the adventure.' },
      rounds_to_win: { type: 'integer', enum: ROUNDS, description: 'Rounds a gnome has to win in a duel.' }
    }, additionalProperties: false },
    execute: ({ mode, computer_strength: strength, computer_opponents: n, rounds_to_win: rounds } = {}) => {
      const m = mode ? MODES.find(k => modeName[k] === mode) : settings.mode;
      if (n !== undefined) {
        if (m === 'adventure') throw new Error('computer_opponents does not apply to the adventure');
        const [min, max] = m === 'two' ? [0, 2] : [1, 3];
        if (n < min || n > max) throw new Error(`computer_opponents must be ${min} to ${max} in mode ${modeName[m]}`);
        settings[m === 'two' ? 'foesTwo' : 'foes'] = n;
      }
      settings.mode = m;
      if (strength) settings.strength = strength;
      if (rounds) settings.rounds = rounds;
      save(); renderSettings(); render();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. A running game is abandoned. The people then play themselves; the agent cannot move the gnomes. Returns the game state.',
    execute: () => { newGame(); return state(); }
  });
})();
