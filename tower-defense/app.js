/* Turmverteidigung – page script: game flow, building by tapping, keyboard cursor, drawing, sounds, best results,
   keeping the game between waves, WebMCP. Rules without DOM: engine.js (window.TowerEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterspielen', again: 'Nochmal', lost: 'Das Tor ist gefallen', won: 'Gewonnen!', newBest: 'Neuer Bestwert!',
      intro: 'Baue Türme neben den Weg und halte 20 Wellen lang alle Angreifer vom Tor fern.',
      pausedText: '{map} · {diff} · Welle {w} von {n}',
      overText: '{kills} Angreifer besiegt, {leaked} durchgekommen.',
      bigWaves: '{w} von {n} Wellen',
      best: 'Bestwert ({map}, {diff}): {w} von {n} Wellen', bestWon: 'Bestwert ({map}, {diff}): alle {n} Wellen geschafft',
      bestNone: 'Noch kein Bestwert ({map}, {diff}).',
      map_meadow: 'Wiese', map_canyon: 'Schlucht', map_fork: 'Gabelung', diff_easy: 'Leicht', diff_normal: 'Mittel', diff_hard: 'Schwer',
      waveHud: 'Welle {w}/{n}', startWave: 'Welle {w} starten',
      infoFirst: 'Turm wählen und auf ein freies Feld neben dem Weg tippen.',
      infoNext: 'Als Nächstes: {list}.', infoAuto: 'Welle {w} kommt in {s} s.',
      infoWave: 'Welle {w}: noch {n} Angreifer.',
      infoTower: '<b>{name}</b> · Stufe {lvl} · Schaden {dmg} · Reichweite {range} · {kills} besiegt',
      enemy_soldier: '{n} Krieger', enemy_scout: '{n} Späher', enemy_brute: '{n} Koloss|{n} Kolosse', enemy_giant: '{n} Riese|{n} Riesen',
      upgrade: 'Stufe {lvl} · {cost}', maxLevel: 'Höchste Stufe', sell: 'Verkaufen +{v}',
      noGold: 'Zu wenig Gold – es fehlen {n}.', noPath: 'Auf dem Weg kann man nicht bauen.',
      built: '{name} gebaut.', undone: '{name} zurückgenommen, Gold zurück.', upgraded: '{name} auf Stufe {lvl}.', sold: '{name} verkauft: +{v} Gold.',
      waveSay: 'Welle {w} beginnt.', waveDoneSay: 'Welle {w} überstanden: +{b} Gold.', leakSay: 'Ein Angreifer ist durchgekommen. Noch {n} Leben.',
      overSay: 'Spiel vorbei nach {w} Wellen.', wonSay: 'Gewonnen: alle {n} Wellen überstanden.',
      clearQ: 'Alle Bestwerte löschen?', cleared: 'Bestwerte gelöscht', newQ: 'Laufendes Spiel abbrechen und neu beginnen?',
      speedA: 'Tempo {s}', speedSay: 'Tempo {s}.', autoOn: 'Auto an: die nächste Welle kommt von selbst.', autoOff: 'Auto aus',
      'mcp.set': 'Spiel eingestellt', 'mcp.new': 'Neues Spiel'
    },
    en: {
      title: 'Tower Defense', pause: 'Pause', newGame: 'New game', fieldL: 'Field', cvLabel: 'Field with path, towers and attackers',
      livesL: 'Lives', goldL: 'Gold', waveL: 'Wave', mapL: 'Map', diffL: 'Difficulty', play: 'Play', speedT: 'Speed: 1×, 2× or 4×', autoL: 'Auto: start the next wave by itself',
      buildL: 'Choose a tower', towerL: 'Selected tower', tower_arrow: 'Archer', tower_cannon: 'Cannon', tower_frost: 'Frost',
      tower_lightning: 'Lightning', tower_fire: 'Fire', done: 'Done',
      settingsH: 'Settings', autoOpt: 'Start the next wave by itself (after 5 seconds; also with “Auto” next to “Start wave”)', sound: 'Sounds',
      fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate when an attacker gets through', clearBest: 'Delete best results',
      paused: 'Paused', resume: 'Resume', again: 'Play again', lost: 'The gate has fallen', won: 'You won!', newBest: 'New best result!',
      intro: 'Build towers next to the path and keep all attackers away from the gate for 20 waves.',
      pausedText: '{map} · {diff} · wave {w} of {n}',
      overText: '{kills} attackers defeated, {leaked} got through.',
      bigWaves: '{w} of {n} waves',
      best: 'Best ({map}, {diff}): {w} of {n} waves', bestWon: 'Best ({map}, {diff}): all {n} waves made',
      bestNone: 'No best result yet ({map}, {diff}).',
      map_meadow: 'Meadow', map_canyon: 'Canyon', map_fork: 'Fork', diff_easy: 'Easy', diff_normal: 'Medium', diff_hard: 'Hard',
      waveHud: 'Wave {w}/{n}', startWave: 'Start wave {w}',
      infoFirst: 'Choose a tower and tap a free cell next to the path.',
      infoNext: 'Next: {list}.', infoAuto: 'Wave {w} comes in {s} s.',
      infoWave: 'Wave {w}: {n} attackers left.',
      infoTower: '<b>{name}</b> · level {lvl} · damage {dmg} · range {range} · {kills} defeated',
      enemy_soldier: '{n} warrior|{n} warriors', enemy_scout: '{n} scout|{n} scouts', enemy_brute: '{n} brute|{n} brutes', enemy_giant: '{n} giant|{n} giants',
      upgrade: 'Level {lvl} · {cost}', maxLevel: 'Top level', sell: 'Sell +{v}',
      noGold: 'Not enough gold – {n} missing.', noPath: 'You cannot build on the path.',
      built: '{name} built.', undone: '{name} taken back, gold returned.', upgraded: '{name} at level {lvl}.', sold: '{name} sold: +{v} gold.',
      waveSay: 'Wave {w} begins.', waveDoneSay: 'Wave {w} survived: +{b} gold.', leakSay: 'An attacker got through. {n} lives left.',
      overSay: 'Game over after {w} waves.', wonSay: 'You won: all {n} waves survived.',
      clearQ: 'Delete all best results?', cleared: 'Best results deleted', newQ: 'Abandon the running game and start again?',
      speedA: 'Speed {s}', speedSay: 'Speed {s}.', autoOn: 'Auto on: the next wave comes by itself.', autoOff: 'Auto off',
      'mcp.set': 'game set up', 'mcp.new': 'new game'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.TowerEngine;
  const { COLS, ROWS, WAVES } = E;
  const MAPS = Object.keys(E.MAPS), DIFFS = Object.keys(E.DIFFICULTIES), TYPES = Object.keys(E.TOWERS);
  const num = (n, d = 0) => Tools.fmt(n, d);
  // "{n} Koloss|{n} Kolosse": singular|plural
  const plural = (key, n) => { const [one, many] = t(key, { n: num(n) }).split('|'); return n === 1 || many == null ? one : many; };
  const say = s => { $('status').textContent = s; };

  /* ---------- Stored settings, best results (waves survived per map and difficulty) and the game between waves ---------- */
  const LS = 'tower-defense.settings.v1', LS_GAME = 'tower-defense.game.v1';
  const SPEEDS = [1, 2, 4];
  const stored = Tools.load(LS, {}) || {};
  const settings = Object.assign({ map: 'meadow', difficulty: 'normal', tower: 'arrow', sound: true, vibrate: true, fullscreen: true, auto: false, speed: 1, best: {} },
    stored);
  if (stored.fast === true && stored.speed == null) settings.speed = 2;   // first version: fast = double speed
  delete settings.fast;
  if (!SPEEDS.includes(settings.speed)) settings.speed = 1;
  if (!MAPS.includes(settings.map)) settings.map = 'meadow';
  if (!DIFFS.includes(settings.difficulty)) settings.difficulty = 'normal';
  if (!TYPES.includes(settings.tower)) settings.tower = 'arrow';
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  const save = () => Tools.save(LS, settings);
  const best = (m, d) => Math.max(0, Math.min(WAVES, Math.floor(settings.best[m + '-' + d]) || 0));
  const keepGame = () => { const s = E.snapshot(game); if (s && phase !== 'idle') Tools.save(LS_GAME, s); };
  const dropGame = () => Tools.remove(LS_GAME);

  /* ---------- Game state ---------- */
  let game = E.createGame({ map: settings.map, difficulty: settings.difficulty }), phase = 'idle', newRecord = false;
  let selected = null, cursor = null, autoT = 0, lastInfo = '';
  const fx = [];
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const name = type => t('tower_' + type);

  function newGame() {
    game = E.createGame({ map: settings.map, difficulty: settings.difficulty });
    newRecord = false; selected = null; cursor = null; autoT = 0; fx.length = 0;
    dropGame();
    setPhase('play');
    Tools.diag.log('new game', { map: game.map, difficulty: game.difficulty });
  }
  function setPhase(p) {
    phase = p;
    field.dataset.phase = p;
    if (p === 'play') { last = 0; startLoop(); Tools.wakeLock.hold('game'); } else { stopLoop(); Tools.wakeLock.release('game'); }
    document.body.classList.toggle('playing', p === 'play');
    render();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused', { wave: game.wave, inWave: game.inWave }); } }
  function gameOver() {
    const survived = game.won ? WAVES : game.wave - 1, k = game.map + '-' + game.difficulty;
    newRecord = survived > best(game.map, game.difficulty);
    if (newRecord) { settings.best[k] = survived; save(); }
    dropGame();
    selected = null;
    Tools.diag.log('game over', { won: game.won, wave: game.wave, kills: game.kills, leaked: game.leaked });
    say(game.won ? t('wonSay', { n: WAVES }) : t('overSay', { w: num(survived) }));
    setPhase('over');
    if (game.won) { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.18, 0.1, i * 0.12)); buzz([40, 40, 40, 40, 120]); }
    else { beep(220, 0.3, 0.12); beep(150, 0.45, 0.12, 0.22); buzz([80, 60, 200]); }
  }

  /* ---------- Panel, score bar and controls ---------- */
  function render() { renderPanel(); renderHud(); renderControls(); draw(); }
  function renderHud() {
    const show = phase !== 'idle';
    $('hudLives').textContent = show ? num(game.lives) : num(E.DIFFICULTIES[settings.difficulty].lives);
    $('hudGold').textContent = show ? num(game.gold) : num(E.DIFFICULTIES[settings.difficulty].gold);
    $('hudWave').textContent = t('waveHud', { w: num(show ? Math.max(1, game.wave) : 1), n: num(WAVES) });
    $('btnPause').hidden = phase !== 'play';
  }
  function bestText(m, d) {
    const b = best(m, d), names = { map: t('map_' + m), diff: t('diff_' + d), n: num(WAVES) };
    return b >= WAVES ? t('bestWon', names) : b ? t('best', { ...names, w: num(b) }) : t('bestNone', names);
  }
  function renderPanel() {
    const panel = $('panel'), show = phase !== 'play';
    panel.hidden = !show;
    if (!show) return;
    const over = phase === 'over', paused = phase === 'paused', choose = phase === 'idle' || over;
    $('panelTitle').textContent = over ? (game.won ? t('won') : newRecord ? t('newBest') : t('lost')) : paused ? t('paused') : t('title');
    $('panelBig').hidden = !over;
    $('panelBig').textContent = t('bigWaves', { w: num(game.won ? WAVES : game.wave - 1), n: num(WAVES) });
    $('panelText').textContent = phase === 'idle' ? t('intro')
      : paused ? t('pausedText', { map: t('map_' + game.map), diff: t('diff_' + game.difficulty), w: num(Math.max(1, game.wave)), n: num(WAVES) })
      : t('overText', { kills: num(game.kills), leaked: num(game.leaked) });
    $('maps').hidden = !choose; $('diffs').hidden = !choose;
    for (const b of document.querySelectorAll('#maps button')) b.setAttribute('aria-pressed', String(b.dataset.map === settings.map));
    for (const b of document.querySelectorAll('#diffs button')) b.setAttribute('aria-pressed', String(b.dataset.diff === settings.difficulty));
    $('best').textContent = paused ? bestText(game.map, game.difficulty) : bestText(settings.map, settings.difficulty);
    $('startLabel').textContent = paused ? t('resume') : over ? t('again') : t('play');
  }
  function nextList(w) {
    const n = {};
    for (const e of E.waveList(w)) n[e.type] = (n[e.type] || 0) + 1;
    return Object.keys(E.ENEMIES).filter(k => n[k]).map(k => plural('enemy_' + k, n[k])).join(', ');
  }
  function infoHtml() {
    if (selected) {
      const s = E.stats(selected.type, selected.level);
      return t('infoTower', { name: name(selected.type), lvl: num(selected.level), dmg: num(s.dmg), range: num(s.range, 1), kills: num(selected.kills) });
    }
    if (game.inWave) return Tools.esc(t('infoWave', { w: num(game.wave), n: num(game.queue.length + game.enemies.length) }));
    if (game.wave === 0 && !game.towers.length) return Tools.esc(t('infoFirst'));
    const next = t('infoNext', { list: nextList(game.wave + 1) });
    return Tools.esc(autoT > 0 ? t('infoAuto', { w: num(game.wave + 1), s: num(Math.ceil(autoT)) }) + ' ' + next : next);
  }
  function renderControls() {
    $('controls').hidden = phase !== 'play';
    if (phase !== 'play') return;
    const html = infoHtml();
    if (html !== lastInfo) { $('info').innerHTML = html; lastInfo = html; }
    $('btnWave').hidden = game.inWave || !!selected;
    $('waveLabel').textContent = t('startWave', { w: num(game.wave + 1) });
    renderSpeed();
    $('buildBar').hidden = !!selected; $('towerBar').hidden = !selected;
    for (const b of document.querySelectorAll('#buildBar button')) {
      const type = b.dataset.tower;
      b.setAttribute('aria-pressed', String(type === settings.tower));
      b.querySelector('.cost').textContent = num(E.TOWERS[type].cost);
      b.classList.toggle('poor', game.gold < E.TOWERS[type].cost);
    }
    if (selected) {
      const c = E.upgradeCost(selected);
      $('upgradeLabel').textContent = c == null ? t('maxLevel') : t('upgrade', { lvl: num(selected.level + 1), cost: num(c) });
      $('btnUpgrade').disabled = c == null || game.gold < c;
      $('sellLabel').textContent = t('sell', { v: num(E.sellValue(selected)) });
    }
  }
  // The speed is always visible as text on its button; coloured when faster than normal
  function renderSpeed() {
    const s = num(settings.speed) + '×';
    $('speedLabel').textContent = s;
    $('btnSpeed').setAttribute('aria-label', t('speedA', { s }));
    $('btnSpeed').classList.toggle('on', settings.speed > 1);
    $('btnAuto').setAttribute('aria-pressed', String(settings.auto));
  }
  function renderSettings() {
    $('optAuto').checked = settings.auto;
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  function idleGame() { if (phase === 'idle') game = E.createGame({ map: settings.map, difficulty: settings.difficulty }); }
  for (const b of document.querySelectorAll('#maps button')) b.addEventListener('click', () => { settings.map = b.dataset.map; save(); idleGame(); render(); });
  for (const b of document.querySelectorAll('#diffs button')) b.addEventListener('click', () => { settings.difficulty = b.dataset.diff; save(); idleGame(); render(); });
  function setAuto(on) {
    settings.auto = on; save();
    $('optAuto').checked = on;
    // Turned on between waves: the next one comes after the usual 5 seconds
    autoT = on && phase === 'play' && !game.inWave && (game.wave > 0 || game.towers.length) ? 5 : 0;
    renderSpeed(); renderControls();
  }
  $('optAuto').addEventListener('change', e => setAuto(e.target.checked));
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
    Tools.menu.close();
    if ((phase === 'play' || phase === 'paused') && (game.wave > 0 || game.towers.length)) {
      pause();
      if (!await Tools.confirm(t('newQ'), { action: 'reset' })) return;
    }
    dropGame();
    game = E.createGame({ map: settings.map, difficulty: settings.difficulty });
    selected = null;
    setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.best = {}; save(); render(); Tools.toast(t('cleared')); Tools.menu.close();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Playing: choose a tower, tap the field, upgrade/sell, start waves ---------- */
  function chooseTower(type) {
    if (!TYPES.includes(type)) return;
    settings.tower = type; save();
    selected = null;
    renderControls(); draw();
  }
  for (const b of document.querySelectorAll('#buildBar button')) b.addEventListener('click', () => chooseTower(b.dataset.tower));
  function startWave() {
    if (phase !== 'play' || !E.startWave(game)) return;
    autoT = 0; selected = null;
    Tools.diag.log('wave', { wave: game.wave, towers: game.towers.length, gold: game.gold, lives: game.lives });
    say(t('waveSay', { w: num(game.wave) }));
    beep(392, 0.12, 0.08); beep(523, 0.18, 0.08, 0.12);
    renderHud(); renderControls();
  }
  $('btnWave').addEventListener('click', () => { unlockAudio(); startWave(); });
  $('btnSpeed').addEventListener('click', () => {
    settings.speed = SPEEDS[(SPEEDS.indexOf(settings.speed) + 1) % SPEEDS.length]; save();
    say(t('speedSay', { s: num(settings.speed) + '×' }));
    renderControls();
  });
  $('btnAuto').addEventListener('click', () => {
    setAuto(!settings.auto);
    Tools.toast(t(settings.auto ? 'autoOn' : 'autoOff'));
  });
  function upgradeSelected() {
    if (!selected || !E.upgrade(game, selected)) return;
    say(t('upgraded', { name: name(selected.type), lvl: num(selected.level) }));
    beep(660, 0.08, 0.07); beep(880, 0.1, 0.07, 0.07);
    keepGame(); renderHud(); renderControls(); draw();
  }
  function sellSelected() {
    if (!selected) return;
    const type = selected.type, v = E.sell(game, selected);
    selected = null;
    say(t('sold', { name: name(type), v: num(v) }));
    beep(520, 0.06, 0.06); beep(390, 0.08, 0.06, 0.06);
    keepGame(); renderHud(); renderControls(); draw();
  }
  $('btnUpgrade').addEventListener('click', upgradeSelected);
  $('btnSell').addEventListener('click', sellSelected);
  $('btnDeselect').addEventListener('click', () => { selected = null; renderControls(); draw(); });

  // A tap on a cell: a tower there is selected; a free cell gets the chosen tower; with a tower selected, a tap elsewhere only lets go
  function tapCell(x, y) {
    if (phase !== 'play') return;
    unlockAudio();
    const tower = E.towerAt(game, x, y);
    if (tower) { selected = tower === selected ? null : tower; renderControls(); draw(); return; }
    if (selected) { selected = null; renderControls(); draw(); return; }
    const type = settings.tower, problem = E.buildProblem(game, type, x, y);
    if (problem === 'gold') { Tools.toast(t('noGold', { n: num(E.TOWERS[type].cost - game.gold) })); beep(180, 0.08, 0.06); return; }
    if (problem === 'path') { Tools.toast(t('noPath')); return; }
    if (problem) return;
    const tw = E.build(game, type, x, y);
    say(t('built', { name: name(type) }));
    beep(440, 0.05, 0.07); beep(660, 0.07, 0.07, 0.05);
    keepGame(); renderHud(); renderControls(); draw();
    // A mistap is undone at once: the tower goes and all its gold comes back (as long as it has not seen a wave)
    Tools.undo(t('built', { name: name(type) }), () => {
      if (!game.towers.includes(tw) || !tw.fresh || game.over) return;
      E.sell(game, tw);
      if (selected === tw) selected = null;
      say(t('undone', { name: name(type) }));
      Tools.diag.log('build undone', { type });
      keepGame(); renderHud(); renderControls(); draw();
    });
  }

  /* ---------- Pointer and keyboard ---------- */
  let press = null;
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointerup', e => {
    if (!press || e.pointerId !== press.id) return;
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    press = null;
    if (moved > Math.max(12, geo.cell * 0.6)) return;
    const r = cv.getBoundingClientRect(), cell = cellAt(e.clientX - r.left, e.clientY - r.top);
    cursor = null;
    if (cell) tapCell(...cell);
  });
  cv.addEventListener('pointercancel', () => { press = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // Keyboard cursor in screen directions (the field may be drawn turned)
  function moveCursor(dx, dy) {
    if (!cursor) cursor = [Math.floor(COLS / 2), Math.floor(ROWS / 2)];
    const [mx, my] = geo.flip ? [dy, dx] : [dx, dy];
    cursor = [Math.max(0, Math.min(COLS - 1, cursor[0] + mx)), Math.max(0, Math.min(ROWS - 1, cursor[1] + my))];
    draw();
  }
  const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,dialog,button,a,summary')) return;
    if (phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'p' || k === 'Escape') { e.preventDefault(); pause(); return; }
    if (ARROWS[k]) { e.preventDefault(); moveCursor(...ARROWS[k]); return; }
    if ((k === 'Enter' || k === ' ') && cursor) { e.preventDefault(); tapCell(...cursor); return; }
    if (k >= '1' && k <= String(TYPES.length)) { chooseTower(TYPES[Number(k) - 1]); return; }
    if (k === 'u') upgradeSelected();
    else if (k === 'v') sellSelected();
    else if (k === 'n') startWave();
    else if (k === 'f') $('btnSpeed').click();
    else if (k === 'a') $('btnAuto').click();
  });

  /* ---------- Loop ---------- */
  let raf = 0, last = 0, fireSoundAt = 0;
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const real = last ? Math.min(0.1, (now - last) / 1000) : 0, dt = real * settings.speed;
    last = now;
    for (const f of fx) f.t += real;
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t >= fx[i].life) fx.splice(i, 1);
    const hadWave = game.inWave;
    if (autoT > 0 && !game.inWave) { autoT -= dt; if (autoT <= 0) { autoT = 0; startWave(); } }
    let changed = false;
    for (const ev of E.step(game, dt)) {
      if (ev.type === 'fire') {
        if (now - fireSoundAt > 90) { fireSoundAt = now; if (ev.tower === 'arrow') beep(1200, 0.02, 0.02); else if (ev.tower === 'frost') beep(1600, 0.03, 0.02); }
      } else if (ev.type === 'burst') {
        fx.push({ kind: 'burst', tower: ev.tower, x: ev.x, y: ev.y, r: ev.r, t: 0, life: 0.35 });
        if (ev.tower === 'cannon') beep(90, 0.12, 0.08);
        else if (ev.tower === 'fire') fx.at(-1).life = 0.25;
      } else if (ev.type === 'zap') {
        fx.push({ kind: 'zap', points: ev.points, t: 0, life: 0.25 });
        beep(1800, 0.05, 0.04); beep(900, 0.06, 0.04, 0.03);
      } else if (ev.type === 'kill') {
        fx.push({ kind: 'gold', x: ev.x, y: ev.y, v: ev.gold, t: 0, life: 0.8 });
        changed = true;
      } else if (ev.type === 'leak') {
        fx.push({ kind: 'leak', t: 0, life: 0.5 });
        beep(140, 0.2, 0.1); buzz(ev.lives > 1 ? [60, 40, 60] : 50);
        say(t('leakSay', { n: num(game.lives) }));
        changed = true;
      } else if (ev.type === 'waveDone') {
        say(t('waveDoneSay', { w: num(ev.wave), b: num(ev.bonus) }));
        [523, 659, 784].forEach((f, i) => beep(f, 0.1, 0.07, i * 0.08));
        if (settings.auto) autoT = 5;
        keepGame();
        changed = true;
      } else if (ev.type === 'over' || ev.type === 'won') { gameOver(); return; }
    }
    if (selected && !game.towers.includes(selected)) selected = null;
    if (changed || hadWave !== game.inWave) renderHud();
    renderControls();
    draw();
    if (phase === 'play') raf = requestAnimationFrame(frame);
  }

  /* ---------- Sounds and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'triangle', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

  /* ---------- Drawing ---------- */
  // Wider than tall: the field is drawn turned (cell x → screen row, y → screen column), so it uses the room
  let P = null, geo = { cell: 20, ox: 0, oy: 0, dpr: 1, flip: false };
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    P = {};
    for (const k of ['grass', 'grass-2', 'path', 'path-edge', 'gate', 'spawn', 't-arrow', 't-cannon', 't-frost', 't-lightning', 't-fire', 't-base', 't-line',
      'e-soldier', 'e-scout', 'e-brute', 'e-giant', 'hp', 'hp-bg', 'range', 'range-line', 'bad', 'accent', 'text']) P[k] = v('--' + k);
  }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const flip = r.width > r.height * 1.1, cols = flip ? ROWS : COLS, rows = flip ? COLS : ROWS, pad = 6;
    const cell = Math.max(4, Math.floor(Math.min((r.width - 2 * pad) / cols, (r.height - 2 * pad) / rows)));
    geo = { cell, ox: Math.round((r.width - cols * cell) / 2), oy: Math.round((r.height - rows * cell) / 2), dpr, flip, cols, rows };
    draw();
  }
  // Cell units (x, y) → screen pixels
  const sx = (x, y) => geo.ox + (geo.flip ? y : x) * geo.cell;
  const sy = (x, y) => geo.oy + (geo.flip ? x : y) * geo.cell;
  function cellAt(px, py) {
    const a = Math.floor((px - geo.ox) / geo.cell), b = Math.floor((py - geo.oy) / geo.cell);
    const [x, y] = geo.flip ? [b, a] : [a, b];
    return x >= 0 && x < COLS && y >= 0 && y < ROWS ? [x, y] : null;
  }
  const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(sx(x, y), sy(x, y), r * geo.cell, 0, 2 * Math.PI); };
  const screenAngle = a => geo.flip ? Math.atan2(Math.cos(a), Math.sin(a)) : a;

  function drawTower(tw, x, y, alpha = 1) {
    const c = geo.cell, cx = sx(x + 0.5, y + 0.5), cy = sy(x + 0.5, y + 0.5), color = P['t-' + tw.type];
    ctx.globalAlpha = alpha;
    ctx.fillStyle = P['t-base']; ctx.strokeStyle = P['t-line']; ctx.lineWidth = Math.max(1, c * 0.05);
    ctx.beginPath(); ctx.roundRect(cx - c * 0.42, cy - c * 0.42, c * 0.84, c * 0.84, c * 0.16); ctx.fill(); ctx.stroke();
    const a = screenAngle(tw.angle ?? -Math.PI / 2);
    ctx.save(); ctx.translate(cx, cy);
    if (tw.type === 'arrow') {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, c * 0.24, 0, 2 * Math.PI); ctx.fill();
      ctx.rotate(a);
      ctx.strokeStyle = P['t-line']; ctx.lineWidth = Math.max(1.5, c * 0.07); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-c * 0.02, 0, c * 0.26, -1.1, 1.1); ctx.stroke();       // bow
      ctx.beginPath(); ctx.moveTo(-c * 0.18, 0); ctx.lineTo(c * 0.34, 0); ctx.stroke(); // arrow
    } else if (tw.type === 'cannon') {
      ctx.rotate(a);
      ctx.fillStyle = color; ctx.fillRect(0, -c * 0.09, c * 0.4, c * 0.18);
      ctx.beginPath(); ctx.arc(0, 0, c * 0.25, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = P['t-base']; ctx.beginPath(); ctx.arc(0, 0, c * 0.08, 0, 2 * Math.PI); ctx.fill();
    } else if (tw.type === 'lightning') {
      // A rod with a zigzag bolt
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, c * 0.24, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = P['t-line']; ctx.lineWidth = Math.max(1.5, c * 0.06); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c * 0.05, -c * 0.2); ctx.lineTo(-c * 0.08, c * 0.02); ctx.lineTo(c * 0.08, c * 0.0); ctx.lineTo(-c * 0.05, c * 0.2); ctx.stroke();
    } else if (tw.type === 'fire') {
      // A flame: two pointed drops
      ctx.rotate(a + Math.PI / 2);
      for (const [k, col] of [[1, color], [0.55, P['t-lightning']]]) {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(0, -c * 0.3 * k); ctx.quadraticCurveTo(c * 0.22 * k, c * 0.02, 0, c * 0.2 * k); ctx.quadraticCurveTo(-c * 0.22 * k, c * 0.02, 0, -c * 0.3 * k);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, c * 0.08); ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const k = i * Math.PI / 3 + (tw.angle ?? 0) * 0.15;
        ctx.beginPath(); ctx.moveTo(Math.cos(k) * c * 0.3, Math.sin(k) * c * 0.3); ctx.lineTo(-Math.cos(k) * c * 0.3, -Math.sin(k) * c * 0.3); ctx.stroke();
      }
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, c * 0.1, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
    // Level pips along the bottom edge
    ctx.fillStyle = P.accent;
    for (let i = 0; i < (tw.level || 1); i++) { ctx.beginPath(); ctx.arc(cx + (i - ((tw.level || 1) - 1) / 2) * c * 0.2, cy + c * 0.31, c * 0.065, 0, 2 * Math.PI); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const ENEMY_R = { soldier: 0.27, scout: 0.21, brute: 0.34, giant: 0.44 };
  function draw() {
    if (!P) palette();
    const { cell: c, ox, oy, dpr } = geo, W = (geo.flip ? ROWS : COLS) * c, H = (geo.flip ? COLS : ROWS) * c;
    const g = phase === 'idle' ? E.createGame({ map: settings.map, difficulty: settings.difficulty }) : game;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
    // Grass
    ctx.fillStyle = P.grass; ctx.fillRect(ox, oy, W, H);
    ctx.fillStyle = P['grass-2'];
    for (let y = 0; y < ROWS; y++) for (let x = y % 2; x < COLS; x += 2) ctx.fillRect(sx(x, y), sy(x, y), c, c);
    // Path, clipped to the field
    ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, W, H); ctx.clip();
    const paths = E.PATHS[g.map].paths;
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    for (const [w, col] of [[0.9, P['path-edge']], [0.76, P.path]]) {
      ctx.strokeStyle = col; ctx.lineWidth = c * w;
      for (const { pts } of paths) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, sx(x, y), sy(x, y))); ctx.stroke(); }
    }
    ctx.restore();
    // Gate in the path's last cell in the field (once for paths that end together): a wall with battlements across the path and a door in it
    const gates = new Set();
    for (const { pts } of paths) {
      const last = pts[pts.length - 1], prev = pts[pts.length - 2], key = last.join();
      if (gates.has(key)) continue;
      gates.add(key);
      const ddx = Math.sign(last[0] - prev[0]), ddy = Math.sign(last[1] - prev[1]);
      const gx = last[0] - ddx * 0.75, gy = last[1] - ddy * 0.75, gw = c * 0.95, gh = c * 0.42;
      const [sdx, sdy] = geo.flip ? [ddy, ddx] : [ddx, ddy];   // direction of travel on screen; drawn for "down", battlements facing the attackers
      ctx.save(); ctx.translate(sx(gx, gy), sy(gx, gy)); ctx.rotate(Math.atan2(sdy, sdx) - Math.PI / 2);
      ctx.fillStyle = P.gate;
      ctx.fillRect(-gw / 2, -gh / 2, gw, gh);
      for (let i = 0; i < 3; i++) ctx.fillRect(-gw / 2 + i * gw * 0.4, -gh / 2 - gh * 0.4, gw * 0.2, gh * 0.45);
      ctx.fillStyle = P.path; ctx.beginPath(); ctx.arc(0, gh / 2, gh * 0.55, Math.PI, 0); ctx.fill();
      ctx.restore();
    }
    // Range of the selected tower, or of the chosen type under the keyboard cursor
    const show = selected ? { type: selected.type, level: selected.level, x: selected.x, y: selected.y } : cursor && phase === 'play' ? { type: settings.tower, level: 1, x: cursor[0], y: cursor[1] } : null;
    if (show) {
      const r = E.stats(show.type, show.level).range;
      ctx.fillStyle = P.range; ctx.strokeStyle = P['range-line']; ctx.lineWidth = 1.5;
      circle(show.x + 0.5, show.y + 0.5, r); ctx.fill(); ctx.stroke();
    }
    // Towers
    for (const tw of g.towers) drawTower(tw, tw.x, tw.y);
    if (cursor && phase === 'play') {
      const [x, y] = cursor, free = !E.towerAt(g, x, y), ok = !E.buildProblem(g, settings.tower, x, y);
      if (free) { if (ok) drawTower({ type: settings.tower, level: 1 }, x, y, 0.45); else { ctx.fillStyle = P.bad; ctx.fillRect(sx(x, y), sy(x, y), c, c); } }
      ctx.strokeStyle = P.accent; ctx.lineWidth = 2.5; ctx.strokeRect(sx(x, y) + 1.5, sy(x, y) + 1.5, c - 3, c - 3);
    }
    if (selected) { ctx.strokeStyle = P.accent; ctx.lineWidth = 3; ctx.strokeRect(sx(selected.x, selected.y) + 1.5, sy(selected.x, selected.y) + 1.5, c - 3, c - 3); }
    // Enemies with a health bar; slowed ones with a frost ring
    for (const e of g.enemies) {
      const [x, y] = E.pos(g, e.d, e.p), r = ENEMY_R[e.type];
      ctx.fillStyle = P['e-' + e.type]; circle(x, y, r); ctx.fill();
      ctx.strokeStyle = P['t-line']; ctx.lineWidth = Math.max(1, c * 0.04); ctx.stroke();
      if (e.armor) { ctx.fillStyle = P['t-base']; circle(x, y, r * 0.4); ctx.fill(); }
      if (e.burnT > 0) { ctx.strokeStyle = P['t-fire']; ctx.setLineDash([c * 0.08, c * 0.08]); ctx.lineWidth = Math.max(1.5, c * 0.06); circle(x, y, r + 0.12); ctx.stroke(); ctx.setLineDash([]); }
      if (e.slowT > 0) { ctx.strokeStyle = P['t-frost']; ctx.lineWidth = Math.max(1.5, c * 0.07); circle(x, y, r + 0.07); ctx.stroke(); }
      if (e.hp < e.max) {
        const bw = c * Math.max(0.5, r * 2), bx = sx(x, y) - bw / 2, by = sy(x, y) - (r + 0.16) * c;
        ctx.fillStyle = P['hp-bg']; ctx.fillRect(bx, by, bw, Math.max(3, c * 0.08));
        ctx.fillStyle = P.hp; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.max), Math.max(3, c * 0.08));
      }
    }
    // Shots
    for (const s of g.shots) {
      if (s.type === 'arrow') {
        const a = Math.atan2(sy(s.tx, s.ty) - sy(s.x, s.y), sx(s.tx, s.ty) - sx(s.x, s.y)), l = c * 0.3;
        ctx.strokeStyle = P['t-line']; ctx.lineWidth = Math.max(1.5, c * 0.05);
        ctx.beginPath(); ctx.moveTo(sx(s.x, s.y) - Math.cos(a) * l, sy(s.x, s.y) - Math.sin(a) * l); ctx.lineTo(sx(s.x, s.y), sy(s.x, s.y)); ctx.stroke();
      } else { ctx.fillStyle = P['t-' + s.type]; circle(s.x, s.y, s.type === 'cannon' ? 0.11 : 0.09); ctx.fill(); }
    }
    // Effects: bursts, gold for a kill, a red edge when someone gets through
    for (const f of fx) {
      const k = f.t / f.life;
      if (f.kind === 'burst') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.tower === 'cannon' ? P['e-scout'] : P['t-' + f.tower]; ctx.lineWidth = Math.max(2, c * 0.08);
        circle(f.x, f.y, f.r * (0.4 + 0.6 * k)); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'zap') {
        // A jagged line from point to point, a little different every frame
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = P['t-lightning']; ctx.lineWidth = Math.max(2, c * 0.07); ctx.lineJoin = 'round';
        ctx.beginPath();
        f.points.forEach(([x, y], i) => {
          if (!i) { ctx.moveTo(sx(x, y), sy(x, y)); return; }
          const [px, py] = f.points[i - 1];
          for (let j = 1; j <= 3; j++) {
            const q = j / 4, jx = (Math.random() - 0.5) * 0.25, jy = (Math.random() - 0.5) * 0.25;
            ctx.lineTo(sx(px + (x - px) * q + jx, py + (y - py) * q + jy), sy(px + (x - px) * q + jx, py + (y - py) * q + jy));
          }
          ctx.lineTo(sx(x, y), sy(x, y));
        });
        ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'gold') {
        ctx.globalAlpha = 1 - k; ctx.fillStyle = P.accent; ctx.font = `700 ${Math.round(c * 0.36)}px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText('+' + num(f.v), sx(f.x, f.y), sy(f.x, f.y) - k * c * 0.6); ctx.globalAlpha = 1;
      } else if (f.kind === 'leak') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = P['e-soldier']; ctx.lineWidth = 8; ctx.strokeRect(ox + 4, oy + 4, W - 8, H - 8); ctx.globalAlpha = 1;
      }
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => { palette(); draw(); });
  Tools.onLang(() => { lastInfo = ''; render(); });

  // A game kept from before a reload comes back paused
  const kept = E.restore(Tools.load(LS_GAME, null));
  if (kept) { game = kept; phase = 'paused'; field.dataset.phase = 'paused'; Tools.diag.log('kept game restored', { wave: kept.wave, towers: kept.towers.length }); }
  renderSettings(); render(); resize();

  Tools.diag.info(() => ({ phase, map: game.map, difficulty: game.difficulty, wave: game.wave, inWave: game.inWave, gold: game.gold, lives: game.lives,
    towers: game.towers.length, enemies: game.enemies.length, speed: settings.speed, auto: settings.auto, flip: geo.flip, cell: geo.cell, origin: [geo.ox, geo.oy] }));

  /* ---------- WebMCP ---------- */
  const state = () => ({
    phase, map: phase === 'idle' ? settings.map : game.map, difficulty: phase === 'idle' ? settings.difficulty : game.difficulty,
    wave: phase === 'idle' ? null : game.wave, waves_total: WAVES, wave_running: phase === 'idle' ? false : game.inWave,
    lives: phase === 'idle' ? null : game.lives, gold: phase === 'idle' ? null : game.gold,
    towers: phase === 'idle' ? [] : game.towers.map(tw => ({ type: tw.type, column: tw.x + 1, row: tw.y + 1, level: tw.level })),
    attackers_left: phase === 'idle' || !game.inWave ? 0 : game.queue.length + game.enemies.length,
    result: phase === 'over' ? (game.won ? 'won' : 'lost') : null,
    next_game: { map: settings.map, difficulty: settings.difficulty },
    best_results: MAPS.flatMap(m => DIFFS.map(d => ({ map: m, difficulty: d, waves_survived: best(m, d) || null }))),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the tower defense game: phase (idle, play, paused, over), map (meadow = long path, canyon = short path, fork = two entries whose paths join), difficulty (easy, normal, hard), the current wave of 20 and whether it is running, lives, gold, the towers (type arrow, cannon, frost, lightning or fire; column 1–9 and row 1–13 of the portrait field; level 1–3), attackers left, the result of a finished game (won or lost), the settings for the next game and the best result (waves survived) per map and difficulty.',
    execute: state
  });
  Tools.mcp.register({
    name: 'set_game', title: 'Set up the next game', label: 'mcp.set',
    description: 'Sets map and/or difficulty for the next game, as on the start card. A running game is not changed. Returns the game state.',
    inputSchema: { type: 'object', properties: {
      map: { type: 'string', enum: MAPS, description: 'meadow: long winding path; canyon: shorter path, harder; fork: attackers come in turns from two entries whose paths join.' },
      difficulty: { type: 'string', enum: DIFFS, description: 'Starting gold, lives and how much the attackers take.' }
    }, additionalProperties: false },
    execute: ({ map, difficulty } = {}) => {
      if (map) settings.map = map;
      if (difficulty) settings.difficulty = difficulty;
      save(); idleGame(); render();
      return state();
    }
  });
  Tools.mcp.register({
    name: 'new_game', title: 'Start a new game', label: 'mcp.new',
    description: 'Starts a new game with the current settings, as if the user pressed Play. Refused while a game with towers or waves is in progress – the user abandons that one. Building and starting waves is up to the user. Returns the game state.',
    execute: () => {
      if ((phase === 'play' || phase === 'paused') && (game.wave > 0 || game.towers.length)) throw new Error('A game is in progress; the user has to finish or abandon it first.');
      newGame();
      return state();
    }
  });
})();
