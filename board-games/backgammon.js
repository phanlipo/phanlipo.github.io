/* Backgammon (2 players, without doubling cube): rules, computer player and board.
   Contract: board-games/README.md.
   pts[0–23] = points 1–24 seen from seat 0: positive = checkers of seat 0, negative = checkers of seat 1.
   Seat 0 moves from 24 down to 1 and bears off below 1 (home = points 1–6); seat 1 moves the other way
   (home = points 19–24). A move is one die: { a: 'move', from: index | 'bar', to: index | 'off', d }. */
(function () {
  'use strict';
  const B = window.BoardGames;
  const sign = p => p === 0 ? 1 : -1;

  function setup(n, seed) {
    const st = { n: 2, rs: seed, pts: new Array(24).fill(0), bar: [0, 0], off: [0, 0], turn: 0, phase: 'move',
      dice: [], rolled: [], last: null, moves: 0, winner: -1, points: 0 };
    for (const [i, c] of [[23, 2], [12, 5], [7, 3], [5, 5]]) { st.pts[i] = c; st.pts[23 - i] = -c; }
    // Opening roll: one die each, the higher begins and plays both
    let a, b;
    do { a = B.die(st); b = B.die(st); } while (a === b);
    st.turn = a > b ? 0 : 1;
    st.rolled = [a, b]; st.dice = [a, b];
    st.last = { a: 'open', d: [a, b], p: st.turn };
    return st;
  }
  const own = (st, p, i) => st.pts[i] * sign(p);
  const blocked = (st, p, i) => own(st, p, i) <= -2;
  const homeIdx = (p, i) => p === 0 ? i <= 5 : i >= 18;
  function allHome(st, p) {
    if (st.bar[p]) return false;
    for (let i = 0; i < 24; i++) if (own(st, p, i) > 0 && !homeIdx(p, i)) return false;
    return true;
  }
  /** Single moves of seat p with one die value d */
  function singles(st, p, d) {
    const out = [];
    if (st.bar[p]) {
      const to = p === 0 ? 24 - d : d - 1;
      if (!blocked(st, p, to)) out.push({ a: 'move', from: 'bar', to, d });
      return out;
    }
    const home = allHome(st, p);
    for (let i = 0; i < 24; i++) {
      if (own(st, p, i) <= 0) continue;
      const to = p === 0 ? i - d : i + d;
      if (to >= 0 && to <= 23) { if (!blocked(st, p, to)) out.push({ a: 'move', from: i, to, d }); continue; }
      if (!home) continue;
      const exact = p === 0 ? to === -1 : to === 24;
      // A higher die bears off only from the highest occupied point
      let higher = false;
      if (!exact) for (let k = p === 0 ? i + 1 : i - 1; p === 0 ? k <= 5 : k >= 18; k += p === 0 ? 1 : -1) if (own(st, p, k) > 0) higher = true;
      if (exact || !higher) out.push({ a: 'move', from: i, to: 'off', d });
    }
    return out;
  }
  function step(st, p, m) {
    if (m.from === 'bar') st.bar[p]--; else st.pts[m.from] -= sign(p);
    if (m.to === 'off') st.off[p]++;
    else {
      if (own(st, p, m.to) === -1) { st.pts[m.to] = 0; st.bar[1 - p]++; m.hit = true; }
      st.pts[m.to] += sign(p);
    }
    st.dice.splice(st.dice.indexOf(m.d), 1);
  }
  const posKey = st => st.pts.join(',') + '|' + st.bar + '|' + st.off + '|' + st.dice.slice().sort().join('');
  const lite = st => ({ pts: st.pts.slice(), bar: st.bar.slice(), off: st.off.slice(), dice: st.dice.slice() });
  /** Most dice that can still be used from here */
  function depth(st, p, memo) {
    if (!st.dice.length) return 0;
    const k = posKey(st);
    if (memo.has(k)) return memo.get(k);
    let best = 0;
    for (const d of new Set(st.dice)) {
      for (const m of singles(st, p, d)) {
        const s2 = lite(st); step(s2, p, Object.assign({}, m));
        best = Math.max(best, 1 + depth(s2, p, memo));
        if (best === st.dice.length) break;
      }
      if (best === st.dice.length) break;
    }
    memo.set(k, best);
    return best;
  }
  /** Legal next single moves: they must allow using as many dice as possible; if only one of two
      different dice can be used, it must be the higher one */
  function legalNext(st, p) {
    const memo = new Map(), cands = [];
    let best = 0;
    for (const d of new Set(st.dice)) for (const m of singles(st, p, d)) {
      const s2 = lite(st); step(s2, p, Object.assign({}, m));
      const k = 1 + depth(s2, p, memo);
      cands.push([m, k]); best = Math.max(best, k);
    }
    let out = cands.filter(([, k]) => k === best).map(([m]) => m);
    if (best === 1 && st.dice.length === 2 && st.dice[0] !== st.dice[1]) {
      const hi = Math.max(...st.dice);
      if (out.some(m => m.d === hi)) out = out.filter(m => m.d === hi);
    }
    return out;
  }
  const turn = st => st.winner >= 0 ? -1 : st.turn;
  function moves(st, seat) {
    if (st.winner >= 0 || seat !== st.turn) return [];
    if (st.phase === 'roll') return [{ a: 'roll' }];
    return legalNext(st, seat);
  }
  function endTurn(st) { st.turn = 1 - st.turn; st.phase = 'roll'; st.dice = []; }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'roll') {
      const a = B.die(st), b = B.die(st);
      st.rolled = [a, b]; st.dice = a === b ? [a, a, a, a] : [a, b];
      st.phase = 'move';
      st.last = { p: seat, a: 'roll', d: [a, b] };
      if (!legalNext(st, seat).length) { st.last.none = true; endTurn(st); }
      return;
    }
    const mv = { a: 'move', from: m.from, to: m.to, d: m.d };
    step(st, seat, mv);
    st.last = { p: seat, a: 'move', from: m.from, to: m.to, hit: !!mv.hit };
    if (st.off[seat] === 15) {
      const o = 1 - seat;
      let pts = 1;
      if (st.off[o] === 0) {
        pts = 2;
        let back = st.bar[o] > 0;
        for (let i = 0; i < 24; i++) if (own(st, o, i) > 0 && homeIdx(seat, i)) back = true;
        if (back) pts = 3;
      }
      st.winner = seat; st.points = pts; st.last.won = true;
      return;
    }
    if (!st.dice.length || !legalNext(st, seat).length) endTurn(st);
  }
  function result(st) {
    if (st.winner < 0) return null;
    return { winners: [st.winner], points: st.points, scores: [0, 1].map(p => p === st.winner ? st.points : 0) };
  }

  /* ---------- Computer: tries all ways to play the roll and rates the positions ---------- */
  function pips(st, p) {
    let s = st.bar[p] * 25;
    for (let i = 0; i < 24; i++) { const c = own(st, p, i); if (c > 0) s += c * (p === 0 ? i + 1 : 24 - i); }
    return s;
  }
  function rate(st, p, level) {
    const o = 1 - p;
    let s = (pips(st, o) - pips(st, p)) + 10 * st.bar[o] + 4 * st.off[p];
    // Where can the opponent hit from? (direct shots 1–6 and the bar)
    const shooters = [];
    for (let i = 0; i < 24; i++) if (own(st, o, i) > 0) shooters.push(i);
    let run = 0;
    for (let i = 0; i < 24; i++) {
      const c = own(st, p, i);
      if (c >= 2) { s += homeIdx(p, i) ? 4 : 2; run++; if (level === 'hard' && run >= 3) s += run; } else run = 0;
      if (c === 1) {
        let shots = 0;
        for (const j of shooters) { const dd = o === 0 ? j - i : i - j; if (dd >= 1 && dd <= 6) shots++; }
        if (st.bar[o]) { const entry = o === 0 ? 24 - i : i + 1; if (entry >= 1 && entry <= 6) shots++; }
        if (shots) s -= (level === 'hard' ? 6 : 4) + (level === 'hard' ? (p === 0 ? 23 - i : i) / 3 : 0);
      }
    }
    return s;
  }
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (ms[0].a === 'roll') return ms[0];
    if (level === 'easy') return B.pick(st, ms);
    // Whole turns: the best end position; play its first move
    let best = ms[0], bestS = -Infinity;
    const seen = new Set();
    const walk = (s, first) => {
      const next = legalNext(s, seat);
      if (!next.length || !s.dice.length) {
        const k = posKey(s);
        if (seen.has(k)) return;
        seen.add(k);
        const r = rate(s, seat, level);
        if (r > bestS) { bestS = r; best = first; }
        return;
      }
      if (seen.size > 4000) return;
      for (const m of next) { const s2 = lite(s); step(s2, seat, Object.assign({}, m)); walk(s2, first || m); }
    };
    walk(lite(st), null);
    return best;
  }
  const spot = (i, p) => i === 'bar' ? 'the bar' : i === 'off' ? 'off the board' : `point ${p === 0 ? i + 1 : 24 - i}`;
  function describe(m, st) {
    if (m.a === 'roll') return 'Roll the dice';
    return `Move a checker from ${spot(m.from, st.turn)} to ${spot(m.to, st.turn)} using a ${m.d}`;
  }
  function summary(st) {
    const view = p => {
      const out = {};
      for (let k = 1; k <= 24; k++) { const i = p === 0 ? k - 1 : 24 - k, c = st.pts[i] * sign(p); if (c) out['point ' + k] = c > 0 ? `${c} own` : `${-c} opponent`; }
      return out;
    };
    return { phase: st.phase, dice_left: st.dice.slice(), rolled: st.rolled.slice(), bar: st.bar.slice(), borne_off: st.off.slice(),
      board_for_player_on_turn: view(st.turn), pip_counts: [pips(st, 0), pips(st, 1)],
      rules: 'Points are numbered from the view of the player on turn: you move from 24 down to 1 and bear off from your home (1–6) when all 15 checkers are there. A point with 2 or more opponent checkers is closed; a single one is hit and goes to the bar. Doubles are played four times. Gammon counts 2, backgammon 3.' };
  }

  /* ---------- Board ---------- */
  let sel = null;   // selected source on this page ('bar' or index)
  function checkers(x, count, p, max) {
    const frag = document.createDocumentFragment();
    const n = Math.min(count, max);
    for (let k = 0; k < n; k++) { const c = x.el('i', 'bg-ck'); c.dataset.c = B.COLORS[p]; frag.append(c); }
    if (count > max) { const c = x.el('i', 'bg-ck more', String(count)); c.dataset.c = B.COLORS[p]; frag.lastChild.replaceWith(c); }
    return frag;
  }
  function board(v, x) {
    const st = v.st, mv = v.moves.filter(m => m.a === 'move');
    const sources = new Set(mv.map(m => m.from));
    if (sel !== null && !sources.has(sel)) sel = null;
    if (sel === null && sources.size === 1 && sources.has('bar')) sel = 'bar';
    const targets = new Map();
    for (const m of mv) if (m.from === sel && !targets.has(m.to)) targets.set(m.to, m);
    const wrap = x.el('div', 'bg-board');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', x.t('bg.board'));
    const ptLabel = (i) => {
      const c = st.pts[i], p = c > 0 ? 0 : 1, n = Math.abs(c);
      const num = st.turn === 1 ? 24 - i : i + 1;
      return x.t('bg.point', { n: num }) + (n ? ': ' + x.t('bg.ck', { n, p: x.name(p) }) : '');
    };
    const tap = key => {
      if (targets.has(key)) { const m = targets.get(key); sel = null; x.move(m); return; }
      if (sources.has(key)) { sel = sel === key ? null : key; x.redraw(); }
    };
    const cell = (i, top) => {
      const c = st.pts[i], p = c > 0 ? 0 : 1, n = Math.abs(c);
      const act = sources.has(i) || targets.has(i);
      const e = x.el(act ? 'button' : 'div', 'bg-pt ' + (top ? 'top' : 'bot') + (i % 2 ? ' odd' : ''));
      e.dataset.i = String(i);
      if (sel === i) e.classList.add('sel');
      if (targets.has(i)) e.classList.add('target');
      else if (sources.has(i)) e.classList.add('can');
      if (n) e.append(checkers(x, n, p, 5));
      e.setAttribute('aria-label', ptLabel(i) + (targets.has(i) ? ' – ' + x.t('bg.here') : ''));
      if (act) { e.type = 'button'; e.addEventListener('click', () => tap(i)); } else e.setAttribute('role', 'img');
      return e;
    };
    const half = (idxs, top) => { const h = x.el('div', 'bg-half'); for (const i of idxs) h.append(cell(i, top)); return h; };
    const topL = [12, 13, 14, 15, 16, 17], topR = [18, 19, 20, 21, 22, 23], botL = [11, 10, 9, 8, 7, 6], botR = [5, 4, 3, 2, 1, 0];
    const bar = x.el(sources.has('bar') ? 'button' : 'div', 'bg-bar' + (sel === 'bar' ? ' sel' : sources.has('bar') ? ' can' : ''));
    bar.setAttribute('aria-label', x.t('bg.bar', { a: st.bar[0], b: st.bar[1], p: x.name(0), q: x.name(1) }));
    if (sources.has('bar')) { bar.type = 'button'; bar.addEventListener('click', () => tap('bar')); } else bar.setAttribute('role', 'img');
    const barTop = x.el('span', 'bg-barhalf'), barBot = x.el('span', 'bg-barhalf');
    if (st.bar[1]) barTop.append(checkers(x, st.bar[1], 1, 3));
    if (st.bar[0]) barBot.append(checkers(x, st.bar[0], 0, 3));
    const dice = x.el('span', 'bg-dice');
    st.rolled.forEach(d => { const e = x.die(d); if (st.phase === 'move' && !st.dice.includes(d)) e.classList.add('used'); dice.append(e); });
    bar.append(barTop, dice, barBot);
    const offAct = targets.has('off');
    const off = x.el(offAct ? 'button' : 'div', 'bg-off' + (offAct ? ' target' : ''));
    off.setAttribute('aria-label', x.t('bg.off', { a: st.off[0], b: st.off[1], p: x.name(0), q: x.name(1) }) + (offAct ? ' – ' + x.t('bg.here') : ''));
    if (offAct) { off.type = 'button'; off.addEventListener('click', () => tap('off')); } else off.setAttribute('role', 'img');
    const o1 = x.el('span', 'bg-offn', String(st.off[1])), o0 = x.el('span', 'bg-offn', String(st.off[0]));
    o1.dataset.c = B.COLORS[1]; o0.dataset.c = B.COLORS[0];
    off.append(o1, o0);
    const tl = half(topL, true), tr = half(topR, true), bl = half(botL, false), br = half(botR, false);
    tl.classList.add('tl'); tr.classList.add('tr'); bl.classList.add('bl'); br.classList.add('br');
    wrap.append(tl, bar, tr, off, bl, br);
    return wrap;
  }
  B.register({
    id: 'backgammon', icon: 'triangles', players: { min: 2, max: 2 },
    strings: {
      de: { 'bg.title': 'Backgammon', 'bg.desc': 'Würfeln und alle 15 Steine ins eigene Viertel bringen und hinauswürfeln. Einzelne Steine können geschlagen werden; zwei Steine sperren ein Feld. Ohne Verdopplungswürfel.',
        'bg.board': 'Backgammon-Brett', 'bg.point': 'Feld {n}', 'bg.ck': '{n} von {p}', 'bg.here': 'hierhin ziehen', 'bg.bar': 'Mittelleiste: {p} {a}, {q} {b}',
        'bg.off': 'Hinausgewürfelt: {p} {a}, {q} {b}', 'bg.roll': 'Würfeln', 'bg.pick': 'Stein antippen, dann das Ziel', 'bg.pickTo': 'Ziel antippen',
        'bg.rolled': '{p} würfelt {a} und {b}.', 'bg.none': '{p} würfelt {a} und {b} – kein Zug möglich.', 'bg.open': 'Eröffnung: {a} gegen {b} – {p} beginnt.',
        'bg.moved': '{p} zieht.', 'bg.hit': '{p} schlägt einen Stein!', 'bg.offN': '{n} draußen', 'bg.gammon': 'Gammon – zählt doppelt.', 'bg.backgammon': 'Backgammon – zählt dreifach.' },
      en: { 'bg.title': 'Backgammon', 'bg.desc': 'Roll the dice, bring all 15 checkers into your home quarter and bear them off. Single checkers can be hit; two checkers close a point. Without the doubling cube.',
        'bg.board': 'Backgammon board', 'bg.point': 'Point {n}', 'bg.ck': '{n} of {p}', 'bg.here': 'move here', 'bg.bar': 'Bar: {p} {a}, {q} {b}',
        'bg.off': 'Borne off: {p} {a}, {q} {b}', 'bg.roll': 'Roll', 'bg.pick': 'Tap a checker, then its target', 'bg.pickTo': 'Tap the target',
        'bg.rolled': '{p} rolls {a} and {b}.', 'bg.none': '{p} rolls {a} and {b} – no move possible.', 'bg.open': 'Opening: {a} against {b} – {p} begins.',
        'bg.moved': '{p} moves.', 'bg.hit': '{p} hits a checker!', 'bg.offN': '{n} off', 'bg.gammon': 'Gammon – counts double.', 'bg.backgammon': 'Backgammon – counts triple.' },
    },
    setup, turn, moves, apply, result, bot, describe, summary, legalNext, pips,
    ui: {
      board,
      buttons: v => v.moves.filter(m => m.a === 'roll').map(m => ({ m, label: 'bg.roll', icon: 'dice-5', primary: true })),
      hint: (v, x) => !v.moves.some(m => m.a === 'move') ? '' : sel !== null ? x.t('bg.pickTo') : x.t('bg.pick'),
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.a === 'open') return x.t('bg.open', { a: l.d[0], b: l.d[1], p: x.name(l.p) });
        if (l.a === 'roll') return x.t(l.none ? 'bg.none' : 'bg.rolled', { p: x.name(l.p), a: l.d[0], b: l.d[1] });
        return x.t(l.hit ? 'bg.hit' : 'bg.moved', { p: x.name(l.p) });
      },
      seat: (v, s, x) => x.t('bg.offN', { n: v.st.off[s] }),
      over: (v, x) => v.over.points === 3 ? x.t('bg.backgammon') : v.over.points === 2 ? x.t('bg.gammon') : '',
    },
  });
})();
