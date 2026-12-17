// Cube model for N×N×N twisty cubes (no DOM, no three.js): stickers, layer turns, notation, scrambles,
// "solved" check and history simplification. Loaded by the page, the solver worker and the tests.
//
// Frame: x right, y up, z towards the viewer. Faces in the order U R F D L B (0–5); a sticker's value is the
// face index of its colour, so a solved cube has the value f on every sticker of face f.
// Sticker index = face·N² + row·N + col, rows/cols as in the usual net (U seen from above with B at the top,
// D seen from below with F at the top, the side faces upright).
// A move is { a, l, q }: axis a (0 x, 1 y, 2 z), layer l (0 … N−1 from the negative side) and q quarter turns
// counter-clockwise when looking from the positive end of the axis (q ∈ {1, −1, 2}).
(function (root) {
  'use strict';
  const FACES = 'URFDLB';
  // normal, right, down of each face in the net (see above)
  const FRAME = [
    [[0, 1, 0], [1, 0, 0], [0, 0, 1]],    // U
    [[1, 0, 0], [0, 0, -1], [0, -1, 0]],  // R
    [[0, 0, 1], [1, 0, 0], [0, -1, 0]],   // F
    [[0, -1, 0], [1, 0, 0], [0, 0, -1]],  // D
    [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],  // L
    [[0, 0, -1], [-1, 0, 0], [0, -1, 0]], // B
  ];
  const OPP = [3, 4, 5, 0, 1, 2];
  // Face of each axis/side: [negative, positive]
  const AXIS_FACE = [[4, 1], [3, 0], [5, 2]];
  const LEVELS = ['intro', 'easy', 'medium', 'hard', 'expert'];
  const LEVEL = {
    intro: { n: 3, scramble: 4 },
    easy: { n: 2, scramble: 12 },
    medium: { n: 3, scramble: 25 },
    hard: { n: 4, scramble: 40 },
    expert: { n: 5, scramble: 60 },
  };

  const rot = (v, a, q) => {
    let [x, y, z] = v;
    for (let k = 0; k < ((q % 4) + 4) % 4; k++) {
      if (a === 0) [y, z] = [-z, y];
      else if (a === 1) [x, z] = [z, -x];
      else [x, y] = [-y, x];
    }
    return [x, y, z];
  };

  const geoCache = new Map();
  // Geometry of size n: doubled integer positions of every sticker (surface) and its normal
  function geometry(n) {
    if (geoCache.has(n)) return geoCache.get(n);
    const pos = [], nor = [], index = new Map();
    const key = (p, q) => p.join(',') + '|' + q.join(',');
    for (let f = 0; f < 6; f++) {
      const [nn, r, d] = FRAME[f];
      for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
        const u = 2 * col - (n - 1), w = 2 * row - (n - 1);
        const p = [0, 1, 2].map(k => nn[k] * n + r[k] * u + d[k] * w);
        index.set(key(p, nn), pos.length);
        pos.push(p); nor.push(nn);
      }
    }
    // cubie coordinate (0 … n−1) of a sticker along an axis
    const coord = (i, a) => (pos[i][a] - nor[i][a] + (n - 1)) / 2;
    const moves = new Map();
    const g = { n, pos, nor, coord, count: 6 * n * n, perm(m) {
      const k = m.a + ',' + m.l + ',' + (((m.q % 4) + 4) % 4);
      if (moves.has(k)) return moves.get(k);
      const src = new Int16Array(g.count);
      for (let i = 0; i < g.count; i++) src[i] = i;
      for (let i = 0; i < g.count; i++) {
        if (coord(i, m.a) !== m.l) continue;
        const j = index.get(key(rot(pos[i], m.a, m.q), rot(nor[i], m.a, m.q)));
        src[j] = i;
      }
      moves.set(k, src);
      return src;
    }, at(p, q) { return index.get(key(p, q)); } };
    geoCache.set(n, g);
    return g;
  }

  const solved = n => { const s = new Uint8Array(6 * n * n); for (let i = 0; i < s.length; i++) s[i] = (i / (n * n)) | 0; return s; };
  function apply(state, n, m) {
    const src = geometry(n).perm(m), out = new Uint8Array(state.length);
    for (let i = 0; i < out.length; i++) out[i] = state[src[i]];
    return out;
  }
  const applyAll = (state, n, list) => list.reduce((s, m) => apply(s, n, m), state);
  // Solved = every face shows one colour (in any orientation of the whole cube)
  function isSolved(state, n) {
    const nn = n * n;
    for (let f = 0; f < 6; f++) for (let i = 1; i < nn; i++) if (state[f * nn + i] !== state[f * nn]) return false;
    return true;
  }
  const normQ = q => { q = ((q % 4) + 4) % 4; return q === 3 ? -1 : q; };
  const inverse = m => ({ a: m.a, l: m.l, q: m.q === 2 ? 2 : -m.q });
  const same = (x, y) => x.a === y.a && x.l === y.l && normQ(x.q) === normQ(y.q);

  // Notation: R, U', F2; deeper layers with their depth from that face (2R, 3U'); on 3×3 the middle layers M, E, S.
  // Positive faces (R U F) turn clockwise with q = −1, negative faces (L D B) with q = +1; M follows L, E follows D, S follows F.
  function name(m, n) {
    const mid = (n - 1) / 2;
    let face, depth = 1, cw;
    if (n === 3 && m.l === 1) { face = 'MES'[m.a]; cw = m.a === 2 ? -1 : 1; depth = 0; }
    else if (m.l > mid || (m.l === mid && n > 3)) { face = FACES[AXIS_FACE[m.a][1]]; depth = n - m.l; cw = -1; }
    else { face = FACES[AXIS_FACE[m.a][0]]; depth = m.l + 1; cw = 1; }
    const q = normQ(m.q);
    const suf = q === 2 ? '2' : q === cw ? '' : "'";
    return (depth > 1 ? depth : '') + face + suf;
  }
  function parse(s, n) {
    const r = /^([1-9]?)([URFDLBMES])(2|'|’)?$/.exec(String(s).trim());
    if (!r) return null;
    const depth = r[1] ? Number(r[1]) : 1, f = r[2];
    let a, l, cw;
    if ('MES'.includes(f)) {
      if (n !== 3 || r[1]) return null;
      a = 'MES'.indexOf(f); l = 1; cw = a === 2 ? -1 : 1;
    } else {
      const fi = FACES.indexOf(f);
      if (depth > n - 1 && !(depth === 1 && n === 1)) return null;
      a = [1, 0, 2, 1, 0, 2][fi];
      const pos = fi < 3;
      l = pos ? n - depth : depth - 1; cw = pos ? -1 : 1;
    }
    const q = r[3] === '2' ? 2 : r[3] ? -cw : cw;
    return { a, l, q };
  }
  const parseList = (text, n) => {
    const parts = String(text).trim().split(/\s+/).filter(Boolean), out = [];
    for (const p of parts) { const m = parse(p, n); if (!m) return { error: p }; out.push(m); }
    return { moves: out };
  };

  // Shorter equivalent list: neighbouring turns of the same layer merge, turns on one axis commute
  function simplify(list) {
    const out = [];
    for (const m0 of list) {
      const m = { a: m0.a, l: m0.l, q: normQ(m0.q) };
      let k = out.length - 1, merged = false;
      while (k >= 0 && out[k].a === m.a) {
        if (out[k].l === m.l) {
          const q = normQ(out[k].q + m.q);
          if (q === 0) out.splice(k, 1); else out[k].q = q;
          merged = true; break;
        }
        k--;
      }
      if (!merged && m.q) out.push(m);
    }
    return out;
  }
  // Undoes the whole history (scramble and the user's turns): always a valid solution
  const reverseSolution = history => simplify(history).reverse().map(inverse);

  // Random scramble without turning the same layer twice in a row or the same axis three times in a row
  function scramble(n, length, rand = Math.random) {
    for (;;) {
      const out = [];
      while (out.length < length) {
        const a = Math.floor(rand() * 3);
        const run = []; for (let k = out.length - 1; k >= 0 && out[k].a === a; k--) run.push(out[k].l);
        if (run.length >= 2) continue;
        const l = Math.floor(rand() * n);
        if (run.includes(l)) continue;
        if (n === 3 && l === 1) continue; // 3×3: face turns only, as in a usual scramble
        const q = [1, -1, 2][Math.floor(rand() * 3)];
        out.push({ a, l, q });
      }
      if (!isSolved(applyAll(solved(n), n, out), n)) return out;
    }
  }

  root.PuzzleCube = { FACES, FRAME, OPP, AXIS_FACE, LEVELS, LEVEL, geometry, solved, apply, applyAll, isSolved,
    normQ, inverse, same, name, parse, parseList, simplify, reverseSolution, scramble, rot };
})(typeof window !== 'undefined' ? window : globalThis);
