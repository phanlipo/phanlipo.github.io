/* Turmverteidigung – rules without DOM, window.TowerEngine. The page (app.js) and the tests use the same code.
   Architecture: tower-defense/README.md

   Field: COLS × ROWS cells, x to the right, y down (portrait; the page may draw it turned for wide screens).
   A map has one or more paths (they may share cells, e.g. two entries that join); an enemy walks along one of
   them (index p) from the first to the last waypoint; its place is the distance d walked so far (cells). Positions are in cell units: the centre of cell (x, y) is (x + 0.5, y + 0.5).
   Time in seconds; step() splits long frames into short slices, so a slow frame does not let shots skip. */
(function (root) {
  'use strict';
  const COLS = 9, ROWS = 13, WAVES = 20, MAX_LEVEL = 3, SLICE = 1 / 30;

  // Paths as waypoints in cells; the first and the last lie just outside the field (enemies walk in and out).
  // fork: two entries that meet in row 4 and go on together to one gate.
  const FORK_TAIL = [[4, 7], [7, 7], [7, 10], [4, 10], [4, 13]];
  const MAPS = {
    meadow: [[[1, -1], [1, 2], [7, 2], [7, 5], [1, 5], [1, 8], [7, 8], [7, 11], [4, 11], [4, 13]]],
    canyon: [[[4, -1], [4, 3], [1, 3], [1, 7], [7, 7], [7, 13]]],
    fork: [[[1, -1], [1, 4], [4, 4], ...FORK_TAIL], [[7, -1], [7, 4], [4, 4], ...FORK_TAIL]],
  };
  const DIFFICULTIES = {
    easy: { gold: 160, lives: 20, hp: 0.8 },
    normal: { gold: 130, lives: 15, hp: 1 },
    hard: { gold: 110, lives: 10, hp: 1.25 },
  };
  // range in cells, dmg per hit, cd = seconds between shots, speed of the shot in cells/s.
  // Each level: damage × up.dmg, range + up.range, cooldown × up.cd. Upgrade prices: up.cost[level-1].
  const TOWERS = {
    arrow: { cost: 50, range: 2.6, dmg: 9, cd: 0.5, speed: 10, up: { dmg: 1.6, range: 0.3, cd: 0.9, cost: [40, 70] } },
    cannon: { cost: 80, range: 2.3, dmg: 26, cd: 1.4, speed: 6, splash: 1, up: { dmg: 1.6, range: 0.25, cd: 0.92, cost: [60, 110] } },
    frost: { cost: 60, range: 2.1, dmg: 4, cd: 0.9, speed: 8, splash: 0.75, slow: 0.55, slowTime: 1.6,
      up: { dmg: 1.5, range: 0.3, cd: 0.9, cost: [45, 80], slow: -0.08, slowTime: 0.4 } },
    // Lightning strikes at once and jumps on to the nearest attacker not hit yet (up to `chain` in all); armour does not help
    lightning: { cost: 100, range: 2.5, dmg: 18, cd: 1, chain: 3, jump: 1.6, pierce: true, up: { dmg: 1.5, range: 0.2, cd: 0.92, cost: [80, 130], chain: 1 } },
    // Fire: short range, quick small hits that set everyone near the target alight; burning ignores armour
    fire: { cost: 70, range: 1.8, dmg: 4, cd: 0.3, speed: 7, splash: 0.6, burn: 7, burnTime: 2,
      up: { dmg: 1.5, range: 0.2, cd: 0.92, cost: [55, 90], burn: 1.6 } },
  };
  // hp at wave 1, speed in cells/s, armor = taken off every hit (at least 1 damage stays), gold per kill, lives lost
  const ENEMIES = {
    soldier: { hp: 60, speed: 1, armor: 0, gold: 5, lives: 1 },
    scout: { hp: 32, speed: 1.7, armor: 0, gold: 4, lives: 1 },
    brute: { hp: 190, speed: 0.6, armor: 4, gold: 12, lives: 2 },
    giant: { hp: 1100, speed: 0.45, armor: 6, gold: 60, lives: 5 },
  };
  const SELL = 0.7;                       // share of the money spent that selling gives back
  const hpScale = w => Math.pow(1.13, w - 1);

  // The enemies of a wave in order: { type, gap } – gap = seconds after the one before
  function waveList(w) {
    const out = [], add = (type, n, gap) => { for (let i = 0; i < n; i++) out.push({ type, gap: out.length ? (i ? gap : 1.5) : 0 }); };
    add('soldier', 6 + w, 0.9);
    if (w >= 3 && w % 2 === 1) add('scout', 4 + Math.floor(w / 2), 0.5);
    if (w >= 5) add('brute', Math.floor((w - 3) / 2), 1.6);
    if (w % 10 === 0) add('giant', w / 10, 3);
    return out;
  }
  const waveBonus = w => 20 + 2 * w;
  const killGold = (type, w) => ENEMIES[type].gold + Math.floor(w / 4);

  function onePath(points) {
    const pts = points.map(([x, y]) => [x + 0.5, y + 0.5]);
    const seg = [];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.abs(bx - ax) + Math.abs(by - ay);
      seg.push({ ax, ay, bx, by, from: len, len: l });
      len += l;
    }
    const cells = new Set();
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let k = 0; k <= n; k++) {
        const x = ax + Math.sign(bx - ax) * k, y = ay + Math.sign(by - ay) * k;
        if (x >= 0 && x < COLS && y >= 0 && y < ROWS) cells.add(y * COLS + x);
      }
    }
    return { pts, seg, len, cells };
  }
  // A map: its paths and the cells of all of them together; len of the map = its longest path
  function buildMap(paths) {
    const list = paths.map(onePath), cells = new Set(list.flatMap(p => [...p.cells]));
    return { paths: list, cells, len: Math.max(...list.map(p => p.len)) };
  }
  const PATHS = Object.fromEntries(Object.entries(MAPS).map(([k, v]) => [k, buildMap(v)]));

  function createGame({ map = 'meadow', difficulty = 'normal' } = {}) {
    if (!MAPS[map]) map = 'meadow';
    if (!DIFFICULTIES[difficulty]) difficulty = 'normal';
    const D = DIFFICULTIES[difficulty];
    return {
      map, difficulty, gold: D.gold, lives: D.lives, maxLives: D.lives, wave: 0, inWave: false, queue: [], spawnT: 0,
      towers: [], enemies: [], shots: [], time: 0, over: false, won: false, kills: 0, leaked: 0, nextId: 1, spawned: 0,
    };
  }
  const path = g => PATHS[g.map];
  // Position after d cells along path p of the map
  function pos(g, d, pi = 0) {
    const p = path(g).paths[pi] || path(g).paths[0];
    for (const s of p.seg) {
      if (d <= s.from + s.len) {
        const k = s.len ? (d - s.from) / s.len : 0;
        return [s.ax + (s.bx - s.ax) * k, s.ay + (s.by - s.ay) * k];
      }
    }
    const last = p.pts[p.pts.length - 1];
    return [last[0], last[1]];
  }
  const onPath = (g, x, y) => path(g).cells.has(y * COLS + x);
  const towerAt = (g, x, y) => g.towers.find(t => t.x === x && t.y === y) || null;

  // Tower values at its level
  function stats(type, level = 1) {
    const T = TOWERS[type], u = T.up, n = level - 1;
    return {
      range: T.range + u.range * n, dmg: T.dmg * Math.pow(u.dmg, n), cd: T.cd * Math.pow(u.cd, n), speed: T.speed || 0,
      splash: T.splash || 0, slow: T.slow ? T.slow + (u.slow || 0) * n : 0, slowTime: T.slowTime ? T.slowTime + (u.slowTime || 0) * n : 0,
      chain: T.chain ? T.chain + (u.chain || 0) * n : 0, jump: T.jump || 0, pierce: !!T.pierce,
      burn: T.burn ? T.burn * Math.pow(u.burn || 1, n) : 0, burnTime: T.burnTime || 0,
    };
  }
  const upgradeCost = t => t.level < MAX_LEVEL ? TOWERS[t.type].up.cost[t.level - 1] : null;
  // Back in full while the tower has not seen a wave yet (a mistap costs nothing), otherwise a share
  const sellValue = t => t.fresh ? t.spent : Math.floor(t.spent * SELL + 1e-9);   // 90 × 0.7 is 62.999… in floating point

  /** Why a tower cannot go on (x, y), or '' if it can: 'outside', 'path', 'taken', 'gold', 'type', 'over' */
  function buildProblem(g, type, x, y) {
    if (g.over) return 'over';
    if (!TOWERS[type]) return 'type';
    if (!(x >= 0 && x < COLS && y >= 0 && y < ROWS) || x !== Math.floor(x) || y !== Math.floor(y)) return 'outside';
    if (onPath(g, x, y)) return 'path';
    if (towerAt(g, x, y)) return 'taken';
    if (g.gold < TOWERS[type].cost) return 'gold';
    return '';
  }
  function build(g, type, x, y) {
    if (buildProblem(g, type, x, y)) return null;
    const cost = TOWERS[type].cost;
    const t = { id: g.nextId++, type, x, y, level: 1, cd: 0, spent: cost, fresh: true, angle: -Math.PI / 2, kills: 0 };
    g.gold -= cost;
    g.towers.push(t);
    return t;
  }
  function upgrade(g, t) {
    const c = upgradeCost(t);
    if (g.over || c == null || g.gold < c) return false;
    g.gold -= c; t.spent += c; t.level++;
    return true;
  }
  function sell(g, t) {
    const i = g.towers.indexOf(t);
    if (g.over || i < 0) return 0;
    const v = sellValue(t);
    g.towers.splice(i, 1);
    g.gold += v;
    return v;
  }

  function startWave(g) {
    if (g.over || g.inWave || g.wave >= WAVES) return false;
    g.wave++;
    g.inWave = true;
    g.queue = waveList(g.wave);
    g.spawnT = 0;
    for (const t of g.towers) t.fresh = false;
    return true;
  }

  // Attackers take turns on the paths of a map
  function spawn(g, type) {
    const E = ENEMIES[type], hp = Math.round(E.hp * hpScale(g.wave) * DIFFICULTIES[g.difficulty].hp);
    const p = g.spawned++ % path(g).paths.length;
    g.enemies.push({ id: g.nextId++, type, hp, max: hp, d: 0, p, speed: E.speed, armor: E.armor, slowT: 0, slowF: 1, burnT: 0, burnDps: 0 });
  }
  const at = (g, e) => pos(g, e.d, e.p);
  // pierce: armour does not count (lightning, burning)
  function hurt(g, e, dmg, ev, pierce = false) {
    if (e.hp <= 0) return;
    e.hp -= pierce ? dmg : Math.max(1, dmg - e.armor);
    if (e.hp <= 0) {
      const gold = killGold(e.type, g.wave), [x, y] = at(g, e);
      g.gold += gold; g.kills++;
      ev.push({ type: 'kill', enemy: e.type, x, y, gold });
    }
  }
  const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

  function slice(g, dt, ev) {
    g.time += dt;
    // Spawning
    if (g.inWave && g.queue.length) {
      g.spawnT -= dt;
      while (g.queue.length && g.spawnT <= 0) {
        spawn(g, g.queue.shift().type);
        g.spawnT += g.queue.length ? g.queue[0].gap : 0;
      }
    }
    // Walking and burning; at the end of the path an enemy costs lives
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      if (e.burnT > 0) {
        hurt(g, e, e.burnDps * Math.min(dt, e.burnT), ev, true);
        e.burnT = Math.max(0, e.burnT - dt);
        if (!e.burnT) e.burnDps = 0;
        if (e.hp <= 0) continue;
      }
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) { e.slowT = 0; e.slowF = 1; } }
      e.d += e.speed * e.slowF * dt;
      if (e.d >= path(g).paths[e.p].len) {
        e.hp = 0; e.leaked = true;
        const lost = Math.min(g.lives, ENEMIES[e.type].lives);
        g.lives -= lost; g.leaked++;
        ev.push({ type: 'leak', enemy: e.type, lives: lost });
      }
    }
    // Towers aim at the enemy furthest along the path within range
    for (const t of g.towers) {
      t.cd = Math.max(0, t.cd - dt);
      if (t.cd > 0) continue;
      const s = stats(t.type, t.level), cx = t.x + 0.5, cy = t.y + 0.5;
      let target = null, tx = 0, ty = 0;
      for (const e of g.enemies) {
        if (e.hp <= 0 || (target && e.d <= target.d)) continue;
        const [x, y] = at(g, e);
        if (dist2(cx, cy, x, y) <= s.range * s.range) { target = e; tx = x; ty = y; }
      }
      if (!target) continue;
      t.cd = s.cd;
      t.angle = Math.atan2(ty - cy, tx - cx);
      if (t.type === 'lightning') { zap(g, t, s, target, cx, cy, ev); continue; }
      g.shots.push({ type: t.type, tower: t.id, x: cx, y: cy, tx, ty, target: t.type === 'cannon' ? 0 : target.id,
        speed: s.speed, dmg: s.dmg, splash: s.splash, slow: s.slow, slowTime: s.slowTime, burn: s.burn, burnTime: s.burnTime });
      ev.push({ type: 'fire', tower: t.type });
    }
    // Shots: arrows and frost follow their target, cannon balls fly to where it stood and burst there
    for (const sh of g.shots) {
      if (sh.target) {
        const e = g.enemies.find(e => e.id === sh.target && e.hp > 0);
        if (e) [sh.tx, sh.ty] = at(g, e); else sh.target = -1;   // gone: fly on to the last place and vanish
      }
      const dx = sh.tx - sh.x, dy = sh.ty - sh.y, l = Math.hypot(dx, dy), m = sh.speed * dt;
      if (l > m) { sh.x += dx / l * m; sh.y += dy / l * m; continue; }
      sh.x = sh.tx; sh.y = sh.ty; sh.done = true;
      const tower = g.towers.find(t => t.id === sh.tower), before = g.kills;
      if (sh.splash) {
        for (const e of g.enemies) {
          if (e.hp <= 0) continue;
          const [x, y] = at(g, e);
          if (dist2(sh.x, sh.y, x, y) > sh.splash * sh.splash) continue;
          if (sh.slow) { const f = 1 - sh.slow; if (f <= e.slowF || e.slowT <= 0) { e.slowF = f; } e.slowT = Math.max(e.slowT, sh.slowTime); }
          if (sh.burn) { e.burnDps = Math.max(e.burnDps, sh.burn); e.burnT = Math.max(e.burnT, sh.burnTime); }
          if (sh.type === 'cannon' || e.id === sh.target) hurt(g, e, sh.dmg, ev);
        }
        ev.push({ type: 'burst', tower: sh.type, x: sh.x, y: sh.y, r: sh.splash });
      } else if (sh.target > 0) {
        const e = g.enemies.find(e => e.id === sh.target);
        if (e) hurt(g, e, sh.dmg, ev);
      }
      if (tower) tower.kills += g.kills - before;
    }
    g.shots = g.shots.filter(s => !s.done);
    g.enemies = g.enemies.filter(e => e.hp > 0);
    if (g.lives <= 0) { g.over = true; g.inWave = false; ev.push({ type: 'over' }); return; }
    if (g.inWave && !g.queue.length && !g.enemies.length) {
      g.inWave = false;
      g.shots = [];
      if (g.wave >= WAVES) { g.over = true; g.won = true; ev.push({ type: 'won' }); return; }
      const bonus = waveBonus(g.wave);
      g.gold += bonus;
      ev.push({ type: 'waveDone', wave: g.wave, bonus });
    }
  }
  // Lightning: hits the target at once, then jumps to the nearest attacker not hit yet within `jump` cells
  function zap(g, t, s, first, cx, cy, ev) {
    const hit = new Set(), points = [[cx, cy]], before = g.kills;
    let e = first;
    while (e && hit.size < s.chain) {
      hit.add(e.id);
      const [x, y] = at(g, e);
      points.push([x, y]);
      hurt(g, e, s.dmg, ev, true);
      let next = null, nd = s.jump * s.jump;
      for (const o of g.enemies) {
        if (o.hp <= 0 || hit.has(o.id)) continue;
        const [ox, oy] = at(g, o), d = dist2(x, y, ox, oy);
        if (d <= nd) { nd = d; next = o; }
      }
      e = next;
    }
    t.kills += g.kills - before;
    ev.push({ type: 'zap', points });
  }
  // Advances the game by dt seconds; returns the events in order
  function step(g, dt) {
    const ev = [];
    while (dt > 1e-9 && !g.over) {
      const d = Math.min(SLICE, dt);
      slice(g, d, ev);
      dt -= d;
    }
    return ev;
  }

  // Between waves the whole game fits in a few numbers: for keeping it over a reload
  function snapshot(g) {
    if (g.inWave || g.over) return null;
    return { map: g.map, difficulty: g.difficulty, gold: g.gold, lives: g.lives, wave: g.wave, kills: g.kills, leaked: g.leaked,
      towers: g.towers.map(t => ({ type: t.type, x: t.x, y: t.y, level: t.level, spent: t.spent, fresh: t.fresh, kills: t.kills })) };
  }
  function restore(o) {
    if (!o || typeof o !== 'object' || !MAPS[o.map] || !DIFFICULTIES[o.difficulty]) return null;
    const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (!int(o.gold, 0, 1e7) || !int(o.lives, 1, 100) || !int(o.wave, 0, WAVES - 1) || !Array.isArray(o.towers)) return null;
    const g = createGame({ map: o.map, difficulty: o.difficulty });
    Object.assign(g, { gold: o.gold, lives: o.lives, wave: o.wave, kills: int(o.kills, 0, 1e7) ? o.kills : 0, leaked: int(o.leaked, 0, 1e7) ? o.leaked : 0 });
    for (const t of o.towers) {
      if (!t || !TOWERS[t.type] || !int(t.x, 0, COLS - 1) || !int(t.y, 0, ROWS - 1) || !int(t.level, 1, MAX_LEVEL)) continue;
      if (onPath(g, t.x, t.y) || towerAt(g, t.x, t.y)) continue;
      g.towers.push({ id: g.nextId++, type: t.type, x: t.x, y: t.y, level: t.level, cd: 0, angle: -Math.PI / 2,
        spent: int(t.spent, 0, 1e6) ? t.spent : TOWERS[t.type].cost, fresh: !!t.fresh, kills: int(t.kills, 0, 1e7) ? t.kills : 0 });
    }
    return g;
  }

  root.TowerEngine = { COLS, ROWS, WAVES, MAX_LEVEL, MAPS, DIFFICULTIES, TOWERS, ENEMIES, SELL, PATHS, hpScale, waveList, waveBonus, killGold,
    createGame, pos, onPath, towerAt, stats, upgradeCost, sellValue, buildProblem, build, upgrade, sell, startWave, step, snapshot, restore };
})(typeof self !== 'undefined' ? self : globalThis);
