/* Glockenwurf – page script: aiming, level choice, drawing, sounds, stars, WebMCP.
   Physics and rules without DOM: engine.js (window.BellEngine); levels: levels.js. See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      level: 'Level {n}', bells: '{a} von {b} Glocken geläutet', ballsLeft: 'Kugeln: {n}',
      clay: 'Ton', trio: 'Drilling', iron: 'Eisen', rubber: 'Gummi',
      tipAim: 'Tippe dorthin, wo die Kugel treffen soll, und wähle unten den Bogen.', shoot: 'Schießen', split: 'Aufteilen',
      tipTrio: 'Drilling: im Flug „Aufteilen“ antippen, dann werden es drei Kugeln.',
      tipIron: 'Eisen: schwer, fliegt kürzer, räumt Steine weg.', tipRubber: 'Gummi: prallt stark ab.',
      par: 'Drei Sterne mit höchstens {n} {w}', ball1: 'Kugel', ballN: 'Kugeln',
      won: 'Alle Glocken läuten!', lost: 'Keine Kugeln mehr', used: 'Geschafft mit {n} {w}.', lostText: '{a} von {b} Glocken haben geläutet.',
      starsL: '{n} von 3 Sternen', clearQ: 'Sterne aller Level löschen?', cleared: 'Sterne gelöscht',
      'mcp.start': 'Level gestartet', 'mcp.shoot': 'geschossen'
    },
    en: {
      title: 'Bell Toss', restart: 'Start level again', fieldL: 'Playing field', cvLabel: 'Spring catapult and towers with bells', next: 'Next level', again: 'Try again',
      levelsH: 'Choose a level', close: 'Close', settingsH: 'Settings', guide: 'Show the whole flight path up to the target', arc: 'Arc', arcLow: 'flat', arcHigh: 'high', padL: 'Aiming', sound: 'Sounds',
      vibrate: 'Vibrate when a bell rings', clearStars: 'Delete stars',
      level: 'Level {n}', bells: '{a} of {b} bells rung', ballsLeft: 'Balls: {n}',
      clay: 'Clay', trio: 'Triplet', iron: 'Iron', rubber: 'Rubber',
      tipAim: 'Tap where the ball should hit and choose the arc below.', shoot: 'Shoot', split: 'Split',
      tipTrio: 'Triplet: tap “Split” in flight and it becomes three balls.',
      tipIron: 'Iron: heavy, flies less far, clears stones away.', tipRubber: 'Rubber: bounces a lot.',
      par: 'Three stars with at most {n} {w}', ball1: 'ball', ballN: 'balls',
      won: 'All bells are ringing!', lost: 'No balls left', used: 'Done with {n} {w}.', lostText: '{a} of {b} bells have rung.',
      starsL: '{n} of 3 stars', clearQ: 'Delete the stars of all levels?', cleared: 'Stars deleted',
      'mcp.start': 'level started', 'mcp.shoot': 'shot fired'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.BellEngine, LEVELS = window.BellLevels, n0 = n => Tools.fmt(n, 0);
  const balls = n => ({ n: n0(n), w: t(n === 1 ? 'ball1' : 'ballN') });

  /* ---------- Stored settings and stars ---------- */
  const LS = 'bell-toss.settings.v1';
  const settings = Object.assign({ level: 1, guide: true, sound: true, vibrate: true, stars: {} }, Tools.load(LS, {}));
  if (!Number.isInteger(settings.level) || !LEVELS[settings.level - 1]) settings.level = 1;
  if (!settings.stars || typeof settings.stars !== 'object') settings.stars = {};
  const save = () => Tools.save(LS, settings);
  const starsOf = n => Math.max(0, Math.min(3, Math.floor(settings.stars[n]) || 0));

  /* ---------- Game ---------- */
  const START = { x: 8, y: 3, arc: 0.3 };
  // target = where the ball should hit and how high the arc is; angle and power follow from it. trail = path of the last shot
  let game, target = { ...START }, angle = 0, power = 0, reach = null, drag = null, puffs = [], panelAt = 0, trail = [];
  function takeAim() {
    if (!aiming()) return;
    reach = E.aim(game.balls[0], target.x, target.y, target.arc);
    angle = reach.angle; power = reach.power;
  }
  function start(n) {
    settings.level = n; save();
    game = E.createGame(LEVELS[n - 1]);
    drag = null; puffs = []; panelAt = 0; trail = []; target = { ...START };
    takeAim();
    render(); draw();
    Tools.diag.log('level started', { level: n });
  }
  const aiming = () => game.phase === 'aim';
  function shoot() {
    if (!E.shoot(game, angle, power)) return false;
    drag = null; trail = [];
    tone(140, 0.12, 0.12); tone(420, 0.06, 0.05, 0.02);
    Tools.diag.log('shot', { angle: Math.round(angle), power: Math.round(power * 100) / 100, level: settings.level });
    render(); startLoop();
    return true;
  }
  function onEvent(e) {
    if (e.type === 'ring') {
      const f = [523, 587, 659, 784, 880][e.index % 5];   // each bell its own note, with an overtone like metal
      tone(f, 0.9, 0.12); tone(f * 2.76, 0.4, 0.04);
      if (settings.vibrate) Tools.vibrate(40);
      $('status').textContent = t('bells', counts());
      puff(e.x, e.y, '--rung', 10); renderHud();
    } else if (e.type === 'break') {
      if (e.mat === 'glass') { tone(2100, 0.08, 0.04); tone(2900, 0.12, 0.03, 0.03); } else tone(180, 0.09, 0.09);
      puff(e.x, e.y, e.mat === 'glass' ? '--glass-2' : '--wood', 12);
    } else if (e.type === 'hit' && e.speed > 2.5) tone(e.mat === 'glass' ? 900 : e.mat === 'wood' ? 240 : 150, 0.04, Math.min(0.08, e.speed / 120));
    else if (e.type === 'ready') { takeAim(); render(); }
    else if (e.type === 'won') {
      if (e.stars > starsOf(settings.level)) { settings.stars[settings.level] = e.stars; save(); }
      panelAt = game.time + 1.2;   // let the last bell and the falling pieces be seen first
      Tools.diag.log('won', { level: settings.level, used: game.used });
    } else if (e.type === 'lost') { Tools.diag.log('lost', { level: settings.level, rung: E.rungCount(game) }); tone(262, 0.2, 0.08); tone(196, 0.3, 0.08, 0.18); render(); }
  }
  const counts = () => ({ a: n0(E.rungCount(game)), b: n0(E.bells(game).length) });

  /* ---------- Bar, tip, result, level choice ---------- */
  function renderHud() {
    $('levelName').textContent = t('level', { n: n0(settings.level) });
    const c = counts();
    $('hudCount').textContent = c.a + '/' + c.b;
    $('hudBells').setAttribute('aria-label', t('bells', c));
    $('hudAim').textContent = aiming() ? t(game.balls[0]) : t('ballsLeft', { n: n0(game.balls.length) });
  }
  function fillStars(host, n) {
    host.replaceChildren();
    for (let i = 0; i < 3; i++) { host.insertAdjacentHTML('beforeend', Tools.icon('star')); if (i < n) host.lastElementChild.classList.add('on'); }
  }
  function render() {
    renderHud();
    renderPad();
    const over = game.phase === 'lost' || game.phase === 'won' && !panelAt;
    $('field').dataset.phase = game.phase;
    const next = game.balls[0], special = { trio: 'tipTrio', iron: 'tipIron', rubber: 'tipRubber' }[next];
    $('tip').hidden = !aiming() || !!drag;
    $('tip').textContent = settings.level === 1 && !game.used ? t('tipAim') : special ? t(special) : game.used ? '' : t('par', balls(game.level.par));
    if (!$('tip').textContent) $('tip').hidden = true;
    $('panel').hidden = !over;
    if (!over) return;
    const won = game.phase === 'won', last = settings.level === LEVELS.length;
    $('panelTitle').textContent = t(won ? 'won' : 'lost');
    $('panelStars').hidden = !won;
    if (won) { fillStars($('panelStars'), E.stars(game)); $('panelStars').setAttribute('aria-label', t('starsL', { n: E.stars(game) })); }
    $('panelText').textContent = won ? t('used', balls(game.used)) : t('lostText', counts());
    $('btnNext').hidden = !won || last;
    $('btnAgain').classList.toggle('primary', !won || last);
    $('status').textContent = $('panelTitle').textContent + ' ' + $('panelText').textContent;
  }
  function renderPad() {
    const splits = game.phase === 'fly' && game.split;
    $('btnShoot').disabled = !aiming() && !splits;
    $('shootLabel').textContent = t(splits ? 'split' : 'shoot');
    $('arc').disabled = !aiming();
    $('arc').value = String(Math.round(target.arc * 100));
  }
  function renderTiles() {
    $('levelTiles').replaceChildren(...LEVELS.map((_, i) => {
      const b = document.createElement('button'), s = document.createElement('span'), no = document.createElement('span'), n = i + 1;
      b.type = 'button'; b.dataset.level = n;
      b.setAttribute('aria-pressed', String(n === settings.level));
      b.setAttribute('aria-label', t('level', { n: n0(n) }) + ', ' + t('starsL', { n: starsOf(n) }));
      no.className = 'no'; no.textContent = n0(n); s.className = 'stars';
      fillStars(s, starsOf(n));
      b.append(no, s);
      b.addEventListener('click', () => { $('levelDialog').close(); start(n); });
      return b;
    }));
  }
  $('btnLevels').addEventListener('click', () => { cancelDrag(); renderTiles(); $('levelDialog').showModal(); });
  document.querySelector('#levelDialog [data-close]').addEventListener('click', () => $('levelDialog').close());
  $('btnRestart').addEventListener('click', () => start(settings.level));
  $('btnAgain').addEventListener('click', () => { start(settings.level); cv.focus({ preventScroll: true }); });
  $('btnNext').addEventListener('click', () => { start(Math.min(LEVELS.length, settings.level + 1)); cv.focus({ preventScroll: true }); });
  for (const [id, key] of [['optGuide', 'guide'], ['optSound', 'sound'], ['optVibrate', 'vibrate']]) {
    $(id).checked = settings[key];
    $(id).addEventListener('change', e => { settings[key] = e.target.checked; save(); draw(); });
  }
  $('btnClearStars').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    settings.stars = {}; save(); Tools.toast(t('cleared')); Tools.menu.close();
  });

  /* ---------- Input: target on the field, arc with the slider, shooting only with the button (or Space) ---------- */
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field');
  const TAP = 8;   // px: a shorter movement is a tap
  function cancelDrag() { drag = null; }
  function setTarget(x, y) {
    target.x = Math.max(E.AIM_X, Math.min(E.W, x)); target.y = Math.max(0, Math.min(geo.h - geo.ground, y));
    takeAim();
    // Out of reach: the target stays where the ball can get, so that pulling back works at once
    target.y = reach.y;
    draw();
  }
  // A tap puts the target there. Dragging moves it along from where it is: the finger need not cover it
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (settings.sound) Tools.audio.unlock();
    if (game.phase === 'fly') { splitBall(); return; }
    if (!aiming() || drag) return;
    try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: target.x, ty: target.y, on: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on && Math.hypot(dx, dy) < TAP) return;
    if (!drag.on) { drag.on = true; render(); }
    setTarget(drag.tx + dx / geo.s, drag.ty - dy / geo.s);
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = !drag.on, r = cv.getBoundingClientRect();
    cancelDrag();
    if (tap) setTarget((e.clientX - r.left) / geo.s - Math.max(0, (geo.w - E.W) / 2), geo.h - geo.ground - (e.clientY - r.top) / geo.s);
    render();
  });
  cv.addEventListener('pointercancel', () => { cancelDrag(); render(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  function splitBall() { if (E.split(game)) { tone(700, 0.08, 0.08); renderPad(); } }
  function fire() {
    if (settings.sound) Tools.audio.unlock();
    if (aiming()) shoot(); else splitBall();
  }
  function setArc(v) { target.arc = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100; takeAim(); renderPad(); draw(); }
  $('arc').addEventListener('input', e => setArc(Number(e.target.value) / 100));
  $('btnShoot').addEventListener('click', fire);
  cv.addEventListener('keydown', e => {
    const k = { ArrowUp: [0, 0.1], ArrowDown: [0, -0.1], ArrowRight: [0.1, 0], ArrowLeft: [-0.1, 0] }[e.key], a = { PageUp: 0.02, '+': 0.02, PageDown: -0.02, '-': -0.02 }[e.key];
    if ((k || a) && aiming()) {
      e.preventDefault();
      if (k) setTarget(target.x + k[0], target.y + k[1]); else setArc(target.arc + a);
    } else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) fire(); }
  });

  /* ---------- Loop: runs only while something moves ---------- */
  let raf = 0, last = 0, acc = 0;
  function startLoop() { if (!raf) { last = 0; acc = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    acc += last ? Math.min(0.05, (now - last) / 1000) : E.DT;
    last = now;
    while (acc >= E.DT) {
      for (const e of E.step(game)) onEvent(e);
      if (game.phase === 'fly' && game.used) { const b = game.bodies.find(b => b.kind === 'ball'); if (b && trail.length < 400 && !(b.type === 'piece')) trail.push([b.x, b.y]); }
      for (const p of puffs) { p.t -= E.DT; p.x += p.vx * E.DT; p.y += p.vy * E.DT; p.vy -= 6 * E.DT; }
      acc -= E.DT;
    }
    puffs = puffs.filter(p => p.t > 0);
    if (panelAt && game.time >= panelAt) { panelAt = 0; render(); }
    renderPad(); draw();
    // After winning the pieces fall for a moment behind the result
    if (game.phase === 'fly' || puffs.length || game.phase === 'won' && game.time < game.wonAt + 4) raf = requestAnimationFrame(frame);
  }

  /* ---------- Sounds, particles ---------- */
  function tone(freq, dur, vol, at = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at }); }
  const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function puff(x, y, color, n) {
    if (calmMotion.matches) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 2 * Math.PI, v = 1 + Math.random() * 2.5; puffs.push({ x, y, vx: v * Math.cos(a), vy: v * Math.sin(a) + 1, t: 0.4 + Math.random() * 0.4, color }); }
  }

  /* ---------- Drawing (metres, y down after the flip in at()) ---------- */
  let colors = {}, geo = { s: 1, w: 1, h: 1, dpr: 1, ground: 0 };
  const col = name => colors[name] ??= getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const s = Math.max(1, Math.min(r.width / (E.W - 0.6), r.height / 9.5));
    geo = { s, w: r.width / s, h: r.height / s, dpr, ground: Math.min(6, Math.max(1.2, r.height / s * 0.2)) };
    draw();
  }
  function shape(points, fill, stroke, line = 0.06) {
    ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y)); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
  }
  function disc(x, y, r, fill, stroke, line = 0.05) {
    ctx.beginPath(); ctx.arc(x, -y, r, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
  }
  const at = (b, fn) => { ctx.save(); ctx.translate(b.x, -b.y); ctx.rotate(-b.a); fn(); ctx.restore(); };
  function drawBlock(b) {
    const w = b.bw, h = b.bh, m = b.kind === 'rock' ? 'rock' : b.mat;
    at(b, () => {
      ctx.fillStyle = col('--' + m); ctx.strokeStyle = col('--' + m + '-2'); ctx.lineWidth = 0.05;
      ctx.fillRect(-w / 2, -h / 2, w, h); ctx.strokeRect(-w / 2 + 0.025, -h / 2 + 0.025, w - 0.05, h - 0.05);
      ctx.beginPath();
      if (m === 'wood') { if (w > h) { ctx.moveTo(-w / 2 + 0.15, 0); ctx.lineTo(w / 2 - 0.3, 0); } else { ctx.moveTo(0, -h / 2 + 0.15); ctx.lineTo(0, h / 2 - 0.3); } }
      else if (m === 'glass') { const d = Math.min(w, h) * 0.28; ctx.moveTo(-d, d); ctx.lineTo(d, -d); }
      else { ctx.moveTo(-w / 4, -h / 2); ctx.lineTo(-w / 4 + 0.1, -h / 2 + Math.min(0.3, h / 2)); ctx.moveTo(w / 4, h / 2); ctx.lineTo(w / 4 - 0.12, h / 2 - Math.min(0.3, h / 2)); }
      ctx.lineWidth = 0.035; ctx.stroke();
    });
  }
  function drawBell(b) {
    if (b.hang) { ctx.strokeStyle = col('--dots'); ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(b.x, -b.y - 0.35); ctx.lineTo(b.x, -geo.h); ctx.stroke(); }
    const fill = col(b.rung ? '--rung' : '--bell'), edge = col(b.rung ? '--rung-2' : '--bell-2'), y0 = E.BELL_CY;
    if (b.rung) { ctx.globalAlpha = 0.28; disc(b.x, b.y, 0.62, fill); ctx.globalAlpha = 1; }
    at(b, () => {
      disc(0, -y0 + 0.03, 0.09, edge);
      ctx.beginPath(); ctx.moveTo(-0.36, y0); ctx.quadraticCurveTo(-0.22, y0 - 0.12, -0.21, y0 - 0.36);
      ctx.quadraticCurveTo(-0.18, y0 - 0.62, 0, y0 - 0.62); ctx.quadraticCurveTo(0.18, y0 - 0.62, 0.21, y0 - 0.36);
      ctx.quadraticCurveTo(0.22, y0 - 0.12, 0.36, y0); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 0.05; ctx.stroke();
    });
  }
  function drawBall(x, y, a, type, r) {
    const kind = type === 'piece' ? 'trio' : type;
    disc(x, y, r, col('--' + kind), 'rgba(0,0,0,.35)', 0.04);
    ctx.save(); ctx.translate(x, -y); ctx.rotate(-a); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.05; ctx.beginPath();
    // A mark per kind, so that colour is not the only difference
    if (type === 'trio') for (const k of [0, 1, 2]) { ctx.moveTo(0, 0); ctx.lineTo(r * 0.8 * Math.sin(k * 2.094), -r * 0.8 * Math.cos(k * 2.094)); }
    else if (type === 'iron') ctx.rect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7);
    else if (type === 'rubber') ctx.arc(0, 0, r * 0.55, 0, 2 * Math.PI);
    else ctx.arc(0, 0, r * 0.6, 3.4, 4.6);
    ctx.stroke(); ctx.restore();
  }
  // The catapult: a tube on a two-wheeled cart, the spring behind it is pressed together by the pull
  function drawGun() {
    const { x, y } = E.MUZZLE, squeeze = aiming() ? power : 0, body = col('--gun'), edge = col('--gun-2');
    ctx.save(); ctx.translate(x, -y); ctx.rotate(-angle * Math.PI / 180);
    const back = -1.5 + squeeze * 0.75;
    ctx.strokeStyle = edge; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-1.5, 0);
    for (let i = 0; i <= 10; i++) ctx.lineTo(back + (0.75 - squeeze * 0.4) * i / 10, i % 2 ? 0.22 : -0.22);
    ctx.stroke();
    ctx.fillStyle = body; ctx.fillRect(-0.95, -0.4, 1.2, 0.8); ctx.strokeRect(-0.95, -0.4, 1.2, 0.8);
    ctx.fillStyle = edge; ctx.fillRect(-1.58, -0.3, 0.12, 0.6); ctx.fillRect(0.16, -0.46, 0.14, 0.92);
    ctx.restore();
    if (aiming()) drawBall(x, y, 0, game.balls[0], E.BALLS[game.balls[0]].r);
    shape([[0.5, 0.3], [2.4, 0.3], [1.75, 0.95], [1.1, 0.95]], body, edge);
    for (const wx of [0.85, 2.05]) { disc(wx, 0.3, 0.3, edge); disc(wx, 0.3, 0.1, body); }
  }
  // Dots along the whole flight up to the target (without the setting only the first third), and the target itself
  function drawAim() {
    const n = Math.max(6, Math.round(reach.time / 0.07)), r = Math.max(0.08, 2 / geo.s), c = col('--dots'), hole = col('--sky-2');
    E.preview(game.balls[0], angle, power, n - 1, reach.time / n).forEach(([x, y], i) => { if (settings.guide || i < n / 3) disc(x, y, r, c, hole, 0.03); });
    const R = Math.max(0.5, 13 / geo.s), line = Math.max(0.09, 2.5 / geo.s), { x, y } = reach;
    for (const [color, w] of [[hole, line * 2.2], [col('--aim'), line]]) {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, -y, R, 0, 2 * Math.PI);
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + p * R * 0.55, -y + q * R * 0.55); ctx.lineTo(x + p * R * 1.5, -y + q * R * 1.5); }
      ctx.stroke();
    }
  }
  function draw() {
    if (!game) return;
    const { s, w, h, dpr, ground } = geo, top = h - ground, ox = Math.max(0, (w - E.W) / 2);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, dpr * s * top);   // y = 0 on the ground, drawn with −y
    const sky = ctx.createLinearGradient(0, -top, 0, 0);
    sky.addColorStop(0, col('--sky')); sky.addColorStop(1, col('--sky-2'));
    ctx.fillStyle = sky; ctx.fillRect(0, -top, w, top);
    disc(w * 0.8, top * 0.8, 1, col('--disc'));
    for (const [c, base, amp, f] of [['--hill', 3, 1, 0.35], ['--hill-2', 1.5, 0.6, 0.6]]) {
      ctx.fillStyle = col(c); ctx.beginPath(); ctx.moveTo(0, 0);
      for (let x = 0; x <= w + 0.5; x += 0.5) ctx.lineTo(x, -(base + amp * Math.sin(x * f + base)));
      ctx.lineTo(w + 0.5, 0); ctx.fill();
    }
    ctx.fillStyle = col('--ground'); ctx.fillRect(0, 0, w, ground);
    ctx.fillStyle = col('--grass'); ctx.fillRect(0, 0, w, 0.25);
    ctx.translate(ox, 0);
    // The last shot stays as a faint line: easy to correct from there
    if (trail.length > 1) {
      ctx.globalAlpha = 0.35; ctx.strokeStyle = col('--dots'); ctx.lineWidth = 0.07; ctx.beginPath();
      trail.forEach(([x, y], i) => i ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y)); ctx.stroke(); ctx.globalAlpha = 1;
    }
    drawGun();
    // Balls still to come wait in the ground below the catapult
    game.balls.slice(aiming() ? 1 : 0).forEach((b, i) => drawBall(0.6 + i * 0.85, -0.72, 0, b, E.BALLS[b].r));
    for (const b of game.bodies) {
      if (b.kind === 'bell') drawBell(b);
      else if (b.kind === 'ball') drawBall(b.x, b.y, b.a, b.type, b.r);
      else if (b.bw) drawBlock(b);
    }
    if (aiming()) drawAim();
    for (const p of puffs) { ctx.globalAlpha = Math.min(1, p.t * 3); disc(p.x, p.y, 0.08, col(p.color)); }
    ctx.globalAlpha = 1;
  }
  start(settings.level);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  resize();
  Tools.theme.onChange(() => { colors = {}; draw(); });
  Tools.onLang(() => { render(); renderTiles(); });
  Tools.diag.info(() => ({ level: settings.level, phase: game.phase, balls: game.balls.length, used: game.used, rung: E.rungCount(game) + '/' + E.bells(game).length,
    angle: Math.round(angle), power: Math.round(power * 100) / 100, target: [target.x, target.y].map(v => Math.round(v * 10) / 10), arc: target.arc, bodies: game.bodies.length, scale: Math.round(geo.s * 10) / 10 }));

  /* ---------- WebMCP ---------- */
  const NAMES = { clay: 'clay', trio: 'triplet', iron: 'iron', rubber: 'rubber' }, r2 = x => Math.round(x * 100) / 100;
  const PHASES = { aim: 'aiming', fly: 'in_flight', won: 'won', lost: 'lost' };
  const state = () => ({
    level: settings.level, phase: PHASES[game.phase], balls_left: game.balls.map(b => NAMES[b]), balls_used: game.used, balls_for_three_stars: game.level.par,
    bells: E.bells(game).map(b => ({ x: r2(b.x), y: r2(b.y), hanging: b.hang, rung: b.rung })),
    obstacles: game.bodies.filter(b => b.bw).map(b => ({ material: b.kind === 'rock' ? 'fixed_rock' : b.mat, x: r2(b.x), y: r2(b.y), width: b.bw, height: b.bh, turned_degrees: Math.round(b.a * 180 / Math.PI) })),
    muzzle: { ...E.MUZZLE }, best_stars: LEVELS.map((_, i) => starsOf(i + 1)),
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the bell toss game: level (1 to 15), phase (aiming, in_flight, won, lost), balls left in order, bells and obstacles with their middle in metres (y up, ground at 0), the muzzle of the catapult and the best stars per level. After a shot, read again until the phase is no longer in_flight.',
    execute: state
  });
  Tools.mcp.register({
    name: 'start_level', title: 'Start a level', label: 'mcp.start',
    description: 'Starts a level from the beginning, as if the user picked it; a running attempt is abandoned. Returns the game state.',
    inputSchema: { type: 'object', properties: { level: { type: 'integer', minimum: 1, maximum: LEVELS.length, description: 'Number of the level.' } }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => { if ($('levelDialog').open) $('levelDialog').close(); start(level); return state(); }
  });
  Tools.mcp.register({
    name: 'shoot', title: 'Shoot the next ball', label: 'mcp.shoot',
    description: `Shoots the next ball. Launch speed in m/s = ${E.V_MIN} + ${E.V_MAX - E.V_MIN} × power (iron: 14 % less), gravity ${E.G} m/s², no air drag. Returns the state right after the launch; read get_state until the shot is over.`,
    inputSchema: { type: 'object', properties: {
      angle_degrees: { type: 'integer', minimum: E.ANGLE_MIN, maximum: E.ANGLE_MAX, description: 'Angle above the horizontal.' },
      power: { type: 'number', minimum: 0, maximum: 1, description: '0 = weakest, 1 = strongest.' }
    }, required: ['angle_degrees', 'power'], additionalProperties: false },
    execute: ({ angle_degrees: a, power: p }) => {
      if (!aiming()) throw new Error(game.phase === 'fly' ? 'A ball is still in flight.' : 'The level is over; start a level first.');
      angle = a; power = p; shoot();
      return state();
    }
  });
})();
