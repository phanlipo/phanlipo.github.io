/* Wichtel-Wumms – rules without DOM, window.GnomeEngine: maze, movement, bombs, items, monsters, computer players.
   The page (app.js) and the tests use the same code. Architecture: gnome-boom/README.md

   Units: one cell = 1, cell centres at whole numbers, y down; time in seconds. The outside of the grid is solid,
   pillars stand where column and row are odd. A walker always has at least one whole-numbered coordinate, i.e. it
   is on a lane. The page calls step() with the fixed time step DT. */
(function (root) {
  'use strict';
  const DT = 1 / 60;
  const EMPTY = 0, WALL = 1, CRATE = 2, BURN = 3;       // BURN: crate on fire, still solid until the flame is out
  const FUSE = 2.4, FLAME = 0.5, SLIDE = 7;             // seconds until the bang, seconds of fire, speed of a kicked bomb
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];      // 0 up, 1 right, 2 down, 3 left
  const ITEMS = ['bomb', 'flame', 'speed', 'kick', 'shield'];
  const ITEM_BAG = ['bomb', 'bomb', 'bomb', 'flame', 'flame', 'flame', 'speed', 'speed', 'kick', 'shield'];
  const MAX_BOMBS = 6, MAX_RANGE = 7, BASE_SPEED = 3.4, SPEED_STEP = 0.45, MAX_SPEED = 5.65;
  const TOUCH = 0.62;                                   // a monster this close catches you
  const SHRINK_AT = 90, SHRINK_EVERY = 0.4;             // duel: from then on walls fall from the outside inwards
  const MAX_LIVES = 5;
  const MONSTERS = {
    slug: { speed: 1.3, points: 100 },
    ghost: { speed: 1.5, points: 200, crates: true },   // floats through crates
    hunter: { speed: 2.1, points: 300, sight: 7 },      // follows a gnome it can reach within 7 steps
  };
  // Computer players: pace, pause before each decision, chance of a careless step, chance to use a good spot for a bomb
  const LEVELS = {
    easy: { pace: 0.8, wait: 0.3, slip: 0.12, eager: 0.35, margin: 0.05, hunt: 0.3 },
    medium: { pace: 0.92, wait: 0.12, slip: 0.02, eager: 0.7, margin: 0.2, hunt: 1 },
    hard: { pace: 1, wait: 0, slip: 0, eager: 1, margin: 0.3, hunt: 2.5 },
  };

  const idx = (g, x, y) => y * g.w + x;
  const inside = (g, x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h;
  const cellOf = (g, a) => idx(g, Math.round(a.x), Math.round(a.y));
  const speedOf = a => Math.min(MAX_SPEED, BASE_SPEED + a.speed * SPEED_STEP);
  const bombAt = (g, i) => g.bombs.find(b => cellOf(g, b) === i);
  const pick = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  function shuffle(rng, list) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  function near(g, i) {
    const x = i % g.w, y = (i - x) / g.w, out = [];
    DIRS.forEach(([dx, dy], d) => { if (inside(g, x + dx, y + dy)) out.push({ d, i: idx(g, x + dx, y + dy) }); });
    return out;
  }

  /* ---------- New games ---------- */
  function blank(w, h, rng) {
    const cells = new Uint8Array(w * h);
    for (let y = 1; y < h; y += 2) for (let x = 1; x < w; x += 2) cells[y * w + x] = WALL;
    return { w, h, rng, cells, flames: new Float32Array(w * h), hidden: {}, items: {}, bombs: [], actors: [], monsters: [],
      exit: -1, exitSeen: false, time: 0, over: false, ending: 0, winner: null, score: 0, lives: 0, level: 0, shrink: [], fallen: 0 };
  }
  function gnome(x, y, id, bot, powers) {
    return Object.assign({ id, bot, x, y, face: 2, moving: false, alive: true, dead: 0, placed: 0, safe: 0, wait: 0, goal: -1,
      bombs: 1, range: 2, speed: 0, kick: false, shield: false }, powers);
  }
  const corners = g => [[0, 0], [g.w - 1, g.h - 1], [g.w - 1, 0], [0, g.h - 1]];
  const freeCells = g => [...g.cells.keys()].filter(i => g.cells[i] === EMPTY);

  /** Duel: players = [{ bot: null | 'easy' | 'medium' | 'hard' }, …], 2 to 4, one per corner */
  function createDuel({ w = 11, h = 13, players, rng = Math.random }) {
    const g = blank(w, h, rng), all = corners(g);
    g.mode = 'duel';
    players.forEach((p, i) => g.actors.push(gnome(all[i][0], all[i][1], i, p.bot || null)));
    const keep = new Set(all.flatMap(([x, y]) => [idx(g, x, y), ...near(g, idx(g, x, y)).map(n => n.i)]));
    const crates = freeCells(g).filter(i => !keep.has(i) && rng() < 0.68);
    for (const i of crates) { g.cells[i] = CRATE; if (rng() < 0.4) g.hidden[i] = pick(rng, ITEM_BAG); }
    // Spiral from the top left corner inwards: the order in which walls fall
    for (let r = 0; r < Math.ceil(Math.min(w, h) / 2); r++) {
      const x2 = w - 1 - r, y2 = h - 1 - r;
      for (let x = r; x <= x2; x++) g.shrink.push(idx(g, x, r));
      for (let y = r + 1; y <= y2; y++) g.shrink.push(idx(g, x2, y));
      if (y2 > r) for (let x = x2 - 1; x >= r; x--) g.shrink.push(idx(g, x, y2));
      if (x2 > r) for (let y = y2 - 1; y > r; y--) g.shrink.push(idx(g, r, y));
    }
    g.shrink = g.shrink.filter(i => g.cells[i] !== WALL);
    return g;
  }

  /** Monsters of a level: more of them, then ghosts (from 3) and hunters (from 5) */
  function monstersFor(level) {
    const n = Math.min(10, 2 + Math.ceil(level * 0.75));
    const ghosts = level >= 3 ? Math.min(3, Math.floor(level / 3)) : 0;
    const hunters = level >= 5 ? Math.min(5, Math.floor((level - 1) / 4)) : 0;
    return [...Array(ghosts).fill('ghost'), ...Array(hunters).fill('hunter'), ...Array(n - ghosts - hunters).fill('slug')];
  }
  function createAdventure({ w = 11, h = 13, level = 1, lives = 3, score = 0, powers = {}, rng = Math.random }) {
    const g = blank(w, h, rng);
    Object.assign(g, { mode: 'adventure', level, lives, score });
    g.actors.push(gnome(0, 0, 0, null, powers));
    const far = i => i % w + Math.floor(i / w), keep = [0, 1, w];
    const free = shuffle(rng, freeCells(g).filter(i => !keep.includes(i)));
    const crates = free.splice(0, Math.round(free.length * Math.min(0.5, 0.36 + level * 0.01)));
    for (const i of crates) g.cells[i] = CRATE;
    g.exit = crates.find(i => far(i) >= 6);
    const gifts = level === 1 ? ['bomb', 'flame'] : [pick(rng, ITEM_BAG), pick(rng, ITEM_BAG)];
    crates.filter(i => i !== g.exit).slice(0, gifts.length).forEach((i, k) => { g.hidden[i] = gifts[k]; });
    const spots = free.filter(i => far(i) >= 6);
    monstersFor(level).forEach((kind, k) => {
      const i = spots[k % spots.length];
      g.monsters.push({ kind, x: i % w, y: Math.floor(i / w), goal: i, d: Math.floor(rng() * 4), alive: true, dead: 0,
        speed: MONSTERS[kind].speed * Math.min(1.35, 1 + (level - 1) * 0.02) });
    });
    return g;
  }

  /* ---------- Movement ---------- */
  const open = (g, i, ghost) => (g.cells[i] === EMPTY || (ghost && g.cells[i] !== WALL)) && !bombAt(g, i);
  function openAt(g, x, y) { return inside(g, x, y) && open(g, idx(g, x, y)); }

  // A person steers: dir 0–3. Next to a gap the gnome slides into the lane first, so corners need no exact timing.
  function steer(g, a, dir, dt, ev) {
    const [dx, dy] = DIRS[dir], along = dx ? 'x' : 'y', across = dx ? 'y' : 'x', sign = dx || dy;
    a.face = dir;
    let left = speedOf(a) * dt;
    const lane = Math.round(a[across]), at = l => dx ? [Math.round(a.x) + dx, l] : [l, Math.round(a.y) + dy];
    if (a[across] !== lane) {
      // Between two cells of the crossing lane: turn off where there is a way
      const other = a[across] > lane ? lane + 1 : lane - 1;
      const to = openAt(g, ...at(lane)) ? lane : openAt(g, ...at(other)) ? other : null;
      if (to === null) return;
      const need = Math.abs(to - a[across]);
      if (need > left) { a[across] += Math.sign(to - a[across]) * left; a.moving = true; return; }
      a[across] = to; left -= need; a.moving = true;
    }
    while (left > 1e-9) {
      const pos = a[along], next = sign > 0 ? Math.floor(pos + 1e-9) + 1 : Math.ceil(pos - 1e-9) - 1;
      if (Math.abs(pos - Math.round(pos)) < 1e-9) {     // on a cell centre: may I enter the next cell?
        a[along] = Math.round(pos);
        const cx = dx ? next : a.x, cy = dx ? a.y : next;
        if (!openAt(g, cx, cy)) {
          const b = a.kick && inside(g, cx, cy) && bombAt(g, idx(g, cx, cy));
          if (b && b.dir < 0 && slideFree(g, b, dir)) { b.dir = dir; ev.push({ type: 'kick', x: b.x, y: b.y }); }
          return;
        }
      }
      const go = Math.min(left, Math.abs(next - pos));
      a[along] = go === Math.abs(next - pos) ? next : pos + sign * go;
      left -= go; a.moving = true;
    }
  }
  // Computer players and monsters walk from cell centre to cell centre (goal). True when they stand on it.
  function walk(g, a, speed, dt, ghost) {
    const gx = a.goal % g.w, gy = Math.floor(a.goal / g.w), dx = gx - a.x, dy = gy - a.y, dist = Math.abs(dx) + Math.abs(dy);
    if (dist < 1e-9) return true;
    if (a.goal !== cellOf(g, a) && !open(g, a.goal, ghost)) { a.goal = cellOf(g, a); return false; }   // a bomb got in the way
    const go = Math.min(speed * dt, dist);
    a.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
    a.moving = true;
    if (go >= dist) { a.x = gx; a.y = gy; return true; }
    a.x += Math.sign(dx) * go; a.y += Math.sign(dy) * go;
    return false;
  }
  function slideFree(g, b, dir) {
    const x = Math.round(b.x) + DIRS[dir][0], y = Math.round(b.y) + DIRS[dir][1];
    if (!openAt(g, x, y)) return false;
    return ![...g.actors, ...g.monsters].some(a => a.alive && cellOf(g, a) === idx(g, x, y));
  }
  function slideBomb(g, b, dt) {
    if (b.dir < 0) return;
    const [dx, dy] = DIRS[b.dir];
    let left = SLIDE * dt;
    while (left > 1e-9) {
      const cx = Math.round(b.x), cy = Math.round(b.y), togo = (cx - b.x) * dx + (cy - b.y) * dy;   // > 0: centre still ahead
      if (togo > 1e-9) {
        if (togo > left) { b.x += dx * left; b.y += dy * left; return; }
        b.x = cx; b.y = cy; left -= togo;
      }
      if (Math.abs(togo) < 1e-9 || togo > 0) if (!slideFree(g, b, b.dir)) { b.x = cx; b.y = cy; b.dir = -1; return; }
      const go = Math.min(left, 0.5);
      b.x += dx * go; b.y += dy * go; left -= go;
    }
  }

  /* ---------- Bombs ---------- */
  function placeBomb(g, a) {
    const i = cellOf(g, a);
    if (!a.alive || a.placed >= a.bombs || g.cells[i] !== EMPTY || bombAt(g, i)) return false;
    a.placed++;
    g.bombs.push({ x: i % g.w, y: Math.floor(i / g.w), owner: a.id, range: a.range, fuse: FUSE, dir: -1 });
    return true;
  }
  /** Cells the fire of a bomb on cell i reaches: up to a pillar, including the first crate */
  function blast(g, i, range) {
    const x = i % g.w, y = (i - x) / g.w, out = [i];
    for (const [dx, dy] of DIRS) for (let k = 1; k <= range; k++) {
      const cx = x + dx * k, cy = y + dy * k;
      if (!inside(g, cx, cy)) break;
      const c = idx(g, cx, cy);
      if (g.cells[c] === WALL) break;
      out.push(c);
      if (g.cells[c] !== EMPTY) break;
    }
    return out;
  }
  function explode(g, first, ev) {
    const queue = [first], burnt = new Set();
    for (let n = 0; n < queue.length; n++) {
      const b = queue[n], i = cellOf(g, b);
      g.bombs.splice(g.bombs.indexOf(b), 1);
      const owner = g.actors.find(a => a.id === b.owner);
      if (owner) owner.placed--;
      ev.push({ type: 'boom', x: i % g.w, y: Math.floor(i / g.w) });
      for (const c of blast(g, i, b.range)) {
        if (g.cells[c] === BURN) continue;              // already burning: neither longer nor further
        g.flames[c] = FLAME;
        if (g.cells[c] === CRATE) burnt.add(c);         // stays solid for the whole chain reaction
        else delete g.items[c];
        const other = bombAt(g, c);
        if (other && !queue.includes(other)) queue.push(other);
      }
    }
    for (const c of burnt) { g.cells[c] = BURN; if (g.mode === 'adventure') g.score += 10; }
  }
  function burnDown(g, dt) {
    for (let i = 0; i < g.flames.length; i++) {
      if (!g.flames[i]) continue;
      g.flames[i] = Math.max(0, g.flames[i] - dt);
      if (g.flames[i] < 1e-6) g.flames[i] = 0;
      if (g.flames[i] || g.cells[i] !== BURN) continue;
      g.cells[i] = EMPTY;
      if (g.hidden[i]) { g.items[i] = g.hidden[i]; delete g.hidden[i]; }
      if (i === g.exit) g.exitSeen = true;
    }
  }

  /* ---------- Gnomes ---------- */
  function hurt(g, a, ev, crushed) {
    if (!a.alive || (!crushed && a.safe > 0)) return;
    if (!crushed && a.shield) { a.shield = false; a.safe = 1.5; ev.push({ type: 'shield', id: a.id }); return; }
    a.alive = false; a.dead = g.time;
    ev.push({ type: 'die', id: a.id });
  }
  function take(g, a, ev) {
    const i = cellOf(g, a), kind = g.items[i];
    if (!kind) return;
    delete g.items[i];
    if (kind === 'bomb') a.bombs = Math.min(MAX_BOMBS, a.bombs + 1);
    else if (kind === 'flame') a.range = Math.min(MAX_RANGE, a.range + 1);
    else if (kind === 'speed') a.speed = Math.min(5, a.speed + 1);
    else a[kind] = true;
    if (g.mode === 'adventure') g.score += 50;
    ev.push({ type: 'item', id: a.id, kind });
  }
  const powersOf = a => ({ bombs: a.bombs, range: a.range, speed: a.speed, kick: a.kick, shield: a.shield });

  /* ---------- Finding the way ---------- */
  /** Seconds until each cell burns or is walled up (Infinity = safe), chain reactions included */
  function danger(g, extra) {
    const bombs = (extra ? [...g.bombs, extra] : g.bombs).map(b => ({ i: cellOf(g, b), t: b.fuse, range: b.range }));
    const d = new Float32Array(g.w * g.h).fill(Infinity);
    for (const b of bombs) b.cells = blast(g, b.i, b.range);
    for (let again = true; again;) {
      again = false;
      for (const a of bombs) for (const b of bombs) if (b.t > a.t && a.cells.includes(b.i)) { b.t = a.t; again = true; }
    }
    for (const b of bombs) for (const c of b.cells) d[c] = Math.min(d[c], b.t);
    for (let i = 0; i < d.length; i++) if (g.flames[i]) d[i] = 0;
    if (g.mode === 'duel') for (let k = g.fallen; k < g.shrink.length; k++) {
      const t = SHRINK_AT + k * SHRINK_EVERY - g.time;
      if (t > 4) break;
      d[g.shrink[k]] = Math.min(d[g.shrink[k]], Math.max(0, t));
    }
    return d;
  }
  /** Breadth-first search from a cell; a step is allowed when the cell is left again before it burns */
  function flood(g, from, speed, d, margin, max = 99) {
    const dist = new Map([[from, 0]]), prev = new Map(), order = [from];
    for (let n = 0; n < order.length; n++) {
      const i = order[n], k = dist.get(i) + 1;
      if (k > max) break;
      for (const { i: c } of near(g, i)) {
        if (dist.has(c) || !open(g, c) || (k + 0.6) / speed > d[c] - margin) continue;
        dist.set(c, k); prev.set(c, i); order.push(c);
      }
    }
    return { dist, prev, order };
  }
  function firstStep(way, to) {
    let i = to;
    while (way.dist.get(i) > 1) i = way.prev.get(i);
    return i;
  }

  /** Steps from every cell to the nearest target when crates on the way are blown up (a crate counts as CRATE_COST steps) */
  const CRATE_COST = 4;
  function digMap(g, targets) {
    const cost = new Float32Array(g.w * g.h).fill(Infinity), queue = [...targets];
    for (const i of targets) cost[i] = 0;
    for (let n = 0; n < queue.length; n++) for (const { i } of near(g, queue[n])) {
      const c = cost[queue[n]] + (g.cells[i] === EMPTY ? 1 : CRATE_COST);
      if (g.cells[i] !== WALL && c < cost[i]) { cost[i] = c; queue.push(i); }
    }
    return cost;
  }

  /* ---------- Computer players ---------- */
  function think(g, a, ev) {
    const L = LEVELS[a.bot], here = cellOf(g, a), speed = speedOf(a) * L.pace, d = danger(g);
    const way = flood(g, here, speed, d, L.margin);
    if (d[here] < Infinity) {
      // Run to the nearest safe cell; without one to the cell that burns last
      let to = way.order.find(i => d[i] === Infinity);
      if (to === undefined) to = way.order.reduce((best, i) => d[i] > d[best] + 0.05 ? i : best, here);
      if (to !== here) a.goal = firstStep(way, to);
      return;
    }
    a.wait = L.wait;
    const safe = way.order.filter(i => d[i] === Infinity);
    if (g.rng() < L.slip && safe.length > 1) { a.goal = firstStep(way, pick(g.rng, safe.slice(1, 5))); return; }
    const foes = g.actors.filter(o => o !== a && o.alive);
    const canBomb = a.placed < a.bombs, dig = digMap(g, foes.map(o => cellOf(g, o)));
    // What a bomb on cell i would hit (0 = nothing), and whether I get away from it
    const worth = i => {
      const reach = blast(g, i, a.range);
      const crates = reach.filter(c => g.cells[c] === CRATE);
      return Math.min(3, crates.length) * 1.5 + (crates.some(c => dig[c] < dig[i]) ? L.hunt : 0) + 3 * L.hunt * foes.filter(o => reach.includes(cellOf(g, o))).length;
    };
    const escape = i => {
      const after = danger(g, { x: i % g.w, y: Math.floor(i / g.w), range: a.range, fuse: FUSE });
      return flood(g, i, speed, after, L.margin + 0.1).order.some(c => after[c] === Infinity);
    };
    if (canBomb && g.rng() < L.eager && worth(here) && escape(here) && placeBomb(g, a)) { ev.push({ type: 'place', id: a.id }); a.wait = 0; return; }
    // Otherwise go where it pays off: items, good places for a bomb (the closer the better), and towards the opponents
    const spots = safe.map(i => {
      const k = way.dist.get(i), pull = L.hunt / (1 + dig[i]);
      return { i, base: (g.items[i] ? 8 / (k + 2) : 0) + pull - k * 0.001, bomb: canBomb ? worth(i) / (k + 2) : 0 };
    });
    let best = here;
    for (let n = 0; n < 10; n++) {
      const top = spots.reduce((m, s) => s.base + s.bomb > m.base + m.bomb + 1e-9 ? s : m);
      best = top.i;
      if (!top.bomb || escape(top.i)) break;
      top.bomb = 0;                                     // a trap: no way out after placing a bomb there
    }
    if (best !== here) a.goal = firstStep(way, best);
    else a.wait = Math.max(a.wait, 0.1);
  }
  function runBot(g, a, dt, ev) {
    if (a.goal < 0) a.goal = cellOf(g, a);
    if (!walk(g, a, speedOf(a) * LEVELS[a.bot].pace, dt)) return;
    a.wait -= dt;
    // Standing still, danger is noticed at once by the better players, by the easy one after its pause
    if (a.wait > 0 && (a.bot === 'easy' || danger(g)[a.goal] === Infinity)) return;
    think(g, a, ev);
  }

  /* ---------- Monsters ---------- */
  function runMonster(g, m, dt) {
    const ghost = !!MONSTERS[m.kind].crates;
    if (!walk(g, m, m.speed, dt, ghost)) return;
    const here = cellOf(g, m), ways = near(g, here).filter(n => open(g, n.i, ghost)), a = g.actors[0];
    if (!ways.length) return;
    if (m.kind === 'hunter' && a.alive && a.safe <= 0) {
      const way = flood(g, here, m.speed, new Float32Array(g.w * g.h).fill(Infinity), 0, MONSTERS.hunter.sight), to = cellOf(g, a);
      if (way.dist.get(to) > 0) { m.goal = firstStep(way, to); return; }
    }
    // Mostly straight on, turning back only in a dead end
    const ahead = ways.find(n => n.d === m.d), turns = ways.filter(n => n.d !== (m.d + 2) % 4);
    const go = ahead && g.rng() < 0.7 ? ahead : pick(g.rng, turns.length ? turns : ways);
    m.d = go.d; m.goal = go.i;
  }

  /* ---------- One time step ---------- */
  /** inputs[i] = { dir: 0–3 | -1, bomb: true once per press } for the people; returns the events for sound and picture */
  function step(g, inputs = []) {
    const ev = [];
    if (g.over) return ev;
    g.time += DT;
    burnDown(g, DT);
    for (const b of g.bombs) { slideBomb(g, b, DT); b.fuse -= DT; }
    for (let b; (b = g.bombs.find(x => x.fuse <= 0));) explode(g, b, ev);
    if (g.mode === 'duel') while (g.fallen < g.shrink.length && g.time >= SHRINK_AT + g.fallen * SHRINK_EVERY) {
      const i = g.shrink[g.fallen++], b = bombAt(g, i);
      if (b) { g.bombs.splice(g.bombs.indexOf(b), 1); g.actors.find(a => a.id === b.owner).placed--; }
      g.cells[i] = WALL; g.flames[i] = 0; delete g.items[i]; delete g.hidden[i];
      for (const a of g.actors) if (cellOf(g, a) === i) hurt(g, a, ev, true);
      ev.push({ type: 'wall', x: i % g.w, y: Math.floor(i / g.w) });
    }
    g.actors.forEach((a, n) => {
      if (!a.alive) return;
      a.safe = Math.max(0, a.safe - DT);
      a.moving = false;
      if (a.bot) runBot(g, a, DT, ev);
      else {
        const inp = inputs[n] || {};
        if (inp.bomb && placeBomb(g, a)) ev.push({ type: 'place', id: a.id });
        if (inp.dir >= 0) steer(g, a, inp.dir, DT, ev);
      }
      take(g, a, ev);
    });
    for (const m of g.monsters) if (m.alive) {
      runMonster(g, m, DT);
      if (g.flames[cellOf(g, m)]) {
        m.alive = false; m.dead = g.time; g.score += MONSTERS[m.kind].points;
        ev.push({ type: 'monster', kind: m.kind });
        if (!g.monsters.some(o => o.alive)) ev.push({ type: 'open' });
      }
    }
    for (const a of g.actors) if (a.alive && (g.flames[cellOf(g, a)] || g.monsters.some(m => m.alive && Math.hypot(m.x - a.x, m.y - a.y) < TOUCH))) hurt(g, a, ev);
    if (g.mode === 'duel') endDuel(g, ev); else endAdventure(g, ev);
    return ev;
  }
  function endDuel(g, ev) {
    const alive = g.actors.filter(a => a.alive);
    if (alive.length > 1) return;
    g.ending += DT;                                     // a moment longer: the last one may still run into the fire
    if (g.ending < 1 && alive.length) return;
    if (g.ending < 0.8) return;
    g.over = true; g.winner = alive.length ? alive[0].id : null;
    ev.push({ type: 'over' });
  }
  function endAdventure(g, ev) {
    const a = g.actors[0];
    if (a.alive) {
      if (!g.exitSeen || cellOf(g, a) !== g.exit || g.monsters.some(m => m.alive)) return;
      g.over = true; g.winner = 0; g.score += 500;
      ev.push({ type: 'over' });
    } else if (g.time - a.dead > 1.3) {
      if (--g.lives <= 0) { g.lives = 0; g.over = true; ev.push({ type: 'over' }); return; }
      // Back at the start, a little weaker, with a few seconds of protection
      Object.assign(a, { x: 0, y: 0, face: 2, alive: true, safe: 3, bombs: Math.max(1, a.bombs - 1), range: Math.max(2, a.range - 1), speed: Math.max(0, a.speed - 1) });
      ev.push({ type: 'respawn' });
    }
  }
  /** The level after a cleared one: same gnome, one more life every third level */
  function nextLevel(g, rng = g.rng) {
    const level = g.level + 1;
    return createAdventure({ w: g.w, h: g.h, level, lives: Math.min(MAX_LIVES, g.lives + (level % 3 === 1 ? 1 : 0)), score: g.score, powers: powersOf(g.actors[0]), rng });
  }

  root.GnomeEngine = { DT, EMPTY, WALL, CRATE, BURN, FUSE, FLAME, DIRS, ITEMS, MONSTERS, LEVELS, SHRINK_AT, SHRINK_EVERY, BASE_SPEED, SPEED_STEP, MAX_BOMBS, MAX_RANGE, MAX_LIVES,
    idx, cellOf, speedOf, blast, danger, monstersFor, createDuel, createAdventure, nextLevel, placeBomb, powersOf, step };
})(typeof self !== 'undefined' ? self : globalThis);
