/* Glibber-Volleyball – court, physics and computer player without DOM, window.VolleyEngine. The page (app.js) and
   the tests use the same code. Architecture: jelly-volleyball/README.md

   Units: the court is W units wide, x to the right, y UP from the ground (y = 0); time in seconds. Player 0 plays
   on the left, player 1 on the right; the net stands at x = W / 2. A blob is a jelly dome; for collisions it is a
   circle of radius BLOB_R whose centre is BLOB_R above its feet. The page calls step() with the fixed time step DT,
   so the game runs the same on every device and in the tests. */
(function (root) {
  'use strict';
  const W = 400, NET_X = W / 2, NET_H = 80, NET_R = 3;
  const BLOB_R = 24, BALL_R = 9;
  const DT = 1 / 120;
  const G_BALL = 360, G_BLOB = 1100;    // gravity: the ball floats a little, the blobs land quickly
  const BLOB_SPEED = 160, JUMP_V = 340; // sideways speed, take-off speed (jump height ≈ 52)
  const HIT_SPEED = 290;                // a blob sends the ball off at this speed, away from its centre
  const WALL_E = 0.9, NET_E = 0.7, MAX_BALL = 420;
  const MAX_TOUCHES = 3;                // a side may touch the ball at most three times in a row
  const SERVE_Y = 100, SERVE_X = 100;   // the ball hangs over the serving side until someone touches it
  const PAUSE_POINT = 1.2;              // seconds between a point and the next serve
  // Every hit makes the rally a little faster: speeds × tempo, gravity × tempo² – the ball takes the same paths,
  // only quicker, until a blob can't get there in time
  const TEMPO_STEP = 0.06, MAX_TEMPO = 2;
  const CARRY = 0.3;                    // share of the blob's running speed the ball takes along (aiming by running)
  const LEVELS = {                      // computer player: share of the top speed, how often it looks again, aim
    easy: { speed: 0.6, react: 0.3, err: 18, jump: 0.55 },
    medium: { speed: 0.85, react: 0.14, err: 8, jump: 0.85 },
    hard: { speed: 1, react: 0.05, err: 2, jump: 1 },
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const away = side => side === 0 ? -1 : 1;   // direction from the net towards a side's back wall
  // Range of a blob's centre on its side
  const limits = side => side === 0 ? [BLOB_R, NET_X - NET_R - BLOB_R] : [NET_X + NET_R + BLOB_R, W - BLOB_R];

  function createGame({ pointsToWin = 10, server = 0 } = {}) {
    const g = {
      blobs: [0, 1].map(i => ({ x: 0, y: BLOB_R, vx: 0, vy: 0, touching: false })),
      input: [{ left: false, right: false, jump: false, speed: 1 }, { left: false, right: false, jump: false, speed: 1 }],
      ball: { x: 0, y: SERVE_Y, vx: 0, vy: 0 },
      score: [0, 0], pointsToWin, server, phase: 'serve', winner: null, timer: 0, time: 0,
      lastSide: null, touches: 0, hits: 0, tempo: 1, lastPoint: null,   // lastPoint: { side, why: 'ground' | 'touches' }
    };
    serve(g, server);
    return g;
  }
  function serve(g, side) {
    g.server = side; g.phase = 'serve'; g.timer = 0; g.lastSide = null; g.touches = 0; g.tempo = 1;
    g.blobs[0].x = 80; g.blobs[1].x = W - 80;
    for (const b of g.blobs) { b.y = BLOB_R; b.vx = 0; b.vy = 0; b.touching = false; }
    Object.assign(g.ball, { x: side === 0 ? SERVE_X : W - SERVE_X, y: SERVE_Y, vx: 0, vy: 0 });
  }
  function setInput(g, i, inp) { Object.assign(g.input[i], inp); }

  // The ball alone for dt: gravity, side walls, net. Shared with the prediction of the computer player.
  function ballStep(b, dt, ev, tempo = 1) {
    b.vy -= G_BALL * tempo * tempo * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < BALL_R) { b.x = BALL_R; if (b.vx < 0) { b.vx = -b.vx * WALL_E; if (ev) ev.push('wall'); } }
    else if (b.x > W - BALL_R) { b.x = W - BALL_R; if (b.vx > 0) { b.vx = -b.vx * WALL_E; if (ev) ev.push('wall'); } }
    // Net: a post of radius NET_R from the ground up to NET_H with a round top
    const cy = clamp(b.y, 0, NET_H), dx = b.x - NET_X, dy = b.y - cy, d = Math.hypot(dx, dy), min = BALL_R + NET_R;
    if (d < min) {
      const nx = d ? dx / d : (b.vx > 0 ? -1 : 1), ny = d ? dy / d : 0;
      b.x = NET_X + nx * min; b.y = cy + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= (1 + NET_E) * vn * nx; b.vy -= (1 + NET_E) * vn * ny; if (ev) ev.push('net'); }
    }
  }

  // One fixed step. Returns events: 'hit0'/'hit1', 'wall', 'net', 'point0'/'point1' (who scored), 'serve', 'over'
  function step(g) {
    const ev = [];
    if (g.phase === 'over') return ev;
    g.time += DT;
    // Blobs: run and jump; during the pause after a point they may still move
    g.blobs.forEach((b, i) => {
      const inp = g.input[i], [lo, hi] = limits(i);
      b.vx = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * BLOB_SPEED * clamp(inp.speed ?? 1, 0, 1);
      const ground = b.y <= BLOB_R + 1e-6;
      if (inp.jump && ground) b.vy = JUMP_V;
      b.vy -= G_BLOB * DT;
      b.x = clamp(b.x + b.vx * DT, lo, hi);
      b.y += b.vy * DT;
      if (b.y < BLOB_R) { b.y = BLOB_R; b.vy = 0; }
    });
    if (g.phase === 'point') {
      g.timer -= DT;
      if (g.timer <= 0) {
        if (Math.max(...g.score) >= g.pointsToWin) { g.phase = 'over'; g.winner = g.score[0] > g.score[1] ? 0 : 1; ev.push('over'); }
        else { serve(g, g.lastPoint.side); ev.push('serve'); }
      }
      return ev;
    }
    const ball = g.ball;
    if (g.phase === 'rally') ballStep(ball, DT, ev, g.tempo);
    // Blob against ball: the ball leaves the blob's surface at HIT_SPEED, away from its centre
    for (let i = 0; i < 2; i++) {
      const b = g.blobs[i], dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy), min = BLOB_R + BALL_R;
      if (d < min) {
        const nx = d ? dx / d : 0, ny = d ? dy / d : 1;
        ball.x = b.x + nx * min; ball.y = b.y + ny * min;
        if (!b.touching && g.phase === 'rally') g.tempo = Math.min(MAX_TEMPO, g.tempo + TEMPO_STEP);
        ball.vx = nx * HIT_SPEED * g.tempo + b.vx * CARRY; ball.vy = ny * HIT_SPEED * g.tempo;
        if (!b.touching) {
          b.touching = true;
          g.phase = 'rally'; g.hits++;
          if (g.lastSide === i) g.touches++; else { g.lastSide = i; g.touches = 1; }
          ev.push('hit' + i);
          if (g.touches > MAX_TOUCHES) { point(g, 1 - i, 'touches', ev); return ev; }
        }
      } else if (d > min + 2) b.touching = false;
    }
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > MAX_BALL * g.tempo) { ball.vx *= MAX_BALL * g.tempo / sp; ball.vy *= MAX_BALL * g.tempo / sp; }
    if (g.phase === 'rally' && ball.y <= BALL_R) {
      ball.y = BALL_R;
      point(g, ball.x < NET_X ? 1 : 0, 'ground', ev);
    }
    return ev;
  }
  function point(g, side, why, ev) {
    g.score[side]++;
    g.lastPoint = { side, why };
    g.phase = 'point'; g.timer = PAUSE_POINT;
    ev.push('point' + side);
  }

  // Where the ball will come down to height h on the way down, following its path with bounces (null: not within 4 s)
  function predict(g, h) {
    const b = { ...g.ball };
    if (g.phase === 'serve') return { x: b.x, t: 0 };
    for (let t = 0; t < 4; t += DT) {
      ballStep(b, DT, null, g.tempo);
      if (b.vy < 0 && b.y <= h) return { x: b.x, t };
    }
    return null;
  }

  // Where a hit from standing would send the ball: the blob stands off units behind the ball (seen from the net)
  // when the ball is at contact height above x. Returns the x where the ball comes down, or null if it falls back.
  const CONTACT_H = BLOB_R * 2 + BALL_R * 0.5;
  function landingOf(side, x, off, tempo = 1) {
    const dx = -away(side) * off, dy = CONTACT_H - BLOB_R, d = Math.hypot(dx, dy);
    const b = { x, y: CONTACT_H, vx: dx / d * HIT_SPEED * tempo, vy: dy / d * HIT_SPEED * tempo };
    for (let t = 0; t < 5 && b.y > BALL_R; t += DT) ballStep(b, DT, null, tempo);
    return b.x;
  }
  const OFFSETS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
  // The stronger the computer, the more it aims where the other blob is not; the weakest picks at random
  function chooseOffset(g, side, x, L, rng) {
    if (rng() > L.jump) return OFFSETS[Math.floor(rng() * OFFSETS.length)];
    const opp = g.blobs[1 - side].x, over = o => { const l = landingOf(side, x, o, g.tempo); return side === 0 ? l > NET_X + BALL_R : l < NET_X - BALL_R; };
    const ok = OFFSETS.filter(over);
    if (!ok.length) return 14;
    if (L.err > 10) return ok[Math.floor(rng() * ok.length)];
    let best = ok[0], bestD = -1;
    for (const o of ok) { const d = Math.abs(landingOf(side, x, o, g.tempo) - opp) + rng() * L.err * 4; if (d > bestD) { bestD = d; best = o; } }
    return best;
  }

  // Computer player: keys for one step. mem keeps its plan between steps, rng gives its small mistakes.
  function aiInput(g, side, level, mem, rng = Math.random) {
    const L = LEVELS[level] || LEVELS.medium, b = g.blobs[side], ball = g.ball, dir = away(side);
    const [lo, hi] = limits(side), home = side === 0 ? NET_X / 2 : NET_X + NET_X / 2;
    const mine = x => side === 0 ? x < NET_X : x > NET_X;
    mem.t = (mem.t || 0) - DT;
    let jump = false;
    if (g.phase === 'serve' && g.server === side) {
      // Under the hanging ball, a little towards the own back wall, then jump: the ball goes over the net
      if (mem.t <= 0) { mem.target = ball.x + dir * (8 + rng() * 6); mem.t = L.react; }
      if (Math.abs(b.x - mem.target) < 3) jump = true;
    } else if (g.phase === 'rally') {
      if (mem.t <= 0) {
        mem.t = L.react;
        const p = predict(g, CONTACT_H);
        if (p && mine(p.x)) {
          // Once per ball coming over: choose how far behind it to stand, that decides where the hit goes
          if (mem.plan !== g.hits) { mem.plan = g.hits; mem.off = chooseOffset(g, side, p.x, L, rng); }
          mem.target = p.x + dir * mem.off + (rng() - 0.5) * 2 * L.err;
          mem.coming = true;
        } else { mem.target = home; mem.coming = false; }
      }
      // Jump to meet a falling ball close above
      const dx = Math.abs(ball.x - b.x);
      if (mem.coming && mine(ball.x) && ball.vy < 0 && dx < 28 && ball.y < 150 && ball.y > 70 && rng() < L.jump * 0.2 + 0.05) jump = true;
      if (mem.coming && mine(ball.x) && ball.vy < 0 && dx < 18 && ball.y < 115 && ball.y > 60) jump = jump || rng() < L.jump;
    } else mem.target = home;
    const target = clamp(mem.target ?? home, lo, hi), d = target - b.x;
    return { left: d < -2, right: d > 2, jump, speed: L.speed * clamp(Math.abs(d) / 12, 0.25, 1) };
  }

  root.VolleyEngine = { W, NET_X, NET_H, NET_R, BLOB_R, BALL_R, DT, G_BALL, G_BLOB, BLOB_SPEED, JUMP_V, HIT_SPEED, WALL_E, NET_E, MAX_BALL,
    MAX_TOUCHES, SERVE_Y, SERVE_X, PAUSE_POINT, TEMPO_STEP, MAX_TEMPO, CARRY, LEVELS, CONTACT_H, limits, createGame, serve, setInput, ballStep, step, predict, landingOf, aiInput };
})(typeof self !== 'undefined' ? self : globalThis);
