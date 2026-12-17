// Puzzle cube page: levels, scramble, turns (drag, pad, keyboard), undo/redo, hints and solution (solver worker),
// clock, best times, persistence and WebMCP. The model is cube.js (window.PuzzleCube), the 3D view view.mjs.
import { CubeView, STYLES, supported } from './view.mjs';

Tools.i18n({
  de: {
    'lvl.intro': 'Einstieg', 'lvl.easy': 'Leicht', 'lvl.medium': 'Mittel', 'lvl.hard': 'Schwer', 'lvl.expert': 'Profi',
    'style.pastel': 'Pastell', 'style.candy': 'Bonbon', 'style.classic': 'Klassisch', 'style.carbon': 'Carbon', 'style.metal': 'Metall',
    lvlSize: '{n}×{n}', lvlBtn: '{lvl} · {size}', lvlTile: '{size} · {style}', lvlTileInfo: '{n} Züge gemischt',
    moves: '{n} Züge', moves1: '1 Zug', movesDat: '{n} Zügen', movesDat1: '1 Zug',
    start: 'Ziehe an einer Reihe, um sie zu drehen.', solved: 'Gelöst in {time} mit {moves}!', solvedBest: 'Gelöst in {time} mit {moves} – neue Bestzeit!',
    solvedHelp: 'Gelöst in {time} mit {moves} (mit Hilfe).',
    hintIs: 'Tipp: {mv} – siehe Pfeil.', thinking: 'Suche den nächsten Zug …', building: 'Baue die Lösungstabellen auf (einmalig) …',
    solLeft: 'Noch {n} Züge bis zum Ziel:', solLeft1: 'Noch 1 Zug bis zum Ziel:', solError: 'Für diesen Würfel ließ sich keine Lösung finden.',
    newQ: 'Den laufenden Würfel verwerfen und neu mischen?', restartQ: 'Alle deine Züge zurücknehmen und mit derselben Mischung von vorn beginnen?',
    scrambled: 'Neu gemischt: {lvl}', nothingToUndo: 'Nichts zum Rückgängigmachen', nothingToRedo: 'Nichts zum Wiederholen',
    pause: 'Anhalten', play: 'Abspielen', layerN: '{n}. Schicht', outer: 'Außen', middle: 'Mitte',
    'face.R': 'Rechts', 'face.L': 'Links', 'face.U': 'Oben', 'face.D': 'Unten', 'face.F': 'Vorn', 'face.B': 'Hinten',
    'face.M': 'Mitte senkrecht (wie L)', 'face.E': 'Mitte waagrecht (wie D)', 'face.S': 'Mitte vorn–hinten (wie F)',
    cw: 'im Uhrzeigersinn', ccw: 'gegen den Uhrzeigersinn', half: 'halbe Drehung', depthOf: '{n}. Schicht von {face}',
    noBest: '–', solvedCount: '{n}× gelöst', bestMoves: 'wenigste Züge: {n}',
    'mcp.turn': 'Gedreht', 'mcp.hint': 'Tipp', 'mcp.new': 'Neu gemischt'
  },
  en: {
    title: 'Puzzle Cube', sub: 'Turn, scramble, solve', undo: 'Undo', redo: 'Redo', playLabel: 'Cube',
    cubeLabel: 'Cube. Dragging a row turns it, dragging next to it turns the whole cube.',
    noGl: 'Your browser cannot show 3D graphics (WebGL). You can still turn the cube with the move buttons.',
    solLabel: 'Solution', step: 'Next move', play: 'Play', layer: 'Layer', padLabel: 'Moves',
    hint: 'Hint', solution: 'Solution', pad: 'Moves', view: 'View', viewLong: 'Reset view', scramble: 'Scramble', again: 'Scramble again',
    chooseLevel: 'Choose level', restart: 'Start over (same scramble)', bestH: 'Best times',
    bestInfo: 'Cubes where a hint or the solution was used do not count as a best time.', settings: 'Settings',
    speed: 'Turning speed', 'speed.slow': 'Slow', 'speed.normal': 'Normal', 'speed.fast': 'Fast', optVibrate: 'Vibrate when solved (phone)',
    close: 'Close', lvlInfo: 'Every level has its own cube and look. Switching scrambles a new one.',
    'lvl.intro': 'Start', 'lvl.easy': 'Easy', 'lvl.medium': 'Medium', 'lvl.hard': 'Hard', 'lvl.expert': 'Expert',
    'style.pastel': 'Pastel', 'style.candy': 'Candy', 'style.classic': 'Classic', 'style.carbon': 'Carbon', 'style.metal': 'Metal',
    lvlSize: '{n}×{n}', lvlBtn: '{lvl} · {size}', lvlTile: '{size} · {style}', lvlTileInfo: 'scrambled with {n} moves',
    moves: '{n} moves', moves1: '1 move', movesDat: '{n} moves', movesDat1: '1 move',
    start: 'Drag a row to turn it.', solved: 'Solved in {time} with {moves}!', solvedBest: 'Solved in {time} with {moves} – new best time!',
    solvedHelp: 'Solved in {time} with {moves} (with help).',
    hintIs: 'Hint: {mv} – follow the arrow.', thinking: 'Looking for the next move …', building: 'Building the solver tables (once) …',
    solLeft: '{n} moves to go:', solLeft1: '1 move to go:', solError: 'No solution could be found for this cube.',
    newQ: 'Discard the current cube and scramble a new one?', restartQ: 'Take back all your moves and start over with the same scramble?',
    scrambled: 'Scrambled: {lvl}', nothingToUndo: 'Nothing to undo', nothingToRedo: 'Nothing to redo',
    pause: 'Pause', layerN: 'Layer {n}', outer: 'Outer', middle: 'Middle',
    'face.R': 'Right', 'face.L': 'Left', 'face.U': 'Up', 'face.D': 'Down', 'face.F': 'Front', 'face.B': 'Back',
    'face.M': 'Middle, upright (like L)', 'face.E': 'Middle, level (like D)', 'face.S': 'Middle, front to back (like F)',
    cw: 'clockwise', ccw: 'counter-clockwise', half: 'half turn', depthOf: 'layer {n} from {face}',
    noBest: '–', solvedCount: 'solved {n}×', bestMoves: 'fewest moves: {n}',
    'mcp.turn': 'Turned', 'mcp.hint': 'Hint', 'mcp.new': 'Scrambled'
  }
});
const t = Tools.t, $ = Tools.$, P = window.PuzzleCube;
const LS_GAME = 'puzzle-cube.game.v1', LS_SET = 'puzzle-cube.settings.v1', LS_STATS = 'puzzle-cube.stats.v1';
const STYLE_OF = { intro: 'pastel', easy: 'candy', medium: 'classic', hard: 'carbon', expert: 'metal' };
const SPEED = { slow: 380, normal: 200, fast: 110 };
const MAX_MOVES = 5000;

