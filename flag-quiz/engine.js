// Flag quiz without DOM: which countries a round asks for, the answers offered, hints on look-alikes, search.
// A round is a plain object (stored as is): { qs: [{ kind: 'country'|'flag', code, options: [4 codes], answer: null|code }], i }
//   kind 'country': a flag is shown, the country is wanted; kind 'flag': a country is named, its flag is wanted.
(function (root) {
  'use strict';
  const D = root.FlagData;
  const ROUND = 10, OPTIONS = 4;
  const byCode = new Map(D.countries.map(c => [c.code, c]));
  const twin = (a, b) => a !== b && D.twins.some(g => g.includes(a) && g.includes(b));
  const lookalikes = code => [...new Set(D.similar.filter(g => g.includes(code)).flat())].filter(c => c !== code);

  function shuffle(list, random = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Countries of a region up to a level; too few for a round (easy flags of Oceania): the next level joins in
  function pool(region, level) {
    const all = D.countries.filter(c => region === 'world' || c.region === region);
    for (let l = level; ; l++) {
      const p = all.filter(c => c.level <= l);
      if (p.length >= ROUND || l >= 3) return p;
    }
  }

  // Wrong answers: easy – well-known countries from everywhere; medium – same continent; hard – look-alikes first
  function options(code, region, level, random) {
    const c = byCode.get(code), ok = x => x !== code && !twin(x, code);
    const near = D.countries.filter(x => x.region === c.region).map(x => x.code);
    const known = pool(region, level).map(x => x.code);
    const sources = level === 3 ? [lookalikes(code), near] : level === 2 ? [near.filter(x => known.includes(x)), near] : [known];
    const out = [];
    for (const s of [...sources, D.countries.map(x => x.code)])
      for (const x of shuffle(s, random)) if (out.length < OPTIONS - 1 && ok(x) && !out.includes(x)) out.push(x);
    return shuffle([code, ...out], random);
  }

  // How often a country is asked: missed last time most, never asked next, known ones least
  const weight = k => !k ? 2 : k.last ? 1 : 4;

  /** @param {{kind: string, region: string, level: number}} set  kind 'mixed' takes turns
   *  @param {object} known  code → { right, wrong, last }  @param {string[]} [only]  practise exactly these */
  function makeRound(set, known = {}, only = null, random = Math.random) {
    const codes = only ? shuffle(only, random)
      : pool(set.region, set.level).map(c => ({ code: c.code, r: Math.pow(random(), 1 / weight(known[c.code])) }))
        .sort((a, b) => b.r - a.r).map(x => x.code);
    const qs = codes.slice(0, ROUND).map((code, i) => ({
      kind: set.kind === 'mixed' ? (i % 2 ? 'flag' : 'country') : set.kind,
      code, options: options(code, set.region, set.level, random), answer: null,
    }));
    return { qs, i: 0 };
  }

  function validRound(r) {
    const ok = r && Array.isArray(r.qs) && r.qs.length > 0 && r.qs.length <= ROUND && Number.isInteger(r.i) && r.i >= 0 && r.i <= r.qs.length
      && r.qs.every((q, i) => q && ['country', 'flag'].includes(q.kind) && Array.isArray(q.options) && q.options.length === OPTIONS
        && new Set(q.options).size === OPTIONS && q.options.every(c => byCode.has(c)) && q.options.includes(q.code)
        && (q.answer === null ? i >= r.i : q.options.includes(q.answer) && i <= r.i));
    return ok ? r : null;
  }

  // Hints about a country, or only the one that tells it from another
  const hintsFor = (code, other) => D.hints.filter(h => h.codes.includes(code) && (!other || h.codes.includes(other)));

  const fold = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'ʻ.]/g, '');
  /** Countries by name or capital (German and English) that contain every word, sorted by name */
  function search(text, region, lang) {
    const words = fold(text).split(/\s+/).filter(Boolean);
    return D.countries.filter(c => (region === 'world' || c.region === region)
      && words.every(w => fold([c.de, c.en, c.capital.de, c.capital.en].join(' ')).includes(w)))
      .sort((a, b) => a[lang].localeCompare(b[lang], lang));
  }

  root.FlagQuiz = { ROUND, OPTIONS, byCode, twin, lookalikes, pool, options, makeRound, validRound, hintsFor, search, fold };
})(typeof self !== 'undefined' ? self : globalThis);
