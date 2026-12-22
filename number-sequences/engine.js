// Number sequences (no DOM): rules, finding the rule of a sequence, making tasks, wording and formulas.
// A rule is a plain object (stored as is) that produces every term from its first one:
//   add     { a, d }          a, a+d, a+2d …                 (d may be negative or 0)
//   mul     { a, q }          a, a·q, a·q² …                 div { a, q } a, a:q, a:q² …
//   square / cube / tri / prime { k }   the k-th square number, cube, triangular number, prime and the ones after it
//   fib     { a, b }          each term is the sum of the two before it
//   alt     { a, d, e }       steps d and e in turn
//   grow    { a, d, e }       steps d, d+e, d+2e …
//   affine  { a, m, c }       ·m +c every time
//   mix     { a, m, c, add }  ·m and +c in turn (add: starts with +c)
//   weave   { a, d, b, e }    two sequences in turn: a, b, a+d, b+e …
// Uniqueness: a task is only used if every rule solve() knows for the visible numbers gives the same numbers in the
// gaps – so a child who finds another valid rule is never told it is wrong.
(function (root) {
  'use strict';
  const LEVELS = {
    1: { max: 20, len: 5, gaps: 1 },
    2: { max: 100, len: 6, gaps: 1 },
    3: { max: 1000, len: 6, gaps: 2 },
    4: { max: 2000, len: 7, gaps: 2 },
  };
  const LIMIT = 1e9;        // largest number (absolute) accepted in a sequence
  const PRIMES = [];
  for (let n = 2; PRIMES.length < 200; n++) if (PRIMES.every(p => n % p)) PRIMES.push(n);

  /* ---------- Rule → numbers ---------- */
  function build(r, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = out[i - 1];
      switch (r.kind) {
        case 'add': out.push(r.a + i * r.d); break;
        case 'mul': out.push(i ? p * r.q : r.a); break;
        case 'div': out.push(r.a / r.q ** i); break;
        case 'square': out.push((r.k + i) ** 2); break;
        case 'cube': out.push((r.k + i) ** 3); break;
        case 'tri': out.push((r.k + i) * (r.k + i + 1) / 2); break;
        case 'prime': out.push(PRIMES[r.k - 1 + i]); break;
        case 'fib': out.push(i === 0 ? r.a : i === 1 ? r.b : p + out[i - 2]); break;
        case 'alt': out.push(i ? p + (i % 2 ? r.d : r.e) : r.a); break;
        case 'grow': out.push(r.a + i * r.d + r.e * i * (i - 1) / 2); break;
        case 'affine': out.push(i ? p * r.m + r.c : r.a); break;
        case 'mix': out.push(!i ? r.a : (i % 2 === 1) === !!r.add ? p + r.c : p * r.m); break;
        case 'weave': out.push(i % 2 ? r.b + (i - 1) / 2 * r.e : r.a + i / 2 * r.d); break;
        default: throw new Error('unknown rule ' + r.kind);
      }
    }
    return out;
  }

  /* ---------- Numbers → rules ---------- */
  // Coefficients x with sum(basis_j(i) · x_j) = value for all known [i, value]; null if not determined or not whole numbers
  function fit(known, basis) {
    const n = basis.length;
    const rows = known.map(([i, v]) => [...basis.map(f => f(i)), v]);
    for (let c = 0; c < n; c++) {
      let best = c;
      for (let r = c; r < rows.length; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r;
      if (!rows[best] || Math.abs(rows[best][c]) < 1e-9) return null;
      [rows[c], rows[best]] = [rows[best], rows[c]];
      for (let r = 0; r < rows.length; r++) if (r !== c) {
        const f = rows[r][c] / rows[c][c];
        for (let k = c; k <= n; k++) rows[r][k] -= f * rows[c][k];
      }
    }
    const x = rows.slice(0, n).map((row, i) => row[n] / row[i]);
    return x.every(v => Math.abs(v - Math.round(v)) < 1e-6) ? x.map(v => Math.round(v) + 0) : null;
  }
  const fibCoef = i => { let x = 1, y = 0; for (let k = 0; k < i; k++) [x, y] = [y, x + y]; return x; }; // 1,0,1,1,2,3 …

  // values: whole numbers, null = gap. Returns the rules that fit all known numbers, simplest first; rules that
  // continue the sequence in the same way are listed once. Every rule needs more numbers than it has unknowns.
  function solve(values) {
    const n = values.length;
    const known = values.map((v, i) => [i, v]).filter(([, v]) => v !== null);
    const found = [];
    const seen = new Set();
    const add = rule => {
      const terms = build(rule, n + 3);
      if (!known.every(([i, v]) => terms[i] === v)) return;
      const key = terms.join();
      if (!seen.has(key)) { seen.add(key); found.push(rule); }
    };
    const whole = v => Number.isInteger(v) && Math.abs(v) <= 1e12;
    if (known.length < 3) return found;
    const [i0, v0] = known[0];
    let x = fit(known, [() => 1, i => i]);
    if (x) add({ kind: 'add', a: x[0], d: x[1] });
    for (const q of [2, 3, 4, 5, 6, 7, 8, 9, 10, -1, -2, -3]) {
      const a = v0 / q ** i0;
      if (whole(a) && a) add({ kind: 'mul', a, q });
    }
    for (let q = 2; q <= 10; q++) { const a = v0 * q ** i0; if (whole(a) && a) add({ kind: 'div', a, q }); }
    for (const kind of ['square', 'cube', 'tri']) for (let k = 0; k <= 60; k++) add({ kind, k });
    if (known.length < 4) return found;
    for (let k = 1; k <= 100; k++) add({ kind: 'prime', k });
    x = fit(known, [fibCoef, i => i ? fibCoef(i + 1) : 0]);
    if (x) add({ kind: 'fib', a: x[0], b: x[1] });
    x = fit(known, [() => 1, i => Math.ceil(i / 2), i => Math.floor(i / 2)]);
    if (x) add({ kind: 'alt', a: x[0], d: x[1], e: x[2] });
    x = fit(known, [() => 1, i => i, i => i * (i - 1) / 2]);
    if (x) add({ kind: 'grow', a: x[0], d: x[1], e: x[2] });
    for (let m = 2; m <= 5; m++) for (let c = -20; c <= 20; c++) if (c) {
      let a = v0;
      for (let i = i0; i > 0 && whole(a); i--) a = (a - c) / m;
      if (whole(a)) add({ kind: 'affine', a, m, c });
    }
    if (known.length < 5) return found;
    for (const first of [false, true]) for (let m = 2; m <= 5; m++) for (let c = -20; c <= 20; c++) if (c) {
      let a = v0;
      for (let i = i0; i > 0 && whole(a); i--) a = (i % 2 === 1) === first ? a - c : a / m;
      if (whole(a)) add({ kind: 'mix', a, m, c, add: first });
    }
    const even = known.filter(([i]) => i % 2 === 0).map(([i, v]) => [i / 2, v]);
    const odd = known.filter(([i]) => i % 2).map(([i, v]) => [(i - 1) / 2, v]);
    if (even.length > 1 && odd.length > 1) {
      const p = fit(even, [() => 1, i => i]), q = fit(odd, [() => 1, i => i]);
      if (p && q) add({ kind: 'weave', a: p[0], d: p[1], b: q[0], e: q[1] });
    }
    return found;
  }

  /* ---------- Tasks ---------- */
  const MAKE = {
    1: (int, pick) => pick([
      () => ({ kind: 'add', a: int(0, 8), d: pick([1, 2, 2, 3, 4, 5]) }),
      () => ({ kind: 'add', a: int(8, 20), d: -pick([1, 2, 2, 3]) }),
    ])(),
    2: (int, pick) => pick([
      () => ({ kind: 'add', a: int(0, 50), d: int(2, 10) }),
      () => ({ kind: 'add', a: int(30, 100), d: -int(2, 10) }),
      () => ({ kind: 'mul', a: int(1, 3), q: 2 }),
      () => ({ kind: 'alt', a: int(1, 30), d: int(1, 10), e: int(1, 10) }),
    ])(),
    3: (int, pick) => pick([
      () => ({ kind: 'add', a: int(0, 300), d: pick([11, 12, 15, 25, 50, 75, 100, 120]) }),
      () => ({ kind: 'add', a: int(400, 1000), d: -pick([11, 12, 15, 25, 50, 75, 100]) }),
      () => ({ kind: 'mul', a: int(1, 12), q: pick([2, 2, 3]) }),
      () => ({ kind: 'div', a: pick([1, 2, 3, 5]) * 2 ** 6, q: 2 }),
      () => ({ kind: 'div', a: pick([1, 2, 4]) * 3 ** 5, q: 3 }),
      () => ({ kind: 'alt', a: int(5, 60), d: int(3, 20), e: -int(1, 10) }),
      () => ({ kind: 'grow', a: int(0, 20), d: int(1, 6), e: pick([1, 1, 2, 3]) }),
    ])(),
    4: (int, pick) => pick([
      () => ({ kind: 'square', k: int(1, 6) }),
      () => ({ kind: 'cube', k: 1 }),
      () => ({ kind: 'tri', k: int(1, 5) }),
      () => ({ kind: 'prime', k: int(1, 6) }),
      () => ({ kind: 'fib', a: int(1, 4), b: int(1, 6) }),
      () => ({ kind: 'affine', a: int(1, 6), m: pick([2, 2, 3]), c: pick([-1, 1, 2, 3]) }),
      () => ({ kind: 'mix', a: int(1, 6), m: 2, c: int(1, 6), add: pick([true, false]) }),
      () => ({ kind: 'grow', a: int(100, 200), d: -int(1, 4), e: -int(1, 3) }),
      () => ({ kind: 'weave', a: int(1, 20), d: int(1, 10), b: int(20, 60), e: pick([-5, -4, -3, -2, 2, 5, 10]) }),
    ])(),
  };
  // Length of a task: two sequences in turn need one number more to be recognisable
  const lengthOf = (level, rule) => LEVELS[level].len + (rule.kind === 'weave' ? 1 : 0);

  // Do all rules that fit the visible numbers agree on the gaps?
  function unique(terms, gaps) {
    const rules = solve(terms.map((v, i) => gaps.includes(i) ? null : v));
    return rules.length > 0 && rules.every(r => { const b = build(r, terms.length); return gaps.every(i => b[i] === terms[i]); });
  }

  // → { level, rule, terms, gaps } ; random() as Math.random
  function make(level, random) {
    const rnd = random || Math.random;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const pick = list => list[int(0, list.length - 1)];
    const L = LEVELS[level];
    for (let tries = 0; tries < 500; tries++) {
      const rule = MAKE[level](int, pick);
      const n = lengthOf(level, rule);
      const terms = build(rule, n);
      if (!terms.every(v => Number.isInteger(v) && v >= 0 && v <= L.max)) continue;
      if (rule.kind === 'alt' && rule.d === rule.e) continue;
      if (rule.kind === 'affine' && terms[0] === terms[1]) continue;
      if (rule.kind === 'fib' && rule.a > rule.b) continue;
      // Mostly continue the sequence; sometimes a gap further in
      const gaps = L.gaps === 1 ? [rnd() < .6 ? n - 1 : int(1, n - 2)]
        : rnd() < .6 ? [n - 2, n - 1] : [int(2, n - 3), n - 1];
      if (unique(terms, gaps)) return { level, rule, terms, gaps };
    }
    const rule = { kind: 'add', a: 2, d: 2 }, n = L.len; // never reached in practice
    return { level, rule, terms: build(rule, n), gaps: [n - 1] };
  }

  /* ---------- Wording ---------- */
  const TEXT = {
    de: {
      plus: 'plus {n}', minus: 'minus {n}', always: 'Immer {x}.', same: 'Immer dieselbe Zahl.',
      double: 'Immer das Doppelte (mal 2).', half: 'Immer die Hälfte (geteilt durch 2).', times: 'mal {n}', over: 'geteilt durch {n}',
      square: 'Quadratzahlen: eine Zahl mal sich selbst, hier {x} …', cube: 'Kubikzahlen: dreimal dieselbe Zahl malgenommen, hier {x} …',
      tri: 'Dreieckszahlen: Der Schritt wird immer um 1 größer, hier {x} …',
      prime: 'Primzahlen: Sie lassen sich nur durch 1 und sich selbst teilen.',
      fib: 'Jede Zahl ist die Summe der beiden Zahlen davor.',
      alt: 'Abwechselnd {x} und {y}.', then: 'Immer {x}, dann {y}.',
      bigger: 'Der Schritt wird immer um {n} größer: {x} …', change: 'Der Schritt ändert sich jedes Mal um {n}: {x} …',
      weave: 'Zwei Reihen wechseln sich ab: Die eine geht immer {x}, die andere immer {y}.',
      primeF: 'Für Primzahlen gibt es keine einfache Formel.', odd: 'n ungerade', evenN: 'n gerade', div: ':',
    },
    en: {
      plus: 'plus {n}', minus: 'minus {n}', always: 'Always {x}.', same: 'Always the same number.',
      double: 'Always double (times 2).', half: 'Always half (divided by 2).', times: 'times {n}', over: 'divided by {n}',
      square: 'Square numbers: a number times itself, here {x} …', cube: 'Cube numbers: the same number multiplied three times, here {x} …',
      tri: 'Triangular numbers: the step gets 1 bigger each time, here {x} …',
      prime: 'Prime numbers: they can only be divided by 1 and themselves.',
      fib: 'Every number is the sum of the two numbers before it.',
      alt: 'In turn {x} and {y}.', then: 'Always {x}, then {y}.',
      bigger: 'The step gets {n} bigger each time: {x} …', change: 'The step changes by {n} each time: {x} …',
      weave: 'Two sequences take turns: one always goes {x}, the other always {y}.',
      primeF: 'There is no simple formula for prime numbers.', odd: 'n odd', evenN: 'n even', div: '÷',
    },
  };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const plain = n => String(n).replace('-', '−');
  const signed = (n, f) => (n < 0 ? '−' : '+') + f(Math.abs(n));

  // The rule in one sentence for children; f formats numbers
  function describe(r, lang, f = plain) {
    const T = TEXT[lang] || TEXT.en;
    const step = d => fill(d < 0 ? T.minus : T.plus, { n: f(Math.abs(d)) });
    const always = x => fill(T.always, { x });
    switch (r.kind) {
      case 'add': return r.d ? always(step(r.d)) : T.same;
      case 'mul': return r.q === 2 ? T.double : always(fill(T.times, { n: f(r.q) }));
      case 'div': return r.q === 2 ? T.half : always(fill(T.over, { n: f(r.q) }));
      case 'square': return fill(T.square, { x: [0, 1, 2].map(i => `${r.k + i} · ${r.k + i}`).join(', ') });
      case 'cube': return fill(T.cube, { x: [0, 1].map(i => Array(3).fill(r.k + i).join(' · ')).join(', ') });
      case 'tri': return fill(T.tri, { x: [1, 2, 3].map(i => '+' + (r.k + i)).join(', ') });
      case 'alt': return fill(T.alt, { x: step(r.d), y: step(r.e) });
      case 'grow': return fill(r.e > 0 && r.d >= 0 ? T.bigger : T.change,
        { n: r.e > 0 && r.d >= 0 ? f(r.e) : signed(r.e, f), x: [0, 1, 2].map(i => signed(r.d + i * r.e, f)).join(', ') });
      case 'affine': return fill(T.then, { x: fill(T.times, { n: f(r.m) }), y: step(r.c) });
      case 'mix': {
        const parts = [fill(T.times, { n: f(r.m) }), step(r.c)];
        if (r.add) parts.reverse();
        return fill(T.alt, { x: parts[0], y: parts[1] });
      }
      case 'weave': return fill(T.weave, { x: step(r.d), y: step(r.e) });
      default: return T[r.kind];
    }
  }

  // Formula for the n-th number (or how to get from one number to the next)
  function formula(r, lang, f = plain) {
    const T = TEXT[lang] || TEXT.en;
    const br = v => v < 0 ? `(${f(v)})` : f(v);
    const place = r.k === 1 ? 'n' : r.k > 1 ? `(n + ${r.k - 1})` : '(n − 1)';
    const next = (from, op) => `a${from === 0 ? 'ₙ₊₁' : 'ₙ₊₂'} = ${op}`;
    const plus = d => d < 0 ? ` − ${f(-d)}` : ` + ${f(d)}`;
    switch (r.kind) {
      case 'add': return r.d ? `aₙ = ${f(r.a)}${r.d < 0 ? ' −' : ' +'} (n − 1) · ${f(Math.abs(r.d))}` : `aₙ = ${f(r.a)}`;
      case 'mul': return `aₙ = ${f(r.a)} · ${br(r.q)}ⁿ⁻¹`;
      case 'div': return `aₙ = ${f(r.a)} ${T.div} ${f(r.q)}ⁿ⁻¹`;
      case 'square': return `aₙ = ${place}²`;
      case 'cube': return `aₙ = ${place}³`;
      case 'tri': return r.k === 1 ? `aₙ = n · (n + 1) ${T.div} 2` : r.k ? `aₙ = (n + ${r.k - 1}) · (n + ${r.k}) ${T.div} 2` : `aₙ = (n − 1) · n ${T.div} 2`;
      case 'prime': return T.primeF;
      case 'fib': return 'aₙ = aₙ₋₁ + aₙ₋₂';
      case 'alt': return `${next(0, 'aₙ' + plus(r.d))} (${T.odd}), ${next(0, 'aₙ' + plus(r.e))} (${T.evenN})`;
      case 'grow': return `aₙ = ${f(r.a)} + (n − 1) · ${br(r.d)} + (n − 1) · (n − 2) ${T.div} 2 · ${br(r.e)}`;
      case 'affine': return next(0, `${f(r.m)} · aₙ${plus(r.c)}`);
      case 'mix': {
        const ops = [`${f(r.m)} · aₙ`, 'aₙ' + plus(r.c)];
        if (r.add) ops.reverse();
        return `${next(0, ops[0])} (${T.odd}), ${next(0, ops[1])} (${T.evenN})`;
      }
      case 'weave': return `${next(1, 'aₙ' + plus(r.d))} (${T.odd}), ${next(1, 'aₙ' + plus(r.e))} (${T.evenN})`;
      default: return '';
    }
  }

  // What happens between neighbouring numbers, e.g. ['+2', '+2'] or ['· 2', '+3']; null for two sequences in turn
  function steps(r, terms, lang, f = plain) {
    const T = TEXT[lang] || TEXT.en;
    if (r.kind === 'weave') return null;
    return terms.slice(1).map((v, i) => {
      if (r.kind === 'mul') return `· ${f(r.q)}`;
      if (r.kind === 'div') return `${T.div} ${f(r.q)}`;
      if (r.kind === 'affine') return `· ${f(r.m)} ${signed(r.c, f)}`;
      if (r.kind === 'mix' && (i % 2 === 0) !== !!r.add) return `· ${f(r.m)}`;
      return signed(v - terms[i], f);
    });
  }

  // Text → { values } (whole numbers, null = gap) or { error: 'empty' | 'few' | 'number' | 'long' | 'big' }
  function parse(text) {
    const parts = String(text || '').replace(/[−–]/g, '-').replace(/…|\.{2,}/g, ' ').split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return { error: 'empty' };
    if (parts.length > 20) return { error: 'long' };
    if (!parts.every(p => /^(-?\d+|\?|_+)$/.test(p))) return { error: 'number' };
    const values = parts.map(p => /^-?\d+$/.test(p) ? Number(p) + 0 : null);
    if (values.some(v => v !== null && Math.abs(v) > LIMIT)) return { error: 'big' };
    if (values.filter(v => v !== null).length < 3) return { error: 'few' };
    return { values };
  }

  // Whole sequence with the next numbers: stops where numbers would no longer be whole (dividing) or get too large
  function extend(rule, n, more) {
    const terms = build(rule, n + more);
    const next = [];
    for (const v of terms.slice(n)) { if (!Number.isInteger(v) || Math.abs(v) > 1e12) break; next.push(v); }
    return { terms: terms.slice(0, n), next };
  }

  root.Sequences = { LEVELS, LIMIT, build, solve, make, unique, lengthOf, describe, formula, steps, parse, extend, plain };
})(typeof self !== 'undefined' ? self : globalThis);