/* ---------- Stored state ---------- */
const settings = Object.assign({ level: 'medium', speed: 'normal', vibrate: true }, Tools.load(LS_SET, {}));
if (!P.LEVELS.includes(settings.level)) settings.level = 'medium';
if (!SPEED[settings.speed]) settings.speed = 'normal';
settings.vibrate = settings.vibrate !== false;
const saveSettings = () => Tools.save(LS_SET, settings);

function loadStats() {
  const s = Tools.load(LS_STATS, {}), out = {};
  for (const l of P.LEVELS) {
    const e = (s && s[l]) || {};
    out[l] = { solved: Number.isInteger(e.solved) && e.solved >= 0 ? e.solved : 0,
      best: Number.isInteger(e.best) && e.best > 0 ? e.best : null,
      bestMoves: Number.isInteger(e.bestMoves) && e.bestMoves > 0 ? e.bestMoves : null };
  }
  return out;
}
const stats = loadStats();
const saveStats = () => Tools.save(LS_STATS, stats);

// Prime as a typographic mark (′) for display; the notation itself keeps the apostrophe
const pretty = nm => nm.replaceAll("'", '′');
const names = (list, n) => list.map(m => P.name(m, n)).join(' ');
const parseStored = (s, n) => { if (typeof s !== 'string') return null; if (!s.trim()) return []; const r = P.parseList(s, n); return r.moves || null; };
// A stored game is only taken over if its moves can be read; anything else scrambles a new cube
function sane(g) {
  if (!g || typeof g !== 'object' || !P.LEVELS.includes(g.level)) return null;
  const n = P.LEVEL[g.level].n;
  const scramble = parseStored(g.scramble, n), moves = parseStored(g.moves, n), redo = parseStored(g.redo || '', n);
  if (!scramble || !scramble.length || !moves || !redo || moves.length > MAX_MOVES) return null;
  const state = P.applyAll(P.applyAll(P.solved(n), n, scramble), n, moves);
  return { level: g.level, n, scramble, moves, redo: redo.slice(0, MAX_MOVES), state,
    elapsed: Number.isFinite(g.elapsed) && g.elapsed >= 0 ? Math.floor(g.elapsed) : 0,
    hints: Number.isInteger(g.hints) && g.hints >= 0 ? g.hints : 0,
    done: moves.length > 0 && P.isSolved(state, n), newBest: !!g.newBest, helpSeen: !!g.helpSeen };
}
const saveGame = () => Tools.save(LS_GAME, { level: game.level, scramble: names(game.scramble, game.n), moves: names(game.moves, game.n),
  redo: names(game.redo, game.n), elapsed: game.elapsed, hints: game.hints, newBest: game.newBest, helpSeen: !!game.helpSeen });

