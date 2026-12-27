/* Gartenflitzer – rules without DOM, window.GardenEngine. The page (app.js) and the tests use the same code.
   Architecture: garden-dash/README.md

   Units: metres and seconds. d is the distance run, lanes are -1, 0, 1 (x moves smoothly between them), y is the height. */
(function (root) {
  'use strict';
  const DT = 1 / 120;                                  // fixed step, so the game is the same at every frame rate
  const JUMP_T = 0.62, JUMP_H = 1.5;                   // a jump is a parabola of this duration and height
  const DUCK_T = 0.6, LANE_T = 0.15;                   // seconds to stay down, seconds per lane
  const GRAVITY = 8 * JUMP_H / JUMP_T ** 2, LIFT_OFF = 4 * JUMP_H / JUMP_T;
  const DECK_H = 1.3, RAMP = 3, STEP = 0.5;            // wooden deck: height, length of its ramp, highest step up
  const ROLL = 0.7;                                    // rolling things cover 0.7 m for every metre of the mouse
  const DEPTH = 0.45, WIDTH = 0.6;                     // half an obstacle along the path, reach sideways in lanes
  const STONE_H = 0.6, IVY_TOP = 2.3;                  // jump higher than a stone; ivy hangs from here down to the head
  const FLOAT_T = 5, FLOAT_H = 3, FLOAT_V = 7;         // dandelion: seconds, height, metres per second up and down
  const MAGNET_T = 8, HONEY_T = 10, SNAIL_T = 6;       // seconds the other finds last
  const PULL = 9, SLOW = 0.65;                         // the magnet reaches this many metres ahead; the snail slows to 65 %
  const CHEESE_T = 6, HOPPER_T = 12;                   // cheese: run everything over; grasshopper: jump again in the air
  const SMASH_POINTS = 10, BLOOM = 45;                 // per thing run over; the flower turns everything this far ahead into berries
  const TALL = { pumpkin: 1.6, pot: 2.3 };             // out of reach of one jump from the path, not of two
  const POWERS = ['clover', 'puff', 'magnet', 'honey', 'snail', 'cheese', 'hopper', 'bloom'];
  const GRACE = 1.2;                                   // seconds without collisions after a bump or a flight
  const BERRY_POINTS = 5, AHEAD = 80, FIRST_ROW = 32, POWER_EVERY = 6, CHOICE_EVERY = 1000;
  // speed/top: metres per second at the start and at most; react: seconds between two rows
  const LEVELS = {
    calm: { speed: 8, top: 13, react: 1.6 },
    normal: { speed: 11, top: 19, react: 1.25 },
    wild: { speed: 14, top: 25, react: 1 },
  };
  const LANES = [-1, 0, 1];

  function createGame({ rng = Math.random, level = 'normal' } = {}) {
    const g = {
      level, rng, d: 0, x: 0, lane: 0, y: 0, vy: 0, air: false, floor: 0, duck: 0, float: 0, magnet: 0, honey: 0, snail: 0, cheese: 0, hopper: 0, twice: false, nextPower: POWER_EVERY, nextChoice: CHOICE_EVERY, lastPower: '', safe: 0, clover: false, berries: 0, bonus: 0,
      over: null, acc: 0, items: [], nextRow: FIRST_ROW, rows: 0,
    };
    extend(g);
    return g;
  }
  const speedAt = (g, d) => Math.min(LEVELS[g.level].top, LEVELS[g.level].speed + d / 120);
  const speed = g => speedAt(g, g.d) * (g.snail > 0 ? SLOW : 1);
  const metres = g => Math.floor(g.d);
  const score = g => metres(g) + g.berries * BERRY_POINTS + g.bonus;
  const arc = t => t < 0 || t > JUMP_T ? 0 : 4 * JUMP_H * (t / JUMP_T) * (1 - t / JUMP_T);

  /* ---------- The path ahead ---------- */
  // Rolling things stand still first, then come closer and meet the mouse exactly at `meet`. They never start
  // further away than `from`, so they do not roll through the next row.
  const rolling = (o, d) => o.meet + Math.min((o.meet - d) * ROLL, o.from);
  // One row: per lane null, 'stone' or rolling 'mower' (jump), 'ivy' (duck), 'pot' or rolling 'pumpkin' (dodge);
  // never three things to dodge
  function rowFor(g) {
    if (g.rows === 5 || g.rows === 7) { const row = [null, null, null]; row[Math.floor(g.rng() * 3)] = g.rows === 5 ? 'pumpkin' : 'mower'; return row; }
    const row = makeRow(g), i = Math.floor(g.rng() * 3);
    if (g.rows > 7 && g.rng() < 0.6) row[i] = { pot: 'pumpkin', stone: 'mower' }[row[i]] || row[i];
    return row;
  }
  const put = (g, type, z, lane, gap) => g.items.push(type === 'mower' || type === 'pumpkin'
    ? { type, meet: z, from: gap * 0.75, z: z + gap * 0.75, lane, row: g.rows } : { type, z, lane, row: g.rows });
  // Decks: one with a ramp, perhaps a second one beside it without; the rest stays on the ground and can be passed
  function decks(g, v, gap) {
    const [a, b, c] = LANES.map(l => [g.rng(), l]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    const z = g.nextRow + RAMP, len = v * 1.9, two = g.rng() < 0.5, hop = two && Math.abs(a - b) === 1;
    g.items.push({ type: 'deck', z, len, ramp: RAMP, lane: a, row: g.rows });
    if (two) g.items.push({ type: 'deck', z, len, ramp: 0, lane: b, row: g.rows });
    if (g.rng() < 0.7) put(g, two || g.rng() < 0.5 ? 'mower' : 'pumpkin', z + len / 2, c, gap);
    for (let k = 0; k < 8; k++) g.items.push({ type: 'berry', z: z + len * (0.08 + k * 0.11), lane: hop && k > 3 ? b : a, y: DECK_H + 0.5 });
    return RAMP + len;
  }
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
      const z = g.nextRow, v = speedAt(g, z), gap = v * LEVELS[g.level].react;
      if (score(g) >= g.nextChoice) {                  // a clear stretch with three finds to choose from
        while (g.nextChoice <= score(g)) g.nextChoice += CHOICE_EVERY;
        const left = POWERS.slice();
        for (const lane of LANES) g.items.push({ type: left.splice(Math.floor(g.rng() * left.length), 1)[0], z, lane, y: 0.5, choice: true });
        g.nextRow += gap;
        continue;
      }
      if (g.rows >= 6 && g.rows % 5 === 1) { g.nextRow += decks(g, v, gap) + gap; g.rows++; continue; }
      const row = rowFor(g);
      row.forEach((type, i) => { if (type) put(g, type, z, LANES[i], gap); });
      g.rows++;
      const open = LANES.filter((l, i) => row[i] !== 'pot' && row[i] !== 'pumpkin'), lane = open[Math.floor(g.rng() * open.length)];
      if (g.rows >= g.nextPower) {                     // never the same find twice in a row
        const others = POWERS.filter(p => p !== g.lastPower);
        g.lastPower = others[Math.floor(g.rng() * others.length)]; g.nextPower += POWER_EVERY;
        g.items.push({ type: g.lastPower, z: z - gap * 0.45, lane, y: 0.5 });
      } else if (g.rng() < 0.65) {
        if (row[lane + 1] === 'stone' || row[lane + 1] === 'mower') { // berries show the jump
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
    // The side of a deck is a wall: stay where you are instead of crashing
    const side = ground(g, lane, g.d + speed(g) * LANE_T * 0.6);
    if (g.safe <= 0 && g.cheese <= 0 && !side.ramp && side.h - g.y > STEP) return false;
    g.lane = lane;
    return true;
  }
  function jump(g) {
    if (g.over || g.float > 0) return false;
    if (g.air) {
      if (g.hopper <= 0 || g.twice) return false;
      g.twice = true;
    }
    g.air = true; g.vy = LIFT_OFF; g.duck = 0;
    return true;
  }
  // In the air: straight down first, then ducked
  function duck(g) {
    if (g.over || g.float > 0) return false;
    if (g.air) g.vy = -14;
    g.duck = DUCK_T;
    return true;
  }

  /* ---------- One step ---------- */
  // Height of the ground below the mouse: path, ramp or deck
  function ground(g, x, d) {
    let h = 0, ramp = false;
    for (const o of g.items) {
      if (o.type !== 'deck' || Math.abs(o.lane - x) >= 0.5 || d < o.z - o.ramp || d > o.z + o.len) continue;
      if (d >= o.z) return { h: DECK_H, ramp: false };
      h = DECK_H * (d - o.z + o.ramp) / o.ramp; ramp = true;
    }
    return { h, ramp };
  }
  function hits(g, o) {
    if (o.type === 'deck' || Math.abs(o.z - g.d) > DEPTH || Math.abs(o.lane - g.x) > WIDTH) return false;
    if (TALL[o.type]) return g.y < TALL[o.type];
    if (o.type === 'stone' || o.type === 'mower') return g.y < STONE_H;
    return g.y < IVY_TOP && !(g.duck > 0 && g.y < 0.3);
  }
  // Something solid in the way: the clover absorbs it once, otherwise the game is over
  function bump(g, o, ev) {
    if (g.clover) { g.clover = false; g.safe = GRACE; if (o.type !== 'deck') o.gone = true; ev.push('bump'); return false; }
    g.over = o.type; ev.push('over');
    return true;
  }
  function tick(g, ev) {
    g.d += speed(g) * DT;
    for (const o of g.items) if (o.meet) o.z = rolling(o, g.d);
    const dx = g.lane - g.x, sx = DT / LANE_T;
    g.x = Math.abs(dx) <= sx ? g.lane : g.x + Math.sign(dx) * sx;
    if (g.cheese > 0 && g.cheese <= DT) g.safe = GRACE; // small again: a moment to get ready
    for (const k of ['safe', 'magnet', 'honey', 'snail', 'cheese', 'hopper']) g[k] = Math.max(0, g[k] - DT);
    const floor = ground(g, g.x, g.d);
    g.floor = floor.h;
    if (g.float > 0) {
      g.float = Math.max(0, g.float - DT);
      g.y = Math.min(FLOAT_H, g.y + FLOAT_V * DT);
      g.vy = 0; g.air = true; g.safe = GRACE;
    } else {
      if (!floor.ramp && floor.h - g.y > STEP && g.safe <= 0 && g.cheese <= 0 && bump(g, { type: 'deck' }, ev)) return;
      if (!g.air && g.y > g.floor + 0.02) {            // down the ramp or off the end of a deck
        g.air = true; g.vy = 0;
      }
      if (g.air) {
        g.y += g.vy * DT - GRAVITY * DT * DT / 2; g.vy -= GRAVITY * DT;
        if (g.y <= g.floor && g.vy <= 0) { g.y = g.floor; g.air = false; g.twice = false; g.vy = 0; ev.push('land'); }
        else g.y = Math.max(g.y, g.floor);
      } else { g.y = g.floor; g.duck = Math.max(0, g.duck - DT); }
    }
    if (g.magnet > 0) for (const o of g.items) {       // berries drift to the mouse, from every lane and height
      if (o.type !== 'berry' || o.z < g.d - 0.6 || o.z > g.d + PULL) continue;
      o.lane += (g.x - o.lane) * 9 * DT; o.y += (g.y + 0.5 - o.y) * 9 * DT;
    }
    for (const o of g.items) {
      if (o.choice && !o.told && o.z - g.d < 30) { for (const p of g.items) if (p.choice) p.told = true; ev.push('choice'); }
      if (o.gone || Math.abs(o.z - g.d) > 1) continue;
      if (o.y !== undefined) {                         // something to collect
        if (Math.abs(o.z - g.d) > 0.6 || Math.abs(o.lane - g.x) > 0.5 || (!o.choice && Math.abs(o.y - 0.5 - g.y) > 0.9)) continue;
        o.gone = true;
        if (o.choice) for (const p of g.items) if (p.choice && p.z === o.z) p.gone = true;   // only one of the three
        ev.push(o.type);
        if (o.type === 'berry') { g.berries++; if (g.honey > 0) g.bonus += BERRY_POINTS; }
        else if (o.type === 'clover') g.clover = true;
        else if (o.type === 'magnet') g.magnet = MAGNET_T;
        else if (o.type === 'honey') g.honey = HONEY_T;
        else if (o.type === 'snail') g.snail = SNAIL_T;
        else if (o.type === 'cheese') g.cheese = CHEESE_T;
        else if (o.type === 'hopper') g.hopper = HOPPER_T;
        else if (o.type === 'bloom') bloom(g);
        else takeOff(g);
      } else if (g.cheese > 0 && hits(g, o)) {
        o.gone = true; g.bonus += SMASH_POINTS; ev.push('smash');
      } else if (g.safe <= 0 && hits(g, o)) {
        if (bump(g, o, ev)) return;
      }
    }
  }
  // Flower: everything in the way ahead becomes a berry; decks stay
  function bloom(g) {
    for (const o of g.items) {
      if (o.row === undefined || o.type === 'deck' || o.z < g.d || o.z > g.d + BLOOM) continue;
      o.type = 'berry'; o.y = 0.5;
      delete o.row; delete o.meet; delete o.from;
    }
  }
  // Dandelion: up above everything, with a winding trail of berries
  function takeOff(g) {
    g.float = FLOAT_T; g.duck = 0;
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
    g.items = g.items.filter(o => !o.gone && o.z + (o.len || 0) > g.d - 6);
    extend(g);
    return ev;
  }

  root.GardenEngine = { createGame, step, move, jump, duck, speed, metres, score, LEVELS, DT, JUMP_T, JUMP_H, DUCK_T, FLOAT_T, MAGNET_T, HONEY_T, SNAIL_T, CHEESE_T, HOPPER_T, DECK_H };
})(typeof self !== 'undefined' ? self : this);
