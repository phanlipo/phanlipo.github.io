/* Domino (double-six, draw game, 2–4 players) with open hands: everyone sees every tile, only the
   stock lies face down. Rules, computer player and table. Contract: board-games/README.md.
   A tile is "a-b" with a ≤ b; the line is a list of [left, right] pairs in the order they lie. */
(function () {
  'use strict';
  const B = window.BoardGames;
  const pips = t => t.split('-').map(Number);
  const sum = hand => hand.reduce((s, t) => s + pips(t)[0] + pips(t)[1], 0);
  const isDouble = t => { const [a, b] = pips(t); return a === b; };

  function setup(n, seed) {
    const st = { n, rs: seed, hands: [], stock: [], line: [], turn: 0, passes: 0, last: null, moves: 0, over: null };
    const all = [];
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push(a + '-' + b);
    B.shuffle(st, all);
    const size = n === 2 ? 7 : 5;
    for (let p = 0; p < n; p++) st.hands.push(all.splice(0, size));
    st.stock = all;
    // The highest double begins (without one: the tile with the most pips)
    let best = -1;
    st.hands.forEach((h, p) => h.forEach(t => {
      const s = (isDouble(t) ? 100 : 0) + pips(t)[0] + pips(t)[1];
      if (s > best) { best = s; st.turn = p; }
    }));
    return st;
  }
  const ends = st => st.line.length ? [st.line[0][0], st.line[st.line.length - 1][1]] : null;
  function fits(st, t) {
    const e = ends(st);
    if (!e) return ['R'];
    const [a, b] = pips(t), out = [];
    if (a === e[1] || b === e[1]) out.push('R');
    // Both ends show the same number: one place is enough
    if ((a === e[0] || b === e[0]) && !(e[0] === e[1] && out.length)) out.unshift('L');
    return out;
  }
  const turn = st => st.over ? -1 : st.turn;
  function moves(st, seat) {
    if (st.over || seat !== st.turn) return [];
    const out = [];
    for (const t of st.hands[seat]) for (const e of fits(st, t)) out.push({ a: 'play', t, e });
    if (out.length) return out;
    return [{ a: st.stock.length ? 'draw' : 'pass' }];
  }
  function finish(st, winners) {
    const rest = st.hands.reduce((s, h, p) => winners.includes(p) ? s : s + sum(h), 0);
    st.over = { winners, points: rest };
  }
  function apply(st, seat, m) {
    st.moves++;
    const hand = st.hands[seat];
    if (m.a === 'draw') {
      hand.push(st.stock.pop());
      st.last = { p: seat, a: 'draw' };
      return;
    }
    if (m.a === 'pass') {
      st.passes++;
      st.last = { p: seat, a: 'pass' };
      if (st.passes >= st.n) {
        // Blocked: the fewest pips on the hand win
        const sums = st.hands.map(sum), low = Math.min(...sums);
        finish(st, sums.map((s, p) => s === low ? p : -1).filter(p => p >= 0));
        st.last.blocked = true;
        return;
      }
      st.turn = (st.turn + 1) % st.n;
      return;
    }
    hand.splice(hand.indexOf(m.t), 1);
    const [a, b] = pips(m.t), e = ends(st);
    if (!e) st.line.push([a, b]);
    else if (m.e === 'L') st.line.unshift(b === e[0] ? [a, b] : [b, a]);
    else st.line.push(a === e[1] ? [a, b] : [b, a]);
    st.passes = 0;
    st.last = { p: seat, a: 'play', t: m.t, e: m.e };
    if (!hand.length) { finish(st, [seat]); return; }
    st.turn = (st.turn + 1) % st.n;
  }
  function result(st) {
    if (!st.over) return null;
    const { winners, points } = st.over;
    return { winners, points, scores: st.hands.map((_, p) => winners.includes(p) ? points : 0) };
  }
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (ms[0].a !== 'play' || level === 'easy') return ms[0].a === 'play' ? B.pick(st, ms) : ms[0];
    let best = ms[0], bestS = -Infinity;
    for (const m of ms) {
      const [a, b] = pips(m.t), e = ends(st);
      const open = !e ? b : m.e === 'L' ? (b === e[0] ? a : b) : (a === e[1] ? b : a);
      let s = a + b + (a === b ? 6 : 0);
      if (level === 'hard') {
        // Keep tiles that fit the new end, so the next turn does not need the stock
        const rest = st.hands[seat].filter(t => t !== m.t);
        s += 3 * rest.filter(t => pips(t).includes(open)).length;
        // Do not leave an end the next player can serve well
        const nx = st.hands[(seat + 1) % st.n];
        s -= 2 * nx.filter(t => pips(t).includes(open)).length;
      }
      if (s > bestS) { bestS = s; best = m; }
    }
    return best;
  }
  function describe(m) {
    if (m.a === 'draw') return 'Draw a tile from the stock';
    if (m.a === 'pass') return 'Pass (nothing fits, stock empty)';
    return `Play ${m.t} at the ${m.e === 'L' ? 'left' : 'right'} end`;
  }
  function summary(st) {
    const e = ends(st);
    return { line: st.line.map(p => p.join('-')), open_ends: e ? { left: e[0], right: e[1] } : null,
      hands: st.hands.map((h, p) => ({ seat: p, tiles: h.slice() })), stock: st.stock.length,
      rules: 'Match a tile to an open end; if nothing fits draw from the stock, then pass. First with an empty hand wins the pips of the others.' };
  }

  /* ---------- Table ---------- */
  function half(x, n) {
    const h = x.el('span', 'dm-half');
    for (let i = 0; i < 9; i++) h.append(x.el('i', B.PIPS[n].includes(i) ? 'on' : ''));
    return h;
  }
  function tileEl(x, a, b, tag, vertical) {
    const e = x.el(tag, 'dm-tile' + (vertical ? ' v' : ''));
    e.append(half(x, a), half(x, b));
    e.setAttribute('aria-label', x.t('dm.tile', { a, b }));
    if (tag === 'button') e.type = 'button'; else e.setAttribute('role', 'img');
    return e;
  }
  let picked = null;   // tile waiting for the choice of the end (only on this page)
  function board(v, x) {
    const st = v.st, wrap = x.el('div', 'dm-table');
    const plays = v.moves.filter(m => m.a === 'play');
    if (picked && !plays.some(m => m.t === picked)) picked = null;
    const endBtn = e => {
      const b = x.el('button', 'btn primary dm-end', x.t(e === 'L' ? 'dm.left' : 'dm.right'));
      b.type = 'button';
      b.addEventListener('click', () => { const t = picked; picked = null; x.move({ a: 'play', t, e }); });
      return b;
    };
    const line = x.el('div', 'dm-line');
    line.setAttribute('role', 'group');
    line.setAttribute('aria-label', x.t('dm.line'));
    const choose = picked ? plays.filter(m => m.t === picked).map(m => m.e) : [];
    if (choose.includes('L')) line.append(endBtn('L'));
    st.line.forEach(([a, b]) => line.append(tileEl(x, a, b, 'span', a === b)));
    if (!st.line.length) line.append(x.el('span', 'dm-empty', x.t('dm.emptyLine')));
    if (choose.includes('R')) line.append(endBtn('R'));
    wrap.append(line);
    const hands = x.el('div', 'dm-hands');
    st.hands.forEach((h, p) => {
      const row = x.el('div', 'dm-hand' + (p === st.turn && !st.over ? ' active' : ''));
      row.dataset.c = B.COLORS[p];
      row.append(x.el('span', 'dm-who', x.name(p)));
      const tiles = x.el('div', 'dm-tiles');
      tiles.setAttribute('role', 'group');
      tiles.setAttribute('aria-label', x.t('dm.handOf', { p: x.name(p) }));
      for (const t of h) {
        const [a, b] = pips(t), ms = p === v.you ? plays.filter(m => m.t === t) : [];
        const e = tileEl(x, a, b, ms.length ? 'button' : 'span', false);
        e.dataset.tile = t;
        if (ms.length) {
          e.classList.add('can');
          if (picked === t) e.classList.add('sel');
          e.addEventListener('click', () => {
            if (ms.length === 1) { picked = null; x.move(ms[0]); return; }
            picked = picked === t ? null : t;
            x.redraw();
          });
        }
        tiles.append(e);
      }
      if (!h.length) tiles.append(x.el('span', 'dm-empty', x.t('dm.none')));
      row.append(tiles);
      hands.append(row);
    });
    wrap.append(hands);
    return wrap;
  }
  B.register({
    id: 'domino', icon: 'grip-horizontal', players: { min: 2, max: 4 },
    strings: {
      de: { 'dm.title': 'Domino', 'dm.desc': 'Steine mit gleicher Augenzahl aneinanderlegen. Alle Steine liegen offen, nur der Vorrat ist verdeckt. Wer zuerst keine Steine mehr hat, gewinnt die Augen der anderen.',
        'dm.tile': 'Stein {a} zu {b}', 'dm.line': 'Ausgelegte Steine', 'dm.emptyLine': 'Noch kein Stein gelegt', 'dm.handOf': 'Steine von {p}', 'dm.none': 'keine Steine',
        'dm.left': 'Links anlegen', 'dm.right': 'Rechts anlegen', 'dm.draw': 'Ziehen', 'dm.pass': 'Passen', 'dm.pick': 'Stein antippen', 'dm.pickEnd': 'Wo anlegen?',
        'dm.played': '{p} legt {t}.', 'dm.drew': '{p} zieht einen Stein.', 'dm.passed': '{p} passt.', 'dm.blocked': 'Nichts geht mehr – die wenigsten Augen gewinnen.',
        'dm.stock': 'Vorrat: {n}', 'dm.tiles': '{n} Steine', 'dm.tiles1': '1 Stein', 'dm.points': '{n} Augen' },
      en: { 'dm.title': 'Dominoes', 'dm.desc': 'Match tiles with the same number of pips. All tiles lie face up, only the stock is hidden. Whoever runs out of tiles first wins the pips of the others.',
        'dm.tile': 'Tile {a} to {b}', 'dm.line': 'Tiles played', 'dm.emptyLine': 'No tile played yet', 'dm.handOf': 'Tiles of {p}', 'dm.none': 'no tiles',
        'dm.left': 'Play left', 'dm.right': 'Play right', 'dm.draw': 'Draw', 'dm.pass': 'Pass', 'dm.pick': 'Tap a tile', 'dm.pickEnd': 'Which end?',
        'dm.played': '{p} plays {t}.', 'dm.drew': '{p} draws a tile.', 'dm.passed': '{p} passes.', 'dm.blocked': 'Blocked – the fewest pips win.',
        'dm.stock': 'Stock: {n}', 'dm.tiles': '{n} tiles', 'dm.tiles1': '1 tile', 'dm.points': '{n} pips' },
    },
    setup, turn, moves, apply, result, bot, describe, summary,
    ui: {
      board,
      buttons: v => v.moves.filter(m => m.a !== 'play').map(m => ({ m, label: m.a === 'draw' ? 'dm.draw' : 'dm.pass', primary: true })),
      hint: (v, x) => picked ? x.t('dm.pickEnd') : v.moves.some(m => m.a === 'play') ? x.t('dm.pick') : '',
      info: (v, x) => x.t('dm.stock', { n: v.st.stock.length }),
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.a === 'play') return x.t('dm.played', { p: x.name(l.p), t: l.t.replace('-', ' | ') });
        if (l.a === 'draw') return x.t('dm.drew', { p: x.name(l.p) });
        return l.blocked ? x.t('dm.blocked') : x.t('dm.passed', { p: x.name(l.p) });
      },
      seat: (v, s, x) => x.t(v.st.hands[s].length === 1 ? 'dm.tiles1' : 'dm.tiles', { n: v.st.hands[s].length }),
      over: (v, x) => x.t('dm.points', { n: v.over.points }),
    },
  });
})();
