/* Bowling & Kegeln – ball and pins (window.BowlEngine), without DOM. Metres and seconds; x across the lane (0 = middle),
   y down the lane (0 = foul line, `len` = front pin). Used by app.js and tests/bowling.spec.mjs. See README.md. */
(function (root) {
  'use strict';
  const DT = 1 / 240;
  const bowlingSpots = [], h = 0.3048, row = h * Math.sqrt(3) / 2;
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) bowlingSpots.push([(i - r / 2) * h, r * row]);
  // Ninepins: a square standing on its corner, 1 m from the front to the back pin, the king in the middle
  const kegelSpots = [[0, 0], [-0.25, 0.25], [0.25, 0.25], [-0.5, 0.5], [0, 0.5], [0.5, 0.5], [-0.25, 0.75], [0.25, 0.75], [0, 1]];
  /* width: lane between the gutters; gutter: its width; ball r/m, pin r (belly), top (radius at the head), low/high: from
     the centre of mass to foot and head, m */
  const GAMES = {
    bowling: { spots: bowlingSpots, len: 18.29, width: 1.05, gutter: 0.24, back: 3 * row, ball: { r: 0.108, m: 6.4 }, pin: { r: 0.057, top: 0.033, low: 0.147, high: 0.233, m: 1.55 } },
    kegeln: { spots: kegelSpots, len: 19.5, width: 1.34, gutter: 0.2, back: 1, ball: { r: 0.08, m: 2.85 }, pin: { r: 0.05, top: 0.032, low: 0.16, high: 0.24, m: 1.7 } },
  };
  const KING = 4;             // index of the king among the ninepins
  const PIT = 0.35;           // the lane ends this far behind the last pin
  const SPEED_MIN = 5.5, SPEED_MAX = 11, HOOK = 1.3;
  const TOPPLE = 42;          // 1/s²: how fast gravity turns a tilted pin (m·g·h / inertia about the foot)
  const TILT_KEEP = 0.17;     // rad: up to here a pin falls back onto its foot
  const FLOOR = 1.8;            // m/s²: friction of sliding pins
  const FLAT = Math.PI / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* shot: { x: start, target: x at the front pin along a straight line, spin: -1 (curves left) … 1 (right), speed }.
     bumpers: the ball bounces off the edge instead of falling into the gutter. standing: indexes of the pins that stand */
  function createThrow(game, standing, shot, bumpers = false) {
    const g = GAMES[game], speed = clamp(shot.speed, SPEED_MIN, SPEED_MAX), max = g.width / 2 - g.ball.r;
    const x = clamp(shot.x, -max, max);
    return {
      game, g, bumpers, time: 0, done: false, hitAt: 0,
      ball: { x, y: 0, vx: (shot.target - x) / g.len * speed, vy: speed, spin: clamp(shot.spin || 0, -1, 1), r: g.ball.r, m: g.ball.m, gutter: 0, on: true, roll: 0 },
      // a: direction the head points to, w: turning in the plane, tilt: 0 upright … 90° lying, om: speed of tilting
      pins: standing.map(i => ({ i, x: g.spots[i][0], y: g.len + g.spots[i][1], vx: 0, vy: 0, a: 0, w: 0, tilt: 0, om: 0, on: true })),
    };
  }
  const isUp = p => p.on && p.tilt < 0.5;
  const knocked = w => w.pins.filter(p => !isUp(p)).map(p => p.i);

  // A pin seen from above: a line from foot to head, as long as its tilt makes it
  function ends(w, p) {
    const s = Math.sin(p.tilt), c = Math.cos(p.a), d = Math.sin(p.a), k = w.g.pin;
    return [p.x - c * k.low * s, p.y - d * k.low * s, p.x + c * k.high * s, p.y + d * k.high * s];
  }
  function toSegment(px, py, [ax, ay, bx, by]) {
    const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy;
    const u = q > 1e-9 ? clamp(((px - ax) * dx + (py - ay) * dy) / q, 0, 1) : 0;
    return { x: ax + u * dx, y: ay + u * dy, d: Math.hypot(px - ax - u * dx, py - ay - u * dy) };
  }
  // Nearest points of two lines: [point on A, point on B, distance]
  function nearest(A, B) {
    let best = null;
    const take = (p, q, d) => { if (!best || d < best[2]) best = [p, q, d]; };
    for (const k of [0, 2]) {
      const a = toSegment(A[k], A[k + 1], B); take({ x: A[k], y: A[k + 1] }, a, a.d);
      const b = toSegment(B[k], B[k + 1], A); take(b, { x: B[k], y: B[k + 1] }, b.d);
    }
    return best;
  }
  const invInertia = (w, p) => { const s = Math.sin(p.tilt); return s < 0.35 ? 0 : 1 / (w.g.pin.m * 0.013 * s * s); };
  function push(w, p, rx, ry, jx, jy) {
    const m = w.g.pin.m;
    p.vx += jx / m; p.vy += jy / m;
    p.w = clamp(p.w + (rx * jy - ry * jx) * invInertia(w, p), -40, 40);
    if (p.tilt < 0.2) { if (Math.hypot(p.vx, p.vy) > 1e-6) p.a = Math.atan2(p.vy, p.vx); p.om += Math.hypot(jx, jy) / m * 5; }
    else if (p.tilt < FLAT) p.om += (jx * Math.cos(p.a) + jy * Math.sin(p.a)) / m * 5;
    p.om = clamp(p.om, -20, 20);
  }
  function hitBall(w, p, events) {
    const b = w.ball, q = toSegment(b.x, b.y, ends(w, p)), gap = q.d - b.r - w.g.pin.r;
    if (gap >= 0) return;
    const nx = q.d > 1e-6 ? (q.x - b.x) / q.d : 0, ny = q.d > 1e-6 ? (q.y - b.y) / q.d : 1;
    const rx = q.x - p.x, ry = q.y - p.y, m = w.g.pin.m, cross = rx * ny - ry * nx;
    const v = (p.vx - p.w * ry - b.vx) * nx + (p.vy + p.w * rx - b.vy) * ny;
    p.x -= nx * gap; p.y -= ny * gap;
    if (v >= 0) return;
    const j = -1.65 * v / (1 / b.m + 1 / m + cross * cross * invInertia(w, p));
    b.vx -= j * nx / b.m; b.vy -= j * ny / b.m;
    push(w, p, rx, ry, j * nx, j * ny);
    if (!w.hitAt) w.hitAt = w.time;
    if (-v > 0.6) events.push({ type: 'pin', speed: -v });
  }
  function hitPins(w, p, q, events) {
    const reach = w.g.pin.high * 2 + 0.12;
    if (Math.abs(p.x - q.x) > reach || Math.abs(p.y - q.y) > reach) return;
    const [a, b, d] = nearest(ends(w, p), ends(w, q)), r = w.g.pin.r + (p.tilt > 0.5 || q.tilt > 0.5 ? w.g.pin.top : w.g.pin.r);
    if (d >= r) return;
    let nx = b.x - a.x, ny = b.y - a.y;
    if (d < 1e-6) { nx = q.x - p.x; ny = q.y - p.y; }
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    // Two lying pins may lie on top of each other: only push them apart gently
    const lying = p.tilt > 1.2 && q.tilt > 1.2, fix = (r - d) / 2 * (lying ? 0.1 : 1);
    p.x -= nx * fix; p.y -= ny * fix; q.x += nx * fix; q.y += ny * fix;
    const m = w.g.pin.m, ax = a.x - p.x, ay = a.y - p.y, bx = b.x - q.x, by = b.y - q.y, ca = ax * ny - ay * nx, cb = bx * ny - by * nx;
    const v = (q.vx - q.w * by - p.vx + p.w * ay) * nx + (q.vy + q.w * bx - p.vy - p.w * ax) * ny;
    if (v >= 0) return;
    const j = -1.55 * v / (2 / m + ca * ca * invInertia(w, p) + cb * cb * invInertia(w, q));
    push(w, p, ax, ay, -j * nx, -j * ny); push(w, q, bx, by, j * nx, j * ny);
    if (-v > 0.6) events.push({ type: 'pin', speed: -v });
  }
  function movePin(w, p) {
    const v = Math.hypot(p.vx, p.vy), g = w.g, wall = g.width / 2 + g.gutter;
    if (p.tilt > 0 || p.om !== 0) {
      if (p.tilt < FLAT) p.om += TOPPLE * Math.sin(p.tilt - TILT_KEEP * (p.tilt < 0.4 ? 1 : 0)) * DT;
      p.tilt += p.om * DT;
      if (p.tilt <= 0) { p.tilt = 0; p.om = 0; }
      if (p.tilt >= FLAT) { p.tilt = FLAT; p.om = 0; }
    }
    const k = v > 0 ? Math.max(0, 1 - FLOOR * DT / v) : 0;
    p.vx *= k; p.vy *= k; p.w *= 1 - 3 * DT;
    if (Math.abs(p.w) < 0.05) p.w = 0;
    p.x += p.vx * DT; p.y += p.vy * DT; p.a += p.w * DT;
    if (Math.abs(p.x) > wall) { p.x = Math.sign(p.x) * wall; if (p.vx * p.x > 0) p.vx *= -0.7; }
    if (p.y > g.len + g.back + PIT) p.on = false;
  }
  function moveBall(w, events) {
    const b = w.ball, g = w.g, edge = g.width / 2;
    if (!b.gutter) {
      // Oil on the first part of the lane: the spin only bites near the pins
      b.vx += b.spin * HOOK * (b.y < g.len * 0.6 ? 0.15 : b.y < g.len ? 1 : 0) * DT;
      if (w.bumpers && b.y < g.len) {
        if (Math.abs(b.x) > edge - b.r) { b.x = Math.sign(b.x) * (edge - b.r); if (b.vx * b.x > 0) { b.vx *= -0.8; events.push({ type: 'bumper' }); } }
      } else if (Math.abs(b.x) > edge) { b.gutter = Math.sign(b.x); b.vx = 0; events.push({ type: 'gutter' }); }
    } else b.x += (b.gutter * (edge + g.gutter / 2) - b.x) * 10 * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.roll += b.vy / b.r * DT;
    if (b.y > g.len + g.back + PIT || b.vy < 0.05) { b.on = false; events.push({ type: 'pit' }); }
  }
  function step(w) {
    const events = [];
    if (w.done) return events;
    w.time += DT;
    if (w.ball.on) moveBall(w, events);
    if (w.ball.y > w.g.len - 0.5) {
      const live = w.pins.filter(p => p.on);
      if (w.ball.on && !w.ball.gutter) for (const p of live) hitBall(w, p, events);
      if (w.hitAt) {
        for (let i = 0; i < live.length; i++) for (let k = i + 1; k < live.length; k++) hitPins(w, live[i], live[k], events);
        for (const p of live) movePin(w, p);
      }
    }
    const still = p => !p.on || Math.hypot(p.vx, p.vy) < 0.02 && (p.tilt === 0 || p.tilt === FLAT);
    if (!w.ball.on && (w.pins.every(still) || w.time > w.hitAt + 5)) { w.done = true; events.push({ type: 'done', knocked: knocked(w) }); }
    return events;
  }
  function run(w) { while (!w.done) step(w); return knocked(w); }

  // Nobody throws twice exactly alike: a small random deviation (sd in metres at the pins)
  const gauss = rng => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const scatter = (shot, sd, rng) => ({ ...shot, target: shot.target + sd * gauss(rng) });

  // Computer: tries throws in its head, takes one of the best and then misses by as much as its strength says
  const CPU = { easy: 0.26, medium: 0.13, hard: 0.05 };
  function plan(game, standing, level, rng) {
    const x = (rng() - 0.5) * 0.4, best = { n: -1, list: [] };
    for (let i = -16; i <= 16; i++) {
      const shot = { x, target: i * 0.035, spin: 0, speed: 8 }, n = run(createThrow(game, standing, shot)).length;
      if (n > best.n) { best.n = n; best.list = []; }
      if (n === best.n) best.list.push(shot);
    }
    return scatter(best.list[Math.floor(rng() * best.list.length)], CPU[level], rng);
  }
  const all = game => GAMES[game].spots.map((_, i) => i);

  root.BowlEngine = { DT, GAMES, KING, PIT, SPEED_MIN, SPEED_MAX, FLAT, all, createThrow, step, run, knocked, isUp, ends, scatter, plan };
})(typeof window === 'undefined' ? self : window);
