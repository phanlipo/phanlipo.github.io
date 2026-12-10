/* Container beladen – calculation without DOM (globalThis.ContainerPacking, also loadable in Node via vm).
   Architecture and the reasoning behind the numbers: container-loading/README.md.

   floorPlan(L, W, a, b): the most pallets with the footprint a × b (either way round) on a floor L × W, as a
   guillotine pattern (every layout reachable by straight cuts through the whole area). For a container floor
   (at most three pallets across) that is the best layout there is. Dynamic programming over "raster points":
   lengths that are a sum of pallet sides (i·a + j·b) – only there can a cut make sense (Herz 1972). A state
   (X, Y) is a rectangle of raster lengths; it is either filled in one direction or cut in two parts, the rest
   of the cut rounded down to the next raster point. Returns { count, rects: [{ x, y, w, h }] } with x along
   the length (0 = front wall, L = door) and y across the width.

   load(c, p): the whole result for a container c and a pallet p (all mm/kg) – floor, layers, weight. */
(function (root) {
  'use strict';

  /** All sums i·a + j·b ≤ max (sorted, from 0) */
  function rasterPoints(max, a, b) {
    const set = new Set();
    for (let i = 0; i * a <= max; i++)
      for (let j = 0; i * a + j * b <= max; j++) set.add(i * a + j * b);
    return [...set].sort((x, y) => x - y);
  }

  /** Index of the largest raster point ≤ v (points sorted, points[0] = 0) */
  function floorIndex(points, v) {
    let lo = 0, hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid] <= v + 1e-9) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /** Guillotine optimum for every raster length X ≤ L at full width W (see above). */
  function guillotine(L, W, a, b) {
    const px = rasterPoints(L, Math.min(a, b), Math.max(a, b));
    const py = rasterPoints(W, Math.min(a, b), Math.max(a, b));
    const nx = px.length, ny = py.length;
    // best[i*ny+j]: pallets in px[i] × py[j]; how[…]: 0 = rows a along x, 1 = rows b along x,
    // 2 = cut across the length at px[arg], 3 = cut across the width at py[arg]
    const best = new Int32Array(nx * ny), how = new Int8Array(nx * ny), arg = new Int32Array(nx * ny);
    const restX = px.map(v => px.map(c => floorIndex(px, v - c)));
    const restY = py.map(v => py.map(c => floorIndex(py, v - c)));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const X = px[i], Y = py[j], k = i * ny + j;
        const h0 = Math.floor(X / a + 1e-9) * Math.floor(Y / b + 1e-9);
        const h1 = Math.floor(X / b + 1e-9) * Math.floor(Y / a + 1e-9);
        let v = h0, w = 0, m = 0;
        if (h1 > v) { v = h1; w = 1; }
        // cut across the length: left part px[c] × Y, right part the rest; symmetric, so up to half
        for (let c = 1; c < i && 2 * px[c] <= X + 1e-9; c++) {
          const s = best[c * ny + j] + best[restX[i][c] * ny + j];
          if (s > v) { v = s; w = 2; m = c; }
        }
        for (let c = 1; c < j && 2 * py[c] <= Y + 1e-9; c++) {
          const s = best[i * ny + c] + best[i * ny + restY[j][c]];
          if (s > v) { v = s; w = 3; m = c; }
        }
        best[k] = v; how[k] = w; arg[k] = m;
      }
    }
    const rects = (i, x0) => {
      const out = [];
      (function build(i, j, x0, y0) {
        const k = i * ny + j, X = px[i], Y = py[j];
        if (!best[k]) return;
        if (how[k] < 2) {
          const w = how[k] === 0 ? a : b, h = how[k] === 0 ? b : a;
          const cols = Math.floor(X / w + 1e-9), rows = Math.floor(Y / h + 1e-9);
          for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) out.push({ x: x0 + c * w, y: y0 + r * h, w, h });
        } else if (how[k] === 2) {
          build(arg[k], j, x0, y0);
          build(restX[i][arg[k]], j, x0 + px[arg[k]], y0);
        } else {
          build(i, arg[k], x0, y0);
          build(i, restY[j][arg[k]], x0, y0 + py[arg[k]]);
        }
      })(i, ny - 1, x0, 0);
      return out;
    };
    return { px, count: i => best[i * ny + ny - 1], rects };
  }

  /** Exact search on a short floor S × W: every placement at raster points, depth first with an area bound.
      Starts from a known count and only looks for more; stops after `budget` steps. Returns the steps used and,
      if it found more than `known`, the best layout. */
  function exact(S, W, a, b, known, budget) {
    const xs = rasterPoints(S, a, b), ys = rasterPoints(W, a, b);
    const pts = [];
    for (const x of xs) for (const y of ys) pts.push([x, y]);
    const placed = [], area = a * b, total = S * W;
    let best = known, bestRects = null, steps = 0, out = false;
    const fits = (x, y, w, h) => {
      if (x + w > S + 1e-9 || y + h > W + 1e-9) return false;
      for (const r of placed) if (x < r.x + r.w - 1e-9 && r.x < x + w - 1e-9 && y < r.y + r.h - 1e-9 && r.y < y + h - 1e-9) return false;
      return true;
    };
    (function dfs(from) {
      if (placed.length > best) { best = placed.length; bestRects = placed.map(r => ({ ...r })); }
      if (placed.length + Math.floor((total - placed.length * area) / area + 1e-9) <= best) return;
      for (let i = from; i < pts.length; i++) {
        if (++steps > budget) { out = true; return; }
        const [x, y] = pts[i];
        for (const [w, h] of [[a, b], [b, a]]) {
          if (w === h && h === b && a === b) continue;
          if (!fits(x, y, w, h)) continue;
          placed.push({ x, y, w, h });
          dfs(i);
          placed.pop();
          if (out) return;
        }
      }
    })(0);
    return { steps, count: bestRects ? best : known, rects: bestRects };
  }

  /**
   * The floor plan: sections one after another along the length, each either a guillotine pattern or,
   * for short sections (up to three pallet lengths), the exact best layout – there pallets can interlock
   * (e.g. ten 1200 × 1000 pallets in a 20' container instead of nine). A 1-D knapsack over the length
   * picks the best sequence of sections.
   */
  function floorPlan(L, W, a, b) {
    if (!(L > 0 && W > 0 && a > 0 && b > 0)) return { count: 0, rects: [] };
    const G = guillotine(L, W, a, b), px = G.px, n = px.length;
    // Exact sections: short lengths only (the search grows quickly), with a step budget for odd sizes
    const maxSection = 3 * Math.max(a, b), sections = [];
    let budget = 2000000;
    for (let i = 1; i < n && px[i] <= maxSection + 1e-9 && budget > 0; i++) {
      const r = exact(px[i], W, a, b, G.count(i), Math.min(budget, 300000));
      budget -= r.steps;
      if (r.rects) sections.push({ len: px[i], count: r.count, rects: r.rects });
    }
    // F[i]: most pallets in px[i] × W; choice: -1 = guillotine, else section index (+ rest behind it)
    const F = new Int32Array(n), pick = new Int32Array(n).fill(-1), rest = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      F[i] = G.count(i);
      sections.forEach((s, k) => {
        if (s.len > px[i] + 1e-9) return;
        const j = floorIndex(px, px[i] - s.len), v = s.count + F[j];
        if (v > F[i]) { F[i] = v; pick[i] = k; rest[i] = j; }
      });
    }
    const rects = [];
    let i = n - 1, x0 = 0;
    while (true) {
      if (pick[i] < 0) { rects.push(...G.rects(i, x0)); break; }
      const s = sections[pick[i]];
      for (const r of s.rects) rects.push({ x: r.x + x0, y: r.y, w: r.w, h: r.h });
      x0 += s.len; i = rest[i];
    }
    // Numbering runs from the front wall to the door
    rects.sort((p, q) => p.x - q.x || p.y - q.y);
    return { count: F[n - 1], rects };
  }

  /**
   * c: { length, width, height, doorWidth, doorHeight, payload }  (mm, kg; payload 0 = no limit)
   * p: { length, width, height, weight, stackable, maxLayers, gap, quantity }  (mm, kg; gap between pallets)
   * Returns the full result; problem = null or 'door-height' | 'door-width' | 'too-high' | 'too-big'.
   */
  function load(c, p) {
    const g = Math.max(0, p.gap || 0);
    // A gap between pallets: every pallet takes its gap along, the last one needs none
    const plan = floorPlan(c.length + g, c.width + g, p.length + g, p.width + g);
    const rects = plan.rects.map(r => ({ x: r.x, y: r.y, w: r.w - g, h: r.h - g }));
    let problem = null;
    if (p.height > c.height) problem = 'too-high';
    else if (c.doorHeight && p.height > c.doorHeight) problem = 'door-height';
    else if (c.doorWidth && Math.min(p.length, p.width) > c.doorWidth) problem = 'door-width';
    else if (!plan.count) problem = 'too-big';
    const perLayer = problem ? 0 : plan.count;
    const byHeight = Math.floor(c.height / p.height + 1e-9);
    const layers = problem ? 0 : (p.stackable ? Math.max(1, Math.min(p.maxLayers || 1, byHeight)) : 1);
    const bySpace = perLayer * layers;
    const byWeight = c.payload > 0 && p.weight > 0 ? Math.floor(c.payload / p.weight + 1e-9) : Infinity;
    const total = Math.min(bySpace, byWeight);
    // What stops more pallets: the weight, or else the space (floor or height/stacking)
    let limit = 'none';
    if (problem) limit = 'problem';
    else if (byWeight < bySpace) limit = 'weight';
    else if (p.stackable && layers < (p.maxLayers || 1)) limit = 'height';
    else limit = p.stackable ? 'layers' : 'floor';
    const usedLength = rects.reduce((m, r) => Math.max(m, r.x + r.w), 0);
    const floorArea = c.length * c.width, palletArea = p.length * p.width;
    const volume = floorArea * c.height;
    const res = {
      perLayer, layers, total, bySpace, byWeight: Number.isFinite(byWeight) ? byWeight : null, limit, problem,
      rects: problem ? [] : rects,
      weight: total * (p.weight || 0),
      payloadShare: c.payload > 0 ? total * (p.weight || 0) / c.payload : null,
      floorShare: problem ? 0 : perLayer * palletArea / floorArea,
      volumeShare: total * palletArea * p.height / volume,
      freeLength: problem ? c.length : Math.max(0, c.length - usedLength),
      containers: p.quantity > 0 && total > 0 ? Math.ceil(p.quantity / total) : null,
      lastContainer: p.quantity > 0 && total > 0 ? p.quantity - (Math.ceil(p.quantity / total) - 1) * total : null,
    };
    return res;
  }

  root.ContainerPacking = { floorPlan, load, rasterPoints, guillotine, exact };
})(globalThis);
