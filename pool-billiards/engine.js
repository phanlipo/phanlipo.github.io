/* Poolbillard – table, ball physics, 8-ball rules and computer player without DOM, window.PoolEngine. The page
   (app.js) and the tests use the same code. Architecture: pool-billiards/README.md

   Units: the playing surface seen from above is W × H = 100 × 200 units (the cushion noses), x to the right, y down;
   1 unit ≈ 1.27 cm of a 9-foot table. The breaker plays from the bottom: the head string (kitchen line) is at
   y = HEAD_Y, the rack stands on the foot spot. Time in seconds. The page always calls step() with the fixed time
   step DT, so a shot runs the same on every device, in the computer's planning and in the tests.

   Balls: index = number (0 = cue ball, 1–7 solids, 8 black, 9–15 stripes). A ball is pocketed when its centre
   crosses the line of a cushion – possible only in the gaps the six pockets leave in the cushions. The ends of the
   cushions at the pockets (jaws) are round points the balls bounce off, so a ball can rattle in the mouth. */
(function (root) {
  'use strict';
  const W = 100, H = 200, R = 2.25;
  const HEAD_Y = 150;                    // head string: the cue ball is placed below it for the break
  const FOOT = { x: W / 2, y: H / 4 }, HOME = { x: W / 2, y: 162 };
  const DT = 1 / 240;
  const VMAX = 340;                      // cue ball speed at full power, units/s
  const BREAK_BOOST = 1.8;               // the break is played harder (a full swing, not a controlled shot)
  const ROLL = 30, DRAG = 0.15;          // rolling resistance: deceleration ROLL + DRAG · speed
  const E_BALL = 0.94;                   // restitution ball–ball
  const E_RAIL = 0.76, RAIL_SLIDE = 0.96; // cushion: share of the speed into it given back, of the speed along it kept
  const STOP = 1.2;                      // slower than this: the ball stops
  const CG = 6.6, SG = 5;                // cushion gaps: corner pockets CG from the corner along both rails, side pockets ±SG
  const MAX_SHOT = 40;                   // seconds; a shot never runs longer (safety net)
  // Where the computer sends a ball into each pocket (middle of the mouth), and the jaws
  const POCKETS = [
    { x: CG / 2, y: CG / 2, side: false }, { x: W - CG / 2, y: CG / 2, side: false },
    { x: -1, y: H / 2, side: true }, { x: W + 1, y: H / 2, side: true },
    { x: CG / 2, y: H - CG / 2, side: false }, { x: W - CG / 2, y: H - CG / 2, side: false },
  ];
  const JAWS = [
    [0, CG], [CG, 0], [W, CG], [W - CG, 0], [0, H - CG], [CG, H], [W, H - CG], [W - CG, H],
    [0, H / 2 - SG], [0, H / 2 + SG], [W, H / 2 - SG], [W, H / 2 + SG],
  ].map(([x, y]) => ({ x, y }));
  /* Computer: aim error (radians, standard deviation), power error (share), how many planned shots it tries out
     in the simulation (0: none, picks one of the `pick` best at random), whether it plays for position, how well it
     places the cue ball in hand, the thinnest cut it tries (cosine of the cut angle) */
  const LEVELS = {
    easy: { aim: 0.022, pow: 0.15, check: 0, pick: 4, position: 0, place: 0.4, minCos: 0.45 },
    medium: { aim: 0.012, pow: 0.08, check: 6, pick: 1, position: 0, place: 0.8, minCos: 0.2 },
    hard: { aim: 0.0035, pow: 0.04, check: 12, pick: 1, position: 1, place: 1, minCos: 0.2 },
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const groupOf = n => n >= 1 && n <= 7 ? 'solid' : n >= 9 && n <= 15 ? 'stripe' : null;
  const other = gr => gr === 'solid' ? 'stripe' : 'solid';

  /* ---------- Game ---------- */
  // rng: function returning [0, 1) – the page passes Math.random, the tests a fixed sequence
  function createGame(opts = {}) {
    const rng = opts.rng || Math.random;
    const g = {
      balls: [], turn: opts.first === 1 ? 1 : 0, groups: [null, null], open: true, brk: true,
      inHand: 'kitchen',      // 'kitchen' (break: below the head string), 'table' (after a foul: anywhere) or null
      phase: 'aim',           // 'aim' (waiting for a shot), 'roll', 'over'
      shot: null, last: null, winner: null, winReason: null, shots: 0, time: 0,
    };
    for (let n = 0; n < 16; n++) g.balls.push({ n, x: 0, y: 0, vx: 0, vy: 0, on: true });
    rack(g, rng);
    Object.assign(g.balls[0], HOME);
    return g;
  }
  // The triangle on the foot spot, apex towards the breaker: the 8 in the middle of the third row, a solid and a
  // stripe in the back corners, the rest at random
  function rackSpots() {
    const out = [], dy = 2 * R * Math.sqrt(3) / 2 + 0.01, dx = 2 * R + 0.01;
    for (let r = 0; r < 5; r++) for (let k = 0; k <= r; k++) out.push({ x: FOOT.x + (k - r / 2) * dx, y: FOOT.y - r * dy });
    return out;
  }
  function rack(g, rng) {
    const spots = rackSpots();
    const pick = list => list.splice(Math.floor(rng() * list.length), 1)[0];
    const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
    const order = new Array(15);
    order[4] = 8;
    const solidLeft = rng() < 0.5;
    order[10] = pick(solidLeft ? solids : stripes);
    order[14] = pick(solidLeft ? stripes : solids);
    const rest = solids.concat(stripes);
    for (let i = 0; i < 15; i++) if (order[i] === undefined) order[i] = pick(rest);
    order.forEach((n, i) => Object.assign(g.balls[n], spots[i], { vx: 0, vy: 0, on: true }));
  }

  const onTable = g => g.balls.filter(b => b.on);
  const remaining = (g, player) => { const gr = g.groups[player]; return gr ? g.balls.filter(b => b.on && groupOf(b.n) === gr).length : null; };
  const onEight = (g, player) => !g.open && !!g.groups[player] && remaining(g, player) === 0;
  // Balls the player may hit first
  function legalTargets(g, player = g.turn) {
    if (g.brk) return onTable(g).filter(b => b.n !== 0).map(b => b.n);
    if (onEight(g, player)) return [8];
    if (g.open) return onTable(g).filter(b => b.n !== 0 && b.n !== 8).map(b => b.n);
    return onTable(g).filter(b => groupOf(b.n) === g.groups[player]).map(b => b.n);
  }

  /* ---------- Cue ball in hand ---------- */
  function canPlace(g, x, y, area = g.inHand) {
    if (x < R || x > W - R || y < R || y > H - R) return false;
    if (area === 'kitchen' && y < HEAD_Y) return false;
    return g.balls.every(b => b.n === 0 || !b.on || Math.hypot(b.x - x, b.y - y) >= 2 * R);
  }
  // The free place nearest to (x, y): clamped to the area, then searched in growing circles
  function nearestFree(g, x, y, area = g.inHand) {
    x = clamp(x, R, W - R); y = clamp(y, area === 'kitchen' ? HEAD_Y : R, H - R);
    if (canPlace(g, x, y, area)) return { x, y };
    for (let d = 0.5; d < 120; d += 0.5) {
      const n = Math.max(8, Math.round(d * 4));
      for (let k = 0; k < n; k++) {
        const a = 2 * Math.PI * k / n, px = x + d * Math.cos(a), py = y + d * Math.sin(a);
        if (canPlace(g, px, py, area)) return { x: px, y: py };
      }
    }
    return null;
  }
  function placeCue(g, x, y) {
    if (!g.inHand || g.phase !== 'aim') return false;
    const p = nearestFree(g, x, y);
    if (!p) return false;
    Object.assign(g.balls[0], p, { on: true });
    return true;
  }

  /* ---------- Shot ---------- */
  function shoot(g, angle, power) {
    if (g.phase !== 'aim') return false;
    const c = g.balls[0];
    if (!canPlace(g, c.x, c.y, g.inHand || 'table')) {
      const p = nearestFree(g, c.x, c.y, g.inHand || 'table');
      if (p) Object.assign(c, p);
    }
    const v = clamp(power, 0.01, 1) * VMAX * (g.brk ? BREAK_BOOST : 1);
    c.vx = Math.cos(angle) * v; c.vy = Math.sin(angle) * v;
    g.shot = { first: null, potted: [], rails: 0, brk: g.brk, open: g.open, onEight: onEight(g, g.turn), time: 0, power: clamp(power, 0.01, 1) };
    g.inHand = null;
    g.phase = 'roll';
    return true;
  }

  // One step of DT. Returns events: { t: 'hit', v, a, b } (two balls), { t: 'rail', v }, { t: 'pocket', n },
  // { t: 'end' } (all balls stopped, the rules applied: see g.last)
  function step(g) {
    if (g.phase !== 'roll') return [];
    const ev = [], balls = g.balls, s = g.shot;
    for (const b of balls) {
      if (!b.on || (!b.vx && !b.vy)) continue;
      b.x += b.vx * DT; b.y += b.vy * DT;
    }
    // Pockets: the centre crossed the line of a cushion
    for (const b of balls) {
      if (!b.on) continue;
      if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) {
        b.on = false; b.vx = b.vy = 0; s.potted.push(b.n); ev.push({ t: 'pocket', n: b.n });
      }
    }
    // Cushions (only between the pockets) and jaws
    for (const b of balls) {
      if (!b.on || (!b.vx && !b.vy)) continue;
      const inLong = b.y >= CG && b.y <= H - CG && Math.abs(b.y - H / 2) >= SG;
      const inShort = b.x >= CG && b.x <= W - CG;
      let hit = 0;
      if (inLong && b.x < R && b.vx < 0) { b.x = 2 * R - b.x; hit = -b.vx; b.vx = -b.vx * E_RAIL; b.vy *= RAIL_SLIDE; }
      else if (inLong && b.x > W - R && b.vx > 0) { b.x = 2 * (W - R) - b.x; hit = b.vx; b.vx = -b.vx * E_RAIL; b.vy *= RAIL_SLIDE; }
      if (inShort && b.y < R && b.vy < 0) { b.y = 2 * R - b.y; hit = Math.max(hit, -b.vy); b.vy = -b.vy * E_RAIL; b.vx *= RAIL_SLIDE; }
      else if (inShort && b.y > H - R && b.vy > 0) { b.y = 2 * (H - R) - b.y; hit = Math.max(hit, b.vy); b.vy = -b.vy * E_RAIL; b.vx *= RAIL_SLIDE; }
      for (const j of JAWS) {
        const dx = b.x - j.x, dy = b.y - j.y, d = Math.hypot(dx, dy);
        if (d >= R || d === 0) continue;
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn >= 0) continue;
        const tx = b.vx - vn * nx, ty = b.vy - vn * ny;
        b.vx = tx * RAIL_SLIDE - vn * E_RAIL * nx; b.vy = ty * RAIL_SLIDE - vn * E_RAIL * ny;
        b.x = j.x + nx * R; b.y = j.y + ny * R;
        hit = Math.max(hit, -vn);
      }
      if (hit) { s.rails++; ev.push({ t: 'rail', v: hit }); }
    }
    // Balls: exact contact point (moved back to the moment of touching), impulse along the line of centres
    for (let pass = 0; pass < 4; pass++) {
      let any = false;
      for (let i = 0; i < 16; i++) {
        const a = balls[i];
        if (!a.on) continue;
        for (let k = i + 1; k < 16; k++) {
          const b = balls[k];
          if (!b.on || (!a.vx && !a.vy && !b.vx && !b.vy)) continue;
          let dx = b.x - a.x, dy = b.y - a.y;
          const dd = dx * dx + dy * dy;
          if (dd >= 4 * R * R) continue;
          const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
          const closing = -(dx * rvx + dy * rvy);
          if (closing <= 0) continue;   // already moving apart
          // Back to the moment of contact: |d − dv·tb| = 2R
          const vv = rvx * rvx + rvy * rvy, dv = dx * rvx + dy * rvy;
          let tb = vv > 0 ? (dv + Math.sqrt(Math.max(0, dv * dv - vv * (dd - 4 * R * R)))) / vv : 0;
          if (!(tb >= 0 && tb <= DT * 1.5)) tb = 0;
          a.x -= a.vx * tb; a.y -= a.vy * tb; b.x -= b.vx * tb; b.y -= b.vy * tb;
          dx = b.x - a.x; dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1e-9, nx = dx / d, ny = dy / d;
          const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vn > 0) {
            const J = (1 + E_BALL) / 2 * vn;
            a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
            if (s.first === null && (i === 0 || k === 0)) s.first = i === 0 ? k : i;
            ev.push({ t: 'hit', v: vn, a: i, b: k });
            any = true;
          }
          a.x += a.vx * tb; a.y += a.vy * tb; b.x += b.vx * tb; b.y += b.vy * tb;
          // Rounding: never leave them overlapping
          const d2 = Math.hypot(b.x - a.x, b.y - a.y);
          if (d2 < 2 * R) {
            const push = (2 * R - d2) / 2 + 1e-6;
            a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
          }
        }
      }
      if (!any) break;
    }
    // Rolling resistance
    let moving = false;
    for (const b of balls) {
      if (!b.on || (!b.vx && !b.vy)) continue;
      const sp = Math.hypot(b.vx, b.vy), ns = sp - (ROLL + DRAG * sp) * DT;
      if (ns < STOP) { b.vx = b.vy = 0; continue; }
      b.vx *= ns / sp; b.vy *= ns / sp;
      moving = true;
    }
    g.time += DT; s.time += DT;
    if (!moving || s.time > MAX_SHOT) {
      for (const b of balls) b.vx = b.vy = 0;
      endShot(g);
      ev.push({ t: 'end' });
    }
    return ev;
  }

  /* ---------- 8-ball rules (simplified, see README) after every shot ---------- */
  function endShot(g) {
    const s = g.shot, me = g.turn, opp = 1 - me, P = s.potted;
    const scratch = P.includes(0), eight = P.includes(8), objs = P.filter(n => n !== 0 && n !== 8);
    let foul = null;
    if (scratch) foul = 'scratch';
    else if (s.first === null) foul = 'nohit';
    else if (!s.brk) {
      const ok = s.onEight ? s.first === 8 : s.open ? s.first !== 8 : groupOf(s.first) === g.groups[me];
      if (!ok) foul = 'wrong';
    }
    const res = { player: me, foul, potted: P.slice(), first: s.first, brk: s.brk, assigned: null, respot8: false, cont: false };
    g.shots++;
    g.brk = false;
    if (eight && !s.brk) {
      const won = s.onEight && !foul;
      g.winner = won ? me : opp;
      g.winReason = won ? 'eight' : s.onEight ? 'eightFoul' : 'eightEarly';
      g.phase = 'over'; g.inHand = null; g.last = res;
      return;
    }
    if (eight) { Object.assign(g.balls[8], spotFree(g, FOOT.x, FOOT.y), { on: true, vx: 0, vy: 0 }); res.respot8 = true; }
    if (!foul && g.open && !s.brk && objs.length) {
      const gr = groupOf(objs[0]);
      g.groups[me] = gr; g.groups[opp] = other(gr); g.open = false; res.assigned = gr;
    }
    if (!foul) res.cont = g.open ? objs.length > 0 : objs.some(n => groupOf(n) === g.groups[me]);
    if (scratch) Object.assign(g.balls[0], nearestFree(g, HOME.x, HOME.y, 'table'), { on: true, vx: 0, vy: 0 });
    g.inHand = foul ? 'table' : null;
    if (!res.cont) g.turn = opp;
    g.phase = 'aim';
    g.last = res;
  }
  // A pocketed ball back onto the table: on the spot, else the nearest free place behind it (towards the top)
  function spotFree(g, x, y) {
    for (let d = 0; d < H; d += 0.25) {
      for (const yy of [y - d, y + d]) if (yy > R && yy < H - R && canPlace(g, x, yy, 'table')) return { x, y: yy };
    }
    return nearestFree(g, x, y, 'table');
  }

  /* ---------- Aiming help: where the cue ball meets the first ball or cushion ---------- */
  function traceAim(g, angle) {
    const c = g.balls[0], dx = Math.cos(angle), dy = Math.sin(angle);
    let best = { t: Infinity, n: null };
    for (const b of g.balls) {
      if (!b.on || b.n === 0) continue;
      const ox = c.x - b.x, oy = c.y - b.y, bq = ox * dx + oy * dy, cq = ox * ox + oy * oy - 4 * R * R;
      const disc = bq * bq - cq;
      if (disc < 0) continue;
      const t = -bq - Math.sqrt(disc);
      if (t > 0 && t < best.t) best = { t, n: b.n };
    }
    // Cushions (the noses; good enough for the line)
    const walls = [dx < 0 ? (R - c.x) / dx : dx > 0 ? (W - R - c.x) / dx : Infinity, dy < 0 ? (R - c.y) / dy : dy > 0 ? (H - R - c.y) / dy : Infinity];
    const tw = Math.max(0, Math.min(...walls));
    if (best.n === null || tw < best.t) return { type: 'rail', x: c.x + dx * tw, y: c.y + dy * tw, dist: tw };
    const gx = c.x + dx * best.t, gy = c.y + dy * best.t, b = g.balls[best.n];
    const nx = (b.x - gx) / (2 * R), ny = (b.y - gy) / (2 * R), cos = dx * nx + dy * ny;
    // Object ball along the line of centres, cue ball along the tangent
    let tx = dx - cos * nx, ty = dy - cos * ny;
    const tl = Math.hypot(tx, ty);
    if (tl > 1e-6) { tx /= tl; ty /= tl; } else { tx = ty = 0; }
    return { type: 'ball', n: best.n, x: gx, y: gy, dist: best.t, obj: { x: nx, y: ny }, cue: { x: tx, y: ty }, cut: Math.acos(clamp(cos, -1, 1)) };
  }

  /* ---------- Simulation (computer, tests) ---------- */
  function clone(g) {
    const c = Object.assign({}, g, { balls: g.balls.map(b => Object.assign({}, b)), groups: g.groups.slice() });
    if (g.shot) c.shot = Object.assign({}, g.shot, { potted: g.shot.potted.slice() });
    return c;
  }
  // Plays a shot on a copy to the end; returns the copy (its `last` holds the outcome)
  function simulate(g, angle, power, place) {
    const c = clone(g);
    if (place) Object.assign(c.balls[0], place, { on: true });
    shoot(c, angle, power);
    for (let k = 0; c.phase === 'roll' && k < MAX_SHOT / DT + 10; k++) step(c);
    return c;
  }
  // Speed a ball needs to roll `dist` units and still have vEnd (integrated backwards with the rolling resistance)
  function speedFor(dist, vEnd = 0) {
    let v = Math.max(vEnd, 4);
    const dx = 0.25;
    for (let x = 0; x < dist; x += dx) v += (ROLL + DRAG * v) / v * dx;
    return v;
  }
  // Is the corridor from a to b free for a ball (radius R) – no other ball within 2R of the line
  function pathClear(g, ax, ay, bx, by, skip) {
    const lx = bx - ax, ly = by - ay, L2 = lx * lx + ly * ly || 1e-9;
    for (const b of g.balls) {
      if (!b.on || skip.includes(b.n)) continue;
      const t = clamp(((b.x - ax) * lx + (b.y - ay) * ly) / L2, 0, 1);
      if (Math.hypot(ax + lx * t - b.x, ay + ly * t - b.y) < 2 * R - 0.05) return false;
    }
    return true;
  }
  // Every direct pot of a target ball into a pocket from the cue ball position (ghost ball): angle, power, score
  function potShots(g, targets) {
    const c = g.balls[0], out = [];
    for (const n of targets) {
      const t = g.balls[n];
      if (!t.on) continue;
      for (const p of POCKETS) {
        let ux = p.x - t.x, uy = p.y - t.y;
        const d2 = Math.hypot(ux, uy);
        if (d2 < 0.5) continue;
        ux /= d2; uy /= d2;
        if (p.side && Math.abs(ux) < 0.55) continue;   // too flat for a side pocket
        const gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
        if (gx < R - 0.3 || gx > W - R + 0.3 || gy < R - 0.3 || gy > H - R + 0.3) continue;
        const cx = gx - c.x, cy = gy - c.y, d1 = Math.hypot(cx, cy);
        if (d1 < 0.5) continue;
        const cos = (cx * ux + cy * uy) / d1;
        if (cos < 0.2) continue;   // cut thinner than about 78°
        if (!pathClear(g, c.x, c.y, gx, gy, [0, n]) || !pathClear(g, t.x, t.y, p.x, p.y, [0, n])) continue;
        const vObj = speedFor(d2 + 3, 30), vCue = vObj / (cos * (1 + E_BALL) / 2);
        const v0 = speedFor(d1, vCue) * 1.05;
        const power = clamp(v0 / VMAX, 0.05, 1);
        let score = 100 * cos / ((d2 + 8) * (1 + d1 / 80)) * (p.side ? 0.8 : 1);
        if (v0 > VMAX) score *= 0.3;
        out.push({ n, pocket: POCKETS.indexOf(p), angle: Math.atan2(cy, cx), power, score, cos });
      }
    }
    return out.sort((a, b) => b.score - a.score);
  }
  // Was the simulated shot good for the player: no foul, not lost, a legal ball pocketed (the turn goes on)
  const goodOutcome = (c, me) => c.last && !c.last.foul && (c.phase === 'over' ? c.winner === me : c.last.cont);

  function gauss(rng) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // Where to put the cue ball in hand: straight behind a ghost ball, a little off line for an angle, if possible
  function aiPlace(g, L, rng) {
    const me = g.turn, area = g.inHand, targets = legalTargets(g, me);
    if (g.brk) return nearestFree(g, W / 2 + (rng() - 0.5) * 30 * (1 - L.place), HOME.y, 'kitchen');
    const opts = [];
    for (const n of targets) {
      const t = g.balls[n];
      for (const p of POCKETS) {
        let ux = p.x - t.x, uy = p.y - t.y;
        const d2 = Math.hypot(ux, uy);
        ux /= d2; uy /= d2;
        if (p.side && Math.abs(ux) < 0.55) continue;
        const gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
        for (const dist of [12, 20, 30]) for (const off of [0, 0.3, -0.3, 0.6, -0.6]) {
          const ca = Math.cos(off), sa = Math.sin(off), vx = ux * ca - uy * sa, vy = ux * sa + uy * ca;
          const x = gx - vx * dist, y = gy - vy * dist;
          if (!canPlace(g, x, y, area)) continue;
          const c = clone(g);
          Object.assign(c.balls[0], { x, y, on: true });
          const shots = potShots(c, [n]).filter(s => s.pocket === POCKETS.indexOf(p));
          if (shots.length) opts.push({ x, y, score: shots[0].score * (1 + 0.15 * (off === 0 ? 0 : 1)) });
        }
      }
    }
    if (!opts.length) return nearestFree(g, HOME.x, area === 'kitchen' ? HOME.y : H / 2, area);
    opts.sort((a, b) => b.score - a.score);
    // A weaker computer takes one of the better places, not always the best
    const k = Math.min(opts.length - 1, Math.floor(rng() * opts.length * (1 - L.place)));
    return { x: opts[k].x, y: opts[k].y };
  }

  /* The computer's shot: { place, angle, power, kind: 'break' | 'pot' | 'safety', n } – place is where it puts the
     cue ball in hand (or null). Plans on copies of the game; g itself is not changed. */
  function aiPlan(g, level = 'medium', rng = Math.random) {
    const L = LEVELS[level] || LEVELS.medium, me = g.turn;
    const place = g.inHand ? aiPlace(g, L, rng) : null;
    const base = clone(g);
    if (place) Object.assign(base.balls[0], place, { on: true });
    const c = base.balls[0], targets = legalTargets(base, me);
    const noisy = (plan) => Object.assign(plan, {
      place, angle: plan.angle + gauss(rng) * L.aim, power: clamp(plan.power * (1 + gauss(rng) * L.pow), 0.03, 1)
    });
    if (base.brk) {
      const apex = base.balls.filter(b => b.on && b.n !== 0).reduce((a, b) => b.y > a.y ? b : a);
      return noisy({ kind: 'break', n: apex.n, angle: Math.atan2(apex.y - c.y, apex.x - c.x) + (rng() - 0.5) * 0.01, power: level === 'easy' ? 0.8 : 1 });
    }
    const shots = potShots(base, targets).filter(s => s.cos >= L.minCos);
    let plan = null;
    if (L.check) {
      let best = -Infinity;
      for (const s of shots.slice(0, L.check)) {
        for (const f of L.position ? [0.8, 1, 1.25] : [1]) {
          const pw = clamp(s.power * f, 0.05, 1);
          const out = simulate(base, s.angle, pw);
          if (!goodOutcome(out, me)) continue;
          let v = s.score;
          // Position: how good is the best next shot from where the cue ball stops
          if (L.position && out.phase !== 'over') { const nx = potShots(out, legalTargets(out, me)); v += nx.length ? nx[0].score * 0.8 : 0; }
          if (v > best) { best = v; plan = { kind: 'pot', n: s.n, angle: s.angle, power: pw }; }
        }
      }
    } else if (shots.length) {
      const s = shots[Math.floor(rng() * Math.min(L.pick, shots.length))];
      plan = { kind: 'pot', n: s.n, angle: s.angle, power: s.power };
    }
    if (!plan) plan = safety(base, targets, L, rng);
    return noisy(plan);
  }
  // No pot: hit a legal ball straight on, softly (checked in the simulation) – else try directions until one is legal
  function safety(g, targets, L, rng) {
    const c = g.balls[0], me = g.turn, opts = [];
    for (const n of targets) {
      const t = g.balls[n];
      if (!pathClear(g, c.x, c.y, t.x, t.y, [0, n])) continue;
      const d = Math.hypot(t.x - c.x, t.y - c.y);
      opts.push({ kind: 'safety', n, angle: Math.atan2(t.y - c.y, t.x - c.x), power: clamp(speedFor(d + 25, 40) / VMAX, 0.08, 0.8), d });
    }
    opts.sort((a, b) => a.d - b.d);
    for (const o of opts.slice(0, 4)) {
      const out = simulate(g, o.angle, o.power);
      if (out.last && !out.last.foul && !(out.phase === 'over' && out.winner !== me)) return o;
    }
    // Kick shots: try directions until one is legal
    const n = 72;
    const start = rng() * 2 * Math.PI;
    for (let k = 0; k < n; k++) {
      const angle = start + 2 * Math.PI * k / n;
      for (const power of [0.45, 0.7]) {
        const out = simulate(g, angle, power);
        if (out.last && !out.last.foul && !(out.phase === 'over' && out.winner !== me)) return { kind: 'safety', n: out.last.first, angle, power };
      }
    }
    if (opts.length) return opts[0];
    const t = g.balls[targets[0]] || g.balls.find(b => b.on && b.n !== 0);
    return { kind: 'safety', n: t.n, angle: Math.atan2(t.y - c.y, t.x - c.x), power: 0.5 };
  }

  /* ---------- Saving a game between visits (only at rest) ---------- */
  function serialize(g) {
    return { v: 1, balls: g.balls.map(b => b.on ? [Math.round(b.x * 1000) / 1000, Math.round(b.y * 1000) / 1000] : null),
      turn: g.turn, groups: g.groups.slice(), open: g.open, brk: g.brk, inHand: g.inHand, shots: g.shots };
  }
  function restore(o) {
    if (!o || o.v !== 1 || !Array.isArray(o.balls) || o.balls.length !== 16) return null;
    const g = createGame({ rng: () => 0.5 });
    for (let n = 0; n < 16; n++) {
      const p = o.balls[n], b = g.balls[n];
      if (p === null) { b.on = false; continue; }
      if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
      b.x = clamp(p[0], R, W - R); b.y = clamp(p[1], R, H - R); b.on = true;
    }
    if (!g.balls[8].on) return null;
    if (!g.balls[0].on) Object.assign(g.balls[0], nearestFree(g, HOME.x, HOME.y, 'table'), { on: true });
    g.turn = o.turn === 1 ? 1 : 0;
    const gr = Array.isArray(o.groups) ? o.groups : [];
    g.open = !!o.open || !['solid', 'stripe'].includes(gr[0]);
    g.groups = g.open ? [null, null] : [gr[0], other(gr[0])];
    g.brk = !!o.brk;
    g.inHand = ['kitchen', 'table'].includes(o.inHand) ? o.inHand : null;
    g.shots = Math.max(0, Math.floor(o.shots) || 0);
    return g;
  }

  root.PoolEngine = {
    W, H, R, HEAD_Y, FOOT, HOME, DT, VMAX, BREAK_BOOST, ROLL, DRAG, E_BALL, E_RAIL, RAIL_SLIDE, CG, SG, POCKETS, JAWS, LEVELS,
    groupOf, createGame, rackSpots, remaining, onEight, legalTargets, canPlace, nearestFree, placeCue, shoot, step,
    traceAim, simulate, speedFor, potShots, aiPlan, clone, serialize, restore,
  };
})(typeof self !== 'undefined' ? self : this);
