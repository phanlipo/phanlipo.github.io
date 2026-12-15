/* Pairs (memory game, 1–6 players): turn two cards over; a pair stays with the finder, who goes again.
   Nobody holds secret cards – what is turned over, everybody sees. Rules, computer player and table.
   Contract: board-games/README.md. The computer remembers only what was shown (how much depends on the level). */
(function () {
  'use strict';
  const B = window.BoardGames;
  // Pictures: Tabler icons (names written out so the icon sprite contains them), each with its own colour
  const PICS = [{ icon: 'cat' }, { icon: 'dog' }, { icon: 'fish' }, { icon: 'butterfly' }, { icon: 'apple' }, { icon: 'cherry' }, { icon: 'leaf' }, { icon: 'flower' },
    { icon: 'sun' }, { icon: 'moon' }, { icon: 'star' }, { icon: 'heart' }, { icon: 'car' }, { icon: 'bike' }, { icon: 'plane' }, { icon: 'rocket' },
    { icon: 'umbrella' }, { icon: 'music' }, { icon: 'bell' }, { icon: 'key' }, { icon: 'crown' }, { icon: 'gift' }, { icon: 'snowflake' }, { icon: 'anchor' }];
  const NAMES = ['cat', 'dog', 'fish', 'butterfly', 'apple', 'cherry', 'leaf', 'flower', 'sun', 'moon', 'star', 'heart', 'car', 'bike', 'plane', 'rocket',
    'umbrella', 'music', 'bell', 'key', 'crown', 'gift', 'snowflake', 'anchor'];
  const MEMORY = { easy: 4, medium: 12, hard: 1000 };

  function setup(n, seed, opts, first) {
    const pairs = [8, 12, 18, 24].includes(opts && opts.pairs) ? opts.pairs : 12;
    const st = { n, rs: seed, cards: [], gone: [], open: [], seen: [], got: new Array(n).fill(0), tries: new Array(n).fill(0),
      turn: (first | 0) % n, last: null, moves: 0, done: false };
    const pics = B.shuffle(st, Array.from({ length: 24 }, (_, i) => i)).slice(0, pairs);
    st.cards = B.shuffle(st, [...pics, ...pics]);
    st.gone = st.cards.map(() => -1);
    return st;
  }
  const turn = st => st.done ? -1 : st.turn;
  function moves(st, seat) {
    if (st.done || seat !== st.turn) return [];
    if (st.open.length === 2) return [{ a: 'next' }];
    const out = [];
    st.cards.forEach((_, i) => { if (st.gone[i] < 0 && !st.open.includes(i)) out.push({ a: 'flip', i }); });
    return out;
  }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'flip') {
      st.open.push(m.i);
      st.seen.push(m.i);
      if (st.seen.length > 200) st.seen.splice(0, st.seen.length - 200);
      st.last = { p: seat, a: 'flip', i: m.i };
      if (st.open.length === 2) {
        const [a, b] = st.open;
        st.tries[seat]++;
        st.last.match = st.cards[a] === st.cards[b];
      }
      return;
    }
    // next: a pair is taken (same player again), otherwise the cards turn back and the next player goes
    const [a, b] = st.open;
    const match = st.cards[a] === st.cards[b];
    st.open = [];
    st.last = { p: seat, a: 'next', match };
    if (match) {
      st.gone[a] = st.gone[b] = seat;
      st.got[seat]++;
      if (st.gone.every(g => g >= 0)) st.done = true;
    } else st.turn = (st.turn + 1) % st.n;
  }
  /** The host turns the cards back by itself after a short look */
  const auto = st => !st.done && st.open.length === 2 ? { a: 'next' } : null;
  function result(st) {
    if (!st.done) return null;
    const top = Math.max(...st.got);
    return { winners: st.got.map((g, p) => g === top ? p : -1).filter(p => p >= 0), scores: st.got.slice(), tries: st.tries.slice() };
  }
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (ms[0].a === 'next') return ms[0];
    // What the computer still knows: the last shown cards (all on "hard")
    const known = new Map();
    const recent = st.seen.slice(-MEMORY[level || 'medium']);
    for (const i of recent) if (st.gone[i] < 0) known.set(i, st.cards[i]);
    const can = new Set(ms.map(m => m.i));
    if (st.open.length === 1) {
      const a = st.open[0];
      for (const [i, pic] of known) if (i !== a && pic === st.cards[a] && can.has(i)) return { a: 'flip', i };
    } else {
      const byPic = new Map();
      for (const [i, pic] of known) { if (!byPic.has(pic)) byPic.set(pic, new Set()); byPic.get(pic).add(i); }
      for (const set of byPic.values()) if (set.size >= 2) return { a: 'flip', i: [...set][0] };
    }
    // Otherwise a card it has not seen (if there is one)
    const unknown = ms.filter(m => !known.has(m.i));
    return B.pick(st, unknown.length ? unknown : ms);
  }
  const pos = (st, i) => { const cols = cols4(st.cards.length); return `row ${Math.floor(i / cols) + 1}, column ${i % cols + 1}`; };
  const cols4 = len => len <= 16 ? 4 : len <= 24 ? 6 : len <= 36 ? 6 : 8;
  function describe(m, st) {
    if (m.a === 'next') return 'Continue (the two open cards are taken or turned back)';
    return `Turn over card ${m.i + 1} (${pos(st, m.i)})`;
  }
  function summary(st) {
    return { columns: cols4(st.cards.length),
      cards: st.cards.map((c, i) => st.gone[i] >= 0 ? `taken by seat ${st.gone[i]}` : st.open.includes(i) ? `open: ${NAMES[c]}` : 'face down'),
      pairs: st.got.slice(), tries: st.tries.slice(),
      rules: 'Turn over two cards. A pair is yours and you go again; otherwise the cards turn back and the next player goes. Most pairs win.' };
  }

  /* ---------- Table ---------- */
  function board(v, x) {
    const st = v.st, len = st.cards.length, cols = cols4(len), rows = len / cols;
    const grid = x.el('div', 'pr-grid');
    grid.style.setProperty('--cols', String(cols));
    grid.style.setProperty('--rows', String(rows));
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('pr.grid'));
    const can = new Set(v.moves.filter(m => m.a === 'flip').map(m => m.i));
    st.cards.forEach((pic, i) => {
      const open = st.open.includes(i), gone = st.gone[i] >= 0, act = can.has(i);
      const e = x.el(act ? 'button' : 'div', 'pr-card' + (open ? ' open' : '') + (gone ? ' gone' : ''));
      e.dataset.i = String(i);
      const label = x.t('pr.card', { n: i + 1 }) + ': ' + (gone ? x.t('pr.taken', { p: x.name(st.gone[i]) }) : open ? x.t('pr.p.' + NAMES[pic]) : x.t('pr.down'));
      e.setAttribute('aria-label', label);
      if (open) { e.innerHTML = x.icon(PICS[pic].icon); e.dataset.pic = String(pic % 8); }
      if (gone) e.dataset.c = B.COLORS[st.gone[i]];
      if (act) { e.type = 'button'; e.addEventListener('click', () => x.move({ a: 'flip', i })); } else e.setAttribute('role', 'img');
      grid.append(e);
    });
    const wrap = x.el('div', 'pr-wrap');
    wrap.append(grid);
    return wrap;
  }
  B.register({
    id: 'pairs', icon: 'cards', players: { min: 1, max: 6 },
    options: [{ id: 'pairs', label: 'pr.size', values: [8, 12, 18, 24], def: 12, text: v => String(v) }],
    strings: {
      de: { 'pr.title': 'Paare finden', 'pr.desc': 'Zwei Karten umdrehen: Ein Paar darfst du behalten und nochmal ziehen, sonst ist der Nächste dran. Wer die meisten Paare hat, gewinnt – allein zählt, wie wenige Versuche du brauchst.',
        'pr.grid': 'Karten', 'pr.card': 'Karte {n}', 'pr.down': 'verdeckt', 'pr.taken': 'Paar von {p}', 'pr.size': 'Paare',
        'pr.hint': 'Zwei Karten umdrehen', 'pr.hint2': 'Zweite Karte umdrehen', 'pr.hint3': 'Weiter tippen', 'pr.next': 'Weiter', 'pr.match': '{p} findet ein Paar!', 'pr.miss': 'Kein Paar.', 'pr.flipped': '{p} dreht um.',
        'pr.got': '{n} Paare', 'pr.got1': '1 Paar', 'pr.tries': '{n} Versuche', 'pr.tries1': '1 Versuch', 'pr.solo': 'Geschafft in {n} Versuchen.',
        'pr.p.cat': 'Katze', 'pr.p.dog': 'Hund', 'pr.p.fish': 'Fisch', 'pr.p.butterfly': 'Schmetterling', 'pr.p.apple': 'Apfel', 'pr.p.cherry': 'Kirsche', 'pr.p.leaf': 'Blatt', 'pr.p.flower': 'Blume',
        'pr.p.sun': 'Sonne', 'pr.p.moon': 'Mond', 'pr.p.star': 'Stern', 'pr.p.heart': 'Herz', 'pr.p.car': 'Auto', 'pr.p.bike': 'Fahrrad', 'pr.p.plane': 'Flugzeug', 'pr.p.rocket': 'Rakete',
        'pr.p.umbrella': 'Schirm', 'pr.p.music': 'Note', 'pr.p.bell': 'Glocke', 'pr.p.key': 'Schlüssel', 'pr.p.crown': 'Krone', 'pr.p.gift': 'Geschenk', 'pr.p.snowflake': 'Schneeflocke', 'pr.p.anchor': 'Anker' },
      en: { 'pr.title': 'Pairs', 'pr.desc': 'Turn over two cards: keep a pair and go again, otherwise the next player goes. Most pairs win – alone, it counts how few tries you need.',
        'pr.grid': 'Cards', 'pr.card': 'Card {n}', 'pr.down': 'face down', 'pr.taken': 'pair of {p}', 'pr.size': 'Pairs',
        'pr.hint': 'Turn over two cards', 'pr.hint2': 'Turn over a second card', 'pr.hint3': 'Tap Continue', 'pr.next': 'Continue', 'pr.match': '{p} finds a pair!', 'pr.miss': 'No pair.', 'pr.flipped': '{p} turns a card.',
        'pr.got': '{n} pairs', 'pr.got1': '1 pair', 'pr.tries': '{n} tries', 'pr.tries1': '1 try', 'pr.solo': 'Done in {n} tries.',
        'pr.p.cat': 'Cat', 'pr.p.dog': 'Dog', 'pr.p.fish': 'Fish', 'pr.p.butterfly': 'Butterfly', 'pr.p.apple': 'Apple', 'pr.p.cherry': 'Cherry', 'pr.p.leaf': 'Leaf', 'pr.p.flower': 'Flower',
        'pr.p.sun': 'Sun', 'pr.p.moon': 'Moon', 'pr.p.star': 'Star', 'pr.p.heart': 'Heart', 'pr.p.car': 'Car', 'pr.p.bike': 'Bicycle', 'pr.p.plane': 'Plane', 'pr.p.rocket': 'Rocket',
        'pr.p.umbrella': 'Umbrella', 'pr.p.music': 'Note', 'pr.p.bell': 'Bell', 'pr.p.key': 'Key', 'pr.p.crown': 'Crown', 'pr.p.gift': 'Gift', 'pr.p.snowflake': 'Snowflake', 'pr.p.anchor': 'Anchor' },
    },
    setup, turn, moves, apply, auto, result, bot, describe, summary,
    ui: {
      board,
      buttons: v => v.moves.filter(m => m.a === 'next').map(m => ({ m, label: 'pr.next', primary: true })),
      hint: (v, x) => !v.moves.length ? '' : v.moves[0].a === 'next' ? x.t('pr.hint3') : v.st.open.length ? x.t('pr.hint2') : x.t('pr.hint'),
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.match === true) return x.t('pr.match', { p: x.name(l.p) });
        if (l.match === false) return x.t('pr.miss');
        return x.t('pr.flipped', { p: x.name(l.p) });
      },
      seat: (v, s, x) => { const k = v.st.n === 1 ? 'pr.tries' : 'pr.got', n = v.st.n === 1 ? v.st.tries[s] : v.st.got[s]; return x.t(n === 1 ? k + '1' : k, { n }); },
      over: (v, x) => v.st.n === 1 ? x.t('pr.solo', { n: v.st.tries[0] }) : '',
    },
  });
})();
