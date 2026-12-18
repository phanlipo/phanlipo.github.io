/* Springreiten – game model without DOM and without three.js (window.HorseEngine, also loaded by the tests).
   Units are metres and seconds. The horse gallops along +z on a sand track (x = right, |x| ≤ TRACK_HALF), the
   player steers sideways and jumps; fences come one after another. See README.md for the rules and numbers. */
(function (root) {
  'use strict';
  const DT = 1 / 120;                 // fixed simulation step
  const TRACK_HALF = 4.5;             // track from −4.5 m to +4.5 m
  const HORSE_HALF = 0.35;            // horse half width: how far it may go to the edge
  const STEER_SPEED = 5;              // m/s sideways at full steering
  const AIR_STEER = 0.5;              // steering share while in the air
  const JUMP_TIME = 0.8;              // s from take-off to landing
  const JUMP_HEIGHT = 1.6;            // m hoof height at the top of the arc
  const REACH = 0.55;                 // m in front of and behind the hoof point that has to be over a fence
  const SIDE_GRACE = 0.25;            // m beside a fence that still counts as "over it"
  const BUFFER = 0.15;                // s a jump press is kept until the horse is back on the ground
  const STUMBLE = 0.9;                // s slower after a knock-down
  const LIVES = 3;
  const TEMPO = { calm: 8, normal: 10, fast: 12 };   // m/s at the start
  const AHEAD = 220;                  // fences are planned this far ahead

  // Seeded random numbers (mulberry32): the same seed builds the same course
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Fence kinds: depth along z, height range; unlocked by the number of the fence in the round
  const KINDS = {
    vertical: { depth: 0.3, from: 0 },
    oxer: { depth: 1.3, from: 3 },
    wall: { depth: 0.6, from: 6 },
    water: { depth: 2.6, from: 9 },
  };
  const COLORS = ['red', 'blue', 'yellow', 'green', 'white'];

  // Height in metres the n-th fence (0-based) is built with: grows slowly, levels off at about 1.3 m
  const heightFor = (n, r) => 0.75 + Math.min(0.42, n * 0.014) + r * 0.12;
  const widthFor = (n, r) => Math.max(2.6, 4.2 - n * 0.04) + r * 0.6;

  // Speed of the horse in m/s: tempo at the start, up to 40 % faster after 40 clear fences
  const speedFor = (tempo, clears) => (TEMPO[tempo] || TEMPO.normal) * (1 + Math.min(0.4, clears * 0.01));

  // Distance in metres from the first to the second fence of a combination
  const COMBO_GROUND = 0.35;
  const comboDistance = (tempo, n) => Math.max(11, speedFor(tempo, n) * (JUMP_TIME + COMBO_GROUND));

  function createGame(opts = {}) {
    const tempo = TEMPO[opts.tempo] ? opts.tempo : 'normal';
    const seed = Number.isFinite(opts.seed) ? opts.seed >>> 0 : (Math.random() * 2 ** 32) >>> 0;
    const g = {
      seed, tempo, rand: rng(seed),
      x: 0, z: 0, y: 0, vx: 0, v: speedFor(tempo, 0),
      air: null,            // { t } while jumping (t seconds since take-off)
      buffer: 0,            // seconds a jump press waits
      stumble: 0,           // seconds left of the slow-down after a knock-down
      stride: 0,            // gallop phase 0…1 (for the animation)
      time: 0, score: 0, clears: 0, streak: 0, bestStreak: 0, faults: 0, lives: LIVES, over: false,
      fences: [], nextId: 1, planned: 0, lastX: 0, lastZ: 0,
    };
    g.planned = 30;   // the first fence 30 m after the start
    plan(g);
    return g;
  }

  // Adds fences until AHEAD metres in front of the horse. The side offset of the next fence is limited to what the
  // player can steer on the ground between two jumps (at the speed the horse will have by then), with a reserve.
  function plan(g) {
    while (g.planned < g.z + AHEAD) {
      const n = g.nextId - 1, r = g.rand;
      const kinds = Object.keys(KINDS).filter(k => KINDS[k].from <= n);
      let kind = kinds[Math.floor(r() * kinds.length)];
      if (n < 3) kind = 'vertical';
      const k = KINDS[kind];
      const w = widthFor(n, r());
      const h = kind === 'water' ? 0.35 : heightFor(n, r());
      const gap = 24 + r() * 12 - Math.min(6, n * 0.15);   // metres to the next fence
      // Fastest possible speed here (all fences so far clear) and the time on the ground since the last fence
      const v = speedFor(g.tempo, n), ground = Math.max(0.4, (g.planned - g.lastZ - v * JUMP_TIME) / v);
      const maxDx = Math.min(2 * TRACK_HALF, ground * STEER_SPEED * 0.55);
      const lim = TRACK_HALF - w / 2;
      const x = clamp(g.lastX + (r() * 2 - 1) * maxDx, -lim, lim);
      g.lastX = x; g.lastZ = g.planned;
      g.fences.push({ id: g.nextId++, n, kind, x, z: g.planned, w, h, depth: k.depth, color: COLORS[n % COLORS.length],
        state: 'ahead', over: false, low: false });
      g.planned += gap;
      // From the 12th fence on, sometimes a combination: a second fence shortly behind, in line – at least 11 m, and far
      // enough that at the fastest possible speed there the horse is on the ground for COMBO_GROUND s between the jumps
      if (n >= 12 && kind !== 'water' && r() < 0.3) {
        const n2 = g.nextId - 1, dist = comboDistance(g.tempo, n2);
        g.fences.push({ id: g.nextId++, n: n2, kind: 'vertical', x, z: g.fences[g.fences.length - 1].z + dist, w, h: heightFor(n2, r()),
          depth: KINDS.vertical.depth, color: COLORS[n2 % COLORS.length], state: 'ahead', over: false, low: false, combo: true });
        g.planned += dist; g.lastZ += dist;
      }
    }
  }

  // Hoof height above the ground at time t of a jump: a parabola, 0 at take-off and landing
  const arc = t => { const s = t / JUMP_TIME; return s <= 0 || s >= 1 ? 0 : JUMP_HEIGHT * 4 * s * (1 - s); };

  // Where the horse should take off for a fence (top of the arc over its middle), in z
  const takeoffZ = (g, f) => f.z - g.v * JUMP_TIME / 2;

  /* One simulation step. input: { steer: −1…1 (right positive), jump: true on the frame the key was pressed }.
     Returns a list of events: { type: 'jump' | 'land' | 'clear' | 'knock' | 'water' | 'miss' | 'over', fence?, points? } */
  function step(g, input, dt = DT) {
    const ev = [];
    if (g.over) return ev;
    g.time += dt;
    if (input && input.jump) g.buffer = BUFFER;
    else g.buffer = Math.max(0, g.buffer - dt);
    // Speed: the tempo grows with clear fences; after a knock-down the horse is slower for a moment
    const target = speedFor(g.tempo, g.clears) * (g.stumble > 0 ? 0.65 : 1);
    g.v += (target - g.v) * Math.min(1, dt * 3);
    g.stumble = Math.max(0, g.stumble - dt);
    // Steering: smoothed sideways speed, less in the air
    const steer = clamp(Number(input && input.steer) || 0, -1, 1) * (g.air ? AIR_STEER : 1);
    g.vx += (steer * STEER_SPEED - g.vx) * Math.min(1, dt * 10);
    const lim = TRACK_HALF - HORSE_HALF;
    g.x += g.vx * dt;
    if (g.x > lim) { g.x = lim; g.vx = Math.min(0, g.vx); }
    if (g.x < -lim) { g.x = -lim; g.vx = Math.max(0, g.vx); }
    g.z += g.v * dt;
    // Jump
    if (!g.air && g.buffer > 0) { g.air = { t: 0 }; g.buffer = 0; ev.push({ type: 'jump' }); }
    if (g.air) {
      g.air.t += dt;
      if (g.air.t >= JUMP_TIME) { g.air = null; g.y = 0; ev.push({ type: 'land' }); }
      else g.y = arc(g.air.t);
    } else {
      g.y = 0;
      g.stride = (g.stride + g.v * dt / 3.2) % 1;   // one gallop stride ≈ 3.2 m
    }
    // Fences: over a fence = the hoof point (± REACH) within its depth and beside it by less than its half width
    for (const f of g.fences) {
      if (f.state !== 'ahead') continue;
      const front = f.z - f.depth / 2 - REACH, back = f.z + f.depth / 2 + REACH;
      if (g.z < front) break;   // fences are sorted by z
      const beside = Math.abs(g.x - f.x) - f.w / 2;
      if (g.z <= back && beside < SIDE_GRACE) {
        f.over = true;
        if (g.y < f.h) f.low = true;
      }
      if (f.low && f.state === 'ahead') {
        // Knocked down (or landed in the water): one fault, the horse is slower for a moment
        f.state = f.kind === 'water' ? 'water' : 'knocked';
        g.faults++; g.lives--; g.streak = 0; g.stumble = STUMBLE;
        ev.push({ type: f.kind === 'water' ? 'water' : 'knock', fence: f });
        if (g.lives <= 0) { g.over = true; ev.push({ type: 'over' }); return ev; }
        continue;
      }
      if (g.z > back) {
        if (f.over) {
          f.state = 'clear';
          g.clears++; g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak);
          const points = 100 + 20 * Math.min(10, g.streak - 1);
          g.score += points;
          ev.push({ type: 'clear', fence: f, points });
        } else {
          // Ridden past without jumping it: a fault too
          f.state = 'missed';
          g.faults++; g.lives--; g.streak = 0;
          ev.push({ type: 'miss', fence: f });
          if (g.lives <= 0) { g.over = true; ev.push({ type: 'over' }); return ev; }
        }
      }
    }
    // Forget fences far behind, plan new ones ahead
    while (g.fences.length && g.fences[0].z < g.z - 60) g.fences.shift();
    plan(g);
    return ev;
  }

  // The next fence the horse has not passed yet (for hints, the agent and the tests)
  const nextFence = g => g.fences.find(f => f.state === 'ahead') || null;

  root.HorseEngine = { DT, TRACK_HALF, HORSE_HALF, STEER_SPEED, AIR_STEER, JUMP_TIME, JUMP_HEIGHT, REACH, SIDE_GRACE, BUFFER,
    STUMBLE, LIVES, TEMPO, KINDS, COMBO_GROUND, comboDistance, createGame, step, arc, speedFor, takeoffZ, nextFence, rng };
})(typeof self !== 'undefined' ? self : this);