function fresh(level) {
  const { n, scramble: len } = P.LEVEL[level], scramble = P.scramble(n, len);
  Tools.diag.log('scrambled', { level, n, length: scramble.length });
  return { level, n, scramble, moves: [], redo: [], state: P.applyAll(P.solved(n), n, scramble), elapsed: 0, hints: 0, done: false, newBest: false };
}
let game = sane(Tools.load(LS_GAME, null));
if (!game) { game = fresh(settings.level); saveGame(); }
settings.level = game.level;

/* ---------- 3D view ---------- */
let view = null;
const geoOf = () => P.geometry(game.n);
if (supported()) {
  try {
    view = new CubeView($('cv'), { onMove: m => commit(m, 'user'), onLost: () => { Tools.diag.log('webgl lost'); $('noGl').hidden = false; } });
  } catch (err) { Tools.diag.log('webgl failed', { error: err.name }); view = null; }
}
if (!view) { $('noGl').hidden = false; $('cv').hidden = true; }
const showCube = () => { if (view) view.setCube(game.n, geoOf(), game.state, STYLES[STYLE_OF[game.level]]); };
showCube();

/* ---------- Turns ---------- */
const queue = [];
let running = false, playing = false, current = null, started = game.moves.length > 0;
let sol = null, hintMove = null, solOpen = false, padOpen = false, busyHint = false;
// Every turn goes through here: kind 'user' (new move), 'undo' or 'redo'
function enqueue(m, kind, speed) {
  if (game.done && kind !== 'undo') return false;
  queue.push({ m, kind, speed });
  pump();
  return true;
}
function pump() {
  if (running) return;
  const job = queue.shift();
  if (!job) { if (playing) stepSolution(); return; }
  running = true; current = job;
  const m = job.kind === 'undo' ? P.inverse(job.m) : job.m;
  const done = () => { running = false; current = null; commit(job.m, job.kind); pump(); };
  if (view && !document.hidden) view.animate(m, job.speed || SPEED[settings.speed], done);
  else done();
}
let wait = [];
const idle = () => (running || queue.length || (view && view.busy)) ? new Promise(r => wait.push(r)) : Promise.resolve();
function commit(m, kind) {
  if (kind === 'undo') {
    game.moves.pop(); game.redo.push(m);
    game.state = P.apply(game.state, game.n, P.inverse(m));
  } else {
    game.moves.push(m);
    if (kind === 'redo') game.redo.pop(); else game.redo = [];
    game.state = P.apply(game.state, game.n, m);
  }
  if (game.moves.length > MAX_MOVES) game.moves.shift();
  // a cached solution stays valid if this was its first move
  if (sol && kind !== 'undo' && sol.moves.length && P.same(sol.moves[0], m)) { sol.moves.shift(); sol.key = key(); }
  else sol = null;
  hintMove = null;
  if (view) { view.setState(game.state); view.setHint(null); }
  if (!started && game.moves.length) started = true;
  checkSolved();
  saveGame(); render();
  if (!running && !queue.length) {
    const w = wait; wait = []; w.forEach(r => r());
    if (solOpen && !playing && !game.done && !sol) solution().then(render);
  }
}
function checkSolved() {
  if (game.done || !game.moves.length || !P.isSolved(game.state, game.n)) return;
  game.done = true; playing = false; queue.length = 0;
  const s = stats[game.level];
  s.solved++;
  game.newBest = !game.hints && (!s.best || game.elapsed < s.best);
  if (game.newBest) s.best = game.elapsed;
  if (!game.hints && (!s.bestMoves || game.moves.length < s.bestMoves)) s.bestMoves = game.moves.length;
  saveStats();
  Tools.diag.log('solved', { level: game.level, seconds: game.elapsed, moves: game.moves.length, hints: game.hints, best: game.newBest });
  if (settings.vibrate) Tools.vibrate([60, 40, 60]);
}
// Undo/redo while earlier ones are still turning: count those that are waiting
const pendingOf = kind => queue.filter(j => j.kind === kind).length + (current && current.kind === kind ? 1 : 0);
function undo() {
  stopPlay();
  if (game.done || pendingOf('user') || pendingOf('redo')) return;
  const m = game.moves[game.moves.length - 1 - pendingOf('undo')];
  if (!m) { Tools.toast(t('nothingToUndo')); return; }
  enqueue(m, 'undo');
}
function redo() {
  stopPlay();
  if (game.done || pendingOf('user') || pendingOf('undo')) return;
  const m = game.redo[game.redo.length - 1 - pendingOf('redo')];
  if (!m) { Tools.toast(t('nothingToRedo')); return; }
  enqueue(m, 'redo');
}

