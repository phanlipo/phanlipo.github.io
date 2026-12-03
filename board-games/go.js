/* Go (2 players on 9 × 9, 13 × 13 or 19 × 19): place a stone on a free point in turn; groups without a free
   neighbour (liberty) are captured. No suicide, simple ko (a single stone may not be taken back at once). Two
   passes in a row end the game; it is scored by area: own stones plus empty regions that only touch own stones,
   plus komi 7.5 for the player who did not begin. Rules, computer player and board. Contract: board-games/README.md.
   Points: index r * size + c, row 0 at the top. Moves: { a: 'play', i } and { a: 'pass' }. */
(function () {
  'use strict';
  const B = window.BoardGames;
  const KOMI = 7.5, SIZES = [9, 13, 19];
  const LETTERS = 'ABCDEFGHJKLMNOPQRST';
  const NB = {};
  /** Neighbours of every point of a board size */
  function nbOf(n) {
    if (NB[n]) return NB[n];
    const out = [];
    for (let i = 0; i < n * n; i++) {
      const r = (i / n) | 0, c = i % n, a = [];
      if (r > 0) a.push(i - n); if (r < n - 1) a.push(i + n); if (c > 0) a.push(i - 1); if (c < n - 1) a.push(i + 1);
      out.push(a);
    }
    return (NB[n] = out);
  }
  const name = (i, n) => LETTERS[i % n] + (n - ((i / n) | 0));
  const STARS = { 9: [2, 6, 4], 13: [3, 9, 6], 19: [3, 9, 15] };
  function stars(n) {
    const [a, b, m] = STARS[n], out = [a * n + a, a * n + b, b * n + a, b * n + b, m * n + m];
    if (n === 19) out.push(a * n + m, b * n + m, m * n + a, m * n + b);
    return out;
  }

  function setup(n, seed, opts, first) {
    const size = SIZES.includes(opts && opts.size) ? opts.size : 9, f = (first | 0) % 2;
    return { n: 2, rs: seed, size, b: new Array(size * size).fill(-1), first: f, turn: f, ko: -1, passes: 0, caps: [0, 0],
      end: null, score: null, last: null, moves: 0 };
  }

  /* ---------- Groups and liberties ---------- */
  /** Stones of the group on i and its number of liberties */
  function group(b, n, i) {
    const nb = nbOf(n), col = b[i], stones = [i], seen = new Set([i]), libs = new Set();
    for (let k = 0; k < stones.length; k++) for (const q of nb[stones[k]]) {
      if (b[q] < 0) libs.add(q);
      else if (b[q] === col && !seen.has(q)) { seen.add(q); stones.push(q); }
    }
    return { stones, libs: libs.size, lib: libs };
  }
  /** Result of playing s on i: null if not allowed, else { b, taken: [points] } */
  function tryPlay(b, n, s, i, ko) {
    if (b[i] >= 0 || i === ko) return null;
    const nb = b.slice();
    nb[i] = s;
    const taken = [];
    for (const q of nbOf(n)[i]) {
      if (nb[q] !== 1 - s) continue;
      const g = group(nb, n, q);
      if (!g.libs) for (const t of g.stones) { nb[t] = -1; taken.push(t); }
    }
    if (!taken.length && !group(nb, n, i).libs) return null;          // suicide
    return { b: nb, taken };
  }
  /** Area score: stones plus empty regions that only touch one colour */
  function area(b, n) {
    const nb = nbOf(n), pts = [0, 0], seen = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) {
      if (b[i] >= 0) { pts[b[i]]++; continue; }
      if (seen[i]) continue;
      const reg = [i], touch = new Set();
      seen[i] = 1;
      for (let k = 0; k < reg.length; k++) for (const q of nb[reg[k]]) {
        if (b[q] >= 0) touch.add(b[q]);
        else if (!seen[q]) { seen[q] = 1; reg.push(q); }
      }
      if (touch.size === 1) pts[[...touch][0]] += reg.length;
    }
    return pts;
  }
  function final(st) {
    const a = area(st.b, st.size), second = 1 - st.first;
    a[second] += KOMI;
    return a;
  }

  /* ---------- Contract ---------- */
  const turn = st => st.end ? -1 : st.turn;
  function moves(st, seat) {
    if (st.end || seat !== st.turn) return [];
    const out = [];
    for (let i = 0; i < st.b.length; i++) if (st.b[i] < 0 && tryPlay(st.b, st.size, seat, i, st.ko)) out.push({ a: 'play', i });
    out.push({ a: 'pass' });
    return out;
  }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'pass') {
      st.passes++; st.ko = -1;
      st.last = { p: seat, a: 'pass' };
    } else {
      const r = tryPlay(st.b, st.size, seat, m.i, st.ko);
      st.b = r.b;
      st.caps[seat] += r.taken.length;
      st.passes = 0;
      // Ko: one stone taken by a single stone that now has just that one liberty
      const g = group(st.b, st.size, m.i);
      st.ko = r.taken.length === 1 && g.stones.length === 1 && g.libs === 1 ? r.taken[0] : -1;
      st.last = { p: seat, a: 'play', i: m.i, taken: r.taken.length };
    }
    st.turn = 1 - seat;
    // Two passes end the game; a very long game is counted, too (cannot happen in a sensible game)
    if (st.passes >= 2 || st.moves >= 4 * st.b.length) {
      st.score = final(st);
      st.end = st.score[0] > st.score[1] ? [0] : [1];
    }
  }
  function result(st) {
    if (!st.end) return null;
    return { winners: st.end.slice(), scores: [0, 1].map(p => st.end[0] === p ? 1 : 0), points: st.score.slice() };
  }

  /* ---------- Computer: rates every point by captures, saving and threatening groups, shape ---------- */
  /** A point surrounded by own stones (an eye – filling it would be a waste) */
  function eye(b, n, s, i) {
    if (b[i] >= 0) return false;
    const nb = nbOf(n);
    if (nb[i].some(q => b[q] !== s)) return false;
    const r = (i / n) | 0, c = i % n;
    let on = 0, bad = 0;
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
      on++;
      if (b[rr * n + cc] === 1 - s) bad++;
    }
    return on < 4 ? bad === 0 : bad <= 1;
  }
  const LEVEL = { easy: { noise: 30, look: false }, medium: { noise: 8, look: true }, hard: { noise: 2, look: true } };
  function rate(st, s, i, r, L) {
    const n = st.size, nb = nbOf(n), b = st.b, o = 1 - s;
    let v = r.taken.length * 30;
    const mine = group(r.b, n, i);
    // Own groups next to it that were in atari and are safe now
    const done = new Set();
    for (const q of nb[i]) {
      if (b[q] === s && !done.has(q)) {
        const g = group(b, n, q);
        g.stones.forEach(t => done.add(t));
        if (g.libs === 1 && mine.libs >= 2) v += 25 * g.stones.length;
      }
    }
    if (r.taken.length) {
      // Taking stones next to an own group in atari saves it, too
      if (r.taken.length > 1 || mine.libs > 1) v += 10;
    }
    if (mine.libs === 1 && !r.taken.length) v -= 40 * mine.stones.length;           // self-atari
    else if (mine.libs === 2 && L.look && mine.stones.length <= 3) v -= 3;      // easy to chase
    // Opposing groups: atari, fewer liberties
    const seenO = new Set();
    for (const q of nb[i]) {
      if (r.b[q] !== o || seenO.has(q)) continue;
      const g = group(r.b, n, q);
      g.stones.forEach(t => seenO.add(t));
      if (g.libs === 1 && mine.libs >= 2) v += L.look ? 15 + 6 * g.stones.length : 8;
      else if (g.libs === 2) v += 3;
    }
    // Shape: third and fourth line early, not the edge; near other stones
    const r0 = (i / n) | 0, c0 = i % n, line = Math.min(r0, c0, n - 1 - r0, n - 1 - c0);
    const early = st.moves < n * 2;
    if (line === 0) v -= early ? 8 : 3;
    else if (line === 1 && early) v -= 3;
    else if ((line === 2 || line === 3) && early) v += 4;
    let near = 0;
    for (const q of nb[i]) if (b[q] >= 0) near++;
    if (near === 0 && !early) v -= 1;
    if (near === 4 && b[i] < 0 && nb[i].every(q => b[q] === o)) v -= 10;
    return v;
  }
  function bot(st, seat, level) {
    if (st.end || seat !== st.turn) return null;
    const L = LEVEL[level] || LEVEL.medium, n = st.size;
    // The other player passed and this one is ahead: pass, too (ends the game)
    if (st.passes > 0 && level !== 'easy') { const a = final(st); if (a[seat] > a[1 - seat]) return { a: 'pass' }; }
    const rng = { rs: (st.rs ^ Math.imul(st.moves + 1, 0x9E3779B1)) | 0 };
    let best = null, bv = -Infinity;
    for (let i = 0; i < st.b.length; i++) {
      if (st.b[i] >= 0 || eye(st.b, n, seat, i)) continue;
      const r = tryPlay(st.b, n, seat, i, st.ko);
      if (!r) continue;
      const base = rate(st, seat, i, r, L);
      if (base < -9) continue;
      const v = base + B.next(rng) * L.noise;
      if (v > bv) { bv = v; best = i; }
    }
    return best == null ? { a: 'pass' } : { a: 'play', i: best };
  }

  /* ---------- For AI agents ---------- */
  function describe(m, st) {
    return m.a === 'pass' ? 'Pass' : `Place a stone on ${name(m.i, st ? st.size : 9)}`;
  }
  function summary(st) {
    const n = st.size, rows = [];
    for (let r = 0; r < n; r++) rows.push(String(n - r).padStart(2) + ' ' + st.b.slice(r * n, r * n + n).map(v => v < 0 ? '.' : v === 0 ? 'o' : 'x').join(' '));
    rows.push('   ' + LETTERS.slice(0, n).split('').join(' '));
    return {
      size: n, board: rows, legend: 'o = stone of seat 0, x = stone of seat 1, . = empty',
      captured: st.caps.slice(), komi_for_seat: 1 - st.first, komi: KOMI, ko_point: st.ko >= 0 ? name(st.ko, n) : null, passes_in_a_row: st.passes,
      area_now: final(st),
      rules: 'Place a stone on a free point or pass. A group without a free neighbouring point is captured. Suicide is not allowed; a single stone just captured may not be retaken at once (ko). Two passes in a row end the game: own stones plus empty regions that only touch own stones count (area scoring), plus komi for the player who did not begin. Capture dead stones before passing – otherwise they count.',
    };
  }

  /* ---------- Board: lines in SVG, a grid of points on top ---------- */
  let ghost = -1, seen = -1;                    // page-local: point tapped once (big boards: tap again to place)
  function lines(n) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('go-lines');
    let d = '';
    for (let k = 0; k < n; k++) d += `M.5 ${k + .5}H${n - .5}M${k + .5} .5V${n - .5}`;
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
    for (const i of stars(n)) {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', String(i % n + .5)); c.setAttribute('cy', String(((i / n) | 0) + .5)); c.setAttribute('r', '.1');
      svg.append(c);
    }
    return svg;
  }
  function board(v, x) {
    const st = v.st, n = st.size;
    if (st.moves !== seen) { seen = st.moves; ghost = -1; }
    const can = new Set(v.moves.filter(m => m.a === 'play').map(m => m.i));
    if (!can.has(ghost)) ghost = -1;
    const wrap = x.el('div', 'go-board sq');
    wrap.dataset.size = String(n);
    wrap.append(lines(n));
    const grid = x.el('div', 'go-grid');
    grid.style.setProperty('--n', String(n));
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('go.board', { n }));
    const last = st.last && st.last.a === 'play' ? st.last.i : -1;
    for (let i = 0; i < n * n; i++) {
      const who = st.b[i], tap = can.has(i);
      const e = x.el(tap ? 'button' : 'div', 'go-pt' + (i === ghost ? ' ghost' : '') + (i === st.ko && tap === false && who < 0 ? ' ko' : ''));
      e.dataset.pt = name(i, n);
      if (who >= 0 || i === ghost) {
        const s = x.el('span', 'go-st' + (i === last ? ' last' : ''));
        s.dataset.c = B.COLORS[who >= 0 ? who : st.turn];
        e.append(s);
      }
      const lbl = name(i, n) + ': ' + (who >= 0 ? x.t('go.stone', { p: x.name(who) }) + (i === last ? ', ' + x.t('go.lastLbl') : '') : i === ghost ? x.t('go.confirm') : tap ? x.t('go.free') : x.t('go.blocked'));
      e.setAttribute('aria-label', lbl);
      if (tap) {
        e.type = 'button';
        e.addEventListener('click', () => {
          if (n === 9 || ghost === i) { ghost = -1; x.move({ a: 'play', i }); return; }
          ghost = i;
          x.redraw();
        });
      } else e.setAttribute('role', 'img');
      grid.append(e);
    }
    wrap.append(grid);
    return wrap;
  }

  B.register({
    id: 'go', icon: 'go-game', players: { min: 2, max: 2 },
    options: [{ id: 'size', label: 'go.size', values: SIZES, def: 9, text: v => v + ' × ' + v }],
    strings: {
      de: { 'go.title': 'Go', 'go.desc': 'Abwechselnd Steine setzen und Gebiet umzingeln. Wer eine Gruppe ganz einschließt, nimmt sie vom Brett. Wenn beide passen, zählen eigene Steine und umschlossenes Gebiet.',
        'go.size': 'Brett', 'go.board': 'Go-Brett {n} × {n}', 'go.stone': 'Stein von {p}', 'go.free': 'frei', 'go.blocked': 'gesperrt', 'go.confirm': 'nochmal tippen zum Setzen', 'go.lastLbl': 'letzter Zug',
        'go.hint': 'Freien Punkt antippen', 'go.hint2': 'Punkt antippen, zum Setzen nochmal tippen', 'go.hintPass': 'Der andere hat gepasst – passt du auch, wird gezählt',
        'go.place': 'Setzen', 'go.pass': 'Passen', 'go.played': '{p} setzt auf {a}.', 'go.took': '{n} Steine geschlagen.', 'go.took1': '1 Stein geschlagen.', 'go.passed': '{p} passt.',
        'go.caps': '{n} geschlagen', 'go.komi': 'Komi {k}', 'go.score': 'Punkte: {s}' },
      en: { 'go.title': 'Go', 'go.desc': 'Place stones in turn and surround territory. Enclose a group completely and it comes off the board. When both pass, own stones and surrounded territory count.',
        'go.size': 'Board', 'go.board': 'Go board {n} × {n}', 'go.stone': 'stone of {p}', 'go.free': 'free', 'go.blocked': 'blocked', 'go.confirm': 'tap again to place', 'go.lastLbl': 'last move',
        'go.hint': 'Tap a free point', 'go.hint2': 'Tap a point, tap again to place', 'go.hintPass': 'The other player passed – if you pass too, the game is counted',
        'go.place': 'Place', 'go.pass': 'Pass', 'go.played': '{p} plays {a}.', 'go.took': '{n} stones captured.', 'go.took1': '1 stone captured.', 'go.passed': '{p} passes.',
        'go.caps': '{n} captured', 'go.komi': 'komi {k}', 'go.score': 'Points: {s}' },
    },
    setup, turn, moves, apply, result, bot, describe, summary, area, tryPlay, group, eye,
    ui: {
      board,
      buttons: v => {
        const out = [];
        if (ghost >= 0) out.push({ m: { a: 'play', i: ghost }, label: 'go.place', primary: true, after: () => { ghost = -1; } });
        out.push({ m: { a: 'pass' }, label: 'go.pass' });
        return out;
      },
      hint: (v, x) => !v.moves.length ? '' : v.st.passes ? x.t('go.hintPass') : x.t(v.st.size === 9 ? 'go.hint' : 'go.hint2'),
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.a === 'pass') return x.t('go.passed', { p: x.name(l.p) });
        const s = x.t('go.played', { p: x.name(l.p), a: name(l.i, v.st.size) });
        return l.taken ? s + ' ' + x.t(l.taken === 1 ? 'go.took1' : 'go.took', { n: l.taken }) : s;
      },
      seat: (v, s, x) => x.t('go.caps', { n: v.st.caps[s] }) + (s !== v.st.first ? ' · ' + x.t('go.komi', { k: Tools.fmt(KOMI, 1) }) : ''),
      over: (v, x) => v.st.score ? x.t('go.score', { s: v.st.score.map((p, i) => x.name(i) + ' ' + Tools.fmt(p, p % 1 ? 1 : 0)).join(' : ') }) : '',
    },
  });
})();
