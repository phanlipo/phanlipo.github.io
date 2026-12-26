/* IQ-Test without the page: tasks from a seed, drawing data, texts, evaluation – window.IQ (tests load it in Node).
   The same (mode, seed) always gives the same test, so a running test only stores seed and answers.
   Changing a generator changes tasks: raise VERSION then (the page drops running tests of another version).

   Task: { type, area, b, stem, options, answer, why: {de,en}, q: {de,en} }
     b        assumed difficulty on the IQ scale (somebody with IQ b solves it half of the time, guessing aside)
     stem     what is shown: { grid: cells with null for the gap, cols } · { row: [...] } · { nums } · { words } · { text } · { fig } · null
     options  cells, numbers or words ({ text: {de,en} })
   Cell (drawn by figures.js): { s shape, n count, f fill 0–2, z size 0–2, k 1 = coloured } · { e: [line elements], o: outer shape } ·
     { p: [hand directions in 45° steps] } · { c: [[x, y] squares] } · { d: dots } */
'use strict';
(root => {
  const VERSION = 1;
  /* ---------- Random numbers from a seed (mulberry32) ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    const shuffle = list => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = int(0, i); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    return { int, shuffle, pick: list => list[int(0, list.length - 1)], some: (list, n) => shuffle(list).slice(0, n) };
  }
  const key = x => JSON.stringify(x);
  const text = (de, en) => ({ de, en });
  /** Right answer plus wrong ones (first ones win, doubles dropped), mixed */
  function choices(r, right, wrong, n) {
    const seen = new Set([key(right)]), list = [];
    for (const w of wrong) if (list.length < n - 1 && !seen.has(key(w))) { seen.add(key(w)); list.push(w); }
    if (list.length < n - 1) throw new Error('too few wrong answers');
    const options = r.shuffle([right, ...list]);
    return { options, answer: options.findIndex(o => key(o) === key(right)) };
  }

  /* ---------- Words for shapes (screen readers, WebMCP, explanations) ---------- */
  const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'cross'];
  const NAMES = {
    circle: ['Kreis', 'Kreise', 'circle'], square: ['Quadrat', 'Quadrate', 'square'], triangle: ['Dreieck', 'Dreiecke', 'triangle'],
    diamond: ['Raute', 'Rauten', 'diamond'], star: ['Stern', 'Sterne', 'star'], cross: ['Kreuz', 'Kreuze', 'cross'],
  };
  const LINES = { v: ['senkrechte Linie', 'vertical line'], h: ['waagerechte Linie', 'horizontal line'], a: ['steigende Diagonale', 'rising diagonal'], b: ['fallende Diagonale', 'falling diagonal'], r: ['Ring', 'ring'], q: ['Viereck', 'box'] };
  const FILLS = [['leer', 'empty'], ['halb gefüllt', 'half filled'], ['gefüllt', 'filled']];
  const SIZES = [['klein', 'small'], ['mittel', 'medium'], ['groß', 'large']];
  const DIRS = [['oben', 'up'], ['rechts oben', 'upper right'], ['rechts', 'right'], ['rechts unten', 'lower right'], ['unten', 'down'], ['links unten', 'lower left'], ['links', 'left'], ['links oben', 'upper left']];
  const HANDS = [['langer Zeiger', 'long hand'], ['Punkt', 'dot'], ['kurzer Balken', 'short bar']];
  function describe(c, lang = 'de') {
    const en = lang === 'en' ? 1 : 0;
    if (c === null) return en ? 'gap' : 'Lücke';
    if (typeof c === 'number') return String(c).replace('-', '−');
    if (c.text) return c.text[lang];
    if (c.d) return en ? `${c.d} dots` : `${c.d} Punkte`;
    if (c.c) return (en ? 'squares in rows: ' : 'Kästchen in Zeilen: ') + rows(c.c).join(' / ');
    if (c.p) return c.p.map((d, i) => `${HANDS[i][en]} ${DIRS[d][en]}`).join(', ');
    if (c.e) {
      const l = c.e.map(e => LINES[e][en]).join(', ');
      return (c.o ? `${NAMES[c.o][en ? 2 : 0]}: ` : '') + (l || (en ? 'empty' : 'leer'));
    }
    const name = en ? NAMES[c.s][2] + (c.n > 1 ? (c.s === 'cross' ? 'es' : 's') : '') : NAMES[c.s][c.n > 1 ? 1 : 0];
    return `${c.n} ${name}, ${FILLS[c.f][en]}` + (c.z < 2 ? `, ${SIZES[c.z][en]}` : '');
  }
  const rows = cells => {
    const h = Math.max(...cells.map(p => p[1])), w = Math.max(...cells.map(p => p[0]));
    return Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => cells.some(p => p[0] === x && p[1] === y) ? '■' : '□').join(''));
  };

  /* ---------- Figures: 3 × 3 matrices ---------- */
  const Q_MATRIX = text('Welches Bild gehört in das leere Feld?', 'Which picture belongs in the empty box?');
  const ATTR = { s: ['Form', 'shape'], n: ['Anzahl', 'number'], f: ['Füllung', 'filling'], z: ['Größe', 'size'] };
  const LAT = [(x, y) => (x + y) % 3, (x, y) => (x - y + 3) % 3];
  /** k properties change: k = 1 one of three per row; 2: another one changes by row or column; 3: all three mixed */
  function matrixAttr(r, k, kids = 0) {
    const size = r.pick(['n', 'z']), names = r.shuffle(['s', 'f', size]);
    const vals = { s: r.some(kids ? SHAPES.slice(0, 5) : SHAPES, 3), f: r.shuffle([0, 1, 2]), n: r.shuffle([1, 2, 3]), z: r.shuffle([0, 1, 2]) };
    const lat = r.shuffle(LAT), line = r.pick([(x, y) => y, x => x]);
    const rule = names.map((a, i) => i >= k ? null : k === 1 || i === 0 ? lat[0] : i === 1 && k === 2 ? line : i === 1 ? lat[1] : r.pick([line, lat[0]]));
    const cell = idx => { const c = { s: vals.s[0], n: 1, f: 2, z: 2 }; names.forEach((a, i) => { c[a] = vals[a][idx[i]]; }); if (kids) c.k = 1; return c; };
    const at = (x, y) => cell(names.map((_, i) => rule[i] ? rule[i](x, y) : 0));
    const grid = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) grid.push(at(x, y));
    const right = grid[8], ri = names.map((_, i) => rule[i] ? rule[i](2, 2) : 0);
    // wrong answers: first those that differ in a property that matters, then in one of the others
    const all = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) all.push([a, b, c]);
    const dist = v => v.reduce((s, x, i) => s + (x === ri[i] ? 0 : i < k ? 1 : 3), 0);
    const wrong = r.shuffle(all).filter(v => dist(v)).sort((a, b) => dist(a) - dist(b)).map(cell);
    const say = en => names.slice(0, k).map((a, i) => {
      const n = ATTR[a][en], byLine = rule[i] === line;
      if (!byLine) return en ? `${n}: each one appears once in every row and column` : `${n}: jede kommt in jeder Zeile und Spalte einmal vor`;
      return line(1, 0) ? (en ? `${n}: the same within a column` : `${n}: in jeder Spalte gleich`) : (en ? `${n}: the same within a row` : `${n}: in jeder Zeile gleich`);
    }).join('; ') + '.';
    return { type: 'matrix', area: 'figure', stem: { grid: [...grid.slice(0, 8), null], cols: 3 }, ...choices(r, right, wrong, kids ? 4 : 6), why: text(say(0), say(1)), q: Q_MATRIX };
  }
  /** Hands turning by a fixed step from picture to picture */
  function matrixTurn(r, hands) {
    const steps = r.some([1, 2, 3, 5, 6, 7], hands), start = [0, 1, 2].map(() => steps.map(() => r.int(0, 7)));
    const at = (x, y) => ({ p: steps.map((s, i) => (start[y][i] + x * s) % 8) });
    const grid = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) grid.push(at(x, y));
    // two hands on top of each other would be hard to see
    if (grid.some(c => new Set(c.p).size < hands) || key(start[0]) === key(start[1])) return matrixTurn(r, hands);
    const right = grid[8], wrong = [];
    for (let i = 0; i < hands; i++) for (const d of r.shuffle([1, 2, 3, 4, 5, 6, 7])) { const p = [...right.p]; p[i] = (p[i] + d) % 8; if (new Set(p).size === hands) wrong.push({ p }); }
    const say = en => (en ? 'From left to right, ' : 'Von links nach rechts dreht sich ') + steps.map((s, i) => {
      const d = (s > 4 ? 8 - s : s) * 45, cw = s <= 4;
      const the = ['der lange Zeiger', 'der Punkt', 'der kurze Balken'][i];
      return en ? `the ${HANDS[i][1]} turns ${d}° ${cw ? 'clockwise' : 'anticlockwise'}` : `${the} um ${d}° ${cw ? 'im' : 'gegen den'} Uhrzeigersinn`;
    }).join(', ') + '.';
    return { type: 'matrix', area: 'figure', stem: { grid: [...grid.slice(0, 8), null], cols: 3 }, ...choices(r, right, r.shuffle(wrong), 6), why: text(say(0), say(1)), q: Q_MATRIX };
  }
  /** Third picture = first and second combined */
  const OPS = {
    or: (a, b, e) => a.includes(e) || b.includes(e), and: (a, b, e) => a.includes(e) && b.includes(e),
    sub: (a, b, e) => a.includes(e) && !b.includes(e), xor: (a, b, e) => a.includes(e) !== b.includes(e),
    bus: (a, b, e) => b.includes(e) && !a.includes(e),
  };
  const ELEMENTS = ['v', 'h', 'a', 'b', 'r', 'q'];
  const OP_WHY = {
    or: ['Das dritte Bild enthält alles aus den ersten beiden.', 'The third picture holds everything from the first two.'],
    and: ['Das dritte Bild enthält nur, was in beiden ersten vorkommt.', 'The third picture holds only what the first two have in common.'],
    sub: ['Drittes Bild = erstes Bild ohne die Teile des zweiten.', 'Third picture = the first one without the parts of the second.'],
    xor: ['Das dritte Bild enthält, was nur in einem der beiden ersten vorkommt; Gemeinsames fällt weg.', 'The third picture holds what only one of the first two has; common parts vanish.'],
  };
  const combine = (op, a, b) => ELEMENTS.filter(e => OPS[op](a, b, e));
  function matrixSet(r, op, outer) {
    const o = outer ? r.some(['circle', 'square', 'diamond', 'triangle'], 3) : null, lat = r.pick(LAT);
    const pool = outer ? ['v', 'h', 'a', 'b'] : ELEMENTS;
    for (;;) {
      const lines = [0, 1, 2].map(() => { const n = () => ELEMENTS.filter(e => pool.includes(e) && r.int(0, 9) < 5); const a = n(), b = n(); return [a, b, combine(op, a, b)]; });
      // the two full rows must rule out every other way of combining, and no picture may be empty
      const others = Object.keys(OPS).filter(x => x !== op);
      const clear = others.every(x => [0, 1].some(i => key(combine(x, ...lines[i])) !== key(lines[i][2])));
      const last = new Set(Object.keys(OPS).map(x => key(combine(x, ...lines[2]))));
      if (!clear || last.size < 4 || lines.flat().some(l => !l.length) || new Set(lines.map(key)).size < 3) continue;
      const cell = (e, x, y) => o ? { e, o: o[lat(x, y)] } : { e };
      const grid = lines.flatMap((l, y) => l.map((e, x) => cell(e, x, y)));
      const right = grid[8], wrong = others.map(x => cell(combine(x, ...lines[2]), 2, 2)).filter(c => c.e.length);
      const more = [];
      for (const e of r.shuffle(pool)) { const s = ELEMENTS.filter(x => (x === e) !== right.e.includes(x)); if (s.length) more.push(cell(s, 2, 2)); }
      if (o) for (const f of o) if (f !== right.o) more.unshift({ e: right.e, o: f });
      const say = en => OP_WHY[op][en] + (o ? (en ? ' The outer shape appears once in every row and column.' : ' Die äußere Form kommt in jeder Zeile und Spalte einmal vor.') : '');
      return { type: 'matrix', area: 'figure', stem: { grid: [...grid.slice(0, 8), null], cols: 3 }, ...choices(r, right, [...r.shuffle(wrong).slice(0, 3), ...more, ...wrong], 6), why: text(say(0), say(1)), q: Q_MATRIX };
    }
  }

  /* ---------- Numbers ---------- */
  const Q_NUMBER = text('Welche Zahl kommt als Nächstes?', 'Which number comes next?');
  const sgn = n => n < 0 ? `−${-n}` : `+${n}`;
  const seq = (first, n, next) => { const l = [first]; for (let i = 1; i < n; i++) l.push(next(l[i - 1], i, l)); return l; };
  const NUMBERS = {
    add: r => { const d = r.pick([3, 4, 6, 7, 8, 9, -3, -4, -6, -7]), a = d < 0 ? r.int(50, 80) : r.int(2, 15); return [seq(a, 6, x => x + d), `Immer ${sgn(d)}.`, `Always ${sgn(d)}.`]; },
    mul: r => { const q = r.pick([2, 3]); return [seq(r.int(2, q === 2 ? 9 : 5), 6, x => x * q), `Immer mal ${q}.`, `Always times ${q}.`]; },
    alt: r => { const p = r.int(5, 9), m = r.int(1, 4); return [seq(r.int(3, 20), 7, (x, i) => i % 2 ? x + p : x - m), `Abwechselnd +${p} und −${m}.`, `In turn +${p} and −${m}.`]; },
    grow: r => { const d = r.int(1, 4), e = r.int(2, 4); return [seq(r.int(1, 12), 6, (x, i) => x + d + (i - 1) * e), `Der Schritt wächst jedes Mal um ${e}, angefangen bei +${d}.`, `The step grows by ${e} every time, starting at +${d}.`]; },
    weave: r => { const [p, m] = r.some([2, 3, 4, 5, 6], 2), a = r.int(1, 9), b = r.int(40, 60); return [Array.from({ length: 8 }, (_, i) => i % 2 ? b - (i >> 1) * m : a + (i >> 1) * p), `Zwei Reihen im Wechsel: eine immer +${p}, die andere immer −${m}.`, `Two sequences in turn: one always +${p}, the other always −${m}.`]; },
    affine: r => { const c = r.pick([1, 2, 3, -1]); return [seq(r.int(3, 7), 6, x => 2 * x + c), `Immer mal 2, dann ${sgn(c)}.`, `Always times 2, then ${sgn(c)}.`]; },
    fib: r => { const a = r.int(1, 5), b = r.int(a + 1, 9); return [seq(a, 7, (x, i, l) => i === 1 ? b : x + l[i - 2]), 'Jede Zahl ist die Summe der beiden davor.', 'Every number is the sum of the two before it.']; },
    mix: r => { const c = r.int(2, 6); return [seq(r.int(2, 5), 7, (x, i) => i % 2 ? x * 2 : x + c), `Abwechselnd mal 2 und +${c}.`, `In turn times 2 and +${c}.`]; },
    square: r => { const c = r.pick([-2, -1, 1, 2, 3]), k = r.int(1, 4); return [Array.from({ length: 6 }, (_, i) => (i + k) ** 2 + c), `Quadratzahlen, jeweils ${sgn(c)}.`, `Square numbers, each ${sgn(c)}.`]; },
    fibc: r => { const a = r.int(1, 4), b = r.int(a + 1, 7), c = r.pick([1, 2, 3, -1]); return [seq(a, 7, (x, i, l) => i === 1 ? b : x + l[i - 2] + c), `Summe der beiden Zahlen davor, dann ${sgn(c)}.`, `The sum of the two numbers before, then ${sgn(c)}.`]; },
    dbl: r => { const d = r.pick([1, 3, 5]); return [seq(r.int(2, 9), 7, (x, i) => x + d * 2 ** (i - 1)), `Der Schritt verdoppelt sich jedes Mal, angefangen bei +${d}.`, `The step doubles every time, starting at +${d}.`]; },
    grow2: r => { const a = r.int(1, 6); return [seq(a, 7, (x, i) => x + i * i), 'Die Schritte sind Quadratzahlen: +1, +4, +9, +16 …', 'The steps are square numbers: +1, +4, +9, +16 …']; },
    facmul: r => { const c = r.pick([1, 2]); return [seq(r.int(1, 3), 6, (x, i) => x * i + c), `Mal 1, mal 2, mal 3 …, dabei jedes Mal +${c}.`, `Times 1, times 2, times 3 …, adding ${c} every time.`]; },
    kid: r => { const d = r.pick([1, 2, 5, 10, -1, -2]), a = d < 0 ? r.int(12, 20) : d * r.int(1, 3); return [seq(a, 5, x => x + d), `Immer ${sgn(d)}.`, `Always ${sgn(d)}.`]; },
    kid2: r => { const p = r.int(3, 5), m = r.int(1, 2); return [seq(r.int(1, 6), 6, (x, i) => i % 2 ? x + p : x - m), `Abwechselnd +${p} und −${m}.`, `In turn +${p} and −${m}.`]; },
  };
  function numbers(r, kind, kids) {
    const [list, de, en] = NUMBERS[kind](r), right = list[list.length - 1], [y, x] = list.slice(-3), step = x - y;
    // typical mistakes first (last step again, one off), then numbers near by
    const near = Math.max(2, Math.round(Math.abs(right) * .08));
    const wrong = [...r.shuffle([x + step, right + 1, right - 1, right + near, right - near, right + 2]), right + 3, right + 4, right + 5, right - 3].filter(n => !kids || n >= 0);
    return { type: 'number', area: 'number', stem: { nums: [...list.slice(0, -1), null] }, ...choices(r, right, wrong, kids ? 4 : 6), why: text(de, en), q: Q_NUMBER };
  }

  /* ---------- Words ---------- */
  function words(r, band, used) {
    const list = root.IQWords.map((x, i) => i).filter(i => root.IQWords[i].band === band && !used.has(i)), i = r.pick(list), x = root.IQWords[i];
    used.add(i);
    const opt = [3, 4, 5, 6, 7].map(j => ({ text: text(x.de[j], x.en[j]) }));
    return { type: 'word', area: 'word', stem: { words: text(x.de.slice(0, 3), x.en.slice(0, 3)) }, ...choices(r, opt[0], opt.slice(1), 5), why: x.why, q: text('Welches Wort ergibt das gleiche Verhältnis?', 'Which word completes the same relation?') };
  }

  /* ---------- Space: turned, not mirrored ---------- */
  const norm = cells => { const mx = Math.min(...cells.map(p => p[0])), my = Math.min(...cells.map(p => p[1])); return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const turn = cells => norm(cells.map(([x, y]) => [-y, x]));
  const flip = cells => norm(cells.map(([x, y]) => [-x, y]));
  const turns = cells => { const l = [norm(cells)]; for (let i = 0; i < 3; i++) l.push(turn(l[i])); return l; };
  const same = (a, b) => turns(a).some(t => key(t) === key(norm(b)));
  const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /** Connected figure of n squares, at most 4 × 4; hand: only figures that differ from their mirror image and look new after every quarter turn */
  function blob(r, n, hand = true) {
    for (;;) {
      const cells = [[0, 0]];
      while (cells.length < n) { const [x, y] = r.pick(cells), [dx, dy] = r.pick(NEXT); if (!cells.some(p => p[0] === x + dx && p[1] === y + dy)) cells.push([x + dx, y + dy]); }
      const c = norm(cells);
      if (c.some(p => p[0] > 3 || p[1] > 3)) continue;
      if (hand && (same(c, flip(c)) || new Set(turns(c).map(key)).size < 4)) continue;
      return c;
    }
  }
  function space(r, n, kids) {
    const fig = blob(r, n), all = turns(fig), right = { c: all[r.int(1, 3)] };
    const mirrored = r.shuffle(turns(flip(fig))).map(c => ({ c })), other = [];
    while (other.length < 2) { const o = blob(r, n, n > 4); if (!same(o, fig) && !same(o, flip(fig)) && !other.some(x => same(x.c, o))) other.push({ c: o }); }
    return { type: 'space', area: 'space', stem: { fig: { c: fig } }, ...choices(r, right, kids ? mirrored : [...mirrored.slice(0, 3), ...other], kids ? 4 : 6),
      why: text('Nur diese Figur entsteht durch Drehen. Die anderen sind gespiegelt oder anders gebaut.', 'Only this figure is the result of turning. The others are mirrored or built differently.'),
      q: text('Welche Figur ist nur gedreht, nicht gespiegelt?', 'Which figure is only turned, not mirrored?') };
  }

  /* ---------- Logic: an order from hints ---------- */
  const PEOPLE = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hugo', 'Ida', 'Jonas', 'Lena', 'Max'];
  const THEMES = [
    { more: text('{a} ist älter als {b}.', '{a} is older than {b}.'), less: text('{b} ist jünger als {a}.', '{b} is younger than {a}.'),
      ask: [text('Wer ist am ältesten?', 'Who is the oldest?'), text('Wer ist am zweitältesten?', 'Who is the second oldest?'), text('Wer ist am drittältesten?', 'Who is the third oldest?'), text('Wer ist am viertältesten?', 'Who is the fourth oldest?')] },
    { more: text('{a} kam vor {b} ins Ziel.', '{a} finished before {b}.'), less: text('{b} kam nach {a} ins Ziel.', '{b} finished after {a}.'),
      ask: [text('Wer wurde Erster?', 'Who came first?'), text('Wer kam als Zweites ins Ziel?', 'Who came second?'), text('Wer kam als Drittes ins Ziel?', 'Who came third?'), text('Wer kam als Viertes ins Ziel?', 'Who came fourth?')] },
  ];
  const UNSURE = { text: text('Lässt sich nicht sagen', 'Cannot be determined') };
  const perms = l => l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map(p => [x, ...p]));
  /** Everybody who can be at the place, given hints [a before b] */
  const possible = (names, hints, place) => [...new Set(perms(names).filter(p => hints.every(([a, b]) => p.indexOf(a) < p.indexOf(b))).map(p => p[place]))];
  function order(r, n, kids) {
    const names = r.some(PEOPLE, n), theme = r.pick(THEMES), place = r.int(0, Math.min(n - 2, 3));
    let hints = names.slice(1).map((b, i) => [names[i], b]);
    // sometimes one link is weaker (skips a person): then the place may stay open
    if (!kids && n > 3 && r.int(0, 2) === 0) { const i = r.int(0, n - 3); hints[i + 1] = [names[i], names[i + 2]]; }
    const can = possible(names, hints, place);
    hints = r.shuffle(hints);
    const lines = hints.map(([a, b]) => { const m = r.int(0, 1) ? theme.more : theme.less, f = s => s.replace('{a}', a).replace('{b}', b); return text(f(m.de), f(m.en)); });
    const people = r.shuffle(names).map(x => ({ text: text(x, x) })), options = kids ? people : [...people, UNSURE];
    const answer = can.length > 1 ? options.length - 1 : options.findIndex(o => o.text.de === can[0]);
    const chain = names.join(' → ');
    return { type: 'order', area: 'logic', stem: { text: text(lines.map(l => l.de), lines.map(l => l.en)) }, options, answer, hints, names, place,
      why: can.length > 1 ? text(`Die Hinweise lassen mehrere Reihenfolgen zu; möglich sind ${can.join(' und ')}.`, `The hints allow several orders; ${can.join(' and ')} are possible.`)
        : possible(names, hints, 0).length === 1 && hints.every(([a, b]) => names.indexOf(b) - names.indexOf(a) === 1) ? text(`Reihenfolge: ${chain}.`, `Order: ${chain}.`)
          : text(`Nicht die ganze Reihenfolge steht fest, dieser Platz aber schon: ${can[0]}.`, `The whole order is not fixed, but this place is: ${can[0]}.`),
      q: theme.ask[place] };
  }

  /* ---------- For children: patterns, odd one out, most dots, small tables ---------- */
  const kidCell = (s, f = 2, z = 2, n = 1) => ({ s, n, f, z, k: 1 });
  const KID_SHAPES = SHAPES.slice(0, 5);
  function pattern(r, unit) {
    const u = [...unit], shapes = r.some(KID_SHAPES, 4), at = i => kidCell(shapes['ABC'.indexOf(u[i % u.length])]), n = u.length === 2 ? 5 : 7;
    return { type: 'pattern', area: 'figure', stem: { row: [...Array.from({ length: n }, (_, i) => at(i)), null] }, ...choices(r, at(n), shapes.map(s => kidCell(s)), 4),
      why: text(`Das Muster wiederholt sich nach ${u.length} Bildern.`, `The pattern repeats after ${u.length} pictures.`), q: text('Welches Bild kommt als Nächstes?', 'Which picture comes next?') };
  }
  function odd(r, hard) {
    const [a, b] = r.some(KID_SHAPES, 2), what = hard ? r.pick(['f', 'n']) : 's';
    const usual = kidCell(a), strange = what === 's' ? kidCell(b) : what === 'f' ? kidCell(a, 0) : kidCell(a, 2, 2, 2);
    // hard: the shapes differ, only filling or number is the same everywhere
    const list = hard ? r.some(KID_SHAPES, 4).map(s => ({ ...usual, s })) : [usual, usual, usual, usual], answer = r.int(0, 3);
    list[answer] = { ...strange, s: hard ? list[answer].s : b };
    const say = { s: ['Es hat eine andere Form.', 'It has a different shape.'], f: ['Es ist als einziges leer.', 'It is the only empty one.'], n: ['Es sind zwei statt einem.', 'There are two instead of one.'] }[what];
    return { type: 'odd', area: 'logic', stem: null, options: list, answer, why: text(...say), q: text('Welches Bild passt nicht dazu?', 'Which picture does not belong?') };
  }
  function most(r, hard) {
    const top = hard ? r.int(7, 9) : r.int(5, 7), right = { d: top };
    return { type: 'most', area: 'number', stem: null, ...choices(r, right, [top - 1, top - 2, top - 3, top - 4].slice(hard ? 0 : 1).map(d => ({ d })), hard ? 4 : 3),
      why: text(`Hier sind es ${top} Punkte.`, `There are ${top} dots here.`), q: text('Wo sind die meisten Punkte?', 'Where are the most dots?') };
  }
  function table(r) {
    const [a, b, c] = r.some(KID_SHAPES, 3), [l, m] = r.pick([[kidCell(a), kidCell(a, 0)], [kidCell(a), kidCell(a, 2, 0)], [kidCell(a), kidCell(a, 2, 2, 2)]]);
    const as = (cell, s) => ({ ...cell, s });
    return { type: 'table', area: 'figure', stem: { grid: [l, m, as(l, b), null], cols: 2 }, ...choices(r, as(m, b), [as(l, b), m, as(m, c)], 4),
      why: text('Oben und unten passiert das Gleiche.', 'The same thing happens at the top and at the bottom.'), q: Q_MATRIX };
  }

  /* ---------- The tests: [difficulty, generator] in the order they are asked ---------- */
  const M = (k, kids) => r => matrixAttr(r, k, kids), T = h => r => matrixTurn(r, h), S = (op, o) => r => matrixSet(r, op, o);
  const N = (...kinds) => r => numbers(r, r.pick(kinds)), W = band => (r, used) => words(r, band, used);
  const R = (n, kids) => r => space(r, n, kids), O = (n, kids) => r => order(r, n, kids);
  const MODES = {
    // working time in minutes (0 = none), tasks from easy to hard with the areas mixed
    standard: { min: 20, list: [
      [78, M(1)], [80, N('add')], [82, W(0)], [84, O(3)], [88, M(1)], [90, N('mul', 'alt')], [92, R(4)], [95, W(1)], [97, M(2)], [99, N('grow')], [100, O(4)], [103, T(1)],
      [105, R(5)], [107, W(2)], [108, M(3)], [110, N('weave', 'fib')], [112, S('or')], [114, O(5)], [116, N('affine')], [118, R(6)], [119, W(3)], [121, S('and')], [124, T(2)], [131, W(4)]] },
    mensa: { min: 30, list: [
      [88, M(1)], [90, N('mul', 'alt')], [95, W(1)], [97, M(2)], [99, N('grow')], [100, O(4)], [103, T(1)], [105, R(5)], [107, W(2)], [108, M(3)], [112, S('or')], [112, N('weave', 'fib')],
      [113, M(3)], [114, O(5)], [116, N('affine', 'square')], [118, R(6)], [119, W(3)], [121, S('and')], [122, S('sub')], [123, N('mix')], [124, T(2)], [124, W(3)], [126, R(7)], [126, O(6)],
      [128, S('xor')], [129, N('dbl')], [131, W(4)], [132, S('and', 1)], [133, N('fibc', 'grow2')], [133, W(4)], [134, T(3)], [135, S('sub', 1)], [136, R(8)], [138, S('xor', 1)], [140, N('facmul')], [142, T(3)]] },
    kids: { min: 0, list: [[0, r => pattern(r, 'AB')], [0, r => odd(r)], [0, r => most(r)], [0, r => table(r)], [0, r => pattern(r, r.pick(['AAB', 'ABB']))], [0, r => odd(r, 1)], [0, r => most(r, 1)], [0, r => pattern(r, 'ABC')], [0, r => table(r)], [0, M(1, 1)]] },
    kids2: { min: 0, list: [[0, r => pattern(r, 'ABC')], [0, r => numbers(r, 'kid', 1)], [0, r => odd(r, 1)], [0, r => table(r)], [0, O(3, 1)], [0, M(1, 1)], [0, r => numbers(r, 'kid', 1)], [0, R(4, 1)], [0, M(2, 1)], [0, O(3, 1)], [0, r => numbers(r, 'kid2', 1)], [0, M(2, 1)]] },
  };
  function create(mode, seed) {
    const r = rng(seed), used = new Set(), seen = new Set();
    return MODES[mode].list.map(([b, make]) => {
      let q; do q = make(r, used); while (seen.has(key([q.stem, q.stem ? 0 : q.options]))); // never the same task twice
      seen.add(key([q.stem, q.stem ? 0 : q.options]));
      return { b, ...q };
    });
  }

  /* ---------- Evaluation ----------
     Rasch-type model with guessing: P(right) = c + (1 − c) / (1 + e^((b − θ) / 9)), c = 1 / number of options.
     θ on the IQ scale, before the test spread like the population (mean 100, SD 15). Result: mean and spread of θ
     given all answers (EAP). The difficulties b are assumed, not measured – that is why the page calls it an estimate. */
  function estimate(tasks, answers) {
    let sum = 0, m = 0, sq = 0;
    const logs = [];
    for (let th = 40; th <= 175; th++) {
      let l = -((th - 100) ** 2) / 450;
      tasks.forEach((q, i) => { const c = 1 / q.options.length, p = c + (1 - c) / (1 + Math.exp((q.b - th) / 9)); l += Math.log(answers[i] === q.answer ? p : 1 - p); });
      logs.push([th, l]);
    }
    const top = Math.max(...logs.map(x => x[1]));
    for (const [th, l] of logs) { const p = Math.exp(l - top); sum += p; m += p * th; sq += p * th * th; }
    const iq = m / sum, sd = Math.sqrt(sq / sum - iq * iq);
    return { iq: Math.round(iq), lo: Math.round(iq - 1.645 * sd), hi: Math.round(iq + 1.645 * sd) }; // 90 % range
  }
  /** Share of people below an IQ (0–1): normal distribution, mean 100, SD 15 */
  function percentile(iq) {
    const z = (iq - 100) / 15, t = 1 / (1 + .2316419 * Math.abs(z));
    const tail = Math.exp(-z * z / 2) * .3989423 * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - tail : tail;
  }
  const AREAS = ['figure', 'number', 'word', 'space', 'logic'];
  function evaluate(mode, tasks, answers) {
    const right = tasks.filter((q, i) => answers[i] === q.answer).length, areas = {};
    for (const a of AREAS) { const l = tasks.map((q, i) => [q, answers[i]]).filter(([q]) => q.area === a); if (l.length) areas[a] = [l.filter(([q, x]) => x === q.answer).length, l.length]; }
    const res = { right, total: tasks.length, areas };
    if (mode.startsWith('kids')) return { ...res, stars: right >= tasks.length * .8 ? 3 : right >= tasks.length * .5 ? 2 : 1 };
    // fewer than half answered: nothing sensible to say about the person
    if (tasks.filter((q, i) => answers[i] >= 0).length < tasks.length / 2) return { ...res, iq: null };
    return { ...res, ...estimate(tasks, answers) };
  }

  root.IQ = { VERSION, MENSA: 130, AREAS, MODES: Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, { min: m.min, count: m.list.length }])), create, evaluate, estimate, percentile, describe, possible, combine, turns, flip, OPS };
})(typeof window === 'undefined' ? globalThis : window);