/* ---------- Solver ---------- */
// 2×2 and 3×3: worker (tables are built once); larger cubes and the fallback: undo the history
let worker = null, workerFailed = false, reqId = 0;
const tablesReady = { 2: false, 3: false };
const pending = new Map();
const key = () => game.level + ':' + game.state.join('');
function getWorker() {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker('solver-worker.js');
    worker.onmessage = e => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); p(e.data); } };
    worker.onerror = e => { Tools.diag.log('solver worker error', { message: e.message ? 'error' : 'unknown' }); workerFailed = true; worker = null; for (const p of pending.values()) p({ error: 'failed' }); pending.clear(); };
  } catch (err) { workerFailed = true; Tools.diag.log('solver worker failed', { error: err.name }); }
  return worker;
}
async function solution() {
  const k = key();
  if (sol && sol.key === k) return sol.moves;
  const n = game.n, state = game.state;
  let moves = null;
  if ((n === 2 || n === 3) && getWorker()) {
    if (!tablesReady[n]) setStatus(t('building'));
    const t0 = performance.now();
    const r = await new Promise(res => { const id = ++reqId; pending.set(id, res); worker.postMessage({ id, n, state: Array.from(state) }); });
    tablesReady[n] = true;
    Tools.diag.log('solver', { n, ms: Math.round(performance.now() - t0), moves: r.moves ? r.moves.length : null, error: r.error || null });
    if (r.moves) {
      moves = r.moves.map(([a, l, q]) => ({ a, l, q }));
      if (!P.isSolved(P.applyAll(state, n, moves), n)) { Tools.diag.log('solver wrong'); moves = null; }
    }
  }
  if (!moves) moves = P.reverseSolution(game.scramble.concat(game.moves));
  if (key() !== k) return null; // turned meanwhile
  sol = { key: k, moves };
  return moves;
}
async function hint() {
  if (game.done || busyHint) return null;
  stopPlay();
  busyHint = true;
  try {
    await idle();
    const moves = await solution();
    if (!moves || !moves.length) return null;
    game.hints++; saveGame();
    hintMove = moves[0];
    if (view) view.setHint(hintMove);
    Tools.diag.log('hint', { hints: game.hints });
    render();
    return hintMove;
  } finally { busyHint = false; }
}
async function toggleSolution(open = !solOpen) {
  solOpen = open;
  if (!open) { stopPlay(); render(); return; }
  if (game.done) { solOpen = false; render(); return; }
  await idle();
  const moves = await solution();
  if (!moves) { solOpen = false; render(); return; }
  if (!game.helpSeen) { game.hints++; game.helpSeen = true; saveGame(); }
  render();
}
function stepSolution() {
  if (!sol || sol.key !== key() || !sol.moves.length || game.done) { playing = false; render(); return; }
  enqueue(sol.moves[0], 'user', playing ? Math.min(SPEED[settings.speed], 260) : undefined);
}
function stopPlay() { if (playing) { playing = false; queue.length = 0; render(); } }

