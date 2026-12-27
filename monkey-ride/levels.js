/* Affentour – levels: parts ("chunks") per ride and the levels put together from them. See README.md.
   A part begins and ends with two free tiles at the height of its ride, so any part fits behind any other.
   Coordinates inside a part: x from its left edge, y = 0 is the ground surface, up is positive. */
(function (root) {
  'use strict';
  const E = root.MonkeyEngine, { LOW, HIGH, SOLID, PLANK, CRATE, THORN, RAIL } = E;

  class Builder {
    constructor(w, mode, k) { this.w = w; this.mode = mode; this.k = k; this.top = Array(w).fill({ run: 0, boar: 0, fish: -9 }[mode] ?? null); this.cells = []; this.items = []; this.foes = []; }
    ground(x, n, h) { for (let i = 0; i < n; i++) this.top[x + i] = h; return this; }
    pit(x, n) { return this.ground(x, n, null); }
    fill(kind, x, y, n = 1, m = 1) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) this.cells.push([x + i, y + j, kind]); return this; }
    block(x, y, n, m) { return this.fill(SOLID, x, y, n, m); }
    plank(x, n, y) { return this.fill(PLANK, x, y - 1, n); }      // y = height of the surface
    rail(x, n, y = 0) { return this.fill(RAIL, x, y - 1, n); }
    crate(x, y = 0, m = 1) { return this.fill(CRATE, x, y, 1, m); }
    thorn(x, n = 1, y = 0) { return this.fill(THORN, x, y, n); }
    row(x, n, y = 0.6) { for (let i = 0; i < n; i++) this.items.push({ kind: 'banana', x: x + i + 0.5, y }); return this; }
    arc(x, n, y, up) { for (let i = 0; i < n; i++) this.items.push({ kind: 'banana', x: x + i + 0.5, y: y + Math.sin((i + 0.5) / n * Math.PI) * up }); return this; }
    gold(x, y) { this.items.push({ kind: 'gold', x, y }); return this; }
    spring(x, y = 0) { this.items.push({ kind: 'spring', x: x + 0.5, y: y + 0.3 }); return this; }
    foe(type, x, y, range = 0, axis = 'x', speed = 1.6) { this.foes.push({ type, x, y, range, axis, speed: speed * this.k, phase: x }); return this; }
  }
  // [width, build]; k = 1 … 1.5 makes foes faster in later levels
  const PARTS = {
    run: {
      start: [12, b => b.row(5, 4)],
      meadow: [14, b => b.row(4, 6).foe('snail', 8.5, 0.42, 2.5)],
      gap: [14, b => b.pit(5, 3).arc(4, 5, 0.8, 2)],
      steps: [17, b => b.ground(4, 3, 1).ground(7, 4, 2).ground(11, 3, 1).row(7, 4, 2.6).foe('snail', 9, 2.42, 1.5)],
      planks: [18, b => b.pit(4, 10).plank(5, 3, 0).plank(9, 3, 1).row(5, 3, 0.6).row(9, 3, 1.6).gold(10.5, 4.4)],
      thorns: [16, b => b.thorn(4, 2).thorn(9, 2).arc(3, 4, 0.8, 2).arc(8, 4, 0.8, 2)],
      loft: [16, b => b.spring(4).plank(7, 5, 5).row(7, 4, 5.6).gold(11.4, 5.7).foe('snail', 9, 0.42, 2)],
      wall: [16, b => b.spring(5).ground(8, 3, 4).row(8, 3, 4.6).arc(4, 3, 2.5, 2)],
      islands: [20, b => b.pit(4, 3).pit(9, 3).pit(14, 3).foe('snail', 8, 0.42, 0.5).arc(4, 3, 1.6, 1).arc(14, 3, 1.6, 1)],
      hedge: [18, b => b.thorn(5, 8).plank(4, 3, 1).plank(8, 3, 2).plank(12, 2, 1).row(8, 3, 2.6)],
      bees: [16, b => b.foe('bee', 6.5, 2, 1.2, 'y', 2).foe('bee', 10.5, 2, 1.2, 'y', 2).row(4, 8)],
      crates: [15, b => b.crate(5).crate(6, 0, 2).crate(7).row(9, 3).gold(6.5, 4.2)],
      hogs: [16, b => b.foe('hog', 6, 0.42, 1).foe('hog', 11, 0.42, 1).arc(4, 4, 1.2, 1.8).arc(9, 4, 1.2, 1.8)],
      tower: [18, b => b.plank(4, 3, 2).plank(8, 3, 4).plank(4, 3, 6).gold(5.5, 6.8).thorn(9, 2).row(8, 3, 4.6)],
      ridge: [20, b => b.ground(4, 2, 2).pit(6, 3).ground(9, 3, 3).pit(12, 3).ground(15, 2, 1).foe('bee', 10.5, 5.6, 1, 'x', 2).arc(6, 3, 3.6, 1).arc(12, 3, 3.8, 0.8)],
      goal: [16, b => b.row(4, 5)]
    },
    boar: {
      charge: [18, b => b.crate(5, 0, 3).crate(9, 0, 3).crate(13, 0, 3).row(6, 2).row(10, 2)],
      stampede: [18, b => { for (const x of [5, 7, 9, 11, 13]) b.foe('snail', x + 0.5, 0.42, 0.6); b.row(4, 11, 1.8); }],
      leap: [18, b => b.pit(5, 4).pit(12, 3).arc(5, 4, 1, 2.2).arc(12, 3, 1, 2)],
      vault: [18, b => b.spring(4).crate(8, 0, 4).crate(9, 0, 4).gold(9, 6.4).row(11, 4)],
      thicket: [18, b => b.thorn(5, 2).crate(9, 0, 2).thorn(12, 2).foe('snail', 10.5, 0.42, 0.5).arc(4, 4, 0.8, 2).arc(11, 4, 0.8, 2)]
    },
    fish: {
      swim: [14, b => b.arc(3, 9, -6, 3)],
      reef: [16, b => b.ground(5, 2, -5).block(10, -5, 2, 5).row(4, 4, -3.5).row(9, 4, -6.5)],
      jellies: [16, b => b.foe('jelly', 5.5, -4.5, 2.2, 'y', 1.5).foe('jelly', 10.5, -4.5, 2.2, 'y', 1.5).row(4, 9, -4.5)],
      tunnel: [20, b => b.ground(4, 12, -7).block(4, -3, 12, 3).row(4, 12, -5).foe('urchin', 10, -6.6).gold(15.4, -6.3)],
      urchins: [16, b => b.foe('urchin', 5, -6.8).foe('urchin', 8, -2.8).foe('urchin', 11, -6.2).arc(3, 5, -5, 1).arc(9, 5, -4, 1)],
      pocket: [17, b => b.ground(4, 3, -5).ground(10, 3, -5).row(7, 3, -6.5).gold(8.5, -8.2).foe('jelly', 8.5, -3, 1, 'x', 1.4)],
      zigzag: [20, b => b.block(4, -9, 2, 6).block(9, -5, 2, 5).block(14, -9, 2, 6).row(4, 2, -1.8).row(9, 2, -7).row(14, 2, -1.8)],
      shore: [12, b => b.ground(3, 2, -7).ground(5, 2, -5).ground(7, 2, -3).ground(9, 3, -1).row(3, 7, -0.8)]
    },
    cart: {
      roll: [14, b => b.rail(0, 14).row(4, 7)],
      hop: [16, b => b.rail(0, 6).rail(9, 7).arc(5, 5, 1, 2)],
      rocks: [19, b => b.rail(0, 19).foe('rock', 6, 0.4).foe('rock', 13, 0.4).arc(4, 4, 1.2, 1.6).arc(11, 4, 1.2, 1.6)],
      dip: [21, b => b.rail(0, 6).rail(8, 6, -2).rail(16, 5).row(8, 5, -1.4).arc(13, 4, 0.4, 1.4)],
      climb: [24, b => b.rail(0, 5).rail(7, 4, 1).rail(13, 4, 2).rail(19, 5).row(7, 4, 1.6).row(13, 4, 2.6)],
      bats: [18, b => b.rail(0, 18).foe('bat', 6.5, 0.7, 0.4, 'x', 2).foe('bat', 13, 3.1, 0.6, 'y', 2).row(9, 7)],
      doubles: [24, b => b.rail(0, 5).rail(8, 4).rail(15, 9).arc(5, 3, 1.6, 1).arc(12, 3, 1.6, 1)],
      treasure: [18, b => b.rail(0, 18).gold(8.5, 3.6).foe('rock', 8.5, 0.4).row(12, 4)],
      broken: [26, b => b.rail(0, 5).rail(8, 3).rail(13, 3, 1).rail(18, 8).foe('rock', 22, 0.4).arc(5, 3, 1.6, 1).arc(16, 2, 2, 1)]
    },
    bird: {
      drift: [16, b => b.arc(3, 10, 2, 3)],
      swarm: [18, b => b.foe('bee', 6, 3, 2.5, 'y', 1.4).foe('bee', 12, 5, 2.5, 'y', 1.4).row(5, 9, 4)],
      gate: [18, b => b.block(7, LOW, 2, 13).block(7, 6, 2, 8).row(5, 7, 3.4)],
      gates: [22, b => b.block(5, LOW, 2, 11).block(5, 4, 2, 10).block(14, LOW, 2, 15).block(14, 8, 2, 6).row(4, 4, 1.4).row(13, 4, 5.4)],
      nest: [18, b => b.block(7, -3, 4, 3).thorn(7, 1).gold(9.5, 0.7).foe('bee', 9, 3.4, 2, 'x', 1.5).row(4, 3, 3)],
      roost: [18, b => b.block(6, -1, 6, 1).row(6, 6, 0.6).foe('bat', 14, 3, 2, 'y', 1.6)],
      storm: [22, b => b.foe('bee', 5, 2, 2, 'y', 1.8).foe('bat', 9, 5, 2, 'y', 1.8).foe('bee', 13, 2, 2, 'y', 1.8).foe('bat', 17, 5, 2, 'y', 1.8).arc(4, 14, 3, 1.5)]
    },
    rocket: {
      launch: [18, b => b.arc(3, 12, 1.5, 3.5)],
      belt: [22, b => b.foe('meteor', 6, 0.5).foe('meteor', 11, 6).foe('meteor', 16, 0.5).arc(3, 6, 2.5, 1.2).row(9, 4, 3).arc(13, 6, 2.5, 1.2)],
      slalom: [24, b => b.foe('meteor', 5, 1).foe('meteor', 5, -1).foe('meteor', 12, 5).foe('meteor', 12, 7).foe('meteor', 19, 1).foe('meteor', 19, -1).arc(3, 5, 4, 0.6).row(10, 4, 1.8).arc(17, 5, 4, 0.6)],
      mines: [22, b => b.foe('mine', 7, 3, 2.5, 'y', 1.3).foe('mine', 14, 3, 2.5, 'y', 1.3).row(4, 14, 3)],
      nugget: [20, b => b.foe('meteor', 9, 3).gold(9, 6.2).foe('meteor', 9, 8.8).row(3, 4, 4.5)],
      shower: [26, b => b.foe('meteor', 6, 4, 1.8, 'y', 1).foe('meteor', 13, 1, 1.8, 'y', 1).foe('meteor', 20, 5, 1.8, 'y', 1).arc(4, 18, 2, 2)]
    }
  };

  // Levels: a scenery and sections [ride, parts …]; three golden bananas in each
  const PLAN = [
    { theme: 'jungle', k: 1, s: [['run', 'start', 'meadow', 'gap', 'crates', 'steps'], ['boar', 'charge', 'stampede'], ['run', 'planks', 'loft', 'goal']] },
    { theme: 'coast', k: 1, s: [['run', 'start', 'gap', 'loft'], ['fish', 'swim', 'reef', 'jellies', 'pocket', 'shore'], ['run', 'thorns', 'crates', 'goal']] },
    { theme: 'mine', k: 1, s: [['run', 'start', 'steps', 'planks'], ['cart', 'roll', 'hop', 'rocks', 'treasure', 'dip', 'roll'], ['run', 'wall', 'loft', 'goal']] },
    { theme: 'jungle', k: 1.1, s: [['run', 'start', 'islands', 'crates'], ['bird', 'drift', 'swarm', 'nest', 'gate'], ['run', 'bees', 'tower', 'goal']] },
    { theme: 'night', k: 1.1, s: [['run', 'start', 'hedge', 'planks'], ['rocket', 'launch', 'belt', 'nugget', 'mines'], ['run', 'thorns', 'tower', 'goal']] },
    { theme: 'coast', k: 1.15, s: [['run', 'start', 'bees', 'gap'], ['fish', 'swim', 'urchins', 'tunnel', 'zigzag', 'shore'], ['boar', 'leap', 'vault', 'charge'], ['run', 'islands', 'crates', 'goal']] },
    { theme: 'mine', k: 1.2, s: [['run', 'start', 'hogs', 'tower'], ['cart', 'roll', 'climb', 'bats', 'treasure', 'doubles'], ['boar', 'thicket', 'vault'], ['run', 'ridge', 'goal']] },
    { theme: 'jungle', k: 1.2, s: [['run', 'start', 'ridge', 'loft'], ['bird', 'drift', 'gates', 'roost', 'nest', 'storm'], ['run', 'hedge', 'planks', 'goal']] },
    { theme: 'coast', k: 1.3, s: [['run', 'start', 'wall', 'crates'], ['fish', 'reef', 'jellies', 'zigzag', 'pocket', 'shore'], ['bird', 'swarm', 'gate', 'nest'], ['run', 'hogs', 'islands', 'goal']] },
    { theme: 'mine', k: 1.3, s: [['run', 'start', 'tower', 'hogs'], ['cart', 'hop', 'broken', 'treasure', 'bats', 'climb', 'dip'], ['rocket', 'launch', 'slalom', 'nugget'], ['run', 'ridge', 'goal']] },
    { theme: 'night', k: 1.4, s: [['run', 'start', 'islands', 'planks'], ['boar', 'thicket', 'leap', 'vault', 'stampede'], ['rocket', 'launch', 'shower', 'nugget', 'slalom', 'mines'], ['run', 'hedge', 'goal']] },
    { theme: 'night', k: 1.5, s: [['run', 'start', 'ridge', 'hogs'], ['fish', 'urchins', 'tunnel', 'shore'], ['cart', 'broken', 'doubles', 'treasure'], ['bird', 'gates', 'storm', 'nest'], ['rocket', 'launch', 'shower', 'slalom'], ['run', 'islands', 'goal']] }
  ];

  function build(plan) {
    const parts = [], sections = [], chunks = [];
    let x = 0;
    for (const [mode, ...names] of plan.s) {
      const x0 = x;
      for (const n of names) {
        const [w, make] = PARTS[mode][n], b = new Builder(w, mode, plan.k);
        make(b); parts.push({ x, b, name: n }); chunks.push(x); x += w;
      }
      sections.push({ mode, x0, x1: x });
    }
    const w = x, L = { theme: plan.theme, w, sections, chunks, parts: parts.map(p => ({ x: p.x, name: p.name })), tiles: new Uint8Array(w * (HIGH - LOW)), top: Array(w).fill(null), items: [], foes: [], goal: w - 5 };
    const put = (cx, cy, k) => { if (cx >= 0 && cx < w && cy >= LOW && cy < HIGH) L.tiles[(cy - LOW) * w + cx] = k; };
    let id = 0;
    for (const { x: ox, b } of parts) {
      b.top.forEach((h, i) => { L.top[ox + i] = h; if (h !== null) for (let y = LOW; y < h; y++) put(ox + i, y, SOLID); });
      for (const [cx, cy, k] of b.cells) put(ox + cx, cy, k);
      for (const it of b.items) L.items.push({ ...it, x: it.x + ox, id: id++ });
      for (const f of b.foes) L.foes.push({ ...f, x: f.x + ox, phase: f.phase + ox, id: id++ });
    }
    L.items.sort((a, c) => a.x - c.x); L.foes.sort((a, c) => a.x - c.x);
    L.golds = L.items.filter(i => i.kind === 'gold').map(i => i.id);
    return L;
  }
  const cache = [];
  root.MonkeyLevels = { count: PLAN.length, get: i => cache[i] || (cache[i] = build(PLAN[i])), rides: i => [...new Set(PLAN[i].s.map(s => s[0]).filter(m => m !== 'run'))], PARTS };
})(typeof self !== 'undefined' ? self : globalThis);
