/* Gartenflitzer – rules without DOM, window.GardenEngine. The page (app.js) and the tests use the same code.
   Architecture: garden-dash/README.md

   Units: metres and seconds. d is the distance run, lanes are -1, 0, 1 (x moves smoothly between them), y is the height. */
(function (root) {
  'use strict';
  const DT = 1 / 120;                                  // fixed step, so the game is the same at every frame rate
  const JUMP_T = 0.62, JUMP_H = 1.5;                   // a jump is a parabola of this duration and height
  const DUCK_T = 0.6, LANE_T = 0.15;                   // seconds to stay down, seconds per lane
  const DEPTH = 0.45, WIDTH = 0.6;                     // half an obstacle along the path, reach sideways in lanes
  const STONE_H = 0.6, IVY_TOP = 2.3;                  // jump higher than a stone; ivy hangs from here down to the head
  const FLOAT_T = 5, FLOAT_H = 3, FLOAT_V = 7;         // dandelion: seconds, height, metres per second up and down
  const GRACE = 1.2;                                   // seconds without collisions after a bump or a flight
  const BERRY_POINTS = 5, AHEAD = 80, FIRST_ROW = 32, POWER_EVERY = 11;
  // speed/top: metres per second at the start and at most; react: seconds between two rows
  const LEVELS = {
    calm: { speed: 8, top: 13, react: 1.6 },
    normal: { speed: 11, top: 19, react: 1.25 },
    wild: { speed: 14, top: 25, react: 1 },
  };
  const LANES = [-1, 0, 1];

  function createGame({ rng = Math.random, level = 'normal' } = {}) {
    const g = {
      level, rng, d: 0, x: 0, lane: 0, y: 0, jump: -1, duck: 0, float: 0, safe: 0, clover: false, berries: 0,
      over: null, acc: 0, items: [], nextRow: FIRST_ROW, rows: 0,
    };
    extend(g);
    return g;
  }
  const speedAt = (g, d) => Math.min(LEVELS[g.level].top, LEVELS[g.level].speed + d / 120);
  const speed = g => speedAt(g, g.d);
  const metres = g => Math.floor(g.d);
  const score = g => metres(g) + g.berries * BERRY_POINTS;
  const arc = t => t < 0 || t > JUMP_T ? 0 : 4 * JUMP_H * (t / JUMP_T) * (1 - t / JUMP_T);

  /* ---------- The path ahead ---------- */
  // One row: per lane null, 'stone' (jump), 'ivy' (duck) or 'pot' (dodge); never three pots
  function makeRow(g) {
    const r = g.rng(), pick = n => Math.floor(g.rng() * n);
    const row = [null, null, null];
    if (g.rows < 5) { row[pick(3)] = ['stone', 'pot', 'ivy'][g.rows % 3]; return row; }     // one thing at a time
    if (r < 0.18) return ['stone', 'stone', 'stone'];
    if (r < 0.34) return ['ivy', 'ivy', 'ivy'];
    if (r < 0.7) {                                                                          // two pots, one way through
      row.fill('pot'); row[pick(3)] = [null, null, 'stone', 'ivy'][pick(4)];
      return row;
    }
    for (let i = 0; i < 3; i++) row[i] = [null, 'stone', 'ivy', 'pot'][pick(4)];
    if (row.every(k => k === 'pot')) row[pick(3)] = null;
    if (row.every(k => !k)) row[pick(3)] = 'pot';
    return row;
  }
  function extend(g) {
    while (g.nextRow < g.d + AHEAD) {
      const z = g.nextRow, v = speedAt(g, z), gap = v * LEVELS[g.level].react, row = makeRow(g);
      row.forEach((type, i) => { if (type) g.items.push({ type, z, lane: LANES[i] }); });
      g.rows++;
      const open = LANES.filter((l, i) => row[i] !== 'pot'), lane = open[Math.floor(g.rng() * open.length)];
      if (g.rows % POWER_EVERY === 0) {
        g.items.push({ type: g.rng() < 0.5 ? 'clover' : 'puff', z: z - gap * 0.45, lane, y: 0.5 });
      } else if (g.rng() < 0.65) {
        if (row[lane + 1] === 'stone') {               // berries show the jump over the stone
          for (let k = 1; k <= 5; k++) g.items.push({ type: 'berry', z: z + (k / 6 - 0.5) * JUMP_T * v, lane, y: 0.5 + arc(k / 6 * JUMP_T) });
        } else for (let k = 0; k < 5; k++) g.items.push({ type: 'berry', z: z - gap * (0.65 - k * 0.1), lane, y: 0.5 });
      }
      g.nextRow += gap;
    }
  }

  /* ---------- Moves ---------- */
  function move(g, dir) {
    const lane = Math.max(-1, Math.min(1, g.lane + dir));
    if (g.over || lane === g.lane) return false;
    g.lane = lane;
    return true;
  }
  function jump(g) {
    if (g.over || g.float > 0 || g.y > 0) return false;
    g.jump = 0; g.duck = 0;
    return true;
  }
  // In the air: straight down first, then ducked
  function duck(g) {
    if (g.over || g.float > 0) return false;
    g.jump = -1; g.duck = DUCK_T;
    return true;
  }

  /* ---------- One step ---------- */
  function hits(g, o) {
    if (Math.abs(o.z - g.d) > DEPTH || Math.abs(o.lane - g.x) > WIDTH) return false;
    if (o.type === 'pot') return true;
    if (o.type === 'stone') return g.y < STONE_H;
    return g.y < IVY_TOP && !(g.duck > 0 && g.y < 0.3);
  }
  function tick(g, ev) {
    g.d += speed(g) * DT;
    const dx = g.lane - g.x, sx = DT / LANE_T;
    g.x = Math.abs(dx) <= sx ? g.lane : g.x + Math.sign(dx) * sx;
    g.safe = Math.max(0, g.safe - DT);
    if (g.float > 0) {
      g.float = Math.max(0, g.float - DT);
      g.y = Math.min(FLOAT_H, g.y + FLOAT_V * DT);
      g.safe = GRACE;
    } else if (g.jump >= 0) {
      g.jump += DT;
      g.y = arc(g.jump);
      if (g.jump >= JUMP_T) { g.jump = -1; g.y = 0; ev.push('land'); }
    } else if (g.y > 0) {
      g.y = Math.max(0, g.y - (g.duck > 0 ? 14 : FLOAT_V) * DT);
    } else g.duck = Math.max(0, g.duck - DT);
    for (const o of g.items) {
      if (o.gone || Math.abs(o.z - g.d) > 1) continue;
      if (o.y !== undefined) {                         // something to collect
        if (Math.abs(o.z - g.d) > 0.6 || Math.abs(o.lane - g.x) > 0.5 || Math.abs(o.y - 0.5 - g.y) > 0.9) continue;
        o.gone = true; ev.push(o.type);
        if (o.type === 'berry') g.berries++;
        else if (o.type === 'clover') g.clover = true;
        else takeOff(g);
      } else if (g.safe <= 0 && hits(g, o)) {
        if (g.clover) { g.clover = false; g.safe = GRACE; o.gone = true; ev.push('bump'); }
        else { g.over = o.type; ev.push('over'); return; }
      }
    }
  }
  // Dandelion: up above everything, with a winding trail of berries
  function takeOff(g) {
    g.float = FLOAT_T; g.jump = -1; g.duck = 0;
    const v = speed(g);
    let lane = g.lane;
    for (let t = 0.8, n = 0; t < FLOAT_T - 0.2; t += 0.22, n++) {
      if (n && n % 5 === 0) lane = lane ? 0 : g.rng() < 0.5 ? -1 : 1;
      g.items.push({ type: 'berry', z: g.d + v * t, lane, y: FLOAT_H + 0.5 });
    }
  }
  function step(g, dt) {
    const ev = [];
    g.acc += dt;
    while (g.acc >= DT && !g.over) { g.acc -= DT; tick(g, ev); }
    g.items = g.items.filter(o => !o.gone && o.z > g.d - 6);
    extend(g);
    return ev;
  }

  root.GardenEngine = { createGame, step, move, jump, duck, speed, metres, score, LEVELS, DT, JUMP_T, JUMP_H, DUCK_T, FLOAT_T, FLOAT_H, GRACE, STONE_H };
})(typeof self !== 'undefined' ? self : this);