/* ---------- New game ---------- */
const hasProgress = () => !game.done && game.moves.length > 0;
function startNew(level) {
  stopPlay(); queue.length = 0;
  settings.level = level; saveSettings();
  game = fresh(level); sol = null; hintMove = null; started = false; solOpen = false;
  showCube(); buildPad(); saveGame(); render();
}
async function askNew(level) {
  if (hasProgress() && !await Tools.confirm(t('newQ'), { action: 'ok' })) return false;
  startNew(level);
  Tools.toast(t('scrambled', { lvl: t('lvl.' + level) }));
  return true;
}

/* ---------- Pad ---------- */
let padLayer = 1; // depth from the face (1 = outer layer)
function depthChoices() { const n = game.n; return n <= 2 ? [] : [...Array(Math.ceil(n / 2)).keys()].map(i => i + 1); }
const describe = (m, n) => {
  const nm = P.name(m, n), r = /^(\d?)([A-Z])(.?)$/.exec(nm);
  const face = t('face.' + r[2]), dir = r[3] === '2' ? t('half') : r[3] ? t('ccw') : t('cw');
  return (r[1] ? t('depthOf', { n: r[1], face }) : face) + ', ' + dir;
};
function buildPad() {
  const n = game.n, ch = depthChoices();
  if (padLayer > Math.max(1, ch.length)) padLayer = 1;
  const seg = $('layerSeg');
  seg.hidden = !ch.length;
  seg.innerHTML = ch.map(d => `<button type="button" data-depth="${d}" aria-pressed="${d === padLayer}">${d === 1 ? t('outer') : n % 2 && d === (n + 1) / 2 ? t('middle') : t('layerN', { n: d })}</button>`).join('');
  for (const b of seg.querySelectorAll('button')) b.addEventListener('click', () => { padLayer = Number(b.dataset.depth); buildPad(); });
  const isMid = n % 2 === 1 && padLayer === (n + 1) / 2 && n > 1;
  const faces = isMid ? (n === 3 ? ['M', 'E', 'S'] : ['R', 'U', 'F']) : ['R', 'L', 'U', 'D', 'F', 'B'];
  const prefix = padLayer > 1 && !(isMid && n === 3) ? String(padLayer) : '';
  const items = [];
  for (const f of faces) for (const s of ['', "'"]) items.push(prefix + f + s);
  $('padGrid').innerHTML = items.map(nm => { const m = P.parse(nm, n); return `<button type="button" data-mv="${nm}" aria-label="${describe(m, n)}" title="${describe(m, n)}">${pretty(nm)}</button>`; }).join('');
  for (const b of $('padGrid').querySelectorAll('button')) b.addEventListener('click', () => { stopPlay(); enqueue(P.parse(b.dataset.mv, game.n), 'user'); });
}

