/* Board games – shared basics for every game: seeded random numbers, dice, player colours, move check,
   game registry. No DOM here (the rules can be tested on their own). Architecture: board-games/README.md */
(function () {
  'use strict';

  /* ---------- Player colours: seat i plays colour COLORS[i] (also the default name) ---------- */
  const COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
  const COLOR_NAMES = {
    de: { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb', purple: 'Lila', orange: 'Orange' },
    en: { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow', purple: 'Purple', orange: 'Orange' },
  };
  const colorName = (i, lang) => (COLOR_NAMES[lang] || COLOR_NAMES.de)[COLORS[i]] || String(i + 1);

  /** Pips of a die or domino half (0–6) as cells 0–8 of a 3 × 3 grid */
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

  /* ---------- Random numbers: seeded and kept in the game state (state.rs) ----------
     A game is reproducible from its seed – the tests replay whole games. */
  function next(st) {
    // mulberry32
    let t = (st.rs = (st.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (st, n) => Math.floor(next(st) * n);
  const die = st => int(st, 6) + 1;
  function shuffle(st, arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = int(st, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  const seed = () => {
    try { return crypto.getRandomValues(new Uint32Array(1))[0] | 0; } catch (_) { return (Math.random() * 2 ** 32) | 0; }
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  /** Random choice for computer players without touching the game's own random numbers */
  const pick = (st, arr) => arr[int({ rs: (st.rs ^ Math.imul((st.moves | 0) + 1, 0x9E3779B1)) | 0 }, arr.length)];

  /* ---------- Moves ----------
     A move is a small JSON object, e.g. { a: 'roll' } or { a: 'move', t: 2 }. A move is legal if it equals one of
     game.moves(state, seat) – the host checks every move it gets, from its own page or another device. */
  const key = m => JSON.stringify(Object.keys(m).sort().reduce((o, k) => { o[k] = m[k]; return o; }, {}));
  function legal(game, st, seat, move) {
    if (!move || typeof move !== 'object' || Array.isArray(move)) return false;
    // Games with moves that are not all listed (Five Dice: which dice to keep) check them themselves
    if (game.allowed) return !!game.allowed(st, seat, move);
    const k = key(move);
    return game.moves(st, seat).some(m => key(m) === k);
  }

  /* ---------- Registry ----------
     A game registers itself: BoardGames.register({ id, icon, players, strings, setup, turn, moves, apply, result,
     bot, describe, summary, ui }) – see README.md for the contract. */
  const games = {};
  function register(g) {
    for (const f of ['id', 'icon', 'players', 'strings', 'setup', 'turn', 'moves', 'apply', 'result', 'bot', 'describe', 'summary', 'ui'])
      if (!g[f]) throw new Error(`board game without ${f}`);
    games[g.id] = g;
  }

  window.BoardGames = { COLORS, PIPS, colorName, next, int, die, shuffle, seed, clone, pick, key, legal, register, games, list: () => Object.values(games) };
})();
