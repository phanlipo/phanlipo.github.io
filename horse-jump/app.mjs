// Springreiten – page script: game flow (idle → play ⇄ paused → over), keys, buttons and finger, sounds, best scores,
// WebMCP. The rules without DOM: engine.js (window.HorseEngine); the 3D view: scene.mjs. See README.md.
import { HorseView, webglOk } from './scene.mjs';

Tools.i18n({
  de: {
    paused: 'Pause', resume: 'Weiterreiten', over: 'Runde vorbei', newBest: 'Neuer Bestwert!', again: 'Nochmal',
    points: '{n} Punkte', clearsN: '{n} Sprünge', clears1: '1 Sprung', statsLine: '{c} fehlerfreie Sprünge · beste Serie {s}',
    statsLine1: '1 fehlerfreier Sprung · beste Serie {s}',
    best: 'Bestwert ({tempo}): {p} Punkte, {c} Sprünge', best1: 'Bestwert ({tempo}): {p} Punkte, 1 Sprung', bestNone: 'Noch kein Bestwert ({tempo}).',
    hearts: '{n} von {of} Herzen', clearPop: '+{n}', knockPop: 'Abwurf!', waterPop: 'Ins Wasser!', missPop: 'Vorbei!',
    sayStart: 'Los geht’s. Lenke vor das Hindernis und springe kurz davor ab.', sayKnock: 'Stange gerissen. Noch {n} Herzen.',
    sayWater: 'Im Wasser gelandet. Noch {n} Herzen.', sayMiss: 'Am Hindernis vorbeigeritten. Noch {n} Herzen.',
    sayOver: 'Runde vorbei: {p} Punkte.', newQ: 'Laufende Runde abbrechen?', clearQ: 'Alle Bestwerte löschen?',
    cleared: 'Bestwerte gelöscht', 'mcp.start': 'Runde gestartet'
  },
  en: {
    title: 'Show Jumping', newRound: 'New round', pause: 'Pause', clearsLabel: 'Clear jumps', scoreLabel: 'Points', fieldL: 'Course',
    cvLabel: 'Horse with rider on the course', play: 'Ride off', left: 'Left', jump: 'Jump', right: 'Right',
    intro: 'The horse gallops by itself. Steer it in front of each fence and take off just before it – knocking a pole down, riding past or landing in the water costs a heart.',
    keys: 'Keys: arrows left/right steer, Space or Arrow Up jumps, P pauses.',
    noGl: 'This browser cannot show 3D graphics (WebGL). Try another browser or turn on hardware acceleration.',
    settingsH: 'Settings', tempoL: 'Tempo', tempoCalm: 'Easy', tempoNormal: 'Normal', tempoFast: 'Fast',
    helpOpt: 'Take-off help: a light mark where the horse should take off', sound: 'Sounds', vibrate: 'Vibrate on faults',
    fsOpt: 'Full screen while playing (no status and navigation bar)', clearBest: 'Delete best scores',
    paused: 'Paused', resume: 'Ride on', over: 'Round over', newBest: 'New best score!', again: 'Again',
    points: '{n} points', clearsN: '{n} jumps', clears1: '1 jump', statsLine: '{c} clear jumps · best run {s}',
    statsLine1: '1 clear jump · best run {s}',
    best: 'Best score ({tempo}): {p} points, {c} jumps', best1: 'Best score ({tempo}): {p} points, 1 jump', bestNone: 'No best score yet ({tempo}).',
    hearts: '{n} of {of} hearts', clearPop: '+{n}', knockPop: 'Knock-down!', waterPop: 'Splash!', missPop: 'Missed!',
    sayStart: 'Off you go. Steer in front of the fence and take off just before it.', sayKnock: 'Pole down. {n} hearts left.',
    sayWater: 'Landed in the water. {n} hearts left.', sayMiss: 'Rode past the fence. {n} hearts left.',
    sayOver: 'Round over: {p} points.', newQ: 'Abandon the running round?', clearQ: 'Delete all best scores?',
    cleared: 'Best scores deleted', 'mcp.start': 'round started'
  }
});
const t = Tools.t, $ = Tools.$, E = window.HorseEngine;
const TEMPI = Object.keys(E.TEMPO);
const tempoName = k => t({ calm: 'tempoCalm', normal: 'tempoNormal', fast: 'tempoFast' }[k]);

/* ---------- Stored settings and best scores ---------- */
const LS = 'horse-jump.settings.v1';
const settings = Object.assign({ tempo: 'normal', help: true, sound: true, vibrate: true, fullscreen: true, best: {} }, Tools.load(LS, {}));
if (!TEMPI.includes(settings.tempo)) settings.tempo = 'normal';
if (!settings.best || typeof settings.best !== 'object') settings.best = {};
const save = () => Tools.save(LS, settings);
const bestOf = k => {
  const b = settings.best[k];
  return { score: Math.max(0, Math.floor(Number(b && b.score)) || 0), clears: Math.max(0, Math.floor(Number(b && b.clears)) || 0) };
};