/* ---------- Render ---------- */
const fmtTime = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const movesText = n => n === 1 ? t('moves1') : t('moves', { n: Tools.fmt(n, 0) });
const mvHtml = m => `<span class="mv">${pretty(P.name(m, game.n))}</span>`;
let statusOverride = '';
function setStatus(text) { statusOverride = text; const st = $('status'); st.textContent = text; st.dataset.state = 'playing'; }
function render() {
  const size = t('lvlSize', { n: game.n });
  $('lvlName').textContent = t('lvlBtn', { lvl: t('lvl.' + game.level), size });
  $('moveCount').textContent = movesText(game.moves.length);
  renderTime();
  const st = $('status');
  statusOverride = '';
  if (game.done) {
    const time = fmtTime(game.elapsed), c = game.moves.length, moves = c === 1 ? t('movesDat1') : t('movesDat', { n: Tools.fmt(c, 0) });
    st.textContent = game.hints ? t('solvedHelp', { time, moves }) : game.newBest ? t('solvedBest', { time, moves }) : t('solved', { time, moves });
    st.dataset.state = 'solved';
  } else if (hintMove) {
    st.innerHTML = t('hintIs', { mv: mvHtml(hintMove) });
    st.dataset.state = 'playing';
  } else { st.textContent = game.moves.length ? '' : t('start'); st.dataset.state = 'playing'; }
  // solution panel
  const showSol = solOpen && !game.done && sol && sol.key === key();
  $('solPanel').hidden = !showSol;
  $('btnSolution').setAttribute('aria-pressed', String(!!(solOpen && !game.done)));
  if (showSol) {
    const left = sol.moves.length;
    $('solMoves').innerHTML = `<span class="sr-only">${left === 1 ? t('solLeft1') : t('solLeft', { n: Tools.fmt(left, 0) })}</span>` +
      sol.moves.map((m, i) => `<span class="${i === 0 ? 'next' : ''}" title="${describe(m, game.n)}">${pretty(P.name(m, game.n))}</span>`).join('');
    $('btnPlay').innerHTML = Tools.icon(playing ? 'player-pause' : 'player-play') + `<span>${t(playing ? 'pause' : 'play')}</span>`;
  }
  $('pad').hidden = !padOpen || game.done;
  $('btnPad').setAttribute('aria-pressed', String(padOpen));
  for (const id of ['btnHint', 'btnSolution', 'btnPad']) $(id).disabled = game.done;
  $('doneActions').hidden = !game.done;
  $('btnUndo').disabled = game.done || !game.moves.length;
  $('btnRedo').disabled = game.done || !game.redo.length;
  $('play').dataset.level = game.level;
  // menu
  $('best').innerHTML = P.LEVELS.map(l => { const s = stats[l]; return `<div class="stat-box"><b>${s.best ? fmtTime(s.best) : t('noBest')}</b><span>${t('lvl.' + l)} · ${t('lvlSize', { n: P.LEVEL[l].n })}</span><span>${t('solvedCount', { n: Tools.fmt(s.solved, 0) })}</span>${s.bestMoves ? `<span>${t('bestMoves', { n: Tools.fmt(s.bestMoves, 0) })}</span>` : ''}</div>`; }).join('');
  for (const b of document.querySelectorAll('#speedSeg button')) b.setAttribute('aria-pressed', String(b.dataset.speed === settings.speed));
  $('optVibrate').checked = settings.vibrate;
}
const renderTime = () => { $('time').textContent = fmtTime(game.elapsed); };

/* ---------- Level dialog with a small picture of each cube ---------- */
function preview(style, n) {
  const s = STYLES[style], cell = 1 / n, out = [];
  // isometric: top (U), left (F), right (R)
  const O = [50, 50], X = [38, 22], Y = [0, -44], Z = [-38, 22];
  const pt = (x, y, z) => [O[0] + X[0] * x + Y[0] * y + Z[0] * z, O[1] + X[1] * x + Y[1] * y + Z[1] * z];
  const poly = (pts, fill) => `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}"/>`;
  out.push(poly([pt(0, 1, 0), pt(1, 1, 0), pt(1, 1, 1), pt(0, 1, 1)], s.body), poly([pt(0, 0, 1), pt(1, 0, 1), pt(1, 1, 1), pt(0, 1, 1)], s.body),
    poly([pt(1, 0, 0), pt(1, 0, 1), pt(1, 1, 1), pt(1, 1, 0)], s.body));
  const margin = ((1 - s.sticker) / 2 + 0.04) * cell;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = i * cell + margin, b = (i + 1) * cell - margin, c = j * cell + margin, d = (j + 1) * cell - margin;
    out.push(poly([pt(a, 1, c), pt(b, 1, c), pt(b, 1, d), pt(a, 1, d)], s.colors[0]));     // U
    out.push(poly([pt(a, c, 1), pt(b, c, 1), pt(b, d, 1), pt(a, d, 1)], s.colors[2]));     // F
    out.push(poly([pt(1, c, a), pt(1, d, a), pt(1, d, b), pt(1, c, b)], s.colors[1]));     // R
  }
  return `<svg class="prev" viewBox="0 0 100 100" aria-hidden="true">${out.join('')}</svg>`;
}
function renderLevels() {
  $('levels').innerHTML = P.LEVELS.map(l => {
    const { n, scramble } = P.LEVEL[l], st = STYLE_OF[l];
    return `<button type="button" data-level="${l}" aria-pressed="${l === game.level}">${preview(st, n)}<b>${t('lvl.' + l)}</b><span>${t('lvlTile', { size: t('lvlSize', { n }), style: t('style.' + st) })}</span><small>${t('lvlTileInfo', { n: Tools.fmt(scramble, 0) })}</small></button>`;
  }).join('');
  for (const b of $('levels').querySelectorAll('button')) b.addEventListener('click', async () => {
    const l = b.dataset.level;
    $('lvlDlg').close();
    if (l === game.level && !game.done && !game.moves.length) return;
    await askNew(l);
  });
}
function openLevels() { renderLevels(); Tools.menu.close(); $('lvlDlg').showModal(); }

