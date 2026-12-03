/* Mill (2 players, 9 stones each on 24 points): place the stones one by one, then move them along the lines;
   three in a row (a mill) removes an opposing stone. With 3 stones left a player may jump anywhere (option).
   Fewer than 3 stones or no move: lost. Rules, computer player and board. Contract: board-games/README.md.
   Points 0–23: three squares (ring 0 outside, 2 inside), 8 points each, clockwise from the top left corner;
   the odd points are the middles of the sides and are joined to the next ring. A move is { a: 'place', to } or
   { a: 'move', from, to }, plus x = the point of the removed stone if it closes a mill. */
(function () {
  'use strict';
  const B = window.BoardGames;
  const STONES = 9, QUIET_DRAW = 60;           // plies after all stones are placed without a mill → draw
  const BASE = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
  /** Row and column of a point on a 7 × 7 grid */
  const POS = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) POS.push([k + BASE[j][0] * (3 - k), k + BASE[j][1] * (3 - k)]);
  const ADJ = POS.map((_, i) => {
    const k = i >> 3, j = i & 7, out = [k * 8 + (j + 1) % 8, k * 8 + (j + 7) % 8];
    if (j % 2 === 1) { if (k > 0) out.push(i - 8); if (k < 2) out.push(i + 8); }
    return out;
  });
  const MILLS = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j += 2) MILLS.push([k * 8 + j, k * 8 + j + 1, k * 8 + (j + 2) % 8]);
  for (let j = 1; j < 8; j += 2) MILLS.push([j, j + 8, j + 16]);
  const MILLS_AT = POS.map((_, i) => MILLS.filter(m => m.includes(i)));
  /** Name of a point as in the usual notation: columns a–g, rows 1–7 from the bottom */
  const pt = i => 'abcdefg'[POS[i][1]] + (7 - POS[i][0]);

  function setup(n, seed, opts, first) {
    return { n: 2, rs: seed, b: new Array(24).fill(-1), hand: [STONES, STONES], fly: !opts || opts.fly !== false,
      turn: (first | 0) % 2, quiet: 0, end: null, last: null, moves: 0 };
  }
  const onBoard = (b, s) => b.reduce((n, v) => n + (v === s ? 1 : 0), 0);
  const inMill = (b, i) => MILLS_AT[i].some(m => m.every(q => b[q] === b[i]));

  /* ---------- Moves on a plain position { b, hand } (also used by the search) ---------- */
  function gen(b, hand, s, fly) {
    const o = 1 - s, out = [], base = [];
    if (hand[s] > 0) { for (let i = 0; i < 24; i++) if (b[i] < 0) base.push({ a: 'place', to: i }); }
    else {
      const jump = fly && onBoard(b, s) === 3;
      for (let i = 0; i < 24; i++) {
        if (b[i] !== s) continue;
        for (const to of jump ? b.map((v, q) => v < 0 ? q : -1).filter(q => q >= 0) : ADJ[i]) if (b[to] < 0) base.push({ a: 'move', from: i, to });
      }
    }
    if (!base.length) return out;
    // Stones that may be removed: not in a mill – unless all are
    let free = null;
    for (const m of base) {
      const nb = b.slice();
      if (m.a === 'move') nb[m.from] = -1;
      nb[m.to] = s;
      if (!MILLS_AT[m.to].some(l => l.every(q => nb[q] === s))) { out.push(m); continue; }
      if (!free) {
        const opp = [];
        for (let i = 0; i < 24; i++) if (b[i] === o) opp.push(i);
        const loose = opp.filter(i => !inMill(b, i));
        free = loose.length ? loose : opp;
      }
      if (!free.length) out.push(m);
      else for (const x of free) out.push({ ...m, x });
    }
    return out;
  }
  function play(b, hand, s, m) {
    const nb = b.slice(), nh = hand.slice();
    if (m.a === 'place') nh[s]--; else nb[m.from] = -1;
    nb[m.to] = s;
    if (m.x != null) nb[m.x] = -1;
    return { b: nb, hand: nh };
  }
  /** Lost: fewer than 3 stones (on the board and in hand) or no move */
  const lost = (b, hand, s, fly) => onBoard(b, s) + hand[s] < 3 || !gen(b, hand, s, fly).length;

  /* ---------- Contract ---------- */
  const turn = st => st.end ? -1 : st.turn;
  function moves(st, seat) {
    if (st.end || seat !== st.turn) return [];
    return gen(st.b, st.hand, seat, st.fly);
  }
  function apply(st, seat, m) {
    st.moves++;
    const p = play(st.b, st.hand, seat, m);
    st.b = p.b; st.hand = p.hand;
    const placing = st.hand[0] + st.hand[1] > 0;
    st.quiet = m.x != null || placing ? 0 : st.quiet + 1;
    st.last = { p: seat, a: m.a, from: m.from, to: m.to, x: m.x };
    st.turn = 1 - seat;
    if (lost(st.b, st.hand, st.turn, st.fly)) st.end = [seat];
    else if (st.quiet >= QUIET_DRAW) { st.end = [0, 1]; st.last.draw = true; }
  }
  function result(st) {
    if (!st.end) return null;
    return { winners: st.end.slice(), scores: [0, 1].map(p => st.end.length === 1 && st.end[0] === p ? 1 : 0) };
  }

  /* ---------- Computer: alpha-beta search ---------- */
  const WIN = 100000;
  function evaluate(b, hand, s, fly) {
    let score = 0;
    for (const who of [s, 1 - s]) {
      const sg = who === s ? 1 : -1;
      let v = (onBoard(b, who) + hand[who]) * 100;
      for (const m of MILLS) {
        let own = 0, empty = 0;
        for (const q of m) { if (b[q] === who) own++; else if (b[q] < 0) empty++; }
        if (own === 3) v += 12; else if (own === 2 && empty === 1) v += 9;
      }
      if (!hand[who] && !(fly && onBoard(b, who) === 3)) for (let i = 0; i < 24; i++) if (b[i] === who) for (const q of ADJ[i]) if (b[q] < 0) v += 3;
      for (let i = 1; i < 24; i += 2) if (b[i] === who) v += 2;       // middles of the sides have more neighbours
      score += sg * v;
    }
    return score;
  }
  function search(pos, s, fly, depth, alpha, beta, ply, stats) {
    stats.n++;
    if (lost(pos.b, pos.hand, s, fly)) return -WIN + ply;
    if (depth <= 0 || stats.n > stats.max) return evaluate(pos.b, pos.hand, s, fly);
    const list = gen(pos.b, pos.hand, s, fly);
    list.sort((p, q) => (q.x != null) - (p.x != null));            // mills first
    let best = -Infinity;
    for (const m of list) {
      const v = -search(play(pos.b, pos.hand, s, m), 1 - s, fly, depth - 1, -beta, -alpha, ply + 1, stats);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  const LEVEL = { easy: { depth: 1, noise: 60 }, medium: { depth: 2, noise: 12 }, hard: { depth: 4, noise: 2 } };
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (ms.length <= 1) return ms[0] || null;
    const L = LEVEL[level] || LEVEL.medium, rng = { rs: (st.rs ^ Math.imul(st.moves + 1, 0x9E3779B1)) | 0 };
    // Many stones still to place and mills that remove: one ply less, so the page stays quick
    const depth = L.depth > 2 && ms.length > 40 ? L.depth - 1 : L.depth;
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const stats = { n: 0, max: 30000 };
      let v = -search(play(st.b, st.hand, seat, m), 1 - seat, st.fly, depth - 1, -Infinity, Infinity, 1, stats);
      v += (B.next(rng) * 2 - 1) * L.noise;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  /* ---------- For AI agents ---------- */
  function describe(m) {
    const s = m.a === 'place' ? `Place a stone on ${pt(m.to)}` : `Move the stone from ${pt(m.from)} to ${pt(m.to)}`;
    return m.x != null ? `${s}, closing a mill, and remove the opposing stone on ${pt(m.x)}` : s;
  }
  function summary(st) {
    const points = {};
    POS.forEach((_, i) => { points[pt(i)] = st.b[i] < 0 ? null : st.b[i]; });
    return {
      points, adjacent: Object.fromEntries(POS.map((_, i) => [pt(i), ADJ[i].map(pt)])), mills: MILLS.map(m => m.map(pt)),
      players: [0, 1].map(s => ({ seat: s, in_hand: st.hand[s], on_board: onBoard(st.b, s) })), jumping_with_three: st.fly,
      rules: 'Points hold the seat number of the stone on them (null = empty). First place all stones one by one, then move a stone along a line to a neighbouring empty point' +
        (st.fly ? ' (with only 3 stones left: to any empty point)' : '') + '. Three in a row along a line (a mill) removes an opposing stone that is not in a mill (any, if all are). Fewer than 3 stones or no move: lost. 30 moves each without a mill: draw.',
    };
  }

  /* ---------- Board: lines in SVG, a button per point ---------- */
  const PAD = 7, STEP = (100 - 2 * PAD) / 6;
  const at = v => (PAD + v * STEP).toFixed(3);
  let from = -1, pend = null, seen = -1;        // page-local: chosen stone, move waiting for the stone to remove
  const same = (m, p) => m.a === p.a && m.to === p.to && (m.from ?? -1) === (p.from ?? -1);
  function lines() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('ml-lines');
    const line = (a, b) => {
      const l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', at(POS[a][1])); l.setAttribute('y1', at(POS[a][0]));
      l.setAttribute('x2', at(POS[b][1])); l.setAttribute('y2', at(POS[b][0]));
      svg.append(l);
    };
    for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) line(k * 8 + j, k * 8 + (j + 1) % 8);
    for (let j = 1; j < 8; j += 2) line(j, j + 16);
    return svg;
  }
  function board(v, x) {
    const st = v.st;
    if (st.moves !== seen) { seen = st.moves; from = -1; pend = null; }
    const ms = v.moves;
    if (pend && !ms.some(m => same(m, pend))) pend = null;
    if (from >= 0 && !ms.some(m => m.from === from)) from = -1;
    // What the board shows: a waiting move is drawn already
    const b = st.b.slice();
    if (pend) { if (pend.a === 'move') b[pend.from] = -1; b[pend.to] = st.turn; }
    const tapX = new Set(pend ? ms.filter(m => same(m, pend)).map(m => m.x) : []);
    const tapTo = new Set(!pend ? ms.filter(m => m.a === 'place' || m.from === from).map(m => m.to) : []);
    const tapFrom = new Set(!pend ? ms.filter(m => m.a === 'move').map(m => m.from) : []);
    const l = st.last;
    const wrap = x.el('div', 'ml-board sq');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', x.t('ml.board'));
    wrap.append(lines());
    for (let i = 0; i < 24; i++) {
      const who = b[i], kind = tapX.has(i) ? 'x' : tapTo.has(i) ? 'to' : tapFrom.has(i) ? 'from' : '';
      const e = x.el(kind ? 'button' : 'div', 'ml-pt' + (kind ? ' ' + kind : '') + (i === from ? ' sel' : '') +
        (pend && i === pend.to ? ' sel' : '') + (l && (i === l.to || i === l.from) ? ' last' : '') + (l && i === l.x && who < 0 ? ' gone' : ''));
      e.style.left = at(POS[i][1]) + '%'; e.style.top = at(POS[i][0]) + '%';
      e.dataset.pt = pt(i);
      if (who >= 0) { const s = x.el('span', 'ml-st'); s.dataset.c = B.COLORS[who]; e.append(s); }
      const what = who >= 0 ? x.t('ml.stone', { p: x.name(who) }) : x.t('ml.empty');
      const lbl = kind === 'x' ? x.t('ml.take', { s: pt(i), p: x.name(who) }) : kind === 'to' ? x.t('ml.go', { s: pt(i) }) : pt(i) + ': ' + what;
      e.setAttribute('aria-label', lbl);
      if (kind) {
        e.type = 'button';
        if (i === from) e.setAttribute('aria-pressed', 'true');
        e.addEventListener('click', () => tap(i, kind, ms, x));
      } else e.setAttribute('role', 'img');
      wrap.append(e);
    }
    return wrap;
  }
  function tap(i, kind, ms, x) {
    if (kind === 'x') { const m = pend; pend = null; from = -1; x.move({ ...m, x: i }); return; }
    if (kind === 'from') { from = from === i ? -1 : i; x.redraw(); return; }
    const list = ms.filter(m => m.to === i && (m.a === 'place' || m.from === from));
    if (!list.length) return;
    if (list[0].x == null) { from = -1; x.move(list[0]); return; }
    pend = { a: list[0].a, to: i, from: list[0].from };
    x.redraw();
  }

  B.register({
    id: 'mill', icon: 'border-inner', players: { min: 2, max: 2 },
    options: [{ id: 'fly', label: 'ml.optFly', values: [true, false], def: true, text: (v, x) => x.t(v ? 'ml.flyOn' : 'ml.flyOff') }],
    strings: {
      de: { 'ml.title': 'Mühle', 'ml.desc': 'Je 9 Steine erst setzen, dann ziehen. Drei in einer Reihe sind eine Mühle – dann nimmst du einen Stein des anderen weg. Wer nur noch 2 Steine hat oder nicht ziehen kann, verliert.',
        'ml.optFly': 'Mit 3 Steinen springen', 'ml.flyOn': 'Ja', 'ml.flyOff': 'Nein',
        'ml.board': 'Mühlebrett', 'ml.stone': 'Stein von {p}', 'ml.empty': 'frei', 'ml.go': '{s}: hierhin', 'ml.take': '{s}: Stein von {p} wegnehmen',
        'ml.hintPlace': 'Freien Punkt antippen', 'ml.hintFrom': 'Eigenen Stein antippen', 'ml.hintTo': 'Ziel antippen', 'ml.hintFly': 'Du darfst springen', 'ml.hintTake': 'Mühle! Stein zum Wegnehmen antippen',
        'ml.placed': '{p} setzt auf {a}.', 'ml.moved': '{p} zieht {a}–{b}.', 'ml.took': 'Mühle – {s} ist weg.', 'ml.draw': '30 Züge ohne Mühle – unentschieden.',
        'ml.seatHand': '{h} zu setzen · {b} im Spiel', 'ml.seat': '{b} Steine', 'ml.cancel': 'Abbrechen' },
      en: { 'ml.title': 'Mill', 'ml.desc': 'Place 9 stones each, then move them. Three in a row are a mill – then you take one of the other player’s stones. Whoever is down to 2 stones or cannot move loses.',
        'ml.optFly': 'Jump with 3 stones', 'ml.flyOn': 'Yes', 'ml.flyOff': 'No',
        'ml.board': 'Mill board', 'ml.stone': 'stone of {p}', 'ml.empty': 'free', 'ml.go': '{s}: here', 'ml.take': '{s}: take the stone of {p}',
        'ml.hintPlace': 'Tap a free point', 'ml.hintFrom': 'Tap one of your stones', 'ml.hintTo': 'Tap the target', 'ml.hintFly': 'You may jump', 'ml.hintTake': 'Mill! Tap a stone to take',
        'ml.placed': '{p} places on {a}.', 'ml.moved': '{p} moves {a}–{b}.', 'ml.took': 'Mill – {s} is gone.', 'ml.draw': '30 moves without a mill – draw.',
        'ml.seatHand': '{h} to place · {b} on board', 'ml.seat': '{b} stones', 'ml.cancel': 'Cancel' },
    },
    setup, turn, moves, apply, result, bot, describe, summary, gen, POS, ADJ, MILLS,
    ui: {
      board,
      buttons: v => pend && v.moves.length ? [{ local: () => { pend = null; }, label: 'ml.cancel', icon: 'x' }] : [],
      hint: (v, x) => {
        if (!v.moves.length) return '';
        if (pend) return x.t('ml.hintTake');
        if (v.moves[0].a === 'place') return x.t('ml.hintPlace');
        const s = from >= 0 ? x.t('ml.hintTo') : x.t('ml.hintFrom');
        return v.st.fly && onBoard(v.st.b, v.st.turn) === 3 ? s + ' – ' + x.t('ml.hintFly') : s;
      },
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        let s = l.a === 'place' ? x.t('ml.placed', { p: x.name(l.p), a: pt(l.to) }) : x.t('ml.moved', { p: x.name(l.p), a: pt(l.from), b: pt(l.to) });
        if (l.x != null) s += ' ' + x.t('ml.took', { s: pt(l.x) });
        if (l.draw) s += ' ' + x.t('ml.draw');
        return s;
      },
      seat: (v, s, x) => {
        const b = onBoard(v.st.b, s), h = v.st.hand[s];
        return h ? x.t('ml.seatHand', { h, b }) : x.t('ml.seat', { b });
      },
    },
  });
})();
