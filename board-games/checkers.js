/* Checkers (2 players on the dark squares of an 8 × 8 board), German rules: men move one square diagonally
   forward and capture forwards and backwards, capturing is compulsory (any capture, not the longest), a capture
   goes on as long as it can, kings move and capture any distance ("flying"). A man that reaches the far row at the
   end of its move becomes a king. Rules, computer player and board. Contract: board-games/README.md.
   Squares: index r * 8 + c, row 0 at the top; seat 0 starts at the bottom and moves up. Board values: 0 empty,
   1 man / 2 king of seat 0, -1 / -2 of seat 1. A move { a: 'move', p: [from, stop, …, to] } lists every square the
   piece lands on (several stops = several captures). */
(function () {
  'use strict';
  const B = window.BoardGames;
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const QUIET_DRAW = 50;       // plies in a row with only kings moving and nothing captured → draw
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const sign = s => s === 0 ? 1 : -1;
  const sq = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));

  function setup(n, seed, opts, first) {
    const b = new Array(64).fill(0);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) {
      if (r < 3) b[r * 8 + c] = -1; else if (r > 4) b[r * 8 + c] = 1;
    }
    return { n: 2, rs: seed, b, turn: (first | 0) % 2, quiet: 0, end: null, last: null, moves: 0 };
  }

  /* ---------- Move generation on a plain board array (also used by the search) ---------- */
  /** Captures of the piece on `from` (already lifted off the board): every complete sequence */
  function jumps(b, sg, king, pos, path, taken, out) {
    const r = pos >> 3, c = pos & 7;
    let more = false;
    for (const [dr, dc] of DIAG) {
      let r1 = r + dr, c1 = c + dc;
      if (king) while (inside(r1, c1) && b[r1 * 8 + c1] === 0) { r1 += dr; c1 += dc; }
      if (!inside(r1, c1)) continue;
      const over = r1 * 8 + c1;
      if (b[over] * sg >= 0 || taken.includes(over)) continue;      // own piece, empty (cannot be) or jumped already
      let r2 = r1 + dr, c2 = c1 + dc;
      while (inside(r2, c2) && b[r2 * 8 + c2] === 0) {
        const to = r2 * 8 + c2;
        more = true;
        jumps(b, sg, king, to, [...path, to], [...taken, over], out);
        if (!king) break;
        r2 += dr; c2 += dc;
      }
    }
    if (!more && taken.length) out.push(path);
  }
  /** All moves of seat s: { caps: true, list: [paths] } – captures if there are any, else simple moves */
  function gen(b, s) {
    const sg = sign(s), fwd = s === 0 ? -1 : 1, caps = [], quiet = [];
    for (let i = 0; i < 64; i++) {
      const v = b[i] * sg;
      if (v <= 0) continue;
      b[i] = 0;
      jumps(b, sg, v === 2, i, [i], [], caps);
      b[i] = v * sg;
      if (caps.length) continue;
      const r = i >> 3, c = i & 7;
      for (const [dr, dc] of DIAG) {
        if (v === 1 && dr !== fwd) continue;
        let r1 = r + dr, c1 = c + dc;
        while (inside(r1, c1) && b[r1 * 8 + c1] === 0) {
          quiet.push([i, r1 * 8 + c1]);
          if (v === 1) break;
          r1 += dr; c1 += dc;
        }
      }
    }
    return caps.length ? { caps: true, list: caps } : { caps: false, list: quiet };
  }
  /** Squares jumped on the way of a path (the one piece between two stops) */
  function takenOn(b, p) {
    const out = [];
    for (let k = 1; k < p.length; k++) {
      const a = p[k - 1], z = p[k], dr = Math.sign((z >> 3) - (a >> 3)), dc = Math.sign((z & 7) - (a & 7));
      for (let r = (a >> 3) + dr, c = (a & 7) + dc; r * 8 + c !== z; r += dr, c += dc) if (b[r * 8 + c]) { out.push(r * 8 + c); break; }
    }
    return out;
  }
  /** Board after a path (new array); a man ending on the far row becomes a king */
  function play(b, p) {
    const nb = b.slice(), from = p[0], to = p[p.length - 1];
    let v = nb[from];
    for (const t of takenOn(b, p)) nb[t] = 0;
    nb[from] = 0;
    if (Math.abs(v) === 1 && (to >> 3) === (v > 0 ? 0 : 7)) v *= 2;
    nb[to] = v;
    return nb;
  }

  /* ---------- Contract ---------- */
  const turn = st => st.end ? -1 : st.turn;
  function moves(st, seat) {
    if (st.end || seat !== st.turn) return [];
    return gen(st.b, seat).list.map(p => ({ a: 'move', p }));
  }
  function apply(st, seat, m) {
    st.moves++;
    const taken = takenOn(st.b, m.p), man = Math.abs(st.b[m.p[0]]) === 1;
    const before = st.b[m.p[0]];
    st.b = play(st.b, m.p);
    const crowned = Math.abs(before) === 1 && Math.abs(st.b[m.p[m.p.length - 1]]) === 2;
    st.quiet = taken.length || man ? 0 : st.quiet + 1;
    st.last = { p: seat, path: m.p.slice(), taken, crowned };
    st.turn = 1 - seat;
    if (!gen(st.b, st.turn).list.length) st.end = [seat];
    else if (st.quiet >= QUIET_DRAW) { st.end = [0, 1]; st.last.draw = true; }
  }
  function result(st) {
    if (!st.end) return null;
    return { winners: st.end.slice(), scores: [0, 1].map(p => st.end.length === 1 && st.end[0] === p ? 1 : 0) };
  }
  const count = (b, s) => { let men = 0, kings = 0; for (const v of b) { const w = v * sign(s); if (w === 1) men++; else if (w === 2) kings++; } return { men, kings }; };

  /* ---------- Computer: alpha-beta search with captures searched to the end ---------- */
  const WIN = 100000;
  function evaluate(b, s) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const v = b[i];
      if (!v) continue;
      const own = v > 0 ? 0 : 1, r = i >> 3, c = i & 7;
      let w;
      if (Math.abs(v) === 2) w = 330;
      else {
        const adv = own === 0 ? 7 - r : r;                          // rows moved forward
        w = 100 + adv * 5 + (adv === 0 ? 8 : 0);                    // the back row guards against kings
      }
      if (c >= 2 && c <= 5 && r >= 2 && r <= 5) w += 6;
      if (c === 0 || c === 7) w -= 4;
      score += own === s ? w : -w;
    }
    return score;
  }
  function search(b, s, depth, alpha, beta, ply, stats) {
    stats.n++;
    const g = gen(b, s);
    if (!g.list.length) return -WIN + ply;
    if (depth <= 0 && !g.caps) return evaluate(b, s);
    if (depth <= -6) return evaluate(b, s);                         // long capture chains: stop somewhere
    // Promising first: captures with many pieces, then moves towards the far row
    const list = g.caps ? g.list.slice().sort((x, y) => y.length - x.length) : g.list;
    let best = -Infinity;
    for (const p of list) {
      const v = -search(play(b, p), 1 - s, depth - 1, -beta, -alpha, ply + 1, stats);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
      if (stats.n > stats.max) break;
    }
    return best;
  }
  const LEVEL = { easy: { depth: 1, noise: 70 }, medium: { depth: 3, noise: 20 }, hard: { depth: 6, noise: 4 } };
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (ms.length === 1) return ms[0];
    const L = LEVEL[level] || LEVEL.medium, rng = { rs: (st.rs ^ Math.imul(st.moves + 1, 0x9E3779B1)) | 0 };
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const stats = { n: 0, max: 60000 };
      let v = -search(play(st.b, m.p), 1 - seat, L.depth - 1, -Infinity, Infinity, 1, stats);
      v += (B.next(rng) * 2 - 1) * L.noise;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  /* ---------- For AI agents ---------- */
  function describe(m, st) {
    const p = m.p, taken = st ? takenOn(st.b, p) : [];
    return `Move ${sq(p[0])} to ${sq(p[p.length - 1])}` + (p.length > 2 ? ` via ${p.slice(1, -1).map(i => sq(i)).join(', ')}` : '') +
      (taken.length ? `, capturing ${taken.map(i => sq(i)).join(', ')}` : '');
  }
  function summary(st) {
    const ch = v => ['X', 'x', '.', 'o', 'O'][v + 2];
    const rows = [];
    for (let r = 0; r < 8; r++) rows.push((8 - r) + ' ' + st.b.slice(r * 8, r * 8 + 8).map(ch).join(' '));
    rows.push('  a b c d e f g h');
    return {
      board: rows, legend: 'o = man of seat 0 (moves up towards row 8), O = king of seat 0, x = man of seat 1 (moves down towards row 1), X = king of seat 1, . = empty',
      pieces: [0, 1].map(s => ({ seat: s, ...count(st.b, s) })), moves_without_progress: st.quiet,
      rules: 'Pieces stand on the dark squares. Men move one square diagonally forward and capture forwards and backwards by jumping over an opposing piece. Capturing is compulsory and goes on as long as possible. A man reaching the far row becomes a king; kings move and capture any distance diagonally. Whoever cannot move loses. 25 moves each with only kings and no capture: draw.',
    };
  }

  /* ---------- Board ---------- */
  let sel = [], seen = -1;                      // page-local: squares tapped so far (piece, stops)
  const starts = (p, pre) => pre.every((q, k) => p[k] === q);
  function board(v, x) {
    const st = v.st;
    if (st.moves !== seen) { seen = st.moves; sel = []; }
    const paths = v.moves.map(m => m.p);
    if (sel.length && !paths.some(p => starts(p, sel))) sel = [];
    const cands = paths.filter(p => starts(p, sel));
    const next = new Map();
    if (sel.length) for (const p of cands) next.set(p[sel.length], true);
    const pieces = new Set(paths.map(p => p[0]));
    const jumped = sel.length > 1 ? takenOn(st.b, sel) : [];
    const lastSq = st.last ? new Set(st.last.path) : new Set();
    // Seat 1 alone at this device (or on its own phone): its pieces at the bottom
    const flip = v.mine.length === 1 && v.mine[0] === 1;
    const grid = x.el('div', 'ck-board sq');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('ck.board'));
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1;
      const val = st.b[i];
      const shown = sel.length && i === sel[0] ? 0 : val;          // the selected piece moves along its stops
      const at = sel.length ? sel[sel.length - 1] : -1;
      const tapNext = next.has(i), tapPiece = !tapNext && (pieces.has(i) && sel.length <= 1 || sel.length > 1 && i === sel[0]);
      const can = dark && (tapNext || tapPiece);
      const e = x.el(can ? 'button' : 'div', 'ck-sq' + (dark ? ' dark' : '') + (lastSq.has(i) ? ' last' : '') +
        (tapNext ? ' to' : '') + (tapPiece ? ' from' : '') + (sel[0] === i && !tapNext ? ' sel' : ''));
      e.dataset.sq = sq(i);
      const owner = shown > 0 ? 0 : shown < 0 ? 1 : -1;
      const piece = (pv, cls) => {
        const pc = x.el('span', 'ck-pc' + (Math.abs(pv) === 2 ? ' king' : '') + (cls ? ' ' + cls : ''));
        pc.dataset.c = B.COLORS[pv > 0 ? 0 : 1];
        if (Math.abs(pv) === 2) pc.innerHTML = x.icon('crown');
        return pc;
      };
      if (owner >= 0) e.append(piece(shown, jumped.includes(i) ? 'gone' : ''));
      else if (sel.length && i === at) e.append(piece(st.b[sel[0]], 'moving'));
      if (dark) {
        const what = owner >= 0 ? x.t(Math.abs(shown) === 2 ? 'ck.king' : 'ck.man', { p: x.name(owner) }) :
          sel.length && i === at ? x.t('ck.here') : x.t('ck.empty');
        const lbl = tapNext ? x.t('ck.go', { s: sq(i) }) : sq(i) + ': ' + what;
        if (can) {
          e.type = 'button';
          e.setAttribute('aria-label', lbl);
          if (sel[0] === i) e.setAttribute('aria-pressed', 'true');
          e.addEventListener('click', () => tap(i, paths, x));
        } else { e.setAttribute('role', 'img'); e.setAttribute('aria-label', lbl); }
      }
      grid.append(e);
    }
    return grid;
  }
  function tap(i, paths, x) {
    if (!(sel.length && paths.some(p => starts(p, sel) && p[sel.length] === i))) {
      // A piece: select it (again: deselect); the start square during a capture: start over
      sel = sel[0] === i || !paths.some(p => p[0] === i) ? [] : [i];
      x.redraw();
      return;
    }
    const pre = [...sel, i], left = paths.filter(p => starts(p, pre));
    if (left.length === 1) { sel = []; x.move({ a: 'move', p: left[0] }); return; }
    sel = pre;
    x.redraw();
  }

  B.register({
    id: 'checkers', icon: 'circles', players: { min: 2, max: 2 },
    strings: {
      de: { 'ck.title': 'Dame', 'ck.desc': 'Klassische Dame auf 8 × 8 Feldern: diagonal ziehen, gegnerische Steine überspringen und schlagen. Wer die letzte Reihe erreicht, wird zur Dame.',
        'ck.board': 'Damebrett 8 × 8', 'ck.man': 'Stein von {p}', 'ck.king': 'Dame von {p}', 'ck.empty': 'leer', 'ck.here': 'Zwischenstopp', 'ck.go': '{s}: hierhin ziehen',
        'ck.hintPick': 'Stein antippen', 'ck.hintTo': 'Ziel antippen', 'ck.hintMust': 'Schlagen ist Pflicht', 'ck.hintStop': 'Nächsten Sprung antippen',
        'ck.moved': '{p} zieht {a}–{b}.', 'ck.took': '{p} schlägt {n}: {a}–{b}.', 'ck.took1': '{p} schlägt einen Stein: {a}–{b}.', 'ck.crown': '{p} bekommt eine Dame.',
        'ck.draw': '25 Züge ohne Schlagen und ohne Steinzug – unentschieden.', 'ck.count': '{n} Steine', 'ck.count1': '1 Stein', 'ck.kings': '{n} Damen', 'ck.kings1': '1 Dame' },
      en: { 'ck.title': 'Checkers', 'ck.desc': 'Classic checkers on 8 × 8 squares: move diagonally, jump over opposing pieces to capture them. Reach the far row to get a king.',
        'ck.board': 'Checkerboard 8 × 8', 'ck.man': 'man of {p}', 'ck.king': 'king of {p}', 'ck.empty': 'empty', 'ck.here': 'stop', 'ck.go': '{s}: move here',
        'ck.hintPick': 'Tap a piece', 'ck.hintTo': 'Tap the target', 'ck.hintMust': 'Capturing is compulsory', 'ck.hintStop': 'Tap the next jump',
        'ck.moved': '{p} moves {a}–{b}.', 'ck.took': '{p} captures {n}: {a}–{b}.', 'ck.took1': '{p} captures a piece: {a}–{b}.', 'ck.crown': '{p} gets a king.',
        'ck.draw': '25 moves without a capture or a man moving – draw.', 'ck.count': '{n} pieces', 'ck.count1': '1 piece', 'ck.kings': '{n} kings', 'ck.kings1': '1 king' },
    },
    setup, turn, moves, apply, result, bot, describe, summary, gen, play, takenOn,
    ui: {
      board,
      hint: (v, x) => {
        if (!v.moves.length) return '';
        const must = v.moves[0].p.length > 2 || takenOn(v.st.b, v.moves[0].p).length > 0;
        const h = sel.length > 1 ? x.t('ck.hintStop') : sel.length ? x.t('ck.hintTo') : x.t('ck.hintPick');
        return must ? h + ' – ' + x.t('ck.hintMust') : h;
      },
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        const a = sq(l.path[0]), b = sq(l.path[l.path.length - 1]);
        let s = l.taken.length ? x.t(l.taken.length === 1 ? 'ck.took1' : 'ck.took', { p: x.name(l.p), n: l.taken.length, a, b }) : x.t('ck.moved', { p: x.name(l.p), a, b });
        if (l.crowned) s += ' ' + x.t('ck.crown', { p: x.name(l.p) });
        if (l.draw) s += ' ' + x.t('ck.draw');
        return s;
      },
      seat: (v, s, x) => {
        const n = count(v.st.b, s), all = n.men + n.kings;
        return x.t(all === 1 ? 'ck.count1' : 'ck.count', { n: all }) + (n.kings ? ' · ' + x.t(n.kings === 1 ? 'ck.kings1' : 'ck.kings', { n: n.kings }) : '');
      },
    },
  });
})();