/* ---------- Game state ---------- */
// phase: 'idle' (start card), 'play', 'paused', 'over'
let game = E.createGame({ tempo: settings.tempo }), phase = 'idle', newRecord = false;
const field = $('field'), cv = $('cv');
let view = null;
if (webglOk()) {
  try { view = new HorseView(cv); } catch (err) { Tools.diag.log('webgl failed', { error: err.name }); view = null; }
}
if (!view) { $('noGl').hidden = false; $('btnStart').disabled = true; Tools.diag.log('no webgl'); }
else cv.addEventListener('webglcontextlost', () => { Tools.diag.log('webgl lost'); pause(); $('noGl').hidden = false; });

function startRound() {
  game = E.createGame({ tempo: settings.tempo }); newRecord = false;
  input.steerKeys.clear(); input.jump = false;
  setPhase('play');
  Tools.diag.log('round start', { tempo: settings.tempo });
  say(t('sayStart'));
  draw(0, true);
}
function setPhase(p) {
  phase = p;
  field.dataset.phase = p;
  if (p === 'play') { last = 0; acc = 0; startLoop(); Tools.wakeLock.hold('game'); }
  else { stopLoop(); Tools.wakeLock.release('game'); releaseInput(); }
  document.body.classList.toggle('playing', p === 'play');
  $('pad').hidden = p !== 'play';
  renderPanel(); renderHud();
}
function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }
const say = s => { $('status').textContent = s; };

function roundOver() {
  const k = game.tempo, b = bestOf(k);
  newRecord = b.score > 0 && game.score > b.score;   // the first round with points is simply "over"
  settings.best[k] = { score: Math.max(b.score, game.score), clears: Math.max(b.clears, game.clears) };
  save();
  Tools.diag.log('round over', { score: game.score, clears: game.clears, faults: game.faults, newRecord });
  say(t('sayOver', { p: Tools.fmt(game.score, 0) }));
  setPhase('over');
}