/* ---------- Controls ---------- */
$('btnUndo').addEventListener('click', undo);
$('btnRedo').addEventListener('click', redo);
$('btnHint').addEventListener('click', hint);
$('btnSolution').addEventListener('click', () => toggleSolution());
$('btnPad').addEventListener('click', () => { padOpen = !padOpen; render(); });
$('btnView').addEventListener('click', () => { if (view) view.resetView(); });
$('btnScramble').addEventListener('click', () => askNew(game.level));
$('btnAgain').addEventListener('click', () => askNew(game.level));
$('btnStep').addEventListener('click', () => { playing = false; stepSolution(); });
$('btnPlay').addEventListener('click', () => { if (playing) stopPlay(); else { playing = true; render(); if (!running) stepSolution(); } });
$('btnLevel').addEventListener('click', openLevels);
$('btnLevelMenu').addEventListener('click', openLevels);
$('btnRestart').addEventListener('click', async () => {
  if (!game.moves.length && !game.done) { Tools.menu.close(); return; }
  if (!await Tools.confirm(t('restartQ'), { action: 'reset' })) return;
  stopPlay(); queue.length = 0;
  Object.assign(game, { moves: [], redo: [], state: P.applyAll(P.solved(game.n), game.n, game.scramble), elapsed: 0, hints: 0, done: false, newBest: false, helpSeen: false });
  sol = null; hintMove = null; started = false; solOpen = false;
  if (view) { view.setState(game.state); view.setHint(null); }
  saveGame(); render(); Tools.menu.close();
  Tools.diag.log('restart', { level: game.level });
});
for (const b of document.querySelectorAll('#speedSeg button')) b.addEventListener('click', () => { settings.speed = b.dataset.speed; saveSettings(); render(); });
$('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; saveSettings(); });

// Keyboard: R L U D F B (Shift = counter-clockwise), M E S on 3×3, a digit first picks the layer, arrows turn the view
let keyDepth = 0;
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tg = e.target;
  if (tg && tg.closest && (tg.closest('input,textarea,select,dialog,[contenteditable],.menu-sheet') || (tg !== document.body && !tg.closest('#play')))) return;
  if (tg && tg.closest && tg.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const arrows = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] };
  if (e.key in arrows && view) { e.preventDefault(); view.turnView(...arrows[e.key]); return; }
  if (/^[1-9]$/.test(e.key)) { keyDepth = Number(e.key); return; }
  const k = e.key.toUpperCase();
  if (!'RLUDFBMES'.includes(k) || k.length !== 1) { keyDepth = 0; return; }
  const nm = (keyDepth > 1 ? keyDepth : '') + k + (e.shiftKey ? "'" : '');
  keyDepth = 0;
  const m = P.parse(nm, game.n);
  if (!m) return;
  e.preventDefault(); stopPlay();
  enqueue(m, 'user');
});

/* ---------- Clock: from the first move, while the page is visible ---------- */
let lastSave = 0;
setInterval(() => {
  if (game.done || !started || document.visibilityState !== 'visible') return;
  game.elapsed++; renderTime();
  if (++lastSave >= 10) { lastSave = 0; saveGame(); }
}, 1000);
const flush = () => { lastSave = 0; saveGame(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { flush(); if (view) view.finish(); } });
window.addEventListener('pagehide', flush);

Tools.onLang(() => { buildPad(); render(); if (statusOverride) setStatus(statusOverride); });
Tools.diag.info(() => ({ level: game.level, n: game.n, moves: game.moves.length, redo: game.redo.length, elapsed: game.elapsed, hints: game.hints,
  done: game.done, webgl: !!view, worker: worker ? 'running' : workerFailed ? 'failed' : 'not started', speed: settings.speed }));
