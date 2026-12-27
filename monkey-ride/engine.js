/* Affentour – rules without DOM: movement on foot and on every ride, collisions, bananas, foes. See README.md.
   Units are tiles and seconds, y points UP, the normal ground surface is y = 0. Fixed step: the same input gives the
   same run at every frame rate. Foes move by the clock alone, so a game can be copied cheaply (search in the tests). */
(function (root) {
  'use strict';
  const DT = 1 / 120, LOW = -12, HIGH = 14, GRAV = 40, JUMP = 14.6, BOUNCE = 9, SPRING = 21, EXTRA = 50;
  const AIR = 0, SOLID = 1, PLANK = 2, CRATE = 3, THORN = 4, RAIL = 6;
  // Half width and height of the box around monkey and ride
  const SIZE = { run: [0.32, 1.15], boar: [0.55, 1.35], fish: [0.55, 0.85], cart: [0.5, 1.25], bird: [0.5, 1.1], rocket: [0.65, 0.8] };
  const AUTO = { cart: 8, rocket: 8.5 };
  const HEARTS = { easy: 5, normal: 3 };
  // stomp: can be jumped on; r: radius
  const FOES = {
    snail: { r: 0.42, stomp: true }, hog: { r: 0.42 }, bee: { r: 0.4, stomp: true }, bat: { r: 0.42, stomp: true },
    jelly: { r: 0.48 }, urchin: { r: 0.45 }, rock: { r: 0.45 }, meteor: { r: 0.85 }, mine: { r: 0.5 }
  };

  const tile = (g, x, y) => {
    const L = g.level;
    if (y < LOW) return AIR;
    if (y >= HIGH || x < 0 || x >= L.w) return AIR;
    const i = (y - LOW) * L.w + x, k = L.tiles[i];
    return k === CRATE && g.broken.has(i) ? AIR : k;
  };
  const sectionAt = (L, x) => { let s = L.sections[0]; for (const q of L.sections) if (x >= q.x0) s = q; return s; };

  function createGame({ level, difficulty = 'normal' }) {
    const g = {
      level, difficulty, time: 0, acc: 0, x: 1.5, y: 0, vx: 0, vy: 0, face: 1, ground: true, mode: level.sections[0].mode, section: 0,
      coyote: 0, buffer: 0, held: false, inv: 0, hearts: HEARTS[difficulty], bananas: 0, extra: 0, taken: new Set(), gold: new Set(), dead: new Set(), broken: new Set(),
      falls: 0, over: null
    };
    return g;
  }
  const clone = g => ({ ...g, taken: new Set(g.taken), gold: new Set(g.gold), dead: new Set(g.dead), broken: new Set(g.broken) });
  function foeAt(f, time) {
    const k = f.range ? Math.sin(time * f.speed + f.phase) * f.range : 0;
    return f.axis === 'y' ? [f.x, f.y + k] : [f.x + k, f.y];
  }
  const checkpoint = (g, x = g.x) => { let c = g.level.chunks[0]; for (const q of g.level.chunks) if (x >= q) c = q; return c; };

  function hurt(g, ev, fall) {
    if (!fall && g.inv > 0) return;
    g.hearts--;
    ev.push({ type: 'hurt', fall });
    if (g.hearts <= 0) { g.over = 'lost'; ev.push({ type: 'over' }); return; }
    if (fall) respawn(g);
    else {
      g.inv = 1.6;
      if (g.mode === 'run' || g.mode === 'boar') { g.vx = -g.face * 5; g.vy = 7; g.ground = false; }
    }
  }
  // Back to the start of the current part of the level, always on safe ground
  function respawn(g) {
    const c = checkpoint(g);
    g.x = c + 0.9; g.mode = sectionAt(g.level, g.x).mode; g.vx = 0; g.vy = 0; g.inv = 2; g.face = 1; g.falls++;
    g.y = g.mode === 'fish' ? -4 : g.mode === 'bird' || g.mode === 'rocket' ? 2 : 0;
    g.ground = false; g.buffer = 0;
  }
  // "Go on from here" after losing all hearts: bananas are gone, gold stays
  function goOn(g) { g.over = null; g.hearts = HEARTS[g.difficulty]; g.bananas = 0; g.extra = 0; respawn(g); }

  const solid = k => k === SOLID || k === CRATE;
  function smash(g, x, y, ev) {
    const i = (y - LOW) * g.level.w + x;
    if (g.broken.has(i)) return;
    g.broken.add(i); collect(g, 2, ev); ev.push({ type: 'crate', x: x + 0.5, y: y + 0.5 });
  }
  function collect(g, n, ev) {
    g.bananas += n;
    if (Math.floor(g.bananas / EXTRA) > g.extra) { g.extra++; if (g.hearts < HEARTS.easy) { g.hearts++; ev.push({ type: 'heart' }); } }
  }

  function moveX(g, d, ev) {
    const [w, h] = SIZE[g.mode], dir = Math.sign(d);
    g.x += d;
    if (!dir) return;
    const col = Math.floor(g.x + dir * w);
    for (let y = Math.floor(g.y + 0.02); y <= Math.floor(g.y + h - 0.02); y++) {
      const k = tile(g, col, y);
      if (!solid(k)) continue;
      if (k === CRATE && g.mode === 'boar') { smash(g, col, y, ev); continue; }
      g.x = dir > 0 ? col - w - 0.001 : col + 1 + w + 0.001;
      if (AUTO[g.mode]) { hurt(g, ev, true); return; }
      g.vx = 0;
      return;
    }
  }
  function moveY(g, d, ev) {
    const [w, h] = SIZE[g.mode], from = g.y;
    g.y += d; g.ground = false;
    const x0 = Math.floor(g.x - w + 0.02), x1 = Math.floor(g.x + w - 0.02);
    if (d > 0) {
      const row = Math.floor(g.y + h);
      for (let x = x0; x <= x1; x++) {
        const k = tile(g, x, row);
        if (!solid(k)) continue;
        if (k === CRATE) smash(g, x, row, ev);
        g.y = row - h - 0.001; g.vy = Math.min(0, g.vy); return;
      }
      return;
    }
    for (let row = Math.floor(from + 0.001) - (from % 1 === 0 ? 1 : 0); row >= Math.floor(g.y); row--) {
      if (from < row + 1 - 0.002 || g.y > row + 1) continue;
      let land = false, crate = null;
      for (let x = x0; x <= x1; x++) {
        const k = tile(g, x, row);
        if (k === CRATE) crate = x;
        if (solid(k) || k === PLANK || k === RAIL) land = true;
      }
      if (!land) continue;
      g.y = row + 1;
      if (crate !== null && g.vy < -6 && g.mode !== 'cart') { smash(g, crate, row, ev); g.vy = BOUNCE; return; }
      if (g.vy < -4) ev.push({ type: 'land' });
      g.vy = 0; g.ground = true; return;
    }
  }

  const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
  // input: { dir: -1 | 0 | 1, jump: held down }
  function tick(g, input, ev) {
    const L = g.level, m = g.mode, dir = Math.sign(input.dir || 0), jump = !!input.jump, press = jump && !g.held;
    g.time += DT; g.inv = Math.max(0, g.inv - DT);
    g.coyote = g.ground ? 0.09 : Math.max(0, g.coyote - DT);
    g.buffer = press ? 0.13 : Math.max(0, g.buffer - DT);
    if (dir && !AUTO[m]) g.face = dir;
    if (m === 'run' || m === 'boar' || m === 'cart') {
      if (m === 'cart') g.vx = AUTO.cart; else g.vx = toward(g.vx, dir * (m === 'boar' ? 8.5 : 6.5), (g.ground ? 60 : 38) * DT);
      if (g.buffer > 0 && g.coyote > 0) { g.vy = JUMP; g.buffer = 0; g.coyote = 0; g.ground = false; ev.push({ type: 'jump' }); }
      if (!jump && g.held && g.vy > 5) g.vy *= 0.5;
      g.vy = Math.max(-19, g.vy - GRAV * DT);
    } else if (m === 'fish') {
      const above = g.y > -0.55;
      g.vx = toward(g.vx, dir * 5.6, 22 * DT);
      if (above) { if (jump && g.vy > 0 && g.vy < 11 && g.y < -0.3) g.vy = 11; g.vy -= GRAV * DT; } else g.vy = toward(g.vy, jump ? 5.5 : -2.6, 26 * DT);
      if (press && !above) ev.push({ type: 'swim' });
    } else if (m === 'bird') {
      g.vx = toward(g.vx, dir * 6.6, 24 * DT);
      if (press) { g.vy = 8.6; ev.push({ type: 'flap' }); }
      g.vy = Math.max(jump ? -3 : -9, g.vy - 23 * DT);
    } else {
      g.vx = AUTO.rocket;
      g.vy = Math.max(-8, Math.min(8, g.vy + (jump ? 32 : -26) * DT));
    }
    g.held = jump;

    moveX(g, g.vx * DT, ev); if (g.over) return;
    const cur = sectionAt(L, g.x);
    if (g.vy !== 0 || !g.ground) moveY(g, g.vy * DT, ev);
    // The way back into an earlier section is closed, so nobody walks into water without a fish
    const sec = L.sections[g.section];
    if (g.x < sec.x0 + 0.5) { g.x = sec.x0 + 0.5; g.vx = Math.max(0, g.vx); }
    if (cur.mode === 'bird' || cur.mode === 'rocket') {
      if (g.y > 10) { g.y = 10; g.vy = Math.min(0, g.vy); }
      // Towards the landing the lowest height rises to the ground, so the far bank is never a wall
      const end = cur.x1 - g.x, low = end < 8 ? 0.05 - end * 0.9 : -7;
      if (g.y < low) { if (end < 8 || cur.mode === 'rocket') { g.y = low; g.vy = Math.max(0, g.vy); } }
    }
    if (g.x >= sec.x1 && L.sections[g.section + 1]) {
      g.section++;
      const to = L.sections[g.section].mode, before = g.mode;
      g.mode = to;
      if (to === 'bird' || to === 'rocket') g.vy = 8;
      if (to === 'run' || to === 'boar' || to === 'cart') { g.y = Math.max(g.y, 0); }
      ev.push({ type: 'ride', mode: to, from: before });
    }
    if (g.y < (g.mode === 'fish' ? LOW : -7.5)) { hurt(g, ev, true); return; }

    // Things to touch
    const [w, h] = SIZE[g.mode], x0 = g.x - w, x1 = g.x + w, y0 = g.y, y1 = g.y + h;
    for (let x = Math.floor(x0 + 0.12); x <= Math.floor(x1 - 0.12); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++)
      if (tile(g, x, y) === THORN && y0 < y + 0.55 && y1 > y) hurt(g, ev, false);
    for (const n of near(L.items, g.x)) {
      if (n.x < x0 - 0.45 || n.x > x1 + 0.45 || n.y < y0 - 0.45 || n.y > y1 + 0.45) continue;
      if (n.kind === 'banana' && !g.taken.has(n.id)) { g.taken.add(n.id); collect(g, 1, ev); ev.push({ type: 'banana', x: n.x, y: n.y }); }
      else if (n.kind === 'gold' && !g.gold.has(n.id)) { g.gold.add(n.id); ev.push({ type: 'gold', x: n.x, y: n.y }); }
      else if (n.kind === 'spring' && g.vy <= 0 && g.y < n.y + 0.2 && (g.mode === 'run' || g.mode === 'boar')) { g.vy = SPRING; g.ground = false; g.coyote = 0; g.held = false; ev.push({ type: 'spring', x: n.x, y: n.y }); }
    }
    for (const f of near(L.foes, g.x)) {
      if (g.dead.has(f.id)) continue;
      const [fx, fy] = foeAt(f, g.time), k = FOES[f.type];
      const cx = Math.max(x0, Math.min(fx, x1)), cy = Math.max(y0, Math.min(fy, y1));
      if ((cx - fx) ** 2 + (cy - fy) ** 2 > (k.r * 0.85) ** 2) continue;
      const stomp = k.stomp && g.vy < 0 && g.y > fy - 0.1 && (g.mode === 'run' || g.mode === 'boar' || g.mode === 'cart' || g.mode === 'bird');
      if (stomp || (g.mode === 'boar' && k.stomp)) {
        g.dead.add(f.id); collect(g, 1, ev);
        if (stomp) { g.vy = jump ? JUMP : BOUNCE; g.ground = false; }
        ev.push({ type: 'stomp', x: fx, y: fy, foe: f.type });
      } else { hurt(g, ev, false); if (g.over) return; }
    }
    if (g.x >= L.goal) { g.over = 'won'; ev.push({ type: 'won' }); }
  }
  // Lists are sorted by x; foes and items reach at most 5 tiles from their place
  function near(list, x) {
    let lo = 0, hi = list.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].x < x - 6) lo = m + 1; else hi = m; }
    let end = lo;
    while (end < list.length && list[end].x <= x + 6) end++;
    return list.slice(lo, end);
  }
  function step(g, input, dt) {
    const ev = [];
    g.acc += dt;
    while (g.acc >= DT - 1e-9 && !g.over) { g.acc -= DT; tick(g, input, ev); }
    return ev;
  }

  root.MonkeyEngine = { DT, LOW, HIGH, AIR, SOLID, PLANK, CRATE, THORN, RAIL, SIZE, FOES, HEARTS, EXTRA, createGame, clone, step, goOn, tile, foeAt, sectionAt, checkpoint };
})(typeof self !== 'undefined' ? self : globalThis);
