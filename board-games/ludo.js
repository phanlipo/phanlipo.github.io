/* Ludo (traditional cross-and-circle race game, 2–4 players): rules, computer player and board.
   Contract: board-games/README.md. Positions are relative to the player's own start square:
   -1 = in the yard, 0–39 = on the track (0 = own start square), 40–43 = home column (43 = innermost). */
(function () {
  'use strict';
  const B = window.BoardGames;
  // Track squares on the 11 × 11 board (column, row), starting at the start square of corner 0
  const TRACK = [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [5, 0],
    [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [10, 5],
    [10, 6], [9, 6], [8, 6], [7, 6], [6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [5, 10],
    [4, 10], [4, 9], [4, 8], [4, 7], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5]];
  const HOME = [[[1, 5], [2, 5], [3, 5], [4, 5]], [[5, 1], [5, 2], [5, 3], [5, 4]], [[9, 5], [8, 5], [7, 5], [6, 5]], [[5, 9], [5, 8], [5, 7], [5, 6]]];
  const YARD = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[9, 0], [10, 0], [9, 1], [10, 1]], [[9, 9], [10, 9], [9, 10], [10, 10]], [[0, 9], [1, 9], [0, 10], [1, 10]]];
  /** Corners of the board used by n players (two players sit opposite each other) */
  const cornersFor = n => n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n);
  /** Absolute track square of a relative position (or -1 off the track) */
  const abs = (st, p, r) => r >= 0 && r < 40 ? (st.corner[p] * 10 + r) % 40 : -1;

  function setup(n, seed, opts, first) {
    return { n, rs: seed, corner: cornersFor(n), tok: Array.from({ length: n }, () => [-1, -1, -1, -1]),
      turn: (first | 0) % n, phase: 'roll', die: 0, tries: 0, last: null, moves: 0, winner: -1 };
  }
  /** Target of token t of player p with die d, or null if it cannot move */
  function target(st, p, t, d) {
    const own = st.tok[p], r = own[t];
    if (r === -1) return d === 6 && !own.includes(0) ? 0 : null;
    const nr = r + d;
    if (nr > 43) return null;
    if (nr >= 40) {
      // No jumping over own tokens in the home column
      for (let k = Math.max(40, r + 1); k <= nr; k++) if (own.includes(k)) return null;
      return nr;
    }
    return own.includes(nr) ? null : nr;
  }
  /** Tokens that may move: leaving the yard on a 6 and clearing the start square come first (house rules of the classic game) */
  function movable(st, p, d) {
    const own = st.tok[p];
    const can = own.map((_, t) => target(st, p, t, d) !== null ? t : -1).filter(t => t >= 0);
    const inYard = own.includes(-1);
    if (inYard && d === 6) { const out = can.filter(t => own[t] === -1); if (out.length) return out.slice(0, 1); }
    if (inYard) { const clear = can.filter(t => own[t] === 0); if (clear.length) return clear; }
    // Several tokens in the yard are all the same – offer one
    const firstYard = can.find(t => own[t] === -1);
    return can.filter(t => own[t] !== -1 || t === firstYard);
  }
  /** Three tries to roll a 6 when no token can move on the track (all in the yard or packed in the home column) */
  function threeTries(st, p) {
    const own = st.tok[p];
    if (own.some(r => r >= 0 && r < 40)) return false;
    const home = own.filter(r => r >= 40).sort((a, b) => b - a);
    return home.every((r, i) => r === 43 - i);
  }
  const turn = st => st.winner >= 0 ? -1 : st.turn;
  function moves(st, seat) {
    if (st.winner >= 0 || seat !== st.turn) return [];
    if (st.phase === 'roll') return [{ a: 'roll' }];
    return movable(st, seat, st.die).map(t => ({ a: 'move', t }));
  }
  function nextPlayer(st) { st.turn = (st.turn + 1) % st.n; st.phase = 'roll'; st.die = 0; st.tries = 0; }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'roll') {
      const d = B.die(st);
      st.die = d; st.tries++;
      st.last = { p: seat, a: 'roll', d };
      if (movable(st, seat, d).length) { st.phase = 'move'; return; }
      st.last.none = true;
      if (d === 6) { st.phase = 'roll'; st.tries = 0; return; }         // a 6 always rolls again
      if (threeTries(st, seat) && st.tries < 3) { st.phase = 'roll'; return; }
      nextPlayer(st);
      return;
    }
    const d = st.die, from = st.tok[seat][m.t], to = target(st, seat, m.t, d);
    st.tok[seat][m.t] = to;
    st.last = { p: seat, a: 'move', d, from, to };
    // Capture: an opponent on the target square goes back to its yard
    const a = abs(st, seat, to);
    if (a >= 0) for (let q = 0; q < st.n; q++) if (q !== seat) st.tok[q].forEach((r, t) => {
      if (abs(st, q, r) === a) { st.tok[q][t] = -1; st.last.hit = q; }
    });
    if (st.tok[seat].every(r => r >= 40)) { st.winner = seat; st.last.won = true; return; }
    if (d === 6) { st.phase = 'roll'; st.tries = 0; st.die = 0; } else nextPlayer(st);
  }
  function result(st) {
    if (st.winner < 0) return null;
    return { winners: [st.winner], scores: st.tok.map((_, p) => p === st.winner ? 1 : 0) };
  }
  /** Squares an opponent could reach with one roll (1–6) – danger for a token standing there */
  function threatened(st, p, a) {
    for (let q = 0; q < st.n; q++) {
      if (q === p) continue;
      for (const r of st.tok[q]) {
        const qa = abs(st, q, r);
        if (qa < 0) continue;
        const dist = (a - qa + 40) % 40;
        // The opponent must not have passed its home entry on the way
        if (dist >= 1 && dist <= 6 && r + dist <= 39) return true;
      }
      // A token leaving the yard lands on the start square of that player
      if (st.tok[q].includes(-1) && st.corner[q] * 10 === a) return true;
    }
    return false;
  }
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (ms[0].a === 'roll' || ms.length === 1) return ms[0];
    if (level === 'easy') return B.pick(st, ms);
    let best = null, bestScore = -Infinity;
    for (const m of ms) {
      const from = st.tok[seat][m.t], to = target(st, seat, m.t, st.die);
      const a = abs(st, seat, to);
      let s = to / 10;                                                      // progress
      if (from === -1) s += 30;
      if (to >= 40) s += 25;
      for (let q = 0; q < st.n; q++) if (q !== seat && st.tok[q].some(r => abs(st, q, r) === a && a >= 0)) s += 40;
      if (a >= 0 && threatened(st, seat, a)) s -= level === 'hard' ? 22 : 12;
      const fa = abs(st, seat, from);
      if (fa >= 0 && threatened(st, seat, fa)) s += level === 'hard' ? 15 : 6;
      if (s > bestScore) { bestScore = s; best = m; }
    }
    return best;
  }
  const where = r => r === -1 ? 'yard' : r >= 40 ? `home column ${r - 39}` : `track step ${r}`;
  function describe(m, st) {
    if (m.a === 'roll') return 'Roll the die';
    const r = st.tok[st.turn][m.t], to = target(st, st.turn, m.t, st.die);
    return `Move token ${m.t + 1} from ${where(r)} to ${where(to)}`;
  }
  function summary(st) {
    return { phase: st.phase, die: st.die || null,
      tokens: st.tok.map((ts, p) => ({ seat: p, positions: ts.map(where), finished: ts.filter(r => r >= 40).length })),
      rules: 'Track of 40 squares, 4 tokens each, a 6 brings a token out and rolls again; landing on an opponent sends it back.' };
  }

  /* ---------- Board (11 × 11 grid of squares) ---------- */
  function board(v, x) {
    const st = v.st, grid = x.el('div', 'ld-board sq');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('ld.board'));
    const cell = (c, r, cls, color) => {
      const e = x.el('div', 'ld-cell ' + cls);
      e.style.gridColumn = String(c + 1); e.style.gridRow = String(r + 1);
      if (color != null) e.dataset.c = B.COLORS[color];
      grid.append(e);
      return e;
    };
    const cornerSeat = k => st.corner.indexOf(k);
    TRACK.forEach(([c, r], i) => { const k = i % 10 === 0 ? cornerSeat(i / 10) : -1; cell(c, r, 'ld-track' + (k >= 0 ? ' start' : ''), k >= 0 ? k : null); });
    for (let k = 0; k < 4; k++) {
      const p = cornerSeat(k);
      HOME[k].forEach(([c, r]) => cell(c, r, 'ld-home', p >= 0 ? p : null));
      YARD[k].forEach(([c, r]) => cell(c, r, 'ld-yard', p >= 0 ? p : null));
    }
    // Die in the middle
    const mid = cell(5, 5, 'ld-mid');
    if (st.die) mid.append(x.die(st.die));
    const can = new Set(v.moves.filter(m => m.a === 'move').map(m => m.t));
    for (let p = 0; p < st.n; p++) {
      const k = st.corner[p], yardSlot = [0, 1, 2, 3];
      st.tok[p].forEach((r, t) => {
        const [c, row] = r === -1 ? YARD[k][yardSlot.shift()] : r >= 40 ? HOME[k][r - 40] : TRACK[abs(st, p, r)];
        const mine = p === v.you && can.has(t);
        const e = x.el(mine ? 'button' : 'span', 'ld-tok' + (mine ? ' can' : ''));
        e.dataset.c = B.COLORS[p]; e.dataset.tok = p + ':' + t;
        e.style.gridColumn = String(c + 1); e.style.gridRow = String(row + 1);
        const label = x.t('ld.tok', { p: x.name(p), n: t + 1, w: r === -1 ? x.t('ld.yard') : r >= 40 ? x.t('ld.goal') : x.t('ld.step', { n: r + 1 }) });
        e.setAttribute('aria-label', label);
        if (mine) { e.type = 'button'; e.addEventListener('click', () => x.move({ a: 'move', t })); } else e.setAttribute('role', 'img');
        grid.append(e);
      });
    }
    return grid;
  }
  B.register({
    id: 'ludo', icon: 'circle-dot', players: { min: 2, max: 4 },
    strings: {
      de: { 'ld.title': 'Ludo', 'ld.desc': 'Würfeln, mit allen vier Figuren einmal ums Brett und ins Ziel. Eine 6 bringt eine Figur heraus und erlaubt nochmal; wer auf einem Gegner landet, schickt ihn zurück.',
        'ld.board': 'Spielbrett', 'ld.tok': '{p}, Figur {n}: {w}', 'ld.yard': 'im Haus', 'ld.goal': 'im Ziel', 'ld.step': 'Feld {n}',
        'ld.roll': 'Würfeln', 'ld.pick': 'Figur antippen', 'ld.rolled': '{p} würfelt {d}.', 'ld.none': '{p} würfelt {d} – kein Zug möglich.',
        'ld.moved': '{p} zieht mit {d}.', 'ld.hit': '{p} schlägt {q}!', 'ld.home': '{h} im Ziel' },
      en: { 'ld.title': 'Ludo', 'ld.desc': 'Roll the die and bring all four tokens once around the board and home. A 6 brings a token out and rolls again; landing on an opponent sends it back.',
        'ld.board': 'Game board', 'ld.tok': '{p}, token {n}: {w}', 'ld.yard': 'in the yard', 'ld.goal': 'home', 'ld.step': 'square {n}',
        'ld.roll': 'Roll', 'ld.pick': 'Tap a token', 'ld.rolled': '{p} rolls {d}.', 'ld.none': '{p} rolls {d} – no move possible.',
        'ld.moved': '{p} moves {d}.', 'ld.hit': '{p} captures {q}!', 'ld.home': '{h} home' },
    },
    setup, turn, moves, apply, result, bot, describe, summary,
    ui: {
      board,
      buttons: v => v.moves.filter(m => m.a === 'roll').map(m => ({ m, label: 'ld.roll', icon: 'dice-5', primary: true })),
      hint: (v, x) => v.moves.some(m => m.a === 'move') ? x.t('ld.pick') : '',
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.a === 'roll') return x.t(l.none ? 'ld.none' : 'ld.rolled', { p: x.name(l.p), d: l.d });
        return l.hit != null ? x.t('ld.hit', { p: x.name(l.p), q: x.name(l.hit) }) : x.t('ld.moved', { p: x.name(l.p), d: l.d });
      },
      seat: (v, s, x) => x.t('ld.home', { h: v.st.tok[s].filter(r => r >= 40).length + '/4' }),
    },
  });
})();
