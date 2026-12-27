/* Obstkorb – rules and physics without DOM: round fruit falls, rolls and merges. See README.md.
   Units: the basket is W wide and H high, y points down, the rim (danger line) lies at LINE. */
(function (root) {
  'use strict';
  const W = 10, H = 13.5, LINE = 2.4, DROP_Y = 1.1, DT = 1 / 120, GRAVITY = 32, ITER = 8, WAIT = 0.55, OVER_T = 2;
  const R = [0.42, 0.58, 0.77, 0.94, 1.14, 1.36, 1.58, 1.82, 2.1, 2.42, 2.78];
  const KINDS = R.length, DROPS = 5;   // only the five smallest are handed out
  const worth = k => (k + 1) * (k + 2) / 2;   // points for making fruit k: 3, 6, 10 …
  const clampX = (x, k) => Math.min(W - R[k], Math.max(R[k], x));

  function createGame({ rng = Math.random, saved = null } = {}) {
    const g = { rng, fruit: [], nextId: 1, score: 0, merges: 0, biggest: 0, wait: 0, x: W / 2, over: false, danger: 0, acc: 0, time: 0 };
    const pick = () => Math.floor(g.rng() * DROPS);
    g.cur = pick(); g.next = pick();
    if (saved) {
      Object.assign(g, { score: saved.score, merges: saved.merges, biggest: saved.biggest, cur: saved.cur, next: saved.next });
      for (const [k, x, y] of saved.fruit) add(g, k, x, y);
    }
    return g;
  }
  function add(g, k, x, y) {
    const f = { id: g.nextId++, k, x: clampX(x, k), y, vx: 0, vy: 0, a: 0, age: 0, high: 0 };
    g.fruit.push(f); g.biggest = Math.max(g.biggest, k);
    return f;
  }
  const aim = (g, x) => { g.x = clampX(x, g.cur); };
  function drop(g) {
    if (g.over || g.wait > 0) return null;
    aim(g, g.x);
    const f = add(g, g.cur, g.x, DROP_Y);
    f.vy = 4;
    g.cur = g.next; g.next = Math.floor(g.rng() * DROPS); g.wait = WAIT;
    aim(g, g.x);
    return f;
  }

  // One fixed step: move, push apart, take the speed from the way really made, friction, then merge
  function tick(g, events) {
    const fs = g.fruit;
    g.time += DT; g.wait = Math.max(0, g.wait - DT);
    for (const f of fs) { f.px = f.x; f.py = f.y; f.vy += GRAVITY * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.age += DT; f.touch = false; }
    const pairs = [];
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const a = fs[i], b = fs[j], d = R[a.k] + R[b.k] + 0.1;
      if (Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d) pairs.push([a, b]);
    }
    const hits = new Set();
    for (let n = 0; n < ITER; n++) {
      for (const p of pairs) {
        const [a, b] = p, need = R[a.k] + R[b.k];
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= need) continue;
        if (d < 1e-6) { dx = a.id % 2 ? 1e-3 : -1e-3; dy = 1e-3; d = Math.hypot(dx, dy); }
        const ma = R[a.k] ** 2, mb = R[b.k] ** 2, push = (need - d) / d / (ma + mb);
        a.x -= dx * push * mb; a.y -= dy * push * mb; b.x += dx * push * ma; b.y += dy * push * ma;
        hits.add(p); a.touch = b.touch = true;
      }
      for (const f of fs) {
        const r = R[f.k];
        if (f.x < r) f.x = r; else if (f.x > W - r) f.x = W - r;
        if (f.y > H - r) { f.y = H - r; f.floor = true; f.touch = true; }
      }
    }
    for (const f of fs) {
      const max = 26;
      f.vx = Math.max(-max, Math.min(max, (f.x - f.px) / DT)); f.vy = Math.max(-max, Math.min(max, (f.y - f.py) / DT));
      if (f.touch) { f.vx *= 0.995; f.vy *= 0.995; }
      if (f.floor) { f.vx *= 0.985; f.floor = false; }
      f.a += f.vx * DT / R[f.k];
    }
    // Merge touching fruit of one kind, the lowest pair first; a fruit merges once per step
    const same = [...hits].filter(([a, b]) => a.k === b.k).sort((p, q) => Math.max(q[0].y, q[1].y) - Math.max(p[0].y, p[1].y)), gone = new Set();
    for (const [a, b] of same) {
      if (gone.has(a) || gone.has(b)) continue;
      gone.add(a); gone.add(b);
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, last = a.k === KINDS - 1;
      g.merges++;
      const pts = last ? 2 * worth(KINDS - 1) : worth(a.k + 1);
      g.score += pts;
      if (!last) { const f = add(g, a.k + 1, x, y); f.age = 0.3; }
      events.push({ type: 'merge', k: last ? null : a.k + 1, x, y, points: pts });
    }
    if (gone.size) g.fruit = g.fruit.filter(f => !gone.has(f));
    // Over: a fruit reaches above the rim for OVER_T seconds; one that has just been dropped does not count yet
    g.danger = 0;
    for (const f of g.fruit) {
      f.high = f.age > 0.9 && f.y - R[f.k] < LINE ? f.high + DT : 0;
      g.danger = Math.max(g.danger, f.high / OVER_T);
    }
    if (g.danger >= 1) { g.over = true; events.push({ type: 'over' }); }
  }
  function step(g, dt) {
    const events = [];
    g.acc += dt;
    while (g.acc >= DT - 1e-9 && !g.over) { g.acc -= DT; tick(g, events); }
    return events;
  }
  const r2 = n => Math.round(n * 1000) / 1000;
  const freeze = g => ({ score: g.score, merges: g.merges, biggest: g.biggest, cur: g.cur, next: g.next, fruit: g.fruit.map(f => [f.k, r2(f.x), r2(f.y)]) });
  const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const okSaved = s => !!s && int(s.score, 1e9) && int(s.merges, 1e9) && int(s.biggest, KINDS - 1) && int(s.cur, DROPS - 1) && int(s.next, DROPS - 1)
    && Array.isArray(s.fruit) && s.fruit.length < 300 && s.fruit.every(f => Array.isArray(f) && int(f[0], KINDS - 1) && f[1] >= 0 && f[1] <= W && f[2] >= -5 && f[2] <= H);

  root.FruitEngine = { W, H, LINE, DROP_Y, R, KINDS, DROPS, DT, WAIT, OVER_T, worth, createGame, add, aim, drop, step, freeze, okSaved };
})(typeof self !== 'undefined' ? self : globalThis);
