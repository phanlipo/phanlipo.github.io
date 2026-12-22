/* Glühwürmchen – rules without DOM, window.FireflyEngine. The page (app.js) and the tests use the same code.
   Architecture: firefly-cave/README.md

   World units: the cave is HEIGHT units high, x to the right (endless), y down; 10 units are one metre. Time in seconds. */
(function (root) {
  'use strict';
  const HEIGHT = 100, RADIUS = 3, DROP_REACH = 7.5;
  const GRAVITY = 150, BEAT = 50, MAX_FALL = 85;      // a wing beat sets the upward speed: BEAT²/2G ≈ 8 units high
  const DT = 1 / 120;                                 // fixed step, so the game is the same at every frame rate
  const NODE = 24;                                    // distance of the cave's corner points
  const EDGE = 4;                                     // rock left at the very top and bottom
  // speed/top: units per second at the start and at most; gap: free height beside a dripstone; bend: how far the
  // passage moves up or down per corner point; drain: share of the light lost per second
  const LEVELS = {
    calm: { speed: 25, top: 31, gap: 42, bend: 8, drain: 0.05 },
    normal: { speed: 31, top: 40, gap: 35, bend: 12, drain: 0.065 },
    wild: { speed: 38, top: 50, gap: 30, bend: 15, drain: 0.08 },
  };
  const DROP_LIGHT = 0.35, DROP_POINTS = 5, AHEAD = 420, BEHIND = 160;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function createGame({ rng = Math.random, level = 'normal' } = {}) {
    const g = {
      level, rng, x: 0, y: HEIGHT / 2, vy: 0, light: 1, drops: 0, flying: false, over: null, time: 0, acc: 0,
      nodes: [], spikes: [], dew: [], nextSpike: 110, nextDrop: 85, topNext: rng() < 0.5,
    };
    for (let x = -BEHIND; x <= 72; x += NODE) g.nodes.push({ x, c: HEIGHT / 2, h: 36 });
    extend(g);
    return g;
  }
  const speed = g => Math.min(LEVELS[g.level].top, LEVELS[g.level].speed + g.x / 400);
  const metres = g => Math.floor(g.x / 10);
  const score = g => metres(g) + g.drops * DROP_POINTS;

  /* ---------- Cave ---------- */
  // Passage without dripstones at x: [ceiling, floor]
  function passage(g, x) {
    const i = clamp(Math.floor((x - g.nodes[0].x) / NODE), 0, g.nodes.length - 2);
    const a = g.nodes[i], b = g.nodes[i + 1], k = clamp((x - a.x) / NODE, 0, 1);
    const c = a.c + (b.c - a.c) * k, h = a.h + (b.h - a.h) * k;
    return [c - h, c + h];
  }
  // Free space at x, dripstones included: [ceiling, floor]
  function opening(g, x) {
    let [top, bottom] = passage(g, x);
    for (const s of g.spikes) {
      const d = Math.abs(x - s.x);
      if (d >= s.w) continue;
      const y = s.base + (s.tip - s.base) * (1 - d / s.w);
      if (s.top) top = Math.max(top, y); else bottom = Math.min(bottom, y);
    }
    return [top, bottom];
  }
  // Builds the cave up to AHEAD units in front of the firefly and forgets what lies far behind
  function extend(g) {
    const L = LEVELS[g.level], end = g.x + AHEAD;
    while (g.nodes[g.nodes.length - 1].x < end + NODE) {
      const p = g.nodes[g.nodes.length - 1];
      const h = clamp(36 - (p.x / 1500) * 6 + (g.rng() - 0.5) * 6, 27, 38);
      const c = clamp(p.c + (g.rng() * 2 - 1) * L.bend, EDGE + h, HEIGHT - EDGE - h);
      g.nodes.push({ x: p.x + NODE, c, h });
    }
    while (g.nextSpike < end) {
      const x = g.nextSpike, [top, bottom] = passage(g, x), room = bottom - top;
      const len = Math.max(6, (room - L.gap) * (0.65 + 0.35 * g.rng()));
      const base = g.topNext ? top - 4 : bottom + 4;     // rooted a little inside the rock
      g.spikes.push({ x, w: 6 + g.rng() * 3, top: g.topNext, base, tip: g.topNext ? top + len : bottom - len });
      g.topNext = g.rng() < 0.7 ? !g.topNext : g.topNext;  // mostly alternating
      g.nextSpike += 52 + g.rng() * 26;
    }
    while (g.nextDrop < end - 80) {                       // dripstones around the drop are known by now
      const x = g.nextDrop, [top, bottom] = opening(g, x), m = 12;
      g.dew.push({ x, y: top + m + g.rng() * (bottom - top - 2 * m) });
      g.nextDrop += 80 + g.rng() * 40;
    }
    const old = g.x - BEHIND;
    while (g.nodes[1].x < old) g.nodes.shift();
    g.spikes = g.spikes.filter(s => s.x > old);
    g.dew = g.dew.filter(d => d.x > old);
  }
  function hits(g) {
    for (const k of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) {
      const dy = RADIUS * Math.sqrt(1 - k * k), [top, bottom] = opening(g, g.x + k * RADIUS);
      if (g.y - dy < top || g.y + dy > bottom) return true;
    }
    return false;
  }

  /* ---------- Flight ---------- */
  // A wing beat; the first one (also after a pause) ends the hovering
  function beat(g) {
    if (g.over) return false;
    g.flying = true;
    g.vy = -BEAT;
    return true;
  }
  function tick(g, ev) {
    g.time += DT;
    g.vy = Math.min(MAX_FALL, g.vy + GRAVITY * DT);
    g.y += g.vy * DT;
    g.x += speed(g) * DT;
    const before = g.light;
    g.light = Math.max(0, g.light - LEVELS[g.level].drain * DT);
    const i = g.dew.findIndex(d => Math.hypot(d.x - g.x, d.y - g.y) < DROP_REACH);
    if (i >= 0) {
      g.dew.splice(i, 1);
      g.drops++;
      g.light = Math.min(1, g.light + DROP_LIGHT);
      ev.push('drop');
    }
    if (before >= 0.25 && g.light < 0.25) ev.push('dim');
    if (hits(g)) g.over = 'crash';
    else if (g.light <= 0) g.over = 'dark';
    if (g.over) ev.push('over');
  }
  // Returns what happened: 'drop', 'dim' (light almost gone), 'over' (g.over: 'crash' or 'dark')
  function step(g, dt) {
    const ev = [];
    if (g.over || !g.flying) return ev;
    g.acc += dt;
    while (g.acc >= DT && !g.over) { g.acc -= DT; tick(g, ev); }
    extend(g);
    return ev;
  }

  root.FireflyEngine = { HEIGHT, RADIUS, GRAVITY, BEAT, DT, NODE, LEVELS, DROP_LIGHT, DROP_POINTS, AHEAD, createGame, speed, metres, score, passage, opening, beat, step };
})(typeof self !== 'undefined' ? self : globalThis);
