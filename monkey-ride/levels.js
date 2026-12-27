/* Affentour – levels: parts ("chunks") per ride and the levels put together from them. See README.md.
   A part begins and ends with two free tiles at the height of its ride, so any part fits behind any other.
   Coordinates inside a part: x from its left edge, y = 0 is the ground surface, up is positive. */
(function (root) {
  'use strict';
  const E = root.MonkeyEngine, { LOW, HIGH, SOLID, PLANK, CRATE, THORN, RAIL } = E;

  class Builder {
    constructor(w, mode, k) { this.w = w; this.mode = mode; this.k = k; this.top = Array(w).fill({ run: 0, boar: 0, fish: -9, swim: -9 }[mode] ?? null); this.cells = []; this.items = []; this.foes = []; }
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
    // Way into a bonus room; need: ride or partner without which it stays shut
    door(x, y, need = null) { this.items.push({ kind: 'door', x, y, need }); return this; }
    // dirs: directions the barrel turns through, 0 = right, 1 = up right, 2 = up … 7 = down right
    barrel(x, y, ...dirs) { this.items.push({ kind: 'barrel', x, y, dirs }); return this; }
    medal(x, y) { return this.gold(x, y); }
    arena(type) { this.boss = { type, x0: 1, x1: this.w - 1 }; return this; }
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
      // Bonus rooms: below the ground, above the treetops, behind a rock (boar, armadillo), too high (frog), too far (squirrel)
      cellar: [16, b => b.ground(4, 8, -4).plank(6, 6, 0).plank(6, 2, -2).row(7, 4).door(11, -3.4)],
      attic: [18, b => b.spring(4).plank(7, 4, 5).plank(12, 4, 7).row(7, 4, 5.6).door(14.5, 7.6)],
      burrow: [14, b => b.row(4, 3).door(8.5, 0.6, 'boar')],
      den: [14, b => b.row(4, 3).door(8.5, 0.6, 'armadillo')],
      perch: [15, b => b.plank(6, 4, 4).row(5, 5).door(8.5, 4.6, 'frog')],
      cliff: [23, b => b.spring(3).plank(6, 3, 5).plank(16, 4, 5).row(6, 3, 5.6).arc(10, 5, 6, 1).door(18.5, 5.6, 'squirrel')],
      // Barrels: two ways over one pit, a zigzag past bees, a maze with a high, a middle and a low way (door)
      cannon: [28, b => b.pit(5, 14).barrel(5.5, 1.6, 0, 1).barrel(11.5, 1.6, 0, 2).barrel(11.5, 7.6, 6, 7).row(7, 3, 1.6).arc(12, 6, 6.5, 0).foe('bee', 15.5, 1.6, 1.8, 'y', 1.8)],
      zigzag: [34, b => b.pit(5, 22).barrel(5.5, 1.6, 0, 1).barrel(11.5, 7.6, 5, 7, 0).barrel(17.5, 1.6, 1, 3).barrel(23.5, 7.6, 7, 5).foe('bee', 14.5, 4.6, 2, 'y', 1.5).foe('bee', 20.5, 4.6, 2, 'x', 1.5).row(13, 3, 7.6)],
      maze: [40, b => b.pit(5, 28).barrel(6, 1.6, 0, 1, 7).barrel(12, 1.6, 0, 2, 6).barrel(12, 7.6, 0, 6).barrel(12, -4.4, 0, 2).barrel(18, 1.6, 0, 2, 4).barrel(18, 7.6, 0, 7).barrel(18, -4.4, 0, 2)
        .barrel(24, 7.6, 7, 4).barrel(24, 1.6, 0).plank(23, 3, -5).door(24, -4.4).barrel(27, -4.4, 1).row(14, 3, 7.6).row(20, 3, 7.6).row(14, 3, -4.4).row(8, 2, 1.6).foe('bee', 15, 1.6, 2, 'y', 1.6).foe('bat', 21, 7.6, 2, 'y', 1.8).foe('bee', 21, -4.4, 1.8, 'y', 1.4)],
      king: [24, b => b.arena('king')],
      queen: [24, b => b.arena('queen')],
      mole: [24, b => b.arena('mole')],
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
      grotto: [18, b => b.ground(4, 3, -5).ground(11, 3, -5).block(7, -6, 2, 1).row(9, 2, -5).door(8, -8.4, 'fish')],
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
      eyrie: [18, b => b.block(8, 7, 4, 1).row(4, 3, 5).row(8, 2, 8.6).door(10.8, 8.6, 'bird')],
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

  /* Bonus rooms: [task, ride, seconds, width, build]. Tasks: collect all bananas, stomp all foes, reach the medal,
     smash all crates, last until the time is up. A hit or the end of the time ends the room, without costing a heart. */
  const ROOMS = {
    pantry: ['collect', 'run', 16, 18, b => b.plank(4, 3, 2).plank(9, 3, 4).plank(13, 3, 2).row(4, 3, 2.6).row(9, 3, 4.6).row(13, 3, 2.6).row(6, 5)],
    snails: ['stomp', 'run', 18, 18, b => b.foe('snail', 5.5, 0.42, 1).foe('snail', 9, 0.42, 1).foe('snail', 14, 0.42, 1).plank(10, 4, 2).foe('snail', 12, 2.42, 1).foe('bee', 7, 2, 0.8, 'y', 2)],
    tower: ['medal', 'run', 16, 16, b => b.plank(5, 3, 2).plank(9, 3, 4).plank(5, 3, 6).plank(9, 3, 8).medal(10.5, 9)],
    rocks: ['last', 'run', 12, 16, b => b.foe('meteor', 4.5, 5, 4.6, 'y', 1.4).foe('meteor', 8.5, 5, 4.6, 'y', 1.8).foe('meteor', 12.5, 5, 4.6, 'y', 1.4)],
    boards: ['crates', 'boar', 12, 22, b => b.crate(5, 0, 2).crate(8, 0, 3).plank(10, 5, 2).crate(12, 2, 2).crate(12).crate(17, 0, 3).crate(19, 0, 2)],
    pearls: ['collect', 'fish', 24, 20, b => b.ground(6, 2, -6).ground(12, 2, -6).row(3, 3, -6).row(6, 2, -4.5).row(9, 2, -7).row(12, 2, -4.5).row(15, 3, -6)],
    keg: ['medal', 'run', 20, 21, b => b.barrel(4.5, 1.6, 0, 2).barrel(10.5, 1.6, 4, 2).barrel(4.5, 7.6, 0, 6).barrel(10.5, 7.6, 0, 4, 6).foe('bee', 7.5, 7.6, 2, 'y', 1.6).row(6, 3, 1.6).medal(16.5, 7.6)],
    clouds: ['collect', 'bird', 18, 22, b => b.ground(0, 22, -2).block(8, 3, 3, 1).foe('bee', 14, 4, 1.5, 'y', 1.6).row(4, 3, 3).row(8, 3, 4.8).row(11, 3, 0.5).row(16, 3, 6)],
    wreck: ['medal', 'fish', 14, 20, b => b.block(5, -9, 2, 6).block(10, -5, 2, 7).foe('jelly', 14, -4, 2, 'y', 1.6).medal(17.4, -7.5)]
  };

  // Levels: a scenery, the partner waiting at the start, rooms behind the doors from left to right, and sections
  // [ride, parts …]; three golden bananas and two doors in each. 'swim' is water without a fish.
  const PLAN = [
    { theme: 'jungle', k: 1, rooms: ['pantry', 'boards'], s: [['run', 'start', 'meadow', 'gap', 'cellar', 'crates', 'steps'], ['boar', 'charge', 'stampede'], ['run', 'planks', 'burrow', 'loft', 'goal']] },
    { theme: 'coast', k: 1, partner: 'frog', rooms: ['tower', 'pearls'], s: [['run', 'start', 'gap', 'perch', 'loft'], ['fish', 'swim', 'reef', 'jellies', 'grotto', 'pocket', 'shore'], ['run', 'thorns', 'crates', 'goal']] },
    { theme: 'mine', k: 1, partner: 'armadillo', rooms: ['snails', 'rocks'], s: [['run', 'start', 'steps', 'den', 'planks'], ['cart', 'roll', 'hop', 'rocks', 'treasure', 'dip', 'roll'], ['run', 'wall', 'attic', 'cannon', 'loft', 'goal']] },
    { theme: 'jungle', k: 1.1, partner: 'squirrel', rooms: ['tower', 'clouds'], s: [['run', 'start', 'islands', 'cliff'], ['swim', 'swim', 'shore'], ['run', 'crates'], ['bird', 'drift', 'swarm', 'eyrie', 'nest', 'gate'], ['run', 'bees', 'cannon', 'tower', 'goal']] },
    { theme: 'night', k: 1.1, partner: 'frog', rooms: ['snails', 'pantry'], s: [['run', 'start', 'hedge', 'perch', 'planks'], ['rocket', 'launch', 'belt', 'nugget', 'mines'], ['run', 'thorns', 'maze', 'tower', 'goal']] },
    { theme: 'coast', k: 1.15, partner: 'armadillo', rooms: ['wreck', 'boards'], s: [['run', 'start', 'bees', 'gap'], ['fish', 'swim', 'urchins', 'grotto', 'tunnel', 'zigzag', 'shore'], ['boar', 'leap', 'vault', 'charge'], ['run', 'islands', 'burrow', 'crates', 'goal']] },
    { theme: 'mine', k: 1.2, partner: 'squirrel', rooms: ['rocks', 'boards'], s: [['run', 'start', 'hogs', 'cliff', 'tower'], ['cart', 'roll', 'climb', 'bats', 'treasure', 'doubles'], ['boar', 'thicket', 'vault'], ['run', 'zigzag', 'ridge', 'burrow', 'goal']] },
    { theme: 'jungle', k: 1.2, partner: 'frog', rooms: ['keg', 'clouds'], s: [['run', 'start', 'ridge', 'perch'], ['swim', 'swim', 'jellies', 'shore'], ['run', 'cannon', 'loft'], ['bird', 'drift', 'gates', 'eyrie', 'roost', 'nest', 'storm'], ['run', 'hedge', 'planks', 'goal']] },
    { theme: 'coast', k: 1.3, partner: 'armadillo', rooms: ['tower', 'pearls'], s: [['run', 'start', 'wall', 'den', 'crates'], ['fish', 'reef', 'jellies', 'grotto', 'zigzag', 'pocket', 'shore'], ['bird', 'swarm', 'gate', 'nest'], ['run', 'hogs', 'zigzag', 'islands', 'goal']] },
    { theme: 'mine', k: 1.3, partner: 'squirrel', rooms: ['pantry', 'keg'], s: [['run', 'start', 'tower', 'cliff', 'hogs'], ['cart', 'hop', 'broken', 'treasure', 'bats', 'climb', 'dip'], ['rocket', 'launch', 'slalom', 'nugget'], ['run', 'ridge', 'maze', 'goal']] },
    { theme: 'night', k: 1.4, partner: 'frog', rooms: ['rocks', 'tower'], s: [['run', 'start', 'islands', 'perch', 'planks'], ['boar', 'thicket', 'leap', 'vault', 'stampede'], ['rocket', 'launch', 'shower', 'nugget', 'slalom', 'mines'], ['run', 'hedge', 'maze', 'goal']] },
    { theme: 'night', k: 1.5, partner: 'armadillo', rooms: ['snails', 'wreck'], s: [['run', 'start', 'ridge', 'den', 'hogs'], ['fish', 'urchins', 'grotto', 'tunnel', 'shore'], ['cart', 'broken', 'doubles', 'treasure'], ['bird', 'gates', 'storm', 'nest'], ['rocket', 'launch', 'shower', 'slalom'], ['run', 'zigzag', 'islands', 'goal']] },
    // Bosses after level 4, 8 and 12; behind the levels, so the numbers in saved games stay the same
    { theme: 'jungle', k: 1, partner: 'frog', s: [['run', 'start', 'meadow', 'king', 'goal']] },
    { theme: 'coast', k: 1.2, partner: 'squirrel', s: [['run', 'start', 'bees', 'queen', 'goal']] },
    { theme: 'night', k: 1.4, partner: 'armadillo', s: [['run', 'start', 'hogs', 'mole', 'goal']] }
  ];
  const COUNT = 12, ORDER = [0, 1, 2, 3, 12, 4, 5, 6, 7, 13, 8, 9, 10, 11, 14];

  function room(name, k) {
    const [task, mode, seconds, w, make] = ROOMS[name], b = new Builder(w, mode, k);
    make(b);
    b.block(0, b.top[0] ?? LOW, 1, HIGH - (b.top[0] ?? LOW)).block(w - 1, b.top[w - 1] ?? LOW, 1, HIGH - (b.top[w - 1] ?? LOW));   // walls
    const L = assemble([{ x: 0, b, name }], [{ mode, x0: 0, x1: w }], [0], w, { theme: 'bonus', task, seconds, name, goal: Infinity });
    L.crates = L.tiles.reduce((n, t) => n + (t === CRATE), 0);
    return L;
  }
  function build(plan) {
    const parts = [], sections = [], chunks = [];
    let x = 0;
    for (const [mode, ...names] of plan.s) {
      const x0 = x;
      for (const n of names) {
        const [w, make] = PARTS[mode === 'swim' ? 'fish' : mode][n], b = new Builder(w, mode, plan.k);
        make(b); parts.push({ x, b, name: n }); chunks.push(x); x += w;
      }
      sections.push({ mode, x0, x1: x });
    }
    const L = assemble(parts, sections, chunks, x, { theme: plan.theme, goal: x - 5 });
    // The letters take the place of the highest banana in four parts spread over the level
    const spots = plan.s.length > 1 ? parts.filter(p => !['start', 'goal'].includes(p.name) && p.b.items.some(i => i.kind === 'banana')) : [];
    if (spots.length) for (let n = 0; n < E.WORD; n++) {
      const p = spots[Math.floor((n + 0.5) * spots.length / E.WORD)], own = L.items.filter(i => i.kind === 'banana' && i.x >= p.x && i.x < p.x + p.b.w);
      const at = own.reduce((a, i) => i.y > a.y + 0.01 ? i : a); at.kind = 'letter'; at.n = n;
    }
    if (plan.partner) L.items.push({ kind: 'partner', who: plan.partner, x: 10.5, y: 0.5, id: 'partner' });
    L.items.sort((a, c) => a.x - c.x);
    L.items.filter(i => i.kind === 'door').forEach((d, n) => { d.n = n; });
    L.rooms = (plan.rooms || []).map(n => room(n, plan.k));
    return L;
  }
  function assemble(parts, sections, chunks, w, more) {
    const L = { w, sections, chunks, parts: parts.map(p => ({ x: p.x, name: p.name })), tiles: new Uint8Array(w * (HIGH - LOW)), top: Array(w).fill(null), items: [], foes: [], ...more };
    const put = (cx, cy, k) => { if (cx >= 0 && cx < w && cy >= LOW && cy < HIGH) L.tiles[(cy - LOW) * w + cx] = k; };
    let id = 0;
    for (const { x: ox, b } of parts) {
      b.top.forEach((h, i) => { L.top[ox + i] = h; if (h !== null) for (let y = LOW; y < h; y++) put(ox + i, y, SOLID); });
      for (const [cx, cy, k] of b.cells) put(ox + cx, cy, k);
      if (b.boss) L.boss = { type: b.boss.type, x0: ox + b.boss.x0, x1: ox + b.boss.x1 };
      for (const it of b.items) L.items.push({ ...it, x: it.x + ox, id: id++ });
      for (const f of b.foes) L.foes.push({ ...f, x: f.x + ox, phase: f.phase + ox, id: id++ });
    }
    L.items.sort((a, c) => a.x - c.x); L.foes.sort((a, c) => a.x - c.x);
    L.golds = L.items.filter(i => i.kind === 'gold').map(i => i.id);
    return L;
  }
  const cache = [];
  root.MonkeyLevels = { count: COUNT, total: PLAN.length, order: ORDER, isBoss: i => i >= COUNT, get: i => cache[i] || (cache[i] = build(PLAN[i])), rides: i => [...new Set(PLAN[i].s.map(s => s[0]).filter(m => m !== 'run' && m !== 'swim'))], PARTS, ROOMS };
})(typeof self !== 'undefined' ? self : globalThis);
