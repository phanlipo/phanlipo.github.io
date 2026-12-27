/* Fünf Buchstaben – page script: grid, keys, word of the day and practice, statistics, sharing, WebMCP.
   Rules: engine.js (window.DailyEngine), words: words.js (generated). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      no: 'Nr. {n}', free: 'Freies Wort', left: 'Noch {n} Versuche', left1: 'Letzter Versuch',
      short: 'Es fehlen noch Buchstaben.', unknown: '„{w}“ steht nicht in der Wortliste.', twice: '„{w}“ hattest du schon.',
      won1: 'Auf Anhieb!', won2: 'Großartig!', won3: 'Stark!', won4: 'Gut gemacht!', won5: 'Geschafft!', won6: 'Knapp geschafft!',
      lost: 'Das Wort war {w}.', next: 'Neues Wort in {h} Std. {m} Min.', nextSoon: 'Neues Wort in {m} Min.',
      hit: 'richtig', near: 'an anderer Stelle', miss: 'nicht im Wort', empty: 'leer', rowL: 'Versuch {n}: {s}', rowEmpty: 'Versuch {n}: noch leer',
      shareHead: 'Fünf Buchstaben {no} · {r}/6', copied: 'Ergebnis kopiert', distL: 'In {n} Versuchen: {c}×',
      clearQ: 'Statistik beider Sprachen löschen?', giveQ: 'Aufgeben und das Wort zeigen?', give: 'Aufgeben',
      enter: 'Raten', back: 'Buchstabe löschen', 'mcp.guess': 'Wort geraten', 'mcp.new': 'neues Wort'
    },
    en: {
      title: 'Five Letters', modeL: 'Game', daily: 'Today', practice: 'Practice', gridL: 'Guesses', keysL: 'Letters', enter: 'Guess', back: 'Delete letter',
      share: 'Share', copy: 'Copy', newWord: 'New word', giveUp: 'Give up practice word', statsH: 'Statistics', played: 'Played', wonPc: 'Solved', streak: 'Streak', best: 'Best',
      distH: 'Solved with this many guesses', clearStats: 'Delete statistics', settingsH: 'Settings', sound: 'Sounds', vibrate: 'Vibrate',
      no: 'No. {n}', free: 'Free word', left: '{n} guesses left', left1: 'Last guess',
      short: 'There are letters missing.', unknown: '“{w}” is not in the word list.', twice: 'You already tried “{w}”.',
      won1: 'First try!', won2: 'Brilliant!', won3: 'Strong!', won4: 'Well done!', won5: 'Got it!', won6: 'Phew, just made it!',
      lost: 'The word was {w}.', next: 'New word in {h} h {m} min', nextSoon: 'New word in {m} min',
      hit: 'right', near: 'in another place', miss: 'not in the word', empty: 'empty', rowL: 'Guess {n}: {s}', rowEmpty: 'Guess {n}: still empty',
      shareHead: 'Five Letters {no} · {r}/6', copied: 'Result copied', distL: 'With {n} guesses: {c}×',
      clearQ: 'Delete the statistics of both languages?', giveQ: 'Give up and show the word?', give: 'Give up',
      'mcp.guess': 'word guessed', 'mcp.new': 'new word'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.DailyEngine;
  const KEYS = { de: ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNM'], en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] };
  const lang = () => Tools.locale().startsWith('de') ? 'de' : 'en';

  /* ---------- Stored: words of the day and practice per language, statistics ---------- */
  const LS = 'daily-word.state.v1', LANGS = ['de', 'en'];
  const state = { mode: 'daily', sound: true, vibrate: true, daily: {}, practice: {}, stats: {} };
  (function restore() {
    const s = Tools.load(LS, null) || {};
    if (s.mode === 'practice') state.mode = 'practice';
    for (const k of ['sound', 'vibrate']) if (typeof s[k] === 'boolean') state[k] = s[k];
    const guesses = (l, g) => Array.isArray(g) ? g.filter(w => typeof w === 'string' && E.allowed(l, w)).slice(0, E.TRIES) : [];
    for (const l of LANGS) {
      const d = s.daily && s.daily[l], p = s.practice && s.practice[l], st = s.stats && s.stats[l];
      if (d && Number.isInteger(d.day)) state.daily[l] = { day: d.day, guesses: guesses(l, d.guesses) };
      if (p && typeof p.word === 'string' && E.allowed(l, p.word)) state.practice[l] = { word: p.word, guesses: guesses(l, p.guesses), gaveUp: p.gaveUp === true };
      const int = v => Number.isInteger(v) && v >= 0 ? v : 0;
      state.stats[l] = E.emptyStats();
      if (st) Object.assign(state.stats[l], { played: int(st.played), won: int(st.won), streak: int(st.streak), best: int(st.best),
        last: Number.isInteger(st.last) ? st.last : null, dist: state.stats[l].dist.map((_, i) => int(st.dist && st.dist[i])) });
    }
  })();
  const save = () => { if (!Tools.save(LS, state)) Tools.notSaved(); };

  let typed = '', reveal = false, today = E.dayNumber(new Date());
  function newPractice(l) {
    const before = state.practice[l] && state.practice[l].word, daily = E.wordOfDay(l, today);
    let w;
    do w = E.solutionAt(l, Tools.randomInt(E.solutionCount(l))); while (w === before || w === daily);
    state.practice[l] = { word: w, guesses: [], gaveUp: false };
  }
  // The running game of the chosen mode and language
  function game() {
    const l = lang();
    if (state.mode === 'practice') {
      if (!state.practice[l]) newPractice(l);
      const p = state.practice[l];
      return { l, word: p.word, guesses: p.guesses, result: p.gaveUp ? 'lost' : E.result(p.guesses, p.word), store: p };
    }
    if (!state.daily[l] || state.daily[l].day !== today) state.daily[l] = { day: today, guesses: [] };
    const d = state.daily[l], word = E.wordOfDay(l, today);
    return { l, word, guesses: d.guesses, result: E.result(d.guesses, word), store: d };
  }

  /* ---------- Playing ---------- */
  function type(ch) {
    if (game().result !== 'playing' || typed.length >= E.LEN) return;
    typed += ch; say(''); render();
  }
  function erase() { if (typed) { typed = typed.slice(0, -1); say(''); render(); } }
  // Returns an error key or null
  function guess(word) {
    const g = game();
    if (word.length < E.LEN) return 'short';
    if (!E.allowed(g.l, word)) return 'unknown';
    if (g.guesses.includes(word)) return 'twice';
    g.store.guesses.push(word);
    typed = ''; reveal = true;
    const r = E.result(g.store.guesses, g.word), n = g.store.guesses.length;
    if (r !== 'playing' && state.mode === 'daily') state.stats[g.l] = E.record(state.stats[g.l], today, r === 'won', n);
    Tools.diag.log('guess', { mode: state.mode, n, result: r });
    save(); render(); reveal = false;
    if (r === 'won') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 160, 0.4 + i * 0.1)); buzz([40, 40, 40, 40, 120]); }
    else if (r === 'lost') { tone(220, 220, 0.4); tone(165, 350, 0.6); buzz(150); }
    else tone(440, 60, 0);
    return null;
  }
  function submit() {
    if (game().result !== 'playing') return;
    const w = typed, err = guess(w);
    if (!err) return;
    say(t(err, { w }), true); buzz(60); tone(180, 120, 0);
    const row = $('grid').children[game().guesses.length];
    row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
  }
  function say(s, bad = false) { $('msg').textContent = s; $('msg').classList.toggle('bad', bad); }
  function tone(freq, ms, at) { if (state.sound) Tools.audio.tone({ freq, ms, at, type: 'triangle', vol: 0.1 }); }
  function buzz(p) { if (state.vibrate) Tools.vibrate(p); }

  /* ---------- Rendering ---------- */
  function render() {
    const g = game(), over = g.result !== 'playing', n = g.guesses.length;
    for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    $('which').textContent = state.mode === 'daily' ? t('no', { n: today }) : t('free');
    $('grid').replaceChildren(...Array.from({ length: E.TRIES }, (_, r) => {
      const row = document.createElement('div'), word = r < n ? g.guesses[r] : r === n && !over ? typed : '', marks = r < n ? E.mark(word, g.word) : null;
      row.className = 'gr';
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', marks ? t('rowL', { n: r + 1, s: marks.map((m, i) => `${word[i]} ${t(m)}`).join(', ') }) : word ? t('rowL', { n: r + 1, s: word }) : t('rowEmpty', { n: r + 1 }));
      for (let i = 0; i < E.LEN; i++) {
        const c = document.createElement('span');
        c.textContent = word[i] || '';
        if (marks) { c.dataset.m = marks[i]; if (reveal && r === n - 1) { c.classList.add('flip'); c.style.animationDelay = i * 90 + 'ms'; } } else if (word[i]) c.dataset.m = 'typed';
        row.append(c);
      }
      return row;
    }));
    renderKeys(g, over);
    const left = E.TRIES - n;
    if (over) say(g.result === 'won' ? t('won' + n) : t('lost', { w: g.word }));
    else if (!$('msg').classList.contains('bad') || reveal) say(left === 1 ? t('left1') : t('left', { n: left }));
    $('keys').hidden = over; $('after').hidden = !over;
    $('btnNext').hidden = state.mode !== 'practice';
    $('btnShare').hidden = !over || state.mode !== 'daily' || !navigator.share;
    $('btnCopy').hidden = !over || state.mode !== 'daily';
    $('afterBar').hidden = state.mode !== 'daily';
    $('btnGiveUp').hidden = state.mode !== 'practice' || over;
    renderNext(); renderStats();
  }
  function renderKeys(g, over) {
    if (over) return;
    const known = E.letters(g.guesses, g.word), focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    const key = (k, label, content, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'key ' + cls; b.dataset.key = k;
      if (content) b.innerHTML = content; else b.textContent = label;
      const m = known[k];
      if (m) { b.dataset.m = m; b.setAttribute('aria-label', `${k}: ${t(m)}`); } else if (content && k === 'Backspace') { b.setAttribute('aria-label', label); b.title = label; }
      return b;
    };
    $('keys').replaceChildren(...KEYS[g.l].map((letters, r) => {
      const row = document.createElement('div');
      row.className = 'kr';
      if (r === 2) row.append(key('Enter', t('enter'), '', 'wide go'));
      for (const l of letters) row.append(key(l, l));
      if (r === 2) row.append(key('Backspace', t('back'), Tools.icon('backspace'), 'wide'));
      return row;
    }));
    if (focus) { const b = $('keys').querySelector(`[data-key="${focus}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  function renderNext() {
    const now = new Date(), min = Math.max(1, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000));
    $('next').hidden = state.mode !== 'daily';
    $('next').textContent = min >= 60 ? t('next', { h: Math.floor(min / 60), m: min % 60 }) : t('nextSoon', { m: min });
  }
  function renderStats() {
    const s = state.stats[lang()], max = Math.max(1, ...s.dist);
    $('sPlayed').textContent = Tools.fmt(s.played, 0);
    $('sWon').textContent = s.played ? Tools.fmt(s.won / s.played * 100, 0) + ' %' : '–';
    $('sStreak').textContent = Tools.fmt(E.streakOn(s, today), 0);
    $('sBest').textContent = Tools.fmt(s.best, 0);
    $('dist').replaceChildren(...s.dist.map((c, i) => {
      const li = document.createElement('li'), bar = document.createElement('i'), num = document.createElement('b');
      li.setAttribute('aria-label', t('distL', { n: i + 1, c }));
      bar.style.width = c / max * 100 + '%'; num.textContent = c;
      li.append(String(i + 1), bar, num);
      return li;
    }));
  }

  /* ---------- Sharing: shapes instead of letters, so nothing is given away ---------- */
  function shareText() {
    const g = game(), sign = { hit: '■', near: '●', miss: '□' };
    return [t('shareHead', { no: t('no', { n: today }), r: g.result === 'won' ? g.guesses.length : '–' }),
      ...g.guesses.map(w => E.mark(w, g.word).map(m => sign[m]).join(' ')), 'https://phanlipo.github.io/daily-word/'].join('\n');
  }
  $('btnShare').addEventListener('click', () => Tools.share({ text: shareText() }));
  $('btnCopy').addEventListener('click', async () => Tools.copied(await Tools.copyText(shareText()), t('copied')));

  /* ---------- Controls ---------- */
  function setMode(m) { state.mode = m; typed = ''; say(''); save(); render(); }
  function nextWord() { newPractice(lang()); typed = ''; say(''); save(); render(); }
  for (const b of document.querySelectorAll('#mode button')) b.addEventListener('click', () => setMode(b.dataset.mode));
  $('btnNext').addEventListener('click', nextWord);
  function press(k) {
    if (state.sound) Tools.audio.unlock();
    if (k === 'Enter') submit(); else if (k === 'Backspace') erase(); else type(k);
  }
  $('keys').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,dialog,.menu-sheet'))) return;
    if (e.key === 'Enter') {
      // On a button Enter presses that button; the letter keys alone do not count, there it means "guess"
      const b = e.target.closest && e.target.closest('button,a,summary');
      if (b && !(b.dataset.key && b.dataset.key.length === 1)) return;
      e.preventDefault(); submit(); return;
    }
    if (e.key === 'Backspace') { e.preventDefault(); erase(); return; }
    const k = E.normalize(e.key);
    if (k.length === 1 && KEYS[lang()].some(r => r.includes(k))) {
      e.preventDefault();
      // Whoever types is done with the button used last (menu, mode): Enter then guesses instead of pressing it again
      const b = e.target.closest && e.target.closest('button,a,summary');
      if (b && !b.dataset.key) b.blur();
      press(k);
    }
  });
  $('btnGiveUp').addEventListener('click', async () => {
    if (!await Tools.confirm(t('giveQ'), { ok: t('give') })) return;
    game().store.gaveUp = true; typed = ''; save(); render(); Tools.menu.close();
  });
  $('btnClearStats').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    // The day stays noted, so today's finished word is not counted a second time
    for (const l of LANGS) state.stats[l] = { ...E.emptyStats(), last: state.stats[l].last };
    save(); render(); Tools.menu.close();
  });
  $('optSound').checked = state.sound; $('optVibrate').checked = state.vibrate;
  $('optSound').addEventListener('change', e => { state.sound = e.target.checked; save(); });
  $('optVibrate').addEventListener('change', e => { state.vibrate = e.target.checked; save(); });

  // Midnight: the page may stay open for days
  function checkDay() {
    const d = E.dayNumber(new Date());
    if (d !== today) { today = d; if (state.mode === 'daily') typed = ''; Tools.diag.log('new day', { day: d }); render(); } else renderNext();
  }
  setInterval(checkDay, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
  Tools.onLang(() => { typed = ''; say(''); render(); });
  render();
  Tools.diag.info(() => { const g = game(); return { mode: state.mode, words: g.l, day: today, guesses: g.guesses.length, result: g.result }; });

  /* ---------- WebMCP: the solution is only given once the game is over ---------- */
  const view = () => {
    const g = game(), s = state.stats[g.l];
    return {
      game: state.mode, number: state.mode === 'daily' ? today : null, word_language: g.l, status: g.result,
      guesses: g.guesses.map(w => ({ word: w, marks: E.mark(w, g.word).map(m => ({ hit: 'right', near: 'elsewhere', miss: 'not_in_word' })[m]) })),
      guesses_left: g.result === 'playing' ? E.TRIES - g.guesses.length : 0, solution: g.result === 'playing' ? null : g.word,
      statistics: { played: s.played, solved: s.won, streak: E.streakOn(s, today), best_streak: s.best }
    };
  };
  Tools.mcp.register({
    name: 'get_game', title: 'Read the word game', readOnly: true,
    description: 'Reads the five-letter word game: daily word or practice word, language of the words (de or en, follows the app), all guesses with a mark per letter (right, elsewhere, not_in_word), guesses left and the statistics of the daily word. The solution is null until the game is over.',
    execute: view
  });
  Tools.mcp.register({
    name: 'guess_word', title: 'Guess a word', label: 'mcp.guess',
    description: 'Enters a guess in the running game, as if the user typed it. The word needs exactly five letters and must be in the word list of the current language. Uses up one of six guesses. Returns the game.',
    inputSchema: { type: 'object', properties: { word: { type: 'string', minLength: 5, maxLength: 5, description: 'A word with five letters, e.g. "TIGER".' } }, required: ['word'], additionalProperties: false },
    execute: ({ word }) => {
      if (game().result !== 'playing') throw new Error('This game is over. Use new_practice_word for another word.');
      const err = guess(E.normalize(word));
      if (err) throw new Error({ short: 'The word needs five letters.', unknown: 'This word is not in the word list.', twice: 'This word was already guessed.' }[err]);
      return view();
    }
  });
  Tools.mcp.register({
    name: 'new_practice_word', title: 'Start a new practice word', label: 'mcp.new',
    description: 'Switches to practice and starts a new random word. Fails while a practice word with guesses is still being solved. The daily word is not touched. Returns the game.',
    execute: () => {
      const p = state.practice[lang()];
      if (p && p.guesses.length && !p.gaveUp && E.result(p.guesses, p.word) === 'playing') throw new Error('A practice word is still being guessed.');
      state.mode = 'practice'; nextWord();
      return view();
    }
  });
})();
