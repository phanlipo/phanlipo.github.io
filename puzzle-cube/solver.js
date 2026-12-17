// Solvers for the puzzle cube (no DOM): 3×3 with Kociemba's two-phase algorithm (usually 18–23 turns), 2×2 optimal
// (at most 11 turns) with IDA*. Both work on "cubies" (corner and edge pieces with orientation) read from the sticker
// model in cube.js; the move tables are derived from that model too, so both always agree (checked in the tests).
// The tables take about a second to build, so the page runs this in solver-worker.js; larger cubes are solved by
// undoing the history (cube.js reverseSolution).
(function (root) {
  'use strict';
  const C = root.PuzzleCube;

  /* ---------- Pieces ---------- */
  // Corners URF UFL ULB UBR DFR DLF DBL DRB, edges UR UF UL UB DR DF DL DB FR FL BL BR (Kociemba's order)
  const CORNERS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
  const EDGES = [[1, 1, 0], [0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, -1, 0], [0, -1, 1], [-1, -1, 0], [0, -1, -1],
    [1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]];
  const unit = (a, s) => { const v = [0, 0, 0]; v[a] = s; return v; };
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  // Normals of a corner's stickers: the U/D one first, then clockwise seen from outside
  function cornerNormals(s) {
    const ny = unit(1, s[1]), nx = unit(0, s[0]), nz = unit(2, s[2]);
    return dot(cross(ny, nx), s) < 0 ? [ny, nx, nz] : [ny, nz, nx];
  }
  // Normals of an edge's stickers: the reference one (U/D, else F/B) first
  function edgeNormals(s) {
    const ns = [0, 1, 2].filter(a => s[a]).map(a => unit(a, s[a]));
    return s[1] ? [unit(1, s[1]), ns.find(v => !v[1])] : [unit(2, s[2]), unit(0, s[0])];
  }
  // Sticker indices of every piece position for a cube of size n
  function slots(n) {
    const g = C.geometry(n), k = n - 1;
    const at = (s, nn) => g.at([0, 1, 2].map(a => s[a] * k + nn[a]), nn);
    return {
      corners: CORNERS.map(s => cornerNormals(s).map(nn => at(s, nn))),
      edges: n === 3 ? EDGES.map(s => edgeNormals(s).map(nn => at(s, nn))) : [],
    };
  }
  // Colours (faces) of each piece in the solved cube, in slot order
  const HOME_C = CORNERS.map(s => cornerNormals(s).map(faceOf));
  const HOME_E = EDGES.map(s => edgeNormals(s).map(faceOf));
  function faceOf(nn) { const a = nn.findIndex(Boolean); return C.AXIS_FACE[a][nn[a] > 0 ? 1 : 0]; }

  // Sticker state → cubies. map[colour] = face it belongs to (from the centres on 3×3, from the DBL corner on 2×2).
  // Returns null if the stickers are not a reachable cube.
  function toCubies(state, n, map) {
    const sl = slots(n), cp = [], co = [], ep = [], eo = [];
    for (const st of sl.corners) {
      const c = st.map(i => map[state[i]]);
      const k = c.findIndex(x => x === 0 || x === 3);
      if (k < 0) return null;
      const r = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]];
      const j = HOME_C.findIndex(h => h[0] === r[0] && h[1] === r[1] && h[2] === r[2]);
      if (j < 0) return null;
      cp.push(j); co.push(k);
    }
    for (const st of sl.edges) {
      const c = st.map(i => map[state[i]]);
      let j = HOME_E.findIndex(h => h[0] === c[0] && h[1] === c[1]), o = 0;
      if (j < 0) { j = HOME_E.findIndex(h => h[0] === c[1] && h[1] === c[0]); o = 1; }
      if (j < 0) return null;
      ep.push(j); eo.push(o);
    }
    if (new Set(cp).size !== 8 || co.reduce((a, b) => a + b, 0) % 3) return null;
    if (n === 3) {
      if (new Set(ep).size !== 12 || eo.reduce((a, b) => a + b, 0) % 2) return null;
      if (parity(cp) !== parity(ep)) return null;
    }
    return { cp, co, ep, eo };
  }
  function parity(p) { let s = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) s++; return s & 1; }

  /* ---------- The 18 face turns as cubie changes ---------- */
  // Move index = face·3 + (k−1), k quarter turns clockwise (1, 2, 3 = counter-clockwise); faces U R F D L B
  const FACE_MOVE = f => { const a = [1, 0, 2, 1, 0, 2][f], pos = f < 3; return { a, l: pos ? 2 : 0, q: pos ? -1 : 1 }; };
  const moveOf = (m, n = 3) => { const f = (m / 3) | 0, k = (m % 3) + 1, b = FACE_MOVE(f); return { a: b.a, l: b.l === 2 ? n - 1 : 0, q: C.normQ(b.q * k) }; };
  let BASIC = null; // cubie effect of one clockwise quarter turn of each face
  function basic() {
    if (BASIC) return BASIC;
    const id = [0, 1, 2, 3, 4, 5];
    BASIC = [];
    for (let f = 0; f < 6; f++) BASIC.push(toCubies(C.apply(C.solved(3), 3, FACE_MOVE(f)), 3, id));
    return BASIC;
  }
  function multiply(a, b) { // a then b
    const r = { cp: [], co: [], ep: [], eo: [] };
    for (let i = 0; i < 8; i++) { r.cp[i] = a.cp[b.cp[i]]; r.co[i] = (a.co[b.cp[i]] + b.co[i]) % 3; }
    for (let i = 0; i < a.ep.length; i++) { r.ep[i] = a.ep[b.ep[i]]; r.eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2; }
    return r;
  }
  const identity = () => ({ cp: [0, 1, 2, 3, 4, 5, 6, 7], co: Array(8).fill(0), ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: Array(12).fill(0) });
  const applyMove = (c, m) => { const b = basic()[(m / 3) | 0]; for (let k = 0; k <= m % 3; k++) c = multiply(c, b); return c; };

  /* ---------- Coordinates ---------- */
  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
  const permRank = p => { let r = 0; const n = p.length; for (let i = 0; i < n; i++) { let s = 0; for (let j = i + 1; j < n; j++) if (p[j] < p[i]) s++; r += s * FACT[n - 1 - i]; } return r; };
  const permUnrank = (r, n) => {
    const left = [...Array(n).keys()], out = [];
    for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i], k = Math.floor(r / f); r %= f; out.push(left.splice(k, 1)[0]); }
    return out;
  };
  const BINOM = [];
  for (let i = 0; i <= 12; i++) { BINOM[i] = []; for (let j = 0; j <= 12; j++) BINOM[i][j] = j === 0 ? 1 : i === 0 ? 0 : BINOM[i - 1][j - 1] + (BINOM[i - 1][j] || 0); }
  const twist = c => { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + c.co[i]; return r; };
  const setTwist = (c, r) => { let s = 0; for (let i = 6; i >= 0; i--) { c.co[i] = r % 3; s += c.co[i]; r = Math.floor(r / 3); } c.co[7] = (3 - s % 3) % 3; };
  const flip = c => { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + c.eo[i]; return r; };
  const setFlip = (c, r) => { let s = 0; for (let i = 10; i >= 0; i--) { c.eo[i] = r & 1; s += c.eo[i]; r >>= 1; } c.eo[11] = s & 1; };
  // Positions of the four middle-layer edges (FR FL BL BR), 0–494
  const slice = c => { let r = 0, k = 0; for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) { k++; r += BINOM[i][k]; } return r; };
  const setSlice = (c, r) => {
    const pos = [];
    for (let k = 4, i = 11; k > 0; i--) if (BINOM[i][k] <= r) { r -= BINOM[i][k]; pos.unshift(i); k--; }
    let s = 8, o = 0;
    for (let i = 0; i < 12; i++) c.ep[i] = pos.includes(i) ? s++ : o++;
  };
  const cperm = c => permRank(c.cp);
  const setCperm = (c, r) => { c.cp = permUnrank(r, 8); };
  const eperm8 = c => permRank(c.ep.slice(0, 8));
  const setEperm8 = (c, r) => { c.ep = permUnrank(r, 8).concat([8, 9, 10, 11]); };
  const sperm = c => permRank(c.ep.slice(8).map(x => x - 8));
  const setSperm = (c, r) => { c.ep = [0, 1, 2, 3, 4, 5, 6, 7].concat(permUnrank(r, 4).map(x => x + 8)); };

  const P2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16]; // U U2 U' R2 F2 D D2 D' L2 B2
  function moveTable(size, set, get, moves) {
    const t = new Uint16Array(size * moves.length);
    for (let r = 0; r < size; r++) {
      for (let f = 0; f < 6; f++) {
        if (!moves.some(m => ((m / 3) | 0) === f)) continue;
        let c = identity(); set(c, r);
        for (let k = 0; k < 3; k++) {
          c = multiply(c, basic()[f]);
          const j = moves.indexOf(f * 3 + k);
          if (j >= 0) t[r * moves.length + j] = get(c);
        }
      }
    }
    return t;
  }
  // Breadth-first distances in a product of two coordinates
  function pruning(sizeA, tA, sizeB, tB, nm, startA, startB) {
    const t = new Int8Array(sizeA * sizeB).fill(-1);
    t[startA * sizeB + startB] = 0;
    let done = 1, d = 0;
    while (done < t.length) {
      let found = 0;
      for (let i = 0; i < t.length; i++) {
        if (t[i] !== d) continue;
        const a = (i / sizeB) | 0, b = i % sizeB;
        for (let m = 0; m < nm; m++) {
          const j = tA[a * nm + m] * sizeB + tB[b * nm + m];
          if (t[j] < 0) { t[j] = d + 1; found++; }
        }
      }
      if (!found) break;
      done += found; d++;
    }
    return t;
  }

  const ALL = [...Array(18).keys()];
  let T = null;
  function tables() {
    if (T) return T;
    const t0 = Date.now();
    T = {};
    T.twist = moveTable(2187, setTwist, twist, ALL);
    T.flip = moveTable(2048, setFlip, flip, ALL);
    T.slice = moveTable(495, setSlice, slice, ALL);
    T.cperm = moveTable(40320, setCperm, cperm, P2);
    T.eperm = moveTable(40320, setEperm8, eperm8, P2);
    T.sperm = moveTable(24, setSperm, sperm, P2);
    const s0 = slice(identity());
    T.p1a = pruning(2187, T.twist, 495, T.slice, 18, 0, s0);
    T.p1b = pruning(2048, T.flip, 495, T.slice, 18, 0, s0);
    T.p2a = pruning(40320, T.cperm, 24, T.sperm, 10, 0, 0);
    T.p2b = pruning(40320, T.eperm, 24, T.sperm, 10, 0, 0);
    T.ms = Date.now() - t0;
    return T;
  }

  // Canonical order: never the same face twice, and of two opposite faces U before D, R before L, F before B
  const skip = (f, last) => last >= 0 && (f === last || f === last - 3);

  /* ---------- 3×3: two-phase search ---------- */
  function solve3(c, { maxLength = 22, timeLimit = 800 } = {}) {
    const t = tables(), t0 = Date.now(), S1 = 495;
    let best = null;
    const p1 = [], p2 = [];
    const tw0 = twist(c), fl0 = flip(c), sl0 = slice(c);
    const h1 = (tw, fl, sl) => Math.max(t.p1a[tw * S1 + sl], t.p1b[fl * S1 + sl]);
    function phase2(cp, ep, sp, togo, last) {
      if (!togo) return cp === 0 && ep === 0 && sp === 0;
      for (let j = 0; j < 10; j++) {
        const m = P2[j], f = (m / 3) | 0;
        if (skip(f, last)) continue;
        const a = t.cperm[cp * 10 + j], b = t.eperm[ep * 10 + j], s = t.sperm[sp * 10 + j];
        if (Math.max(t.p2a[a * 24 + s], t.p2b[b * 24 + s]) >= togo) continue;
        p2.push(m);
        if (phase2(a, b, s, togo - 1, f)) return true;
        p2.pop();
      }
      return false;
    }
    function startPhase2() {
      let cc = c;
      for (const m of p1) cc = applyMove(cc, m);
      const cp = cperm(cc), ep = eperm8(cc), sp = sperm(cc);
      const limit = Math.min(best ? best.length - 1 - p1.length : maxLength - p1.length, 18);
      const last = p1.length ? (p1[p1.length - 1] / 3) | 0 : -1;
      for (let d = Math.max(t.p2a[cp * 24 + sp], t.p2b[ep * 24 + sp]); d <= limit; d++) {
        p2.length = 0;
        if (phase2(cp, ep, sp, d, last)) { best = p1.concat(p2); return true; }
      }
      return false;
    }
    let stop = false;
    function phase1(tw, fl, sl, togo, last) {
      if (stop) return;
      if (!togo) {
        // the last turn must leave phase 2's group, otherwise a shorter phase 1 exists
        if (p1.length) { const m = p1[p1.length - 1], f = (m / 3) | 0; if (f === 0 || f === 3 || m % 3 === 1) return; }
        startPhase2();
        if (best && (best.length <= 21 || Date.now() - t0 > timeLimit)) stop = true;
        return;
      }
      for (let m = 0; m < 18; m++) {
        const f = (m / 3) | 0;
        if (skip(f, last)) continue;
        const a = t.twist[tw * 18 + m], b = t.flip[fl * 18 + m], s = t.slice[sl * 18 + m];
        if (h1(a, b, s) >= togo) continue;
        p1.push(m);
        phase1(a, b, s, togo - 1, f);
        p1.pop();
        if (stop) return;
      }
    }
    for (let d = h1(tw0, fl0, sl0); d <= 12 && !stop; d++) {
      if (d === 0) { startPhase2(); if (best) break; continue; }
      phase1(tw0, fl0, sl0, d, -1);
      if (best && Date.now() - t0 > timeLimit) break;
    }
    return best;
  }

  /* ---------- 2×2: optimal IDA* with U R F (the DBL corner stays put) ---------- */
  const URF = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let T2 = null;
  function tables2() {
    if (T2) return T2;
    T2 = {};
    T2.cperm = moveTable(40320, setCperm, cperm, URF);
    T2.twist = moveTable(2187, setTwist, twist, URF);
    const bfs = (size, mt) => {
      const t = new Int8Array(size).fill(-1); t[0] = 0;
      for (let d = 0, found = 1; found; d++) {
        found = 0;
        for (let i = 0; i < size; i++) if (t[i] === d) for (let m = 0; m < 9; m++) { const j = mt[i * 9 + m]; if (t[j] < 0) { t[j] = d + 1; found++; } }
      }
      return t;
    };
    T2.pc = bfs(40320, T2.cperm);
    T2.pt = bfs(2187, T2.twist);
    return T2;
  }
  function solve2(c) {
    const t = tables2(), path = [];
    const search = (cp, tw, togo, last) => {
      if (!togo) return cp === 0 && tw === 0;
      for (let m = 0; m < 9; m++) {
        const f = (m / 3) | 0;
        if (f === last) continue;
        const a = t.cperm[cp * 9 + m], b = t.twist[tw * 9 + m];
        if (Math.max(t.pc[a], t.pt[b]) >= togo) continue;
        path.push(m);
        if (search(a, b, togo - 1, f)) return true;
        path.pop();
      }
      return false;
    };
    const cp = cperm(c), tw = twist(c);
    for (let d = Math.max(t.pc[cp], t.pt[tw]); d <= 14; d++) { path.length = 0; if (search(cp, tw, d, -1)) return path.slice(); }
    return null;
  }

  /* ---------- Entry: sticker state → list of cube.js moves ---------- */
  // Returns { moves } or { error: 'invalid' | 'size' }
  function solve(state, n, opts) {
    if (n === 3) {
      const map = [];
      for (let f = 0; f < 6; f++) map[state[f * 9 + 4]] = f;
      const c = toCubies(state, 3, map);
      if (!c) return { error: 'invalid' };
      const r = solve3(c, opts);
      if (!r) return { error: 'invalid' };
      return { moves: r.map(m => moveOf(m, 3)) };
    }
    if (n === 2) {
      // The DBL corner defines the faces: its stickers are D, L and B, their opposites U, R and F
      const sl = slots(2), dbl = sl.corners[6], map = [];
      const faces = cornerNormals(CORNERS[6]).map(faceOf);
      dbl.forEach((i, k) => { map[state[i]] = faces[k]; map[C.OPP[state[i]]] = C.OPP[faces[k]]; });
      if (map.filter(x => x !== undefined).length !== 6) return { error: 'invalid' };
      const c = toCubies(state, 2, map);
      if (!c) return { error: 'invalid' };
      const r = solve2(c);
      if (!r) return { error: 'invalid' };
      return { moves: r.map(m => moveOf(m, 2)) };
    }
    return { error: 'size' };
  }

  root.CubeSolver = { solve, tables, tables2, toCubies, slots, applyMove, identity, multiply, moveOf, twist, flip, slice, cperm, eperm8, sperm };
})(typeof window !== 'undefined' ? window : globalThis);
