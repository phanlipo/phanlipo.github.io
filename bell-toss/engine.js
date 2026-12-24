/* Glockenwurf – physics and rules without DOM (window.BellEngine), also run by tests/bell-toss.spec.mjs.
   Small rigid-body solver: circles and convex polygons, contacts by separating axes and clipping, sequential impulses
   with warm starting, fixed time step. Units: metres, seconds, y up, ground at y = 0. See README.md. */
(function (root) {
  'use strict';
  const DT = 1 / 120, G = 9.8, W = 20, ITER = 14, SLOP = 0.008, W_MAX = 14, AIM_X = 5;   // W_MAX: fastest spin (rad/s); AIM_X: nearest target
  const MUZZLE = { x: 2, y: 1.3 }, V_MIN = 4, V_MAX = 16, ANGLE_MIN = -10, ANGLE_MAX = 85;
  const RING_V = 2.2;          // a bell rings when something hits it at least this fast (m/s)
  const CALM_V = 0.12, CALM_T = 0.4, SHOT_T = 9;   // the shot is over when all is calm, or after 9 s
  // strength = impulse at which a block breaks
  const MATERIALS = {
    wood: { density: 0.6, friction: 0.55, bounce: 0.05, strength: 7 },
    glass: { density: 0.8, friction: 0.35, bounce: 0.05, strength: 1.6 },
    stone: { density: 1.8, friction: 0.65, bounce: 0.02, strength: Infinity },
    rock: { density: 0, friction: 0.7, bounce: 0.1, strength: Infinity },   // fixed ground and walls
    bell: { density: 1.2, friction: 0.45, bounce: 0.1, strength: Infinity },
  };
  const BALLS = {
    clay: { r: 0.3, mass: 0.9, bounce: 0.25, speed: 1 },
    trio: { r: 0.3, mass: 0.9, bounce: 0.25, speed: 1 },       // tap in flight: three small ones
    iron: { r: 0.38, mass: 3.4, bounce: 0.08, speed: 0.86 },
    rubber: { r: 0.3, mass: 0.7, bounce: 0.82, speed: 1 },
  };
  const PIECE = { r: 0.2, mass: 0.45, bounce: 0.25 };
  const BELL = [[-0.36, 0], [0.36, 0], [0.2, 0.62], [-0.2, 0.62]];   // outline, base at y = 0
  const BELL_CY = 0.27;

  /* ---------- Bodies ---------- */
  function polygon(id, kind, mat, x, y, verts, fixed) {
    const m = MATERIALS[mat];
    let area = 0, inertia = 0;
    for (let i = 0; i < verts.length; i++) {
      const [ax, ay] = verts[i], [bx, by] = verts[(i + 1) % verts.length], c = ax * by - ay * bx;
      area += c / 2; inertia += c * (ax * ax + ax * bx + bx * bx + ay * ay + ay * by + by * by) / 12;
    }
    const mass = area * m.density;
    return { id, kind, mat, x, y, a: 0, vx: 0, vy: 0, w: 0, r: 0, verts, wv: null, wn: null, box: null,
      im: fixed ? 0 : 1 / mass, ii: fixed ? 0 : 1 / (inertia * m.density), fr: m.friction, re: m.bounce, strength: m.strength, rung: false };
  }
  const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  function circle(id, type, p, x, y, vx, vy) {
    return { id, kind: 'ball', type, x, y, a: 0, vx, vy, w: 0, r: p.r, verts: null, box: null,
      im: 1 / p.mass, ii: 2 / (p.mass * p.r * p.r), fr: 0.5, re: p.bounce, strength: Infinity };
  }
  function update(b) {
    if (b.r) { b.box = [b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r]; return; }
    const c = Math.cos(b.a), s = Math.sin(b.a), v = b.wv = b.verts.map(([x, y]) => [b.x + c * x - s * y, b.y + s * x + c * y]);
    b.wn = v.map((p, i) => { const q = v[(i + 1) % v.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
    const xs = v.map(p => p[0]), ys = v.map(p => p[1]);
    b.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  /* ---------- Contacts: normal from a to b, points with penetration depth ---------- */
  function circleCircle(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), pen = a.r + b.r - d;
    if (pen <= 0) return null;
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1;
    return { nx, ny, pts: [{ x: a.x + nx * a.r, y: a.y + ny * a.r, pen, f: 0 }] };
  }
  function polyCircle(p, c) {
    let best = -Infinity, k = 0;
    for (let i = 0; i < p.wv.length; i++) {
      const s = (c.x - p.wv[i][0]) * p.wn[i][0] + (c.y - p.wv[i][1]) * p.wn[i][1];
      if (s > best) { best = s; k = i; }
    }
    if (best > c.r) return null;
    const a = p.wv[k], b = p.wv[(k + 1) % p.wv.length], ex = b[0] - a[0], ey = b[1] - a[1];
    const u = ((c.x - a[0]) * ex + (c.y - a[1]) * ey) / (ex * ex + ey * ey);
    let [nx, ny] = p.wn[k], pen = c.r - best;
    if (best > 0 && (u < 0 || u > 1)) {
      const q = u < 0 ? a : b, dx = c.x - q[0], dy = c.y - q[1], d = Math.hypot(dx, dy);
      if (d >= c.r) return null;
      nx = dx / d; ny = dy / d; pen = c.r - d;
    }
    return { nx, ny, pts: [{ x: c.x - nx * c.r, y: c.y - ny * c.r, pen, f: 0 }] };
  }
  function maxSeparation(a, b) {
    let best = -Infinity, k = 0;
    for (let i = 0; i < a.wv.length; i++) {
      const [nx, ny] = a.wn[i], [px, py] = a.wv[i];
      let s = Infinity;
      for (const [x, y] of b.wv) s = Math.min(s, (x - px) * nx + (y - py) * ny);
      if (s > best) { best = s; k = i; }
    }
    return { s: best, k };
  }
  function clip(pts, nx, ny, o) {
    const out = [], d = pts.map(p => p.x * nx + p.y * ny - o);
    if (d[0] <= 0) out.push(pts[0]);
    if (d[1] <= 0) out.push(pts[1]);
    if (d[0] * d[1] < 0) {
      const t = d[0] / (d[0] - d[1]);
      out.push({ x: pts[0].x + t * (pts[1].x - pts[0].x), y: pts[0].y + t * (pts[1].y - pts[0].y), f: d[0] > 0 ? pts[0].f : pts[1].f });
    }
    return out;
  }
  function polyPoly(a, b) {
    const sa = maxSeparation(a, b); if (sa.s > 0) return null;
    const sb = maxSeparation(b, a); if (sb.s > 0) return null;
    const flip = sb.s > sa.s + 0.002, ref = flip ? b : a, inc = flip ? a : b, k = flip ? sb.k : sa.k;
    const [nx, ny] = ref.wn[k], v1 = ref.wv[k], v2 = ref.wv[(k + 1) % ref.wv.length];
    let low = Infinity, j = 0;
    inc.wn.forEach(([x, y], i) => { const d = x * nx + y * ny; if (d < low) { low = d; j = i; } });
    const j2 = (j + 1) % inc.wv.length, tx = -ny, ty = nx;
    let pts = [{ x: inc.wv[j][0], y: inc.wv[j][1], f: j }, { x: inc.wv[j2][0], y: inc.wv[j2][1], f: j2 }];
    pts = clip(pts, tx, ty, v2[0] * tx + v2[1] * ty); if (pts.length < 2) return null;
    pts = clip(pts, -tx, -ty, -(v1[0] * tx + v1[1] * ty)); if (pts.length < 2) return null;
    const o = v1[0] * nx + v1[1] * ny;
    pts = pts.map(p => ({ x: p.x, y: p.y, pen: o - (p.x * nx + p.y * ny), f: (flip ? 100 : 0) + k * 10 + p.f })).filter(p => p.pen >= 0);
    return pts.length ? { nx: flip ? -nx : nx, ny: flip ? -ny : ny, pts } : null;
  }
  function collide(a, b) {
    const p = a.box, q = b.box;
    if (p[0] > q[2] || q[0] > p[2] || p[1] > q[3] || q[1] > p[3]) return null;
    if (a.r && b.r) return circleCircle(a, b);
    if (b.r) return polyCircle(a, b);
    if (a.r) { const m = polyCircle(b, a); if (m) { m.nx = -m.nx; m.ny = -m.ny; } return m; }
    return polyPoly(a, b);
  }

  /* ---------- Game ---------- */
  // level: { balls: ['clay', …], par, rocks: [[x, y, w, h]], blocks: [[material, x, y, w, h]], bells: [[x, y, 'hang'?]] }
  // x = middle, y = lower edge
  function createGame(level) {
    const g = { level, phase: 'aim', bodies: [], balls: level.balls.slice(), used: 0, still: true, time: 0, shotTime: 0, calm: 0, split: false, nextId: 1, warm: new Map() };
    const add = b => { update(b); g.bodies.push(b); return b; };
    add(polygon(g.nextId++, 'rock', 'rock', W / 2, -2, rect(200, 4), true));
    for (const [x, y, w, h] of level.rocks || []) Object.assign(add(polygon(g.nextId++, 'rock', 'rock', x, y + h / 2, rect(w, h), true)), { bw: w, bh: h });
    for (const [mat, x, y, w, h] of level.blocks || []) Object.assign(add(polygon(g.nextId++, 'block', mat, x, y + h / 2, rect(w, h), false)), { bw: w, bh: h });
    level.bells.forEach(([x, y, hang], i) => Object.assign(add(polygon(g.nextId++, 'bell', 'bell', x, y + BELL_CY, BELL.map(([p, q]) => [p, q - BELL_CY]), hang === 'hang')), { hang: hang === 'hang', index: i }));
    return g;
  }
  const bells = g => g.bodies.filter(b => b.kind === 'bell');
  const rungCount = g => bells(g).filter(b => b.rung).length;
  const clampAngle = d => Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, d));
  // Start velocity for an angle in degrees and a power from 0 to 1
  function velocity(type, angle, power) {
    const v = (V_MIN + (V_MAX - V_MIN) * Math.max(0, Math.min(1, power))) * BALLS[type].speed, a = clampAngle(angle) * Math.PI / 180;
    return { vx: v * Math.cos(a), vy: v * Math.sin(a) };
  }
  function shoot(g, angle, power) {
    if (g.phase !== 'aim' || !g.balls.length) return false;
    const type = g.balls.shift(), { vx, vy } = velocity(type, angle, power);
    const b = circle(g.nextId++, type, BALLS[type], MUZZLE.x, MUZZLE.y, vx, vy);
    update(b); g.bodies.push(b);
    g.used++; g.phase = 'fly'; g.shotTime = 0; g.calm = 0; g.split = type === 'trio';
    return true;
  }
  // The trio ball: once, while it has not hit anything yet
  function split(g) {
    if (g.phase !== 'fly' || !g.split) return false;
    const b = g.bodies.find(b => b.type === 'trio');
    if (!b) return false;
    g.split = false;
    g.bodies.splice(g.bodies.indexOf(b), 1);
    const v = Math.hypot(b.vx, b.vy), dir = Math.atan2(b.vy, b.vx);
    for (const k of [-1, 0, 1]) {
      const d = dir + k * 0.2, off = k * (PIECE.r * 2 + 0.03);
      const p = circle(g.nextId++, 'piece', PIECE, b.x - Math.sin(dir) * off, b.y + Math.cos(dir) * off, v * Math.cos(d), v * Math.sin(d));
      update(p); g.bodies.push(p);
    }
    return true;
  }
  // Points of the flight without obstacles, every `every` seconds
  function preview(type, angle, power, n = 9, every = 0.09) {
    const { vx, vy } = velocity(type, angle, power), out = [];
    for (let i = 1; i <= n; i++) { const t = i * every; out.push([MUZZLE.x + vx * t, MUZZLE.y + vy * t - G * t * t / 2]); }
    return out;
  }
  // Angle and power that send a ball through the target (tx, ty). arc 0 = as flat (and hard) as possible, 1 = as high as
  // possible. A target out of reach is moved down (and kept in front of the catapult); x, y = the point really aimed at
  // (middle of the ball: on the ground one radius above it, so that a flat shot touches down right there).
  function aim(type, tx, ty, arc) {
    const k = BALLS[type].speed, vMax = V_MAX * k, x = Math.max(AIM_X, Math.min(W, tx)), dx = x - MUZZLE.x;
    const q = G * dx * dx / (2 * vMax * vMax), top = dx * dx / (4 * q) - q;   // highest point in reach at this distance
    const dy = Math.min(Math.max(BALLS[type].r, ty) - MUZZLE.y, top - 0.15), deg = Math.atan(1) / 45;
    let angle = 0, v = vMax, drop = 0;
    // The fixed time step falls a little lower than the exact parabola (G · t · DT / 2): aim that much higher
    for (let i = 0; i < 4; i++) {
      const h = Math.min(dy + drop, top - 0.01), root = Math.sqrt(Math.max(0, dx * dx - 4 * q * (q + h)));
      const lo = Math.max(ANGLE_MIN, Math.atan((dx - root) / (2 * q)) / deg), hi = Math.min(ANGLE_MAX, Math.atan((dx + root) / (2 * q)) / deg);
      angle = lo + (hi - lo) * Math.max(0, Math.min(1, arc));
      const c = Math.cos(angle * deg);
      v = Math.sqrt(G * dx * dx / (2 * c * c * (dx * Math.tan(angle * deg) - h)));
      drop = G * dx / (v * c) * DT / 2;
    }
    return { angle, power: Math.max(0, Math.min(1, (v / k - V_MIN) / (V_MAX - V_MIN))), x, y: dy + MUZZLE.y, time: dx / (v * Math.cos(angle * deg)) };
  }
  const stars = g => g.phase !== 'won' ? 0 : Math.max(1, 3 - Math.max(0, g.used - g.level.par));

  function step(g) {
    const ev = [];
    if (g.phase !== 'fly' && g.phase !== 'won') return ev;
    g.time += DT; g.shotTime += DT;
    const moving = b => b.im > 0 && (!g.still || b.kind === 'ball');
    const contacts = [], list = g.bodies;
    for (let pass = 0; pass < 2; pass++) {
      contacts.length = 0;
      let woke = false;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (!moving(a) && !moving(b)) continue;
        const m = collide(a, b);
        if (!m) continue;
        if (g.still && (a.im > 0 && a.kind !== 'ball' || b.im > 0 && b.kind !== 'ball')) woke = true;
        contacts.push({ a, b, ...m });
      }
      // The first touch of a loose piece wakes the whole building (until then it stands exactly as built)
      if (!woke) break;
      g.still = false;
    }
    for (const b of list) if (moving(b)) { b.px = b.vx; b.py = b.vy; b.vy -= G * DT; }
    const warm = new Map();
    for (const c of contacts) {
      const { a, b, nx, ny } = c;
      const fr = Math.sqrt(a.fr * b.fr), re = Math.max(a.re, b.re);
      c.fr = fr; c.hit = 0;
      for (const p of c.pts) {
        const ax = p.x - a.x, ay = p.y - a.y, bx = p.x - b.x, by = p.y - b.y;
        Object.assign(p, { ax, ay, bx, by });
        const an = ax * ny - ay * nx, bn = bx * ny - by * nx, at = ax * nx + ay * ny, bt = bx * nx + by * ny;
        p.mn = 1 / (a.im + b.im + a.ii * an * an + b.ii * bn * bn);
        p.mt = 1 / (a.im + b.im + a.ii * at * at + b.ii * bt * bt);
        const vn = (b.vx - b.w * by - a.vx + a.w * ay) * nx + (b.vy + b.w * bx - a.vy - a.w * ax) * ny;
        c.hit = Math.max(c.hit, -vn);
        p.target = Math.max(0.15 / DT * Math.max(0, Math.min(p.pen, 0.05) - SLOP), vn < -0.8 ? -re * vn : 0);
        p.key = a.id * 1e6 + b.id * 1e3 + p.f;
        const old = g.warm.get(p.key);
        p.jn = old ? old[0] : 0; p.jt = old ? old[1] : 0;
        if (old) push(c, p, p.jn, p.jt);
      }
    }
    for (let k = 0; k < ITER; k++) for (const c of contacts) for (const p of c.pts) {
      const { a, b, nx, ny } = c;
      let rx = b.vx - b.w * p.by - a.vx + a.w * p.ay, ry = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
      let j = Math.max(-c.fr * p.jn, Math.min(c.fr * p.jn, p.jt - p.mt * (-rx * ny + ry * nx)));
      push(c, p, 0, j - p.jt); p.jt = j;
      rx = b.vx - b.w * p.by - a.vx + a.w * p.ay; ry = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
      j = Math.max(0, p.jn - p.mn * (rx * nx + ry * ny - p.target));
      push(c, p, j - p.jn, 0); p.jn = j;
    }
    // What the contacts did: bells ring, blocks break, sounds
    const broken = new Set();
    for (const c of contacts) {
      const { a, b } = c;
      let jn = 0;
      for (const p of c.pts) { warm.set(p.key, [p.jn, p.jt]); jn += p.jn; }
      if (a.type === 'trio' || b.type === 'trio') g.split = false;
      for (const x of [a, b]) {
        if (x.kind === 'bell' && !x.rung && c.hit >= RING_V) { x.rung = true; ev.push({ type: 'ring', index: x.index, x: x.x, y: x.y }); }
        if (c.hit > 1 && jn > x.strength) broken.add(x);
        // Rolling friction, so that balls come to rest
        if (x.r) x.w *= 0.985;
      }
      if (c.hit > 1) ev.push({ type: 'hit', speed: c.hit, x: c.pts[0].x, y: c.pts[0].y, mat: a.kind === 'ball' ? b.mat || 'ball' : a.mat });
    }
    for (const x of broken) {
      list.splice(list.indexOf(x), 1);
      ev.push({ type: 'break', mat: x.mat, x: x.x, y: x.y, w: x.bw, h: x.bh, a: x.a });
      // Whatever broke it flies on, a little slower
      for (const c of contacts) for (const o of c.a === x ? [c.b] : c.b === x ? [c.a] : []) if (o.r) { o.vx = o.px * 0.7; o.vy = o.py * 0.7; }
    }
    g.warm = warm;
    let calm = true;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (!moving(b)) continue;
      b.w = Math.max(-W_MAX, Math.min(W_MAX, b.w));
      b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
      update(b);
      const gone = b.x < -3 || b.x > W + 4;
      if (gone && b.kind !== 'bell') { list.splice(i, 1); continue; }
      // A bell that rolls out of the picture has certainly rung
      if (gone) { if (!b.rung) { b.rung = true; ev.push({ type: 'ring', index: b.index, x: b.x, y: b.y }); } b.im = b.ii = 0; b.vx = b.vy = b.w = 0; continue; }
      if (Math.hypot(b.vx, b.vy) > CALM_V || Math.abs(b.w) > 0.3) calm = false;
    }
    g.calm = calm ? g.calm + DT : 0;
    if (g.phase === 'fly' && bells(g).every(b => b.rung)) { g.phase = 'won'; g.wonAt = g.time; ev.push({ type: 'won', stars: stars(g) }); }
    if (g.phase === 'fly' && (g.calm >= CALM_T || g.shotTime >= SHOT_T)) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i].kind === 'ball') list.splice(i, 1);
      for (const b of list) { b.vx = b.vy = b.w = 0; }
      g.still = true; g.split = false; g.warm = new Map();
      g.phase = g.balls.length ? 'aim' : 'lost';
      ev.push({ type: g.phase === 'aim' ? 'ready' : 'lost' });
    }
    return ev;
  }
  function push(c, p, jn, jt) {
    const { a, b, nx, ny } = c, x = jn * nx - jt * ny, y = jn * ny + jt * nx;
    a.vx -= a.im * x; a.vy -= a.im * y; a.w -= a.ii * (p.ax * y - p.ay * x);
    b.vx += b.im * x; b.vy += b.im * y; b.w += b.ii * (p.bx * y - p.by * x);
  }

  root.BellEngine = { DT, G, W, MUZZLE, V_MIN, V_MAX, ANGLE_MIN, ANGLE_MAX, AIM_X, RING_V, SHOT_T, MATERIALS, BALLS, BELL, BELL_CY,
    createGame, shoot, split, step, preview, aim, velocity, clampAngle, bells, rungCount, stars };
})(typeof window !== 'undefined' ? window : self);