/* ---------- Panel and score bar ---------- */
function renderPanel() {
  const show = phase !== 'play';
  $('panel').hidden = !show;
  $('btnPause').hidden = phase !== 'play';
  if (!show) return;
  const idle = phase === 'idle', over = phase === 'over';
  $('panelTitle').textContent = over ? (newRecord ? t('newBest') : t('over')) : phase === 'paused' ? t('paused') : t('title');
  $('panelScore').hidden = idle;
  $('panelScore').textContent = t('points', { n: Tools.fmt(game.score, 0) });
  $('panelStats').hidden = idle;
  $('panelStats').textContent = t(game.clears === 1 ? 'statsLine1' : 'statsLine', { c: Tools.fmt(game.clears, 0), s: Tools.fmt(game.bestStreak, 0) });
  $('panelText').hidden = !idle;
  $('keysText').hidden = !idle;
  const k = idle ? settings.tempo : game.tempo, b = bestOf(k);
  $('best').textContent = b.score || b.clears
    ? t(b.clears === 1 ? 'best1' : 'best', { tempo: tempoName(k), p: Tools.fmt(b.score, 0), c: Tools.fmt(b.clears, 0) })
    : t('bestNone', { tempo: tempoName(k) });
  $('startLabel').textContent = phase === 'paused' ? t('resume') : over ? t('again') : t('play');
}
let heartsShown = -1;
function renderHud() {
  $('hudScore').textContent = Tools.fmt(game.score, 0);
  $('hudClears').textContent = t(game.clears === 1 ? 'clears1' : 'clearsN', { n: Tools.fmt(game.clears, 0) });
  const hh = $('hudHearts');
  hh.setAttribute('aria-label', t('hearts', { n: game.lives, of: E.LIVES }));
  if (heartsShown !== game.lives) {
    heartsShown = game.lives;
    hh.innerHTML = Array.from({ length: E.LIVES }, (_, i) => Tools.icon('heart', i < game.lives ? 'on' : '')).join('');
  }
}
function renderSettings() {
  for (const b of document.querySelectorAll('#optTempo button')) b.setAttribute('aria-pressed', String(b.dataset.v === settings.tempo));
  $('optHelp').checked = settings.help;
  $('optSound').checked = settings.sound;
  $('optVibrate').checked = settings.vibrate;
  $('optFullscreen').checked = settings.fullscreen;
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
}
for (const b of document.querySelectorAll('#optTempo button')) b.addEventListener('click', () => {
  settings.tempo = b.dataset.v; save(); renderSettings();
  if (phase === 'idle') { game = E.createGame({ tempo: settings.tempo }); draw(0, true); }
  renderPanel();
});
$('optHelp').addEventListener('change', e => { settings.help = e.target.checked; save(); draw(0); });
$('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
$('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
$('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });

/* ---------- Full screen: only right after a tap (browser rule) ---------- */
function enterFullscreen() {
  const fs = Tools.fullscreen;
  if (!settings.fullscreen || !fs.supported() || fs.active()) return;
  fs.enter(document.documentElement);
}
Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
$('btnStart').addEventListener('click', () => {
  if (!view) return;
  unlockAudio();
  enterFullscreen();
  if (phase === 'paused') { setPhase('play'); Tools.diag.log('resumed'); }
  else startRound();
  cv.focus({ preventScroll: true });
});
$('btnPause').addEventListener('click', pause);
$('btnNew').addEventListener('click', async () => {
  if (phase === 'play' || phase === 'paused') {
    pause();
    if (!await Tools.confirm(t('newQ'), { action: 'reset' })) return;
  }
  game = E.createGame({ tempo: settings.tempo }); setPhase('idle'); draw(0, true);
});
$('btnClearBest').addEventListener('click', async () => {
  if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
  settings.best = {}; save();
  renderPanel(); Tools.toast(t('cleared')); Tools.menu.close();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- Input: keys, the buttons below the course and the finger on it ----------
   Steering is the sum of held keys/buttons (−1 left … +1 right) or the finger's sideways drag; a jump is a single
   press and is kept a moment by the engine (BUFFER) so that a press just before landing still counts. */
const input = { steerKeys: new Map(), finger: null, jump: false };
const steerNow = () => {
  if (input.finger && input.finger.moved) return Math.max(-1, Math.min(1, (input.finger.x - input.finger.x0) / 60));
  let s = 0;
  for (const v of input.steerKeys.values()) s += v;
  return Math.max(-1, Math.min(1, s));
};
function releaseInput() {
  input.steerKeys.clear(); input.finger = null; input.jump = false;
  for (const b of document.querySelectorAll('#pad .btn')) b.classList.remove('held');
}
const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (phase !== 'play') return;
  if (e.code in KEYS) { input.steerKeys.set('k' + e.code, KEYS[e.code]); e.preventDefault(); }
  else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { if (!e.repeat) input.jump = true; e.preventDefault(); }
  else if (e.code === 'KeyP' || e.code === 'Escape') { pause(); e.preventDefault(); }
});
document.addEventListener('keyup', e => { input.steerKeys.delete('k' + e.code); });
window.addEventListener('blur', () => input.steerKeys.clear());
// Buttons: steering while held (pointer), jump on press; keyboard activation of the buttons works too
for (const b of document.querySelectorAll('#pad [data-steer]')) {
  const id = 'b' + b.id, v = Number(b.dataset.steer);
  const on = e => { e.preventDefault(); input.steerKeys.set(id, v); b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } };
  const off = () => { input.steerKeys.delete(id); b.classList.remove('held'); };
  b.addEventListener('pointerdown', on);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const jumpBtn = $('btnJump');
jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); input.jump = true; jumpBtn.classList.add('held'); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpBtn.addEventListener(ev, () => jumpBtn.classList.remove('held'));
jumpBtn.addEventListener('click', e => { if (e.detail === 0) input.jump = true; });   // Enter/Space on the focused button
jumpBtn.addEventListener('contextmenu', e => e.preventDefault());
// Finger on the course: a short tap jumps, dragging sideways steers
cv.addEventListener('pointerdown', e => {
  if (phase !== 'play') return;
  input.finger = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, moved: false, t: performance.now() };
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
});
cv.addEventListener('pointermove', e => {
  const f = input.finger;
  if (!f || f.id !== e.pointerId) return;
  f.x = e.clientX;
  if (Math.abs(f.x - f.x0) > 12) f.moved = true;
});
const fingerUp = e => {
  const f = input.finger;
  if (!f || f.id !== e.pointerId) return;
  if (!f.moved && e.type === 'pointerup' && performance.now() - f.t < 400) input.jump = true;
  input.finger = null;
};
cv.addEventListener('pointerup', fingerUp);
cv.addEventListener('pointercancel', fingerUp);

/* ---------- Game loop: fixed steps of the engine, drawn once per frame ---------- */
let raf = 0, last = 0, acc = 0;
function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
function frame(now) {
  raf = 0;
  if (phase !== 'play') return;
  const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
  last = now;
  acc += dt;
  let ended = false;
  while (acc >= E.DT && !ended) {
    acc -= E.DT;
    const evs = E.step(game, { steer: steerNow(), jump: input.jump });
    input.jump = false;
    for (const ev of evs) { onEvent(ev); if (ev.type === 'over') ended = true; }
  }
  renderHud();
  draw(dt);
  if (ended) { roundOver(); return; }
  if (phase === 'play') raf = requestAnimationFrame(frame);
}
let popTimer = 0;
function pop(text, bad) {
  const p = $('pop');
  p.textContent = text; p.classList.toggle('bad', !!bad); p.classList.add('show');
  clearTimeout(popTimer); popTimer = setTimeout(() => p.classList.remove('show'), 700);
}
function onEvent(ev) {
  const left = { n: Tools.fmt(game.lives, 0) };
  switch (ev.type) {
    case 'jump': beep(330, 0.12, 0.08, 0, 520); break;
    case 'clear': beep(660, 0.08, 0.1); beep(880, 0.14, 0.1, 0.08); pop(t('clearPop', { n: Tools.fmt(ev.points, 0) })); break;
    case 'knock': beep(200, 0.2, 0.14, 0, 120); buzz(120); pop(t('knockPop'), true); say(t('sayKnock', left)); Tools.diag.log('knock', { fence: ev.fence.kind }); break;
    case 'water': beep(500, 0.25, 0.1, 0, 140); buzz(120); pop(t('waterPop'), true); say(t('sayWater', left)); Tools.diag.log('water'); break;
    case 'miss': beep(260, 0.25, 0.12, 0, 180); buzz(80); pop(t('missPop'), true); say(t('sayMiss', left)); Tools.diag.log('missed', { fence: ev.fence.kind }); break;
    case 'over': beep(392, 0.2, 0.12); beep(294, 0.4, 0.12, 0.2); buzz([60, 60, 120]); break;
  }
}

/* ---------- Sounds (Tools.audio, generated – no files) and vibration ---------- */
function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
function beep(freq, dur, vol, delay = 0, to = freq) { if (settings.sound) Tools.audio.tone({ freq, to, ms: dur * 1000, type: 'triangle', vol, at: delay }); }
function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }

