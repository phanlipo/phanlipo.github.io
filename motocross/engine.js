/* Motocross – building the tracks and the motorbike physics without DOM, window.MotoEngine. The page (app.js), the bot
   (scripts/moto-solve.mjs) and the tests use the same code. Architecture: motocross/README.md

   Units: metres, seconds, kilograms; x to the right (driving direction), y UP; angles counter-clockwise (nose up is
   positive). step() always advances by DT, so the bike rides the same on every device. */
(function (root) {
  'use strict';
  const DT = 1 / 240, G = 9.8;
  const SEG = 0.25;                 // ground: straight pieces between heights every SEG metres
  const BACK = 12, START = 0, RUNOUT = 40;   // flat behind the start, start line, flat behind the finish

  /* ---------- Tracks ---------- */
  function buildTrack(def) {
    const h = [], cps = [], mud = [];
    let x = 0, y = 0;               // end of the last piece
    const pieces = [];
    for (const part of def.parts.split('|')) {
      const [kind, a, b, c] = part.trim().split(/\s+/), n = [a, b, c].map(Number);
      const add = (len, dh, f) => { pieces.push({ x, y, len, f }); x += len; y += dh; };
      switch (kind) {
        case 'f': add(n[0], 0, () => 0); break;
        case 'm': mud.push([x, x + n[0]]); add(n[0], 0, () => 0); break;
        case 's': add(n[0], n[1], t => n[1] * t * t * (3 - 2 * t)); break;
        case 'k': add(n[0], n[1], t => n[1] * t ** 1.7); break;
        case 'l': add(n[0], -n[1], t => n[1] * ((1 - t) ** 1.7 - 1)); break;
        case 'w': add(n[0] * n[1], 0, t => n[2] * (1 - Math.cos(2 * Math.PI * n[0] * t)) / 2); break;
        case 'c': cps.push(x); break;
        default: throw new Error('Unknown track piece: ' + part);
      }
    }
    const finish = x;
    let p = 0;
    for (let i = 0; i <= Math.ceil((BACK + finish + RUNOUT) / SEG); i++) {
      const px = i * SEG - BACK;
      while (p < pieces.length && px >= pieces[p].x + pieces[p].len) p++;
      h.push(px < 0 ? 0 : p < pieces.length ? pieces[p].y + pieces[p].f((px - pieces[p].x) / pieces[p].len) : y);
    }
    return { id: def.id, theme: def.theme, mu: def.mu, medals: def.medals, h, finish, cps, mud };
  }
  // Height at sample i; walls behind both ends, so nobody rides out of the track
  function sample(tr, i) {
    const n = tr.h.length;
    return i < 0 ? -i * SEG * 2 : i >= n ? tr.h[n - 1] + (i - n + 1) * SEG * 2 : tr.h[i];
  }
  function height(tr, x) {
    const u = (x + BACK) / SEG, i = Math.floor(u), f = u - i;
    return sample(tr, i) * (1 - f) + sample(tr, i + 1) * f;
  }
  const slope = (tr, x, d = 0.6) => Math.atan2(height(tr, x + d) - height(tr, x - d), 2 * d);
  const inMud = (tr, x) => tr.mud.some(([a, b]) => x >= a && x < b);
  // Closest point of the ground to (px, py) within reach: signed distance (negative: below ground) and unit normal
  function probe(tr, px, py, reach) {
    const i0 = Math.floor((px - reach + BACK) / SEG), i1 = Math.ceil((px + reach + BACK) / SEG);
    let bd = Infinity, bx = 0, by = 0, bs = 0, ya = sample(tr, i0);
    for (let i = i0; i < i1; i++) {
      const yb = sample(tr, i + 1), xa = i * SEG - BACK, dy = yb - ya;
      const t = Math.max(0, Math.min(1, ((px - xa) * SEG + (py - ya) * dy) / (SEG * SEG + dy * dy)));
      const qx = xa + t * SEG, qy = ya + t * dy, d = Math.hypot(px - qx, py - qy);
      if (d < bd) { bd = d; bx = qx; by = qy; bs = dy; }
      ya = yb;
    }
    const sgn = py < height(tr, px) ? -1 : 1;
    if (bd > 1e-6) return { d: sgn * bd, nx: sgn * (px - bx) / bd, ny: sgn * (py - by) / bd };
    const l = Math.hypot(SEG, bs);
    return { d: 0, nx: -bs / l, ny: SEG / l };
  }

  /* ---------- Bike ----------
     Local coordinates: x forward, y up, origin = centre of mass of bike and rider. Only the rear wheel is driven. */
  const BIKE = {
    mass: 170, inertia: 75, wheelR: 0.36, wheelI: 0.7, rest: 0.42, anchors: [[-0.72, -0.03], [0.74, -0.03]],
    hull: [[-0.95, 0.05], [-0.3, -0.3], [0.3, -0.3], [0.95, 0.1], [0.55, 0.45]],
    head: [0.02, 1.08], headR: 0.2,
    torque: 470, vmax: 25, brake: 420, reverse: 0.4, vrev: 3, k: 9000, damp: 950, travel: 0.32,
    leanGround: 420,                // N·m while leaning with a wheel on the ground
    leanAir: 11, spinMax: 5.4,      // rad/s² towards at most spinMax rad/s in the air
    calm: 4, gasSpin: 0.9,          // not leaning in the air: the turn settles (1/s) at gasSpin nose up with gas, nose down with the brake, else 0
  };
  const HULL_MU = 0.5, HULL_E = 0.1, ROLL = 12, DEAD_DRAG = 130, MUD_DRAG = 38, MUD_GRIP = 0.8;
  const RESPAWN = 1.1;              // seconds from a crash to the last checkpoint
  const FLIP_BONUS = 1;             // seconds off the time per flip landed on the wheels

  const rot = (a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; };
  const toWorld = (g, lx, ly) => { const [x, y] = rot(g.a, lx, ly); return [g.x + x, g.y + y]; };

  /* phase: 'ready' (the clock starts with the first gas), 'ride', 'crashed' (until RESPAWN), 'done' */
  function createGame(track) {
    const g = { track, phase: 'ready', time: 0, flips: 0, faults: 0, cp: -1, splits: [], crashT: 0, lean: 0, hit: 0 };
    place(g, START);
    return g;
  }
  // On the wheels at x, standing still
  function place(g, x) {
    const c0 = BIKE.mass * G / (2 * BIKE.k);
    Object.assign(g, { x, y: height(g.track, x) + BIKE.wheelR + BIKE.rest - c0 - BIKE.anchors[0][1], a: 0, vx: 0, vy: 0, w: 0,
      airT: 0, airRot: 0, grounded: true, lean: 0 });
    g.wheels = BIKE.anchors.map(() => ({ spin: 0, turn: 0, c: c0, contact: true, fn: 0, nx: 0, ny: 1, x: 0, y: 0 }));
    const [dx, dy] = rot(g.a, 0, -1);
    g.wheels.forEach((w, i) => {
      const [ax, ay] = toWorld(g, ...BIKE.anchors[i]);
      w.x = ax + dx * (BIKE.rest - w.c); w.y = ay + dy * (BIKE.rest - w.c);
    });
  }
  const speed = g => Math.hypot(g.vx, g.vy);
  const spawnX = g => g.cp < 0 ? START : g.track.cps[g.cp];
  // Back to the last checkpoint: a fault, the clock keeps running
  function respawn(g) {
    if (g.phase !== 'ride' && g.phase !== 'crashed') return false;
    if (g.phase === 'ride') g.faults++;
    place(g, spawnX(g)); g.phase = 'ride';
    return true;
  }
  const total = g => Math.max(0, g.time - g.flips * FLIP_BONUS);

  function driveTorque(w, i, gas, brake, live) {
    const fwd = -w.spin * BIKE.wheelR;     // wheel speed along the ground
    if (!live) return 0;
    if (brake) {
      if (fwd > 0.5) return Math.min(BIKE.brake, fwd * 350);
      return !gas && i === 0 ? BIKE.torque * BIKE.reverse * Math.max(0, 1 - Math.max(0, -fwd) / BIKE.vrev) : 0;
    }
    return gas && i === 0 ? -BIKE.torque * Math.max(0, 1 - Math.max(0, fwd) / BIKE.vmax) : 0;
  }

  // One time step. inp: { gas, brake: booleans, lean: -1 back … 1 forward }.
  // Returns events: 'start', 'cp', 'flip', 'land', 'hit', 'crash', 'respawn', 'finish'.
  function step(g, inp) {
    const ev = [], tr = g.track, M = BIKE.mass, I = BIKE.inertia, R = BIKE.wheelR, WI = BIKE.wheelI;
    if (g.phase === 'ready') {
      if (!inp.gas) return ev;
      g.phase = 'ride'; ev.push('start');
    }
    if (g.phase === 'ride' || g.phase === 'crashed') g.time += DT;
    const live = g.phase === 'ride', done = g.phase === 'done';
    const gas = live && inp.gas, brake = (live && inp.brake) || (done && g.vx > 0.5), lean = live ? Math.sign(inp.lean || 0) : 0;
    g.lean += (lean - g.lean) * Math.min(1, 12 * DT);     // the rider's body moves over, only for the drawing
    let fx = 0, fy = -M * G, tq = 0, contacts = 0;
    const [dx, dy] = rot(g.a, 0, -1);

    /* Suspension: the ground pushes each wheel up along the strut */
    g.wheels.forEach((w, i) => {
      const [ax, ay] = toWorld(g, ...BIKE.anchors[i]);
      const px = ax + dx * BIKE.rest, py = ay + dy * BIKE.rest, p = probe(tr, px, py, R + 0.5), pen = R - p.d;
      w.contact = pen > 0;
      w.c = w.contact ? Math.min(BIKE.rest, pen / Math.max(0.4, -(p.nx * dx + p.ny * dy))) : 0;
      w.x = px - dx * w.c; w.y = py - dy * w.c; w.fn = 0; w.nx = p.nx; w.ny = p.ny;
      if (!w.contact) return;
      contacts++;
      const rx = w.x - g.x, ry = w.y - g.y, vn = (g.vx - g.w * ry) * p.nx + (g.vy + g.w * rx) * p.ny;
      let f = BIKE.k * w.c - BIKE.damp * vn;
      if (w.c > BIKE.travel) f += 12 * BIKE.k * (w.c - BIKE.travel);
      w.fn = f = Math.max(0, f);
      fx += f * p.nx; fy += f * p.ny; tq += rx * f * p.ny - ry * f * p.nx;
      if (inMud(tr, w.x)) { fx -= MUD_DRAG * g.vx; fy -= MUD_DRAG * g.vy; }
    });

    /* Engine, brakes and rolling resistance turn the wheels; the bike feels them through the grip below */
    g.wheels.forEach((w, i) => {
      let T = driveTorque(w, i, gas, brake, live || done);
      const drag = (live ? 0 : DEAD_DRAG) + (w.contact ? ROLL : 0), next = w.spin + T / WI * DT;
      T -= Math.sign(next) * Math.min(drag, Math.abs(next) * WI / DT);
      w.spin = (w.spin + T / WI * DT) * Math.exp(-0.05 * DT);
    });

    /* Leaning: on the ground a torque, in the air a turn towards spinMax. Without leaning the turn settles; the
       spinning rear wheel then lifts the nose with gas and lowers it with the brake: holding the gas all the time crashes */
    if (contacts) tq -= lean * BIKE.leanGround;
    else if (lean) { const d = -lean * BIKE.spinMax - g.w; if (d * -lean > 0) g.w += Math.sign(d) * Math.min(Math.abs(d), BIKE.leanAir * DT); }
    else if (live) g.w += ((gas ? BIKE.gasSpin : 0) - (brake ? BIKE.gasSpin : 0) - g.w) * (1 - Math.exp(-BIKE.calm * DT));

    g.vx += fx / M * DT; g.vy += fy / M * DT; g.w += tq / I * DT;

    /* Grip: friction against slipping, at most mu times the load */
    for (const w of g.wheels) {
      if (w.fn <= 0) continue;
      const tx = w.ny, ty = -w.nx, cx = w.x - w.nx * R - g.x, cy = w.y - w.ny * R - g.y;
      const vt = (g.vx - g.w * cy) * tx + (g.vy + g.w * cx) * ty + w.spin * R, rt = cx * ty - cy * tx;
      const lim = tr.mu * (inMud(tr, w.x) ? MUD_GRIP : 1) * w.fn * DT;
      const j = Math.max(-lim, Math.min(lim, -vt / (1 / M + rt * rt / I + R * R / WI)));
      g.vx += j * tx / M; g.vy += j * ty / M; g.w += rt * j / I; w.spin += j * R / WI;
    }

    /* Frame on the ground */
    let hull = false;
    for (const [lx, ly] of BIKE.hull) {
      const [px, py] = toWorld(g, lx, ly), p = probe(tr, px, py, 0.5);
      if (p.d >= 0) continue;
      hull = true;
      const rx = px - g.x, ry = py - g.y, vn = (g.vx - g.w * ry) * p.nx + (g.vy + g.w * rx) * p.ny;
      g.x -= p.nx * p.d * 0.6; g.y -= p.ny * p.d * 0.6;
      if (vn >= 0) continue;
      const rn = rx * p.ny - ry * p.nx, jn = -(1 + HULL_E) * vn / (1 / M + rn * rn / I);
      g.vx += jn * p.nx / M; g.vy += jn * p.ny / M; g.w += rn * jn / I;
      if (-vn > 4) { g.hit = -vn; ev.push('hit'); }
      const tx = p.ny, ty = -p.nx, vt = (g.vx - g.w * ry) * tx + (g.vy + g.w * rx) * ty, rt = rx * ty - ry * tx;
      const jt = Math.max(-HULL_MU * jn, Math.min(HULL_MU * jn, -vt / (1 / M + rt * rt / I)));
      g.vx += jt * tx / M; g.vy += jt * ty / M; g.w += rt * jt / I;
    }

    g.x += g.vx * DT; g.y += g.vy * DT; g.a += g.w * DT;
    for (const w of g.wheels) w.turn += w.spin * DT;

    /* Air time and flips, counted from take-off to landing on the wheels */
    g.grounded = contacts > 0 || hull;
    if (live) {
      const [hx, hy] = toWorld(g, ...BIKE.head);
      if (probe(tr, hx, hy, BIKE.headR + 0.3).d < BIKE.headR) {
        g.phase = 'crashed'; g.crashT = 0; g.faults++; g.airT = g.airRot = 0; ev.push('crash');
      } else if (!g.grounded) { g.airT += DT; g.airRot += g.w * DT; }
      else if (g.airT > 0) {
        const n = contacts ? Math.floor((Math.abs(g.airRot) + 0.9) / (2 * Math.PI)) : 0;
        if (n) { g.flips += n; ev.push('flip'); }
        if (g.airT > 0.4) ev.push('land');
        g.airT = g.airRot = 0;
      }
    }

    /* Checkpoints, finish, back to the checkpoint after a crash */
    if (g.phase === 'ride') {
      if (g.cp + 1 < tr.cps.length && g.x >= tr.cps[g.cp + 1]) { g.cp++; g.splits.push(total(g)); ev.push('cp'); }
      if (g.x >= tr.finish && g.grounded) { g.phase = 'done'; ev.push('finish'); }
    } else if (g.phase === 'crashed' && (g.crashT += DT) >= RESPAWN) { respawn(g); ev.push('respawn'); }
    return ev;
  }

  // 0 gold, 1 silver, 2 bronze, 3 none. Times are compared in hundredths, as they are shown
  const cs = t => Math.floor(t * 100 + 1e-6);
  function medal(tr, t) { const i = tr.medals.findIndex(m => cs(t) <= cs(m)); return i < 0 ? 3 : i; }

  /* ---------- Bot ----------
     Rides with the same inputs as a person: gas up to a speed limit (caps: m/s per CAP_LEN metres of track), leans
     against wheelies and turns the bike in the air to match the ground where it will land. */
  const CAP_LEN = 15;
  function bot(g, caps) {
    const tr = g.track, cap = caps[Math.max(0, Math.min(caps.length - 1, Math.floor(g.x / CAP_LEN)))], v = g.vx;
    if (!g.grounded) {
      let t = 0;
      while (t < 3 && g.y + g.vy * t - G * t * t / 2 - height(tr, g.x + v * t) > 0.75) t += 0.03;
      const err = g.a + g.w * 0.22 - slope(tr, g.x + v * t, 0.8);
      return { gas: false, brake: false, lean: err > 0.1 ? 1 : err < -0.1 ? -1 : 0 };
    }
    const rel = g.a + g.w * 0.12 - slope(tr, g.x, 0.75);
    return { gas: v < cap && rel < 0.5, brake: v > cap + 1.5 || rel > 0.9, lean: rel > 0.12 ? 1 : rel < -0.15 ? -1 : 0 };
  }

  root.MotoEngine = { DT, G, SEG, BACK, BIKE, RESPAWN, FLIP_BONUS, CAP_LEN, buildTrack, height, slope, probe, inMud,
    createGame, step, respawn, total, speed, toWorld, medal, cs, bot };
})(typeof self !== 'undefined' ? self : this);
