/* Edelstein-Tausch – rules without DOM: board, matches, special stones, falling, goals. See README.md.
   swap() returns the steps for the animation; the game itself is already finished with the move then. */
(function (root) {
  'use strict';
  const COLORS = 6, CASCADES = 60;
  // Cells are indices y * w + x. A stone: { id, c (0…5, -1 = rainbow), s: null | 'row' | 'col' | 'bomb' | 'star' }

  function createGame({ level = null, rng = Math.random, board = null } = {}) {
    const map = level ? level.map : Array(8).fill('.......');
    const w = map[0].length, h = map.length;
    const g = {
      w, h, rng, colors: (level && level.colors) || COLORS, cells: Array(w * h).fill(null), hole: [], ice: [], nextId: 1,
      score: 0, moves: level ? level.moves : null, used: 0, level,
      collect: level && level.collect ? { ...level.collect } : null, target: (level && level.score) || 0, over: null
    };
    for (let i = 0; i < w * h; i++) {
      const ch = map[Math.floor(i / w)][i % w];
      g.hole[i] = ch === '#';
      g.ice[i] = ch === '1' ? 1 : ch === '2' ? 2 : 0;
    }
    g.iceTotal = g.ice.reduce((a, b) => a + b, 0);
    if (board) board.forEach((p, i) => { if (!g.hole[i]) g.cells[i] = stone(g, p[0], p[1] || null); });
    else fill(g);
    return g;
  }
  const stone = (g, c, s = null) => ({ id: g.nextId++, c, s });
  const color = g => Math.floor(g.rng() * g.colors);
  const at = (g, x, y) => x < 0 || y < 0 || x >= g.w || y >= g.h ? null : g.cells[y * g.w + x];

  // New board without finished rows and with at least one possible move
  function fill(g) {
    do {
      for (let i = 0; i < g.cells.length; i++) {
        if (g.hole[i]) continue;
        const x = i % g.w, y = Math.floor(i / g.w), no = new Set();
        const a = at(g, x - 1, y), b = at(g, x - 2, y), c = at(g, x, y - 1), d = at(g, x, y - 2);
        if (a && b && a.c === b.c) no.add(a.c);
        if (c && d && c.c === d.c) no.add(c.c);
        let k; do k = color(g); while (no.has(k));
        g.cells[i] = stone(g, k);
      }
    } while (!hint(g));
  }

  // Runs of three or more; overlapping runs of one colour form a group
  function groups(g) {
    const runs = [];
    const scan = (n, m, idx, dir) => {
      for (let a = 0; a < n; a++) {
        let run = [];
        for (let b = 0; b <= m; b++) {
          const i = b < m ? idx(a, b) : -1, p = i >= 0 ? g.cells[i] : null;
          if (p && p.c >= 0 && run.length && g.cells[run[0]].c === p.c) run.push(i);
          else { if (run.length >= 3) runs.push({ dir, cells: run }); run = p && p.c >= 0 ? [i] : []; }
        }
      }
    };
    scan(g.h, g.w, (y, x) => y * g.w + x, 'row');
    scan(g.w, g.h, (x, y) => y * g.w + x, 'col');
    const out = [];
    for (const r of runs) {
      const touching = out.filter(o => o.cells.some(i => r.cells.includes(i)));
      const merged = { runs: [r], cells: [...r.cells] };
      for (const o of touching) { merged.runs.push(...o.runs); merged.cells.push(...o.cells); out.splice(out.indexOf(o), 1); }
      merged.cells = [...new Set(merged.cells)];
      out.push(merged);
    }
    return out;
  }
  // Which special stone a group leaves behind, and where
  function reward(group, prefer) {
    const long = Math.max(...group.runs.map(r => r.cells.length)), both = new Set(group.runs.map(r => r.dir)).size > 1;
    const s = long >= 5 ? 'star' : both ? 'bomb' : long === 4 ? group.runs[0].dir : null;
    if (!s) return null;
    let cell = prefer.find(i => group.cells.includes(i));
    if (cell === undefined) {
      const cross = group.cells.find(i => group.runs.filter(r => r.cells.includes(i)).length > 1);
      cell = cross !== undefined ? cross : group.runs[0].cells[Math.floor(group.runs[0].cells.length / 2)];
    }
    return { s, cell };
  }

  const box = (g, i, r) => {
    const x = i % g.w, y = Math.floor(i / g.w), out = [];
    for (let b = Math.max(0, y - r); b <= Math.min(g.h - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(g.w - 1, x + r); a++) out.push(b * g.w + a);
    return out;
  };
  const line = (g, i, dir, r = 0) => {
    const x = i % g.w, y = Math.floor(i / g.w);
    return g.cells.map((_, k) => k).filter(k => Math.abs(dir === 'row' ? Math.floor(k / g.w) - y : k % g.w - x) <= r);
  };
  const ofColor = (g, c) => g.cells.map((p, k) => p && p.c === c ? k : -1).filter(k => k >= 0);
  function commonColor(g) {
    const n = Array(COLORS).fill(0);
    for (const p of g.cells) if (p && p.c >= 0) n[p.c]++;
    return n.indexOf(Math.max(...n));
  }

  // Remove cells; special stones among them set off more. Returns the animation step.
  function clear(g, cells, gifts, mult, spent = []) {
    const done = new Set(), queue = [...cells], fx = [], used = new Set(spent);
    while (queue.length) {
      const i = queue.pop(), p = g.cells[i];
      if (done.has(i) || !p) continue;
      done.add(i);
      if (!p.s || used.has(i)) continue;
      fx.push({ s: p.s, cell: i, c: p.c });
      queue.push(...(p.s === 'bomb' ? box(g, i, 1) : p.s === 'star' ? ofColor(g, commonColor(g)) : line(g, i, p.s)));
    }
    const gone = [], ice = [];
    for (const i of done) {
      const p = g.cells[i];
      gone.push({ cell: i, id: p.id, c: p.c });
      if (g.ice[i]) { g.ice[i]--; ice.push(i); }
      if (g.collect && g.collect[p.c] > 0) g.collect[p.c]--;
      g.cells[i] = null;
    }
    const points = gone.length * 10 * mult;
    g.score += points;
    const made = [];
    for (const f of gifts) { g.cells[f.cell] = stone(g, f.s === 'star' ? -1 : f.c, f.s); made.push({ cell: f.cell, ...g.cells[f.cell] }); }
    return { type: 'clear', gone, ice, made, fx, points, mult };
  }
  // Stones drop past holes; new ones come from above
  function fall(g) {
    const moved = [], born = [];
    for (let x = 0; x < g.w; x++) {
      const col = [];
      for (let y = g.h - 1; y >= 0; y--) if (!g.hole[y * g.w + x]) col.push(y * g.w + x);
      let k = 0;
      for (const from of col) {
        const p = g.cells[from];
        if (!p) continue;
        const to = col[k++];
        if (to !== from) { g.cells[to] = p; g.cells[from] = null; moved.push({ id: p.id, from, to }); }
      }
      for (let n = 1; k < col.length; k++, n++) { const p = g.cells[col[k]] = stone(g, color(g)); born.push({ ...p, cell: col[k], above: n }); }
    }
    return { type: 'fall', moved, born };
  }

  function wouldMatch(g, i, c) {
    const x = i % g.w, y = Math.floor(i / g.w);
    const run = (dx, dy) => { let n = 0; for (let k = 1; ; k++) { const p = at(g, x + dx * k, y + dy * k); if (!p || p.c !== c) return n; n++; } };
    return run(-1, 0) + run(1, 0) >= 2 || run(0, -1) + run(0, 1) >= 2;
  }
  const adjacent = (g, a, b) => Math.abs(a % g.w - b % g.w) + Math.abs(Math.floor(a / g.w) - Math.floor(b / g.w)) === 1;
  function valid(g, a, b) {
    const p = g.cells[a], q = g.cells[b];
    if (!p || !q || !adjacent(g, a, b)) return false;
    if (p.s === 'star' || q.s === 'star' || (p.s && q.s)) return true;
    if (p.c === q.c) return false;
    g.cells[a] = q; g.cells[b] = p;
    const ok = wouldMatch(g, a, q.c) || wouldMatch(g, b, p.c);
    g.cells[a] = p; g.cells[b] = q;
    return ok;
  }
  function moves(g) {
    const out = [];
    for (let i = 0; i < g.cells.length; i++) {
      if (i % g.w < g.w - 1 && valid(g, i, i + 1)) out.push([i, i + 1]);
      if (i + g.w < g.cells.length && valid(g, i, i + g.w)) out.push([i, i + g.w]);
    }
    return out;
  }
  const hint = g => moves(g)[0] || null;

  // Two special stones swapped with each other: cells to remove
  function combo(g, a, b) {
    const p = g.cells[a], q = g.cells[b], all = g.cells.map((_, i) => i);
    if (p.s === 'star' && q.s === 'star') return { cells: all, spent: [a, b] };
    if (p.s === 'star' || q.s === 'star') {
      const star = p.s === 'star' ? a : b, other = p.s === 'star' ? q : p, hits = ofColor(g, other.c);
      if (other.s) for (const i of hits) if (!g.cells[i].s) g.cells[i].s = other.s === 'bomb' ? 'bomb' : g.rng() < 0.5 ? 'row' : 'col';
      return { cells: [star, ...hits], spent: [star] };
    }
    const lines = r => [...line(g, b, 'row', r), ...line(g, b, 'col', r)];
    const cells = p.s === 'bomb' && q.s === 'bomb' ? box(g, b, 2) : p.s === 'bomb' || q.s === 'bomb' ? lines(1) : lines(0);
    return { cells: [a, b, ...cells], spent: [a, b] };
  }

  const goalsLeft = g => ({
    score: Math.max(0, g.target - g.score),
    collect: g.collect ? { ...g.collect } : null,
    ice: g.ice.reduce((a, b) => a + b, 0)
  });
  const reached = g => { const l = goalsLeft(g); return !l.score && !l.ice && (!l.collect || Object.values(l.collect).every(n => !n)); };
  // Three stars with a third of the moves to spare, two with a sixth
  const stars = g => { const k = (g.moves - g.used) / g.moves; return k >= 1 / 3 ? 3 : k >= 1 / 6 ? 2 : 1; };

  function swap(g, a, b) {
    if (g.over || !valid(g, a, b)) return { ok: false, steps: g.cells[a] && g.cells[b] && !g.over && adjacent(g, a, b) ? [{ type: 'back', a, b }] : [] };
    const steps = [{ type: 'swap', a, b }];
    const special = (g.cells[a].s && g.cells[b].s) || g.cells[a].s === 'star' || g.cells[b].s === 'star';
    [g.cells[a], g.cells[b]] = [g.cells[b], g.cells[a]];
    g.used++;
    let mult = 1;
    if (special) { const c = combo(g, a, b); steps.push(clear(g, c.cells, [], mult++, c.spent), fall(g)); }
    for (let n = 0; n < CASCADES; n++) {
      const gs = groups(g);
      if (!gs.length) break;
      const gifts = gs.map(x => { const r = reward(x, n || special ? [] : [b, a]); return r && { ...r, c: g.cells[r.cell].c }; }).filter(Boolean);
      steps.push(clear(g, gs.flatMap(x => x.cells), gifts, Math.min(mult++, 5)), fall(g));
    }
    if (g.level && reached(g)) g.over = 'won';
    else if (g.moves !== null && g.used >= g.moves) g.over = 'lost';
    else if (!hint(g)) steps.push(shuffle(g));
    return { ok: true, steps };
  }
  // No move left: the same stones in a new order (after many failed tries new ones)
  function shuffle(g) {
    const slots = g.cells.map((p, i) => p ? i : -1).filter(i => i >= 0), list = slots.map(i => g.cells[i]);
    let ok = false;
    for (let n = 0; n < 200 && !ok; n++) {
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(g.rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      slots.forEach((i, k) => { g.cells[i] = list[k]; });
      ok = !groups(g).length && !!hint(g);
    }
    if (!ok) fill(g);
    return { type: 'shuffle' };
  }
  // The board as plain data (endless game kept across reloads)
  const freeze = g => ({ board: g.cells.map(p => p && [p.c, p.s]), score: g.score, used: g.used });

  root.GemEngine = { COLORS, createGame, swap, valid, moves, hint, groups, goalsLeft, reached, stars, freeze };
})(typeof self !== 'undefined' ? self : globalThis);