buildPad();
render();
Tools.undoKeys({ undo: $('btnUndo'), redo: $('btnRedo') });

/* ---------- WebMCP ---------- */
const LETTERS = 'WRGYOB'; // colour of each face in the solved cube: U white, R red, F green, D yellow, L orange, B blue
const cubeView = () => {
  const n = game.n, faces = {};
  P.FACES.split('').forEach((f, fi) => {
    faces[f] = [...Array(n).keys()].map(r => [...Array(n).keys()].map(c => LETTERS[game.state[fi * n * n + r * n + c]]).join(''));
  });
  return {
    difficulty: game.level, size: n, style: STYLE_OF[game.level], faces,
    format: 'Faces U (up), R (right), F (front), D (down), L (left), B (back) as rows of colour letters (W white, R red, G green, Y yellow, O orange, B blue); U is seen from above with B at the top, D from below with F at the top, the side faces upright.',
    status: game.done ? 'solved' : 'playing', moves_made: game.moves.length, elapsed_seconds: game.elapsed, hints_used: game.hints,
    last_moves: names(game.moves.slice(-20), n)
  };
};
Tools.mcp.register({
  name: 'get_cube', title: 'Read the cube', readOnly: true,
  description: 'Reads the current puzzle cube: difficulty (intro 3x3 lightly scrambled, easy 2x2, medium 3x3, hard 4x4, expert 5x5), size, the stickers of all six faces as colour letters, the status (playing or solved), moves made, time and hints used.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => cubeView()
});
Tools.mcp.register({
  name: 'turn', title: 'Turn layers', label: 'mcp.turn',
  description: 'Turns layers of the cube in standard notation, as if the user turned them (shown animated, undo works the same). Moves separated by spaces: R L U D F B clockwise when looking at that face, with \' counter-clockwise, with 2 a half turn; a digit in front picks the layer counted from that face (2R, 3U\'); on 3x3 also M E S. Up to 100 moves. Returns the cube afterwards (same as get_cube).',
  inputSchema: { type: 'object', properties: {
    moves: { type: 'string', minLength: 1, maxLength: 600, description: 'For example "R U R\' U\'".' }
  }, required: ['moves'], additionalProperties: false },
  execute: async ({ moves }) => {
    if (game.done) throw new Error('The cube is solved – scramble a new one with new_game.');
    const r = P.parseList(moves, game.n);
    if (r.error) throw new Error(`"${r.error}" is not a move on a ${game.n}x${game.n} cube.`);
    if (r.moves.length > 100) throw new Error('At most 100 moves at a time.');
    stopPlay();
    for (const m of r.moves) enqueue(m, 'user');
    await idle();
    return cubeView();
  }
});
Tools.mcp.register({
  name: 'hint', title: 'Show the next move', label: 'mcp.hint',
  description: 'Shows the next move towards the solution as an arrow on the cube, like the hint button (counts as a hint, so the time is no best time). Returns the move in notation with a short description and how many moves the current solution has. Does not turn the cube.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: async () => {
    if (game.done) throw new Error('The cube is already solved.');
    const m = await hint();
    if (!m) throw new Error('No hint available right now.');
    return { move: P.name(m, game.n), solution_length: sol ? sol.moves.length : null, method: game.n <= 3 ? 'solver' : 'undo history' };
  }
});
Tools.mcp.register({
  name: 'new_game', title: 'Scramble a new cube', label: 'mcp.new',
  description: 'Scrambles a new cube. Only possible while the user has not turned the current cube yet or it is solved, so no progress is lost. Returns the new cube (same as get_cube).',
  inputSchema: { type: 'object', properties: {
    difficulty: { type: 'string', enum: P.LEVELS, description: 'intro (3x3, 4 moves), easy (2x2), medium (3x3), hard (4x4) or expert (5x5). Default: the current one.' }
  }, additionalProperties: false },
  execute: ({ difficulty } = {}) => {
    if (hasProgress()) throw new Error('The current cube has moves – only the user can discard it (Scramble).');
    startNew(difficulty || game.level);
    return cubeView();
  }
});
window.__cube = { game: () => game, view: () => view, idle, P };
