/* Bergauf-Rallye – stages, terrain, pickups and the car physics without DOM, window.RallyEngine. The page (app.js)
   and the tests use the same code. Architecture: uphill-rally/README.md

   Units: metres, seconds, kilograms; x to the right (driving direction), y UP (unlike the screen); angles
   counter-clockwise. The page calls step() with the fixed time step DT, so the car drives the same on every device
   and in the tests. Terrain and pickups are pure functions of the stage and x: the same hills on every device, always. */
(function (root) {
  'use strict';
  const DT = 1 / 240;
  const SEG = 0.5;               // terrain: straight pieces between heights every SEG metres
  const START_FLAT = 24;         // flat ground behind and in front of the start
  const BACK_WALL = -14;         // behind this the ground rises steeply: no endless rolling back

  /* ---------- Stages ----------
     g gravity, mu grip of the tyres, waves [wavelength m, height m] of the hills; the heights grow with the
     distance up to (1 + grow) times at 3000 m. cost: coins to unlock. Never change existing stages (best
     distances belong to exactly these hills) – new stages go at the end. */
  const STAGES = [
    { id: 'meadow', cost: 0, g: 9.8, mu: 1.0, waves: [[60, 8], [20, 3], [6, 0.3]], grow: 2.4 },
    { id: 'desert', cost: 1000, g: 9.8, mu: 0.8, waves: [[95, 14], [32, 4], [10, 0.25]], grow: 1.8 },
    { id: 'snow', cost: 2500, g: 9.8, mu: 0.45, waves: [[60, 10], [20, 3.4], [6, 0.3]], grow: 2 },
    { id: 'moon', cost: 5000, g: 3.4, mu: 0.75, waves: [[80, 10], [15, 3.6], [5, 0.5]], grow: 1.6 },
    { id: 'quarry', cost: 8000, g: 9.8, mu: 1.1, waves: [[45, 6.5], [12, 2.8], [4, 0.5]], grow: 1.8 },
  ];

  /* ---------- Upgrades: level 0–5, price of the next level ---------- */
  const UPGRADES = ['engine', 'suspension', 'tires', 'tank'];
  const MAX_UP = 5;
  const PRICES = [150, 400, 900, 1800, 3200];
  const price = lvl => lvl >= MAX_UP ? null : PRICES[lvl];

  /* ---------- Vehicles ----------
     Each has its own geometry (local: x forward, y up, origin = centre of mass) and base values; the upgrades
     scale the base values the same way for every vehicle. mass kg, inertia kg·m², wheelR m, wheelI kg·m² per
     wheel, rest: anchor → wheel centre with the spring relaxed, anchors [rear, front], hull: points of the body that
     bounce off the ground, head: the driver's helmet (touching the ground ends the run). torque N·m per driven
     wheel at standstill, vmax m/s where the engine's torque is zero, k N/m and damp N·s/m per wheel, travel m until
     the spring bottoms out, grip times the stage's mu, fuel: seconds on a full tank, drive: which wheels the engine
     turns [rear, front], brake N·m per wheel, reverse: share of the torque backwards up to vrev m/s, air: N·m to tilt
     the vehicle in the air (gas: nose up, brake: nose down), zoom: camera scale, cost: coins to buy.
     Never change the off-roader (the car of the first version, its upgrades are stored as they are); new vehicles
     go at the end. */
  const VEHICLES = [
    { id: 'jeep', cost: 0, mass: 260, inertia: 210, wheelR: 0.42, wheelI: 1.6, rest: 0.46,
      anchors: [[-1.05, -0.1], [1.05, -0.1]],            // low centre of mass: no wheelie flip on the flat
      hull: [[-1.45, -0.25], [1.5, -0.25], [1.42, 0.2], [-1.4, 0.32], [-0.75, 0.55], [0.45, 0.5]],
      head: [-0.2, 0.98], headR: 0.25,
      torque: 300, vmax: 15, k: 11500, damp: 1250, travel: 0.26, grip: 1, fuel: 32, drive: [1, 1],
      brake: 700, reverse: 0.55, vrev: 6, air: 1300, zoom: 1 },
    // Motorbike: light and short, only the rear wheel driven – fast and nimble in the air, but the front wheel
    // lifts easily and the rider sits high. Uses little fuel.
    { id: 'moto', cost: 1500, mass: 170, inertia: 80, wheelR: 0.36, wheelI: 0.7, rest: 0.4,
      anchors: [[-0.74, -0.05], [0.74, -0.05]],
      hull: [[-0.9, -0.12], [-0.3, -0.3], [0.3, -0.3], [0.95, -0.05], [0.6, 0.32], [-0.6, 0.3]],
      head: [0.02, 1.12], headR: 0.21,
      torque: 310, vmax: 18, k: 7600, damp: 900, travel: 0.34, grip: 1, fuel: 40, drive: [1, 0],
      brake: 480, reverse: 0.5, vrev: 3, air: 760, zoom: 1.1 },
    // Monster truck: heavy, huge soft wheels far apart, strong and grippy – rolls over humps and steps, but slow,
    // high up and thirsty.
    { id: 'truck', cost: 3500, mass: 650, inertia: 820, wheelR: 0.78, wheelI: 12, rest: 0.7,
      anchors: [[-1.45, -0.25], [1.45, -0.25]],
      hull: [[-1.75, -0.35], [1.8, -0.35], [1.7, 0.25], [-1.7, 0.35], [-0.7, 0.78], [0.55, 0.72]],
      head: [-0.25, 1.2], headR: 0.25,
      torque: 1080, vmax: 13.5, k: 22000, damp: 2600, travel: 0.5, grip: 1.15, fuel: 28, drive: [1, 1],
      brake: 2000, reverse: 0.5, vrev: 5, air: 3600, zoom: 0.8 },
  ];
  const vehicle = v => VEHICLES[Math.max(0, Math.min(VEHICLES.length - 1, Math.floor(v) || 0))];

  // Vehicle values from the upgrade levels (all between the base value and the value at level 5)
  function carSpec(up = {}, v = 0) {
    const V = vehicle(v), l = k => Math.max(0, Math.min(MAX_UP, Math.floor(up[k]) || 0));
    return {
      torque: V.torque * (1 + 0.14 * l('engine')),        // N·m per driven wheel at standstill
      vmax: V.vmax * (1 + 0.09 * l('engine')),             // m/s: the engine's torque is zero at this wheel speed
      k: V.k * (1 + 0.08 * l('suspension')),               // N/m per wheel
      damp: V.damp * (1 + 0.1 * l('suspension')),          // N·s/m
      travel: V.travel + 0.03 * (V.travel / 0.26) * l('suspension'),   // m until the spring bottoms out
      grip: V.grip + 0.07 * l('tires'),                    // times the stage's mu
      fuel: V.fuel * (1 + 0.2 * l('tank')),                // seconds of driving on a full tank
    };
  }

  /* ---------- Shared physics values ---------- */
  const J = VEHICLES[0];   // the off-roader, exported under the names of the first version
  const DRAG = 160, ROLL = 25;                          // N·m per wheel against the turning: engine off, rolling (scaled by mass)
  const HULL_MU = 0.55, HULL_E = 0.15;
  const FLIP_BONUS = 50, AIR_MIN = 1.2, AIR_BONUS = 20;  // coins per flip; air time from AIR_MIN s: coins per second (less with low gravity)
  const OUT_TIME = 1.6;                                  // after a crash, or standing still without fuel, until "over"

  /* ---------- Noise ---------- */
  // Hash of an integer and a seed → [-1, 1): the same on every device
  function hash(i, seed) {
    let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(seed | 0, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 2147483648 - 1;
  }
  // 1D gradient noise, about −1…1, smooth (C2) everywhere
  function noise(x, seed) {
    const i = Math.floor(x), f = x - i, g0 = hash(i, seed), g1 = hash(i + 1, seed);
    const u = f * f * f * (f * (f * 6 - 15) + 10);
    return 2 * ((1 - u) * g0 * f + u * g1 * (f - 1));
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- Terrain ---------- */
  // Height of the ground at a sample index (x = i · SEG). Pure: the same for the same stage and index; computed
  // values are kept in a cache (the first 40 km per stage), the result does not depend on it.
  const CACHE = 80000, cache = STAGES.map(() => null);
  function sample(stage, i) {
    if (i >= 0 && i < CACHE) {
      const c = cache[stage] || (cache[stage] = new Float64Array(CACHE).fill(NaN));
      const v = c[i];
      return v === v ? v : (c[i] = compute(stage, i));
    }
    return compute(stage, i);
  }
  const waves = (S, stage, x) => S.waves.reduce((h, [len, amp], k) => h + amp * noise(x / len, 1000 * stage + 17 * k + 1), 0);
  function compute(stage, i) {
    const S = STAGES[stage], x = i * SEG;
    if (x < BACK_WALL) return (BACK_WALL - x) * 1.5;   // steep slope behind the start
    if (x <= START_FLAT) return 0;
    // Start at 0: minus the value at the end of the flat part, faded in over 80 m, higher further on
    const ramp = smooth(START_FLAT, START_FLAT + 80, x), grow = 1 + S.grow * Math.min(1, x / 3000);
    return (waves(S, stage, x) - waves(S, stage, START_FLAT)) * ramp * grow;
  }
  function height(stage, x) {
    const i = Math.floor(x / SEG), f = x / SEG - i;
    return sample(stage, i) * (1 - f) + sample(stage, i + 1) * f;
  }
  // Closest point of the ground to (px, py) within reach. d < 0: the point is below the ground.
  // n: unit normal from the ground towards the point (on a flat ground (0, 1)).
  function probe(stage, px, py, reach) {
    let best = null;
    const i0 = Math.floor((px - reach) / SEG), i1 = Math.ceil((px + reach) / SEG);
    let ya = sample(stage, i0);
    for (let i = i0; i < i1; i++) {
      const yb = sample(stage, i + 1), xa = i * SEG, dx = SEG, dy = yb - ya;
      const t = Math.max(0, Math.min(1, ((px - xa) * dx + (py - ya) * dy) / (dx * dx + dy * dy)));
      const qx = xa + t * dx, qy = ya + t * dy, d = Math.hypot(px - qx, py - qy);
      if (!best || d < best.d) best = { d, qx, qy, sx: dx, sy: dy };
      ya = yb;
    }
    const below = py < height(stage, px);
    let nx, ny;
    if (best.d > 1e-6) { nx = (px - best.qx) / best.d; ny = (py - best.qy) / best.d; if (below) { nx = -nx; ny = -ny; } }
    else { const l = Math.hypot(best.sx, best.sy); nx = -best.sy / l; ny = best.sx / l; }
    return { d: below ? -best.d : best.d, nx, ny, x: best.qx, y: best.qy };
  }

  /* ---------- Pickups (pure functions of the stage) ----------
     Fuel cans: the first at 140 m, every gap 20 m longer than the one before, at most 420 m.
     Coins: a row of 5–8 every 49–71 m, 1.1 m above the ground, not within 12 m of a fuel can; the value grows with
     the distance. Each has a fixed id, so the page and the tests can say which ones are taken. */
  function fuelCans(stage, x0, x1) {
    const out = [];
    for (let k = 0; ; k++) {
      const x = 140 + sumGap(k);
      if (x > x1) break;
      if (x >= x0) out.push({ id: 'f' + k, kind: 'fuel', x, y: height(stage, x) + 0.75 });
    }
    return out;
  }
  // Start of fuel can k: gaps 140, 160, 180 … up to 420
  function sumGap(k) { let s = 0; for (let j = 0; j < k; j++) s += Math.min(420, 140 + 20 * j); return s; }
  const coinValue = x => x < 400 ? 5 : x < 1000 ? 10 : x < 2000 ? 20 : 40;
  function coins(stage, x0, x1) {
    const out = [];
    const j0 = Math.max(0, Math.floor((x0 - 30) / 60) - 1), j1 = Math.ceil((x1 - 30) / 60) + 1;
    const cans = fuelCans(stage, x0 - 80, x1 + 80);
    for (let j = j0; j <= j1; j++) {
      const r = hash(j, 7919 + stage);
      const start = 30 + 60 * j + 11 * r, n = 5 + Math.floor((hash(j, 104729 + stage) + 1) * 2);   // 5–8
      if (start < 30 || cans.some(c => c.x > start - 12 && c.x < start + 1.3 * n + 12)) continue;
      for (let m = 0; m < n; m++) {
        const x = start + 1.3 * m;
        if (x >= x0 && x <= x1) out.push({ id: 'c' + j + '.' + m, kind: 'coin', value: coinValue(x), x, y: height(stage, x) + 1.1 });
      }
    }
    return out;
  }
  const pickups = (stage, x0, x1) => fuelCans(stage, x0, x1).concat(coins(stage, x0, x1));

  /* ---------- Game ---------- */
  function createGame(stage = 0, up = {}, v = 0) {
    const car = vehicle(v), spec = carSpec(up, v);
    const g = {
      stage, car, spec, phase: 'play',          // 'play', 'crashed', 'empty' (no fuel, rolling out), 'over'
      reason: null,                        // 'crash', 'fuel', 'quit'
      x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0,
      wheels: car.anchors.map(() => ({ spin: 0, turn: 0, c: 0, contact: false, x: 0, y: 0, fn: 0 })),
      fuel: 1, coins: 0, bonus: 0, dist: 0, time: 0, outT: 0,
      taken: new Set(), airT: 0, airRot: 0, grounded: true, flips: 0, lastBonus: null, hullHit: 0,
    };
    // Put the car on the ground with the springs as they carry its weight
    const S = STAGES[stage], c0 = car.mass * S.g / (2 * spec.k);
    g.y = car.wheelR + car.rest - c0 - car.anchors[0][1];
    for (const w of g.wheels) w.c = c0;
    placeWheels(g);
    return g;
  }
  const rot = (a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; };
  const toWorld = (g, lx, ly) => { const [x, y] = rot(g.a, lx, ly); return [g.x + x, g.y + y]; };
  function placeWheels(g) {
    const [dx, dy] = rot(g.a, 0, -1);
    g.wheels.forEach((w, i) => {
      const [ax, ay] = toWorld(g, g.car.anchors[i][0], g.car.anchors[i][1]), len = g.car.rest - w.c;
      w.x = ax + dx * len; w.y = ay + dy * len;
    });
  }
  const speed = g => Math.hypot(g.vx, g.vy);

  // Engine and brake torque on wheel i (negative spin = rolling forward). Every wheel brakes; only the driven ones
  // get the engine's torque, forwards and backwards.
  function driveTorque(g, w, i, gas, brake) {
    const s = g.spec, V = g.car, fwd = -w.spin * V.wheelR;   // wheel speed along the ground, m/s
    if (g.phase !== 'play') return 0;
    if (gas && !brake) return V.drive[i] ? -s.torque * Math.max(0, 1 - Math.max(0, fwd) / s.vmax) : 0;
    if (brake && !gas) {
      if (fwd > 0.6) return Math.min(V.brake, fwd * (V.brake * 6 / 7));   // braking a forward-turning wheel
      return V.drive[i] ? s.torque * V.reverse * Math.max(0, 1 - Math.max(0, -fwd) / V.vrev) : 0;   // reverse
    }
    return 0;
  }

  // One time step. gas, brake: pedals (booleans). Returns events: 'coin', 'fuel', 'flip', 'air', 'land', 'crash',
  // 'empty', 'over', 'hit' (hull on the ground, hard).
  function step(g, gas, brake) {
    const ev = [];
    if (g.phase === 'over') return ev;
    const S = STAGES[g.stage], s = g.spec, V = g.car, M = V.mass, I = V.inertia, R = V.wheelR, WI = V.wheelI;
    const mu = S.mu * s.grip, live = g.phase === 'play' && g.fuel > 0;
    if (!live) { gas = false; brake = false; }
    let fx = 0, fy = -M * S.g, tq = 0;
    const [dx, dy] = rot(g.a, 0, -1);   // spring axis, pointing down from the body

    /* Suspension: each wheel at its relaxed place, pushed up along its axis by the ground */
    let contacts = 0;
    g.wheels.forEach((w, i) => {
      const [ax, ay] = toWorld(g, V.anchors[i][0], V.anchors[i][1]);
      const px = ax + dx * V.rest, py = ay + dy * V.rest;
      const p = probe(g.stage, px, py, R + 0.6), pen = R - p.d;
      w.contact = pen > 0;
      w.c = w.contact ? Math.min(V.rest, pen / Math.max(0.4, -(p.nx * dx + p.ny * dy))) : 0;
      w.x = px - dx * w.c; w.y = py - dy * w.c;
      w.fn = 0; w.nx = p.nx; w.ny = p.ny;
      if (!w.contact) return;
      contacts++;
      const rx = w.x - g.x, ry = w.y - g.y, vpx = g.vx - g.w * ry, vpy = g.vy + g.w * rx, vn = vpx * p.nx + vpy * p.ny;
      let f = s.k * w.c - s.damp * vn;
      if (w.c > s.travel) f += 12 * s.k * (w.c - s.travel);   // bottoming out
      f = Math.max(0, f);
      w.fn = f;
      fx += f * p.nx; fy += f * p.ny; tq += rx * f * p.ny - ry * f * p.nx;
    });

    /* Engine and brakes turn the wheels. The body feels them only through the grip below (applied at the contact
       point, that already contains the engine's reaction): that is where wheelies come from. */
    const scale = M * R / (J.mass * J.wheelR);   // drag and rolling resistance slow every vehicle down alike
    g.wheels.forEach((w, i) => {
      let T = driveTorque(g, w, i, gas, brake);
      // Engine off (no fuel, crashed): it drags, so the car rolls out instead of rolling on for ever.
      // Rolling resistance always, so a coasting car slows down (about 0.5 m/s² on the flat)
      const drag = ((live ? 0 : DRAG) + (w.contact ? ROLL : 0)) * scale;
      const next = w.spin + T / WI * DT;   // never turned the other way by the drag
      T -= Math.sign(next) * Math.min(drag, Math.abs(next) * WI / DT);
      w.spin += T / WI * DT;
      w.spin *= Math.exp(-(w.contact ? 0.05 : 0.6) * DT);
    });
    if (!contacts && live && gas !== brake) tq += gas ? V.air : -V.air;

    g.vx += fx / M * DT; g.vy += fy / M * DT; g.w += tq / I * DT;

    /* Grip: friction at each contact to stop the tyre slipping, at most mu times the load */
    for (const w of g.wheels) {
      if (!w.contact || w.fn <= 0) continue;
      const nx = w.nx, ny = w.ny, tx = ny, ty = -nx;
      const cx = w.x - nx * R - g.x, cy = w.y - ny * R - g.y;
      const vt = (g.vx - g.w * cy) * tx + (g.vy + g.w * cx) * ty + w.spin * R;
      const rt = cx * ty - cy * tx, k = 1 / M + rt * rt / I + R * R / WI;
      const lim = mu * w.fn * DT, j = Math.max(-lim, Math.min(lim, -vt / k));
      g.vx += j * tx / M; g.vy += j * ty / M; g.w += rt * j / I;
      w.spin += j * R / WI;
    }

    /* Body on the ground (car on its back or nose): impulse with a little bounce and friction */
    let hull = false;
    for (const [lx, ly] of V.hull) {
      const [px, py] = toWorld(g, lx, ly), p = probe(g.stage, px, py, 0.5);
      if (p.d >= 0) continue;
      hull = true;
      const rx = px - g.x, ry = py - g.y, vpx = g.vx - g.w * ry, vpy = g.vy + g.w * rx, vn = vpx * p.nx + vpy * p.ny;
      g.x += p.nx * -p.d * 0.6; g.y += p.ny * -p.d * 0.6;
      if (vn >= 0) continue;
      const rn = rx * p.ny - ry * p.nx, jn = -(1 + HULL_E) * vn / (1 / M + rn * rn / I);
      g.vx += jn * p.nx / M; g.vy += jn * p.ny / M; g.w += rn * jn / I;
      if (-vn > 4) { g.hullHit = -vn; ev.push('hit'); }
      const tx = p.ny, ty = -p.nx, vt = (g.vx - g.w * ry) * tx + (g.vy + g.w * rx) * ty;
      const rt = rx * ty - ry * tx, jt = Math.max(-HULL_MU * jn, Math.min(HULL_MU * jn, -vt / (1 / M + rt * rt / I)));
      g.vx += jt * tx / M; g.vy += jt * ty / M; g.w += rt * jt / I;
    }

    /* Move */
    g.w *= Math.exp(-0.25 * DT);
    g.x += g.vx * DT; g.y += g.vy * DT; g.a += g.w * DT;
    for (const w of g.wheels) w.turn += w.spin * DT;
    g.time += DT;
    if (g.x > g.dist) g.dist = g.x;

    /* The driver's helmet on the ground: crash */
    if (g.phase === 'play' || g.phase === 'empty') {
      const [hx, hy] = toWorld(g, V.head[0], V.head[1]);
      if (probe(g.stage, hx, hy, V.headR + 0.3).d < V.headR) { g.phase = 'crashed'; g.reason = 'crash'; g.outT = 0; ev.push('crash'); }
    }

    /* Air time and flips: counted from take-off to landing on the wheels */
    const grounded = contacts > 0 || hull;
    if (!grounded) { g.airT += DT; g.airRot += g.w * DT; }
    else if (g.airT > 0) {
      if (contacts > 0 && g.phase !== 'crashed') {
        const flips = Math.floor((Math.abs(g.airRot) + 0.6) / (2 * Math.PI));
        if (flips > 0) { g.flips += flips; g.bonus += flips * FLIP_BONUS; g.lastBonus = { kind: 'flip', n: flips, coins: flips * FLIP_BONUS }; ev.push('flip'); }
        if (g.airT >= AIR_MIN) {
          const c = Math.round(g.airT * AIR_BONUS * Math.min(1, Math.sqrt(S.g / 9.8)));   // long jumps are easy on the moon
          g.bonus += c; g.lastBonus = { kind: 'air', t: g.airT, coins: c }; ev.push('air');
        }
        if (g.airT > 0.4) ev.push('land');
      }
      g.airT = 0; g.airRot = 0;
    }
    g.grounded = grounded;

    /* Fuel */
    if (g.phase === 'play') {
      g.fuel = Math.max(0, g.fuel - DT / s.fuel);
      if (g.fuel === 0) { g.phase = 'empty'; g.outT = 0; ev.push('empty'); }
    }

    /* Pickups within reach of the body, the wheels or the helmet */
    if (g.phase === 'play' || g.phase === 'empty') {
      const pts = [[g.x, g.y, 1.2], toWorld(g, V.head[0], V.head[1]).concat(0.6), ...g.wheels.map(w => [w.x, w.y, R + 0.33])];
      for (const p of pickups(g.stage, g.x - 3, g.x + 3)) {
        if (g.taken.has(p.id) || !pts.some(([x, y, r]) => Math.hypot(p.x - x, p.y - y) < r + 0.3)) continue;
        g.taken.add(p.id);
        if (p.kind === 'coin') { g.coins += p.value; ev.push('coin'); }
        else { g.fuel = 1; if (g.phase === 'empty') g.phase = 'play'; ev.push('fuel'); }
      }
    }

    /* End: some time after a crash, or standing still without fuel */
    if (g.phase === 'crashed') { g.outT += DT; if (g.outT > OUT_TIME) { g.phase = 'over'; ev.push('over'); } }
    else if (g.phase === 'empty') {
      g.outT = speed(g) < 0.4 ? g.outT + DT : 0;
      if (g.outT > OUT_TIME) { g.phase = 'over'; g.reason = 'fuel'; ev.push('over'); }
    }
    return ev;
  }
  // The player ends the run (pause card): coins are kept
  function quit(g) { if (g.phase !== 'over') { g.phase = 'over'; g.reason = 'quit'; } }
  const total = g => g.coins + g.bonus;
  const metres = g => Math.max(0, Math.floor(g.dist));

  root.RallyEngine = {
    DT, SEG, START_FLAT, BACK_WALL, STAGES, VEHICLES, UPGRADES, MAX_UP, PRICES,
    MASS: J.mass, INERTIA: J.inertia, WHEEL_R: J.wheelR, WHEEL_I: J.wheelI, REST: J.rest, ANCHORS: J.anchors, HULL: J.hull,
    HEAD: J.head, HEAD_R: J.headR, FLIP_BONUS, AIR_MIN, AIR_BONUS, OUT_TIME,
    price, vehicle, carSpec, noise, sample, height, probe, fuelCans, coins, pickups, coinValue, sumGap,
    createGame, step, quit, total, metres, speed, toWorld, placeWheels,
  };
})(typeof self !== 'undefined' ? self : this);