/* ---------- Drawing ---------- */
let size = { w: 0, h: 0 };
function resize() {
  if (!view) return;
  const r = field.getBoundingClientRect();
  size = { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
  view.resize(size.w, size.h);
  draw(0, true);
}
function draw(dt, snap) { if (view) view.render(game, E, dt, { help: settings.help, snap }); }
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
if (view) { view.setLook(Tools.theme.dark()); Tools.theme.onChange(() => { view.setLook(Tools.theme.dark()); draw(0); }); }
Tools.onLang(() => { heartsShown = -1; renderPanel(); renderHud(); });
renderSettings(); renderPanel(); renderHud(); resize();

const r2 = v => Math.round(v * 100) / 100;
Tools.diag.info(() => {
  const f = E.nextFence(game);
  return {
    phase, webgl: !!view, tempo: game.tempo, score: game.score, clears: game.clears, lives: game.lives, faults: game.faults,
    pos: [r2(game.x), r2(game.z), r2(game.y)], speed: r2(game.v), air: !!game.air, steer: r2(steerNow()),
    next: f ? { kind: f.kind, x: r2(f.x), z: r2(f.z), w: r2(f.w), h: r2(f.h), takeoff: r2(E.takeoffZ(game, f)) } : null,
    fencesOff: view ? view.mismatch(game) : null,
    help: settings.help, fullscreen: settings.fullscreen
  };
});

/* ---------- WebMCP ---------- */
const state = () => ({
  phase, tempo: phase === 'idle' ? settings.tempo : game.tempo,
  score: phase === 'idle' ? null : game.score, clear_jumps: phase === 'idle' ? null : game.clears,
  hearts_left: phase === 'idle' ? null : game.lives, hearts: E.LIVES,
  best: Object.fromEntries(TEMPI.map(k => { const b = bestOf(k); return [k, { score: b.score, clear_jumps: b.clears }]; })),
});
Tools.mcp.register({
  name: 'get_state', title: 'Read game state', readOnly: true,
  description: 'Reads the show jumping game: phase (idle, play, paused, over), the tempo (calm, normal, fast), points, clear jumps and hearts left in the current round, and the best score and most clear jumps per tempo.',
  execute: state
});
Tools.mcp.register({
  name: 'start_round', title: 'Start a new round', label: 'mcp.start',
  description: 'Starts a new round with the tempo chosen in the settings, as if the user pressed “Ride off”. A running round is abandoned. The user then steers and jumps; the agent cannot ride. Returns the game state.',
  execute: () => {
    if (!view) throw new Error('This browser cannot show the 3D view (no WebGL), so the game cannot start.');
    startRound(); return state();
  }
});
