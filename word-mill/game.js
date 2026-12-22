// Rules of the word mill (no DOM). A game is a plain object and is stored as is:
//   { lang, mode: 'solo'|'party'|'computer', rounds, round, players: [{ name, cpu, total, purse, shield }], turn,
//     phase: 'spin'|'letter'|'roundOver'|'gameOver', text, cat, guessed: ['A', …], field, strikes, winner, used: [text, …] }
// purse: money of this round (only the solver keeps it), total: money kept. field: index of the last wheel field.
// Alone nobody else can take over, so a miss costs one of STRIKES instead of the turn.
(function (root) {
  'use strict';
  const BASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const VOWELS = { de: [...'AEIOUÄÖÜ'], en: [...'AEIOU'] };
  const CONSONANTS = [...BASE].filter(c => !'AEIOU'.includes(c));
  const CATEGORIES = ['sayings', 'food', 'travel', 'everyday', 'nature'];
  const VOWEL_PRICE = 250, MIN_PRIZE = 500, TAILWIND = 300, STRIKES = 5, MAX_PLAYERS = 4;
  // Money per letter, or: storm (purse gone, turn over), calm (turn over), tailwind (TAILWIND per letter + shield)
  const WHEEL = [300, 550, 200, 800, 'calm', 400, 650, 250, 'storm', 350, 700, 200, 'tailwind', 450, 1000, 300];
  // Most frequent first; the computer guesses along these lists and never looks at the hidden phrase
  const FREQ = { de: { c: 'NRSTDHLGMCBFWKZPVJYXQ', v: 'EIAUOÜÄÖ' }, en: { c: 'TNSRHLDCMFPGWYBVKXJQZ', v: 'EAOIU' } };

  const isLetter = ch => /[A-ZÄÖÜ]/.test(ch);
  const isVowel = ch => VOWELS.de.includes(ch);
  const norm = s => String(s ?? '').toLocaleUpperCase('de');
  // For comparing a typed solution: letters only, umlauts may be typed as AE/OE/UE
  const fold = s => norm(s).normalize('NFC').replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/[^A-Z]/g, '');
  const player = g => g.players[g.turn];
  const over = g => g.phase === 'roundOver' || g.phase === 'gameOver';
  const mask = g => [...g.text].map(ch => (!isLetter(ch) || over(g) || g.guessed.includes(ch) ? ch : null));
  const hidden = g => [...new Set(g.text)].filter(ch => isLetter(ch) && !g.guessed.includes(ch));
  const fail = code => { throw new Error(code); };

  function pick(lang, used, rnd = Math.random) {
    const all = CATEGORIES.flatMap(cat => root.WordMillPuzzles[lang][cat].map(text => ({ cat, text })));
    const free = all.filter(p => !used.includes(p.text));
    const pool = free.length ? free : all;
    return pool[Math.floor(rnd() * pool.length)];
  }
  function startRound(g, rnd) {
    const p = pick(g.lang, g.used, rnd);
    Object.assign(g, { text: p.text, cat: p.cat, guessed: [], field: null, strikes: 0, winner: null, phase: 'spin' });
    g.used = [...g.used.filter(x => x !== p.text), p.text].slice(-60);
    g.turn = (g.round - 1) % g.players.length;
    for (const q of g.players) { q.purse = 0; q.shield = false; }
    return g;
  }
  function create({ lang, mode, rounds, players, used = [] }, rnd = Math.random) {
    return startRound({ lang: lang === 'en' ? 'en' : 'de', mode, rounds, round: 1, used: [...used],
      players: players.map(p => ({ name: p.name || '', cpu: !!p.cpu, total: 0, purse: 0, shield: false })) }, rnd);
  }
  function endRound(g, winner) {
    g.winner = winner;
    g.phase = g.round >= g.rounds ? 'gameOver' : 'roundOver';
    if (winner !== null) g.players[winner].total += Math.max(MIN_PRIZE, g.players[winner].purse);
  }
  // Turn passes on; alone it costs a strike
  function miss(g) {
    g.phase = 'spin';
    if (g.players.length > 1) g.turn = (g.turn + 1) % g.players.length;
    else if (++g.strikes >= STRIKES) endRound(g, null);
  }
  const canSpin = g => g.phase === 'spin' && hidden(g).some(ch => !isVowel(ch));
  const canBuy = g => g.phase === 'spin' && player(g).purse >= VOWEL_PRICE && hidden(g).some(isVowel);

  // The result is fixed here; the page only animates to it. Returns { field, value, saved }
  function spin(g, rnd = Math.random) {
    if (!canSpin(g)) fail(g.phase === 'spin' ? 'noConsonants' : 'phase');
    const p = player(g), value = WHEEL[g.field = Math.floor(rnd() * WHEEL.length)];
    let saved = false;
    if (value === 'storm' || value === 'calm') {
      if (p.shield) { p.shield = false; saved = true; }
      else { if (value === 'storm') p.purse = 0; miss(g); }
    } else {
      if (value === 'tailwind') p.shield = true;
      g.phase = 'letter';
    }
    return { field: g.field, value, saved };
  }
  function reveal(g, ch) {
    g.guessed.push(ch);
    return [...g.text].filter(c => c === ch).length;
  }
  function consonant(g, letter) {
    const ch = norm(letter);
    if (g.phase !== 'letter') fail('phase');
    if (!CONSONANTS.includes(ch)) fail('letter');
    if (g.guessed.includes(ch)) fail('guessed');
    const n = reveal(g, ch), v = WHEEL[g.field], gain = n * (v === 'tailwind' ? TAILWIND : v);
    player(g).purse += gain;
    if (!n) miss(g);
    else if (!hidden(g).length) endRound(g, g.turn);
    else g.phase = 'spin';
    return { count: n, gain };
  }
  function vowel(g, letter) {
    const ch = norm(letter);
    if (g.phase !== 'spin') fail('phase');
    if (!VOWELS[g.lang].includes(ch)) fail('letter');
    if (g.guessed.includes(ch)) fail('guessed');
    if (player(g).purse < VOWEL_PRICE) fail('money');
    if (!canBuy(g)) fail('noVowels');
    player(g).purse -= VOWEL_PRICE;
    const n = reveal(g, ch);
    if (!n) miss(g);
    else if (!hidden(g).length) endRound(g, g.turn);
    return { count: n, gain: 0 };
  }
  function solve(g, text) {
    if (g.phase !== 'spin') fail('phase');
    if (!fold(text)) fail('empty');
    const ok = fold(text) === fold(g.text);
    if (ok) endRound(g, g.turn); else miss(g);
    return ok;
  }
  function nextRound(g, rnd = Math.random) {
    if (g.phase !== 'roundOver') fail('phase');
    g.round++;
    return startRound(g, rnd);
  }
  // Next move of the computer: { type: 'spin'|'consonant'|'vowel'|'solve', letter?, right? }
  function cpuMove(g, rnd = Math.random) {
    const from = s => {
      const left = [...s].filter(ch => !g.guessed.includes(ch));
      return left[Math.min(left.length - 1, Math.floor(rnd() * 3))];
    };
    if (g.phase === 'letter') return { type: 'consonant', letter: from(FREQ[g.lang].c) };
    const letters = [...g.text].filter(isLetter), share = letters.filter(ch => g.guessed.includes(ch)).length / letters.length;
    const knows = rnd() < (share >= .85 ? .9 : share >= .7 ? .5 : share >= .55 ? .15 : 0);
    if (knows) return { type: 'solve', right: true };
    if (canBuy(g) && (!canSpin(g) || rnd() < .4)) return { type: 'vowel', letter: from(FREQ[g.lang].v) };
    if (canSpin(g)) return { type: 'spin' };
    return { type: 'solve', right: false };
  }
  // Checks a stored game; null if it cannot be continued
  function sane(g) {
    const int = (n, max = 1e7) => Number.isInteger(n) && n >= 0 && n <= max;
    if (!g || typeof g !== 'object' || !['de', 'en'].includes(g.lang) || !['solo', 'party', 'computer'].includes(g.mode)) return null;
    if (!CATEGORIES.includes(g.cat) || !root.WordMillPuzzles[g.lang][g.cat].includes(g.text)) return null;
    if (!['spin', 'letter', 'roundOver', 'gameOver'].includes(g.phase) || !Array.isArray(g.players) || !Array.isArray(g.guessed)) return null;
    const n = g.players.length;
    if (n < 1 || n > MAX_PLAYERS || (g.mode === 'solo') !== (n === 1) || !int(g.turn, n - 1)) return null;
    if (!int(g.round, 9) || !int(g.rounds, 9) || !g.round || g.round > g.rounds || !int(g.strikes, STRIKES)) return null;
    if (g.field !== null && !int(g.field, WHEEL.length - 1)) return null;
    if (g.phase === 'letter' && (g.field === null || ['storm', 'calm'].includes(WHEEL[g.field]))) return null;
    if (g.winner !== null && !int(g.winner, n - 1)) return null;
    if (!g.players.every(p => p && typeof p === 'object' && int(p.total) && int(p.purse))) return null;
    const out = {
      lang: g.lang, mode: g.mode, rounds: g.rounds, round: g.round, turn: g.turn, phase: g.phase, text: g.text, cat: g.cat,
      field: g.field, strikes: g.strikes, winner: g.winner,
      used: Array.isArray(g.used) ? g.used.filter(x => typeof x === 'string').slice(-60) : [],
      guessed: [...new Set(g.guessed)].filter(ch => CONSONANTS.includes(ch) || VOWELS[g.lang].includes(ch)),
      players: g.players.map(p => ({ name: typeof p.name === 'string' ? p.name.slice(0, 14) : '', cpu: p.cpu === true, total: p.total, purse: p.purse, shield: p.shield === true })),
    };
    return !over(out) && (!hidden(out).length || out.phase === 'letter' && !hidden(out).some(ch => !isVowel(ch))) ? null : out;
  }

  root.WordMill = { WHEEL, VOWELS, CONSONANTS, CATEGORIES, VOWEL_PRICE, MIN_PRIZE, TAILWIND, STRIKES, MAX_PLAYERS,
    isLetter, isVowel, mask, hidden, over, player, pick, create, canSpin, canBuy, spin, consonant, vowel, solve, nextRound, cpuMove, sane };
})(typeof window === 'undefined' ? globalThis : window);
