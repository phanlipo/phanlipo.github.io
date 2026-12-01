/* Five Dice (the classic dice game with a score sheet of 13 boxes, 1–6 players): rules, computer player
   and table. Contract: board-games/README.md. Up to three rolls per turn, dice can be kept in between,
   then one empty box is filled (possibly with 0). */
(function () {
  'use strict';
  const B = window.BoardGames;
  const CATS = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'three', 'four', 'full', 'small', 'large', 'five', 'chance'];
  const BONUS_AT = 63, BONUS = 35;
  const counts = d => { const c = [0, 0, 0, 0, 0, 0, 0]; for (const v of d) c[v]++; return c; };
  const total = d => d.reduce((s, v) => s + v, 0);
  const run = d => { const c = counts(d); let best = 0, cur = 0; for (let v = 1; v <= 6; v++) { cur = c[v] ? cur + 1 : 0; best = Math.max(best, cur); } return best; };
  /** Points the dice give in a box (independent of the sheet) */
  function score(cat, d) {
    const i = CATS.indexOf(cat), c = counts(d), max = Math.max(...c);
    if (i < 6) return c[i + 1] * (i + 1);
    switch (cat) {
      case 'three': return max >= 3 ? total(d) : 0;
      case 'four': return max >= 4 ? total(d) : 0;
      case 'full': return c.includes(3) && c.includes(2) ? 25 : 0;
      case 'small': return run(d) >= 4 ? 30 : 0;
      case 'large': return run(d) >= 5 ? 40 : 0;
      case 'five': return max === 5 ? 50 : 0;
      default: return total(d);
    }
  }
  function totals(sheet) {
    const upper = sheet.slice(0, 6).reduce((s, v) => s + (v || 0), 0);
    const bonus = upper >= BONUS_AT ? BONUS : 0;
    const lower = sheet.slice(6).reduce((s, v) => s + (v || 0), 0);
    return { upper, bonus, lower, total: upper + bonus + lower };
  }

  function setup(n, seed, opts, first) {
    return { n, rs: seed, dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 0,
      sheet: Array.from({ length: n }, () => CATS.map(() => null)), turn: (first | 0) % n, last: null, moves: 0, done: false };
  }
  const turn = st => st.done ? -1 : st.turn;
  function moves(st, seat) {
    if (st.done || seat !== st.turn) return [];
    const out = [];
    if (st.rolls < 3) out.push({ a: 'roll' });
    if (st.rolls > 0) {
      if (st.rolls < 3) for (let i = 0; i < 5; i++) out.push({ a: 'hold', i });
      CATS.forEach((c, k) => { if (st.sheet[seat][k] === null) out.push({ a: 'score', c }); });
    }
    return out;
  }
  /** Moves beyond the list: a roll may say at once which dice to keep (computer, agents) */
  function allowed(st, seat, m) {
    if (m.a === 'roll' && m.hold !== undefined) {
      return st.rolls > 0 && st.rolls < 3 && seat === st.turn && !st.done && Array.isArray(m.hold) && m.hold.length === 5 &&
        m.hold.every(h => typeof h === 'boolean') && Object.keys(m).length === 2;
    }
    const k = B.key(m);
    return moves(st, seat).some(x => B.key(x) === k);
  }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'hold') { st.held[m.i] = !st.held[m.i]; return; }
    if (m.a === 'roll') {
      if (m.hold) st.held = m.hold.slice();
      if (st.rolls === 0) st.held = [false, false, false, false, false];
      st.dice = st.dice.map((v, i) => st.held[i] ? v : B.die(st));
      st.rolls++;
      st.last = { p: seat, a: 'roll', n: st.rolls };
      return;
    }
    const k = CATS.indexOf(m.c), pts = score(m.c, st.dice);
    st.sheet[seat][k] = pts;
    st.last = { p: seat, a: 'score', c: m.c, pts };
    st.rolls = 0; st.held = [false, false, false, false, false];
    if (st.sheet.every(s => s.every(v => v !== null))) { st.done = true; return; }
    st.turn = (st.turn + 1) % st.n;
  }
  function result(st) {
    if (!st.done) return null;
    const tot = st.sheet.map(s => totals(s).total), top = Math.max(...tot);
    return { winners: tot.map((t, p) => t === top ? p : -1).filter(p => p >= 0), scores: tot, totals: tot };
  }

  /* ---------- Computer: which dice to keep, which box to fill ---------- */
  // What a box is worth on average when filled late (used to weigh "using up" a box)
  const VALUE = { ones: 2, twos: 5, threes: 8, fours: 11, fives: 14, sixes: 17, three: 18, four: 10, full: 18, small: 22, large: 20, five: 14, chance: 22 };
  function bestBox(st, seat, level) {
    const sheet = st.sheet[seat], open = CATS.filter((_, k) => sheet[k] === null);
    let best = open[0], bestS = -Infinity;
    const up = totals(sheet).upper;
    for (const c of open) {
      const p = score(c, st.dice), i = CATS.indexOf(c);
      let s = p - (level === 'easy' ? 0 : VALUE[c]);
      // Upper boxes: three of a value keeps the bonus in reach
      if (level !== 'easy' && i < 6 && up < BONUS_AT) s += (p - 3 * (i + 1)) * 0.8 + (p >= 3 * (i + 1) ? 6 : 0);
      if (p === 0 && level !== 'easy') s -= c === 'five' || c === 'ones' ? -4 : 6;
      if (s > bestS) { bestS = s; best = c; }
    }
    return best;
  }
  function keepFor(st, seat) {
    const d = st.dice, c = counts(d), sheet = st.sheet[seat], open = c2 => sheet[CATS.indexOf(c2)] === null;
    // Straights: keep a run of four (or three) different values when a straight is still open
    if ((open('small') || open('large')) && Math.max(...c) < 3) {
      for (const [lo, hi] of [[1, 5], [2, 6], [1, 4], [2, 5], [3, 6]]) {
        let have = 0;
        for (let v = lo; v <= hi; v++) if (c[v]) have++;
        if (have >= hi - lo) {
          const seen = new Set();
          return d.map(v => { const k = v >= lo && v <= hi && !seen.has(v); if (k) seen.add(v); return k; });
        }
      }
    }
    // Otherwise keep the most frequent value (the higher one on a tie)
    let val = 6;
    for (let v = 6; v >= 1; v--) if (c[v] > c[val]) val = v;
    if (c[val] === 1 && open('chance')) return d.map(v => v >= 5);
    return d.map(v => v === val);
  }
  function bot(st, seat, level) {
    if (st.done || seat !== st.turn) return null;
    if (st.rolls === 0) return { a: 'roll' };
    const box = bestBox(st, seat, level), pts = score(box, st.dice);
    const great = ['five', 'large', 'full', 'small'].includes(box) && pts > 0;
    if (st.rolls >= 3 || great || (level === 'easy' && pts >= 20)) return { a: 'score', c: box };
    return { a: 'roll', hold: keepFor(st, seat) };
  }
  const NAMES_EN = { ones: 'Ones', twos: 'Twos', threes: 'Threes', fours: 'Fours', fives: 'Fives', sixes: 'Sixes', three: 'Three of a kind',
    four: 'Four of a kind', full: 'Full house', small: 'Small straight', large: 'Large straight', five: 'Five of a kind', chance: 'Chance' };
  function describe(m, st) {
    if (m.a === 'roll') return m.hold ? `Roll again, keeping dice ${m.hold.map((h, i) => h ? i + 1 : 0).filter(Boolean).join(', ') || 'none'}` :
      st.rolls ? `Roll the dice that are not kept (${3 - st.rolls} rolls left)` : 'Roll all five dice';
    if (m.a === 'hold') return `${st.held[m.i] ? 'Release' : 'Keep'} die ${m.i + 1} (shows ${st.dice[m.i]})`;
    return `Score ${score(m.c, st.dice)} in ${NAMES_EN[m.c]}`;
  }
  function summary(st) {
    return { dice: st.rolls ? st.dice.slice() : null, kept: st.held.slice(), rolls_used: st.rolls, rolls_left: 3 - st.rolls,
      sheets: st.sheet.map((s, p) => ({ seat: p, boxes: Object.fromEntries(CATS.map((c, k) => [NAMES_EN[c], s[k]])), ...totals(s) })),
      rules: 'Up to 3 rolls per turn, keep dice between rolls, then fill one empty box. Upper section bonus 35 from 63 points. Full house 25, small straight 30, large straight 40, five of a kind 50.' };
  }

  /* ---------- Table: dice and the score sheet ---------- */
  function board(v, x) {
    const st = v.st, wrap = x.el('div', 'fd-table');
    const mine = v.moves.length > 0;
    const dice = x.el('div', 'fd-dice');
    dice.setAttribute('role', 'group');
    dice.setAttribute('aria-label', x.t('fd.dice'));
    st.dice.forEach((d, i) => {
      const can = mine && st.rolls > 0 && st.rolls < 3;
      const e = x.die(st.rolls ? d : 0, can ? 'button' : 'span');
      e.classList.toggle('held', st.held[i] && st.rolls > 0);
      e.dataset.i = String(i);
      const label = st.rolls ? x.t(st.held[i] ? 'fd.dieHeld' : 'fd.die', { n: i + 1, v: d }) : x.t('fd.dieNone', { n: i + 1 });
      e.setAttribute('aria-label', label);
      if (can) { e.setAttribute('aria-pressed', String(st.held[i])); e.addEventListener('click', () => x.move({ a: 'hold', i })); }
      dice.append(e);
    });
    wrap.append(dice);
    const tbl = x.el('table', 'fd-sheet');
    const head = x.el('tr');
    head.append(x.el('th', '', x.t('fd.box')));
    for (let p = 0; p < st.n; p++) {
      const th = x.el('th', p === st.turn && !st.done ? 'active' : '', x.name(p));
      th.dataset.c = B.COLORS[p]; th.scope = 'col';
      head.append(th);
    }
    const thead = x.el('thead'); thead.append(head); tbl.append(thead);
    const body = x.el('tbody');
    const sumRow = (key, f, cls) => {
      const tr = x.el('tr', 'sum ' + (cls || ''));
      const th = x.el('th', '', x.t(key)); th.scope = 'row'; tr.append(th);
      for (let p = 0; p < st.n; p++) tr.append(x.el('td', '', String(f(totals(st.sheet[p]), p))));
      body.append(tr);
    };
    CATS.forEach((c, k) => {
      const tr = x.el('tr');
      const th = x.el('th', '', x.t('fd.' + c)); th.scope = 'row'; tr.append(th);
      for (let p = 0; p < st.n; p++) {
        const td = x.el('td');
        const val = st.sheet[p][k];
        if (val !== null) td.textContent = String(val);
        else if (p === v.you && mine && st.rolls > 0) {
          const pts = score(c, st.dice);
          const b = x.el('button', 'fd-pick', String(pts));
          b.type = 'button'; b.dataset.cat = c;
          b.setAttribute('aria-label', x.t('fd.take', { n: pts, c: x.t('fd.' + c) }));
          b.addEventListener('click', async () => {
            if (pts === 0 && !await x.confirm(x.t('fd.zeroQ', { c: x.t('fd.' + c) }))) return;
            x.move({ a: 'score', c });
          });
          td.append(b);
        }
        tr.append(td);
      }
      body.append(tr);
      if (k === 5) {
        sumRow('fd.upper', s => s.upper);
        sumRow('fd.bonus', s => s.bonus);
      }
    });
    sumRow('fd.total', s => s.total, 'grand');
    tbl.append(body);
    const scroll = x.el('div', 'fd-scroll'); scroll.append(tbl);
    wrap.append(scroll);
    return wrap;
  }
  B.register({
    id: 'five-dice', icon: 'dice-5', players: { min: 1, max: 6 },
    strings: {
      de: { 'fd.title': 'Fünf Würfel', 'fd.desc': 'Bis zu dreimal würfeln, Würfel behalten, dann ein Feld der Tabelle füllen: Zahlen, Pasch, Full House, Straßen, Fünferpasch. Wer nach 13 Runden die meisten Punkte hat, gewinnt.',
        'fd.dice': 'Würfel – antippen zum Behalten', 'fd.die': 'Würfel {n}: {v}', 'fd.dieHeld': 'Würfel {n}: {v}, behalten', 'fd.dieNone': 'Würfel {n}: noch nicht gewürfelt',
        'fd.box': 'Feld', 'fd.ones': 'Einser', 'fd.twos': 'Zweier', 'fd.threes': 'Dreier', 'fd.fours': 'Vierer', 'fd.fives': 'Fünfer', 'fd.sixes': 'Sechser',
        'fd.upper': 'Summe oben', 'fd.bonus': 'Bonus (ab 63)', 'fd.three': 'Dreierpasch', 'fd.four': 'Viererpasch', 'fd.full': 'Full House', 'fd.small': 'Kleine Straße',
        'fd.large': 'Große Straße', 'fd.five': 'Fünferpasch', 'fd.chance': 'Chance', 'fd.total': 'Gesamt',
        'fd.take': '{n} Punkte bei {c} eintragen', 'fd.zeroQ': '{c} mit 0 Punkten streichen?',
        'fd.roll': 'Würfeln', 'fd.rollN': 'Würfeln ({n} übrig)', 'fd.hintFirst': 'Würfeln', 'fd.hint': 'Würfel zum Behalten antippen oder ein Feld wählen', 'fd.hintLast': 'Ein Feld wählen',
        'fd.rolled': '{p} würfelt ({n}. Wurf).', 'fd.scored': '{p}: {pts} bei {c}.', 'fd.pts': '{n} Punkte', 'fd.pts1': '1 Punkt' },
      en: { 'fd.title': 'Five Dice', 'fd.desc': 'Roll up to three times, keep dice, then fill one box of the sheet: numbers, of a kind, full house, straights, five of a kind. After 13 rounds the most points win.',
        'fd.dice': 'Dice – tap to keep', 'fd.die': 'Die {n}: {v}', 'fd.dieHeld': 'Die {n}: {v}, kept', 'fd.dieNone': 'Die {n}: not rolled yet',
        'fd.box': 'Box', 'fd.ones': 'Ones', 'fd.twos': 'Twos', 'fd.threes': 'Threes', 'fd.fours': 'Fours', 'fd.fives': 'Fives', 'fd.sixes': 'Sixes',
        'fd.upper': 'Upper total', 'fd.bonus': 'Bonus (from 63)', 'fd.three': 'Three of a kind', 'fd.four': 'Four of a kind', 'fd.full': 'Full house', 'fd.small': 'Small straight',
        'fd.large': 'Large straight', 'fd.five': 'Five of a kind', 'fd.chance': 'Chance', 'fd.total': 'Total',
        'fd.take': 'Score {n} points in {c}', 'fd.zeroQ': 'Cross out {c} with 0 points?',
        'fd.roll': 'Roll', 'fd.rollN': 'Roll ({n} left)', 'fd.hintFirst': 'Roll', 'fd.hint': 'Tap dice to keep them or choose a box', 'fd.hintLast': 'Choose a box',
        'fd.rolled': '{p} rolls (roll {n}).', 'fd.scored': '{p}: {pts} in {c}.', 'fd.pts': '{n} points', 'fd.pts1': '1 point' },
    },
    setup, turn, moves, allowed, apply, result, bot, describe, summary,
    score, totals, CATS,
    ui: {
      board,
      buttons: v => v.moves.filter(m => m.a === 'roll').map(m => ({ m, label: v.st.rolls ? 'fd.rollN' : 'fd.roll', n: 3 - v.st.rolls, icon: 'dice-5', primary: true })),
      hint: (v, x) => !v.moves.length ? '' : v.st.rolls === 0 ? x.t('fd.hintFirst') : v.st.rolls >= 3 ? x.t('fd.hintLast') : x.t('fd.hint'),
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        return l.a === 'roll' ? x.t('fd.rolled', { p: x.name(l.p), n: l.n }) : x.t('fd.scored', { p: x.name(l.p), pts: l.pts, c: x.t('fd.' + l.c) });
      },
      seat: (v, s, x) => { const n = totals(v.st.sheet[s]).total; return x.t(n === 1 ? 'fd.pts1' : 'fd.pts', { n }); },
    },
  });
})();
