/* Affentour – page script: level choice, partners, shop, controls, game loop and camera, sounds, progress, WebMCP.
   Rules: engine.js, bosses: bosses.js, levels: levels.js, picture: draw.js. See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      intro: 'Laufe, springe und reite bis zur Bananenfahne. Suche goldene Bananen, Buchstaben und geheime Bonusräume.', play: 'Spielen', resume: 'Weiterspielen', paused: 'Pause',
      won: 'Geschafft!', allDone: 'Alle Level geschafft!', lost: 'Aua!', lostText: 'Alle Herzen sind weg. Du kannst von hier weitermachen – nur die gesammelten Bananen sind dann futsch.',
      next: 'Nächstes Level', again: 'Nochmal', goOn: 'Hier weitermachen', level: 'Level {n}', rides: 'Mit dabei: {r}', result: '{b} Bananen in {t}', bestLine: 'Meiste Bananen: {b} · Bestzeit: {t}',
      lvlL: 'Level {n}, {s}', lvlOpen: 'noch nicht geschafft', lvlLocked: 'noch gesperrt', goldL: '{n} von 3 goldenen Bananen', heartsL: '{n} Herzen', bananasL: '{n} Bananen',
      ride_boar: 'Wildschwein', ride_fish: 'Fisch', ride_cart: 'Lore', ride_bird: 'Tukan', ride_rocket: 'Rakete',
      tip_run: 'Halte den Sprungknopf für hohe Sprünge', tip_boar: 'Das Wildschwein rennt Kisten einfach um', tip_fish: 'Springen halten: auftauchen. Loslassen: sinken', tip_cart: 'Die Lore rollt von selbst – spring über Lücken', tip_bird: 'Immer wieder springen: flattern. Halten: gleiten', tip_rocket: 'Springen halten: steigen. Loslassen: sinken',
      newQ: 'Das laufende Level verlassen?', clearQ: 'Geschaffte Level, goldene Bananen, Bestzeiten, Partner, Bananenkasse und alles aus dem Laden löschen?',
      word: 'AFFE', ride_swim: 'Schwimmen', bossN: 'Boss {n}', boss_king: 'Igelkönig', boss_queen: 'Bienenkönigin', boss_mole: 'Meister Maulwurf', gain: '{b} Bananen kommen in die Kasse.',
      rooms: 'Bonusräume: {n} von 2', wordDone: '{w} komplett', letters: 'Buchstaben {w}: {n} von 4', roomLeft: 'Noch {n} Sekunden', bossL: 'Boss: noch {n} Treffer', heartsN: '{n} Herzen',
      solo: 'Allein', p_frog: 'Quaki', p_squirrel: 'Fips', p_armadillo: 'Rollo', pLocked: '{p}, noch nicht befreit',
      pi_frog: 'Frosch Quaki: in der Luft noch einmal springen', pi_squirrel: 'Flughörnchen Fips: Springen halten und gleiten', pi_armadillo: 'Gürteltier Rollo: rollt Kisten, Schnecken und Bienen um',
      tip_swim: 'Du schwimmst selbst: immer wieder springen', tip_barrel: 'Das Fass dreht sich – Springen schießt dich ab', tip_first: '{p}', tip_unseated: 'Das Wildschwein ist weggelaufen', tip_shield: 'Die Schutzblase hat dich gerettet', tip_word: '{w} komplett: 20 Bananen und ein Herz!',
      tip_need_fish: 'Hier kommt nur der Fisch durch', tip_need_bird: 'Hier kommst du nur mit dem Tukan hinein', tip_need_boar: 'Diesen Eingang rammt nur das Wildschwein auf', tip_need_frog: 'Dafür brauchst du Frosch Quaki', tip_need_squirrel: 'Dafür brauchst du Flughörnchen Fips', tip_need_armadillo: 'Diesen Eingang rollt nur Gürteltier Rollo auf',
      tip_collect: 'Bonusraum: Sammle alle Bananen!', tip_stomp: 'Bonusraum: Spring auf alle Gegner!', tip_medal: 'Bonusraum: Hol dir den Stern!', tip_crates: 'Bonusraum: Zerschlage alle Kisten!', tip_last: 'Bonusraum: Halte durch!', tip_roomWon: 'Bonus geschafft: 15 Bananen!', tip_roomLost: 'Schade – versuch es gleich noch einmal',
      tip_king: 'Spring über ihn. Ist ihm schwindlig: drauf!', tip_queen: 'Weich dem Honig aus. Ist sie müde: drauf!', tip_mole: 'Schau, wo die Erde wackelt – und drauf!', tip_bossDown: 'Besiegt! Der Weg ist frei',
      u_heart: 'Extra-Herz', u_magnet: 'Bananenmagnet', u_clock: 'Sanduhr', u_nose: 'Spürnase', u_shield: 'Schutzblase', d_heart: 'Ein Herz mehr in jedem Level', d_magnet: 'Zieht Bananen in der Nähe an', d_clock: '5 Sekunden mehr in Bonusräumen', d_nose: 'Sterne zeigen versteckte Eingänge', d_shield: 'Fängt einen Treffer oder Sturz ab',
      have: '{n} von {of}', buy: '{u}: Kaufen für {n} Bananen', maxed: 'Voll', needMore: 'Noch {n} Bananen', bought: 'Gekauft: {u}', shopIn: 'Laden, {n} Bananen', sayHurt: 'Autsch, noch {n} Herzen.', sayGold: 'Goldene Banane, {n} von 3.',
      'mcp.start': 'Level gestartet', 'mcp.set': 'Schwierigkeit eingestellt'
    },
    en: {
      title: 'Monkey Tour', pause: 'Pause', toLevels: 'Choose level', fieldL: 'Level', cvLabel: 'Level with the monkey – arrow keys to walk, space bar to jump', padL: 'Controls', left: 'Left', right: 'Right', jump: 'Jump',
      diffL: 'Difficulty', easy: 'Easy', normal: 'Normal', easyT: '5 hearts', normalT: '3 hearts', levels: 'Levels', settingsH: 'Settings', sound: 'Sounds', fsOpt: 'Full screen while playing (no status and navigation bar)', vibrate: 'Vibrate', clearBest: 'Delete progress',
      intro: 'Run, jump and ride to the banana flag. Look for golden bananas, letters and secret bonus rooms.', play: 'Play', resume: 'Resume', paused: 'Paused',
      won: 'Done!', allDone: 'All levels done!', lost: 'Ouch!', lostText: 'All hearts are gone. You can go on from here – only the bananas you collected are lost.',
      next: 'Next level', again: 'Play again', goOn: 'Go on from here', level: 'Level {n}', rides: 'With: {r}', result: '{b} bananas in {t}', bestLine: 'Most bananas: {b} · best time: {t}',
      lvlL: 'Level {n}, {s}', lvlOpen: 'not done yet', lvlLocked: 'still locked', goldL: '{n} of 3 golden bananas', heartsL: '{n} hearts', bananasL: '{n} bananas',
      ride_boar: 'wild boar', ride_fish: 'fish', ride_cart: 'mine cart', ride_bird: 'toucan', ride_rocket: 'rocket',
      tip_run: 'Hold the jump button for high jumps', tip_boar: 'The boar simply knocks crates over', tip_fish: 'Hold jump to rise, let go to sink', tip_cart: 'The cart rolls by itself – jump over the gaps', tip_bird: 'Jump again and again to flap, hold to glide', tip_rocket: 'Hold jump to climb, let go to sink',
      newQ: 'Leave the running level?', clearQ: 'Delete finished levels, golden bananas, best times, partners, banana purse and everything from the shop?',
      word: 'APES', ride_swim: 'swimming', bossN: 'Boss {n}', boss_king: 'Hedgehog King', boss_queen: 'Bee Queen', boss_mole: 'Master Mole', gain: '{b} bananas go into your purse.',
      rooms: 'Bonus rooms: {n} of 2', wordDone: '{w} complete', letters: 'Letters {w}: {n} of 4', roomLeft: '{n} seconds left', bossL: 'Boss: {n} hits to go', heartsN: '{n} hearts',
      solo: 'Alone', p_frog: 'Croaky', p_squirrel: 'Flip', p_armadillo: 'Rollo', pLocked: '{p}, not freed yet',
      pi_frog: 'Croaky the frog: jump once more in the air', pi_squirrel: 'Flip the flying squirrel: hold jump to glide', pi_armadillo: 'Rollo the armadillo: knocks over crates, snails and bees',
      tip_swim: 'You swim by yourself: jump again and again', tip_barrel: 'The barrel turns – jump shoots you out', tip_first: '{p}', tip_unseated: 'The boar has run away', tip_shield: 'The bubble has saved you', tip_word: '{w} complete: 20 bananas and a heart!',
      tip_need_fish: 'Only the fish gets through here', tip_need_bird: 'You only get in here with the toucan', tip_need_boar: 'Only the boar can ram this entrance open', tip_need_frog: 'You need Croaky the frog for this', tip_need_squirrel: 'You need Flip the flying squirrel for this', tip_need_armadillo: 'Only Rollo the armadillo can roll this open',
      tip_collect: 'Bonus room: collect all bananas!', tip_stomp: 'Bonus room: jump on all foes!', tip_medal: 'Bonus room: get the star!', tip_crates: 'Bonus room: smash all crates!', tip_last: 'Bonus room: hold out!', tip_roomWon: 'Bonus done: 15 bananas!', tip_roomLost: 'Too bad – try again right away',
      tip_king: 'Jump over him. When he is dizzy: on his head!', tip_queen: 'Dodge the honey. When she is tired: on her head!', tip_mole: 'Watch where the ground shakes – and jump on it!', tip_bossDown: 'Beaten! The way is clear',
      u_heart: 'Extra heart', u_magnet: 'Banana magnet', u_clock: 'Hourglass', u_nose: 'Keen nose', u_shield: 'Bubble', d_heart: 'One more heart in every level', d_magnet: 'Pulls in bananas nearby', d_clock: '5 more seconds in bonus rooms', d_nose: 'Stars show hidden entrances', d_shield: 'Takes one hit or fall for you',
      have: '{n} of {of}', buy: '{u}: buy for {n} bananas', maxed: 'Full', needMore: '{n} more bananas', bought: 'Bought: {u}', shopIn: 'Shop, {n} bananas',
      partnerL: 'Partner', shop: 'Shop', shopIntro: 'Bananas go into your purse when you reach the flag.', walletL: 'Your bananas', close: 'Close', sayHurt: 'Ouch, {n} hearts left.', sayGold: 'Golden banana, {n} of 3.',
      'mcp.start': 'level started', 'mcp.set': 'difficulty set'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.MonkeyEngine, L = window.MonkeyLevels, D = window.MonkeyDraw;
  const num = n => Tools.fmt(n, 0), time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /* ---------- Stored: settings, per level { done, gold: [part of 3], rooms: [part of 2], word, bananas, time } (bosses
     behind the 12 levels), partners met and chosen, purse, things from the shop ---------- */
  const LS = 'monkey-ride.state.v1', DIFFS = ['easy', 'normal'];
  const PRICES = { heart: [100, 200, 350], magnet: [200], nose: [150], clock: [120], shield: [40, 40, 40] }, UP_ICON = { heart: 'heart', magnet: 'magnet', nose: 'compass', clock: 'stopwatch', shield: 'shield' };
  const stored = Tools.load(LS, {});
  const state = Object.assign({ level: 0, difficulty: 'easy', levels: [], partner: null, known: [], wallet: null, up: {}, open: 0, sound: true, fullscreen: true, vibrate: true }, stored);
  if (!DIFFS.includes(state.difficulty)) state.difficulty = 'easy';
  state.levels = Array.from({ length: L.total }, (_, i) => {
    const r = (Array.isArray(state.levels) && state.levels[i]) || {};
    return { done: r.done === true, gold: [0, 1, 2].map(k => !!(Array.isArray(r.gold) && r.gold[k])), rooms: [0, 1].map(k => !!(Array.isArray(r.rooms) && r.rooms[k])), word: r.word === true, bananas: Math.max(0, Math.floor(r.bananas) || 0), time: r.time > 0 ? +r.time : null };
  });
  const save = () => { if (!Tools.save(LS, state)) Tools.notSaved(); };
  // Saved games from before the bosses: open levels stay open, the best bananas of each level fill the purse
  if (state.wallet === null) {
    const n = state.levels.findIndex(l => !l.done); state.open = Math.min(L.count - 1, n);
    state.wallet = state.levels.reduce((a, l) => a + l.bananas, 0);
  }
  state.wallet = Math.max(0, Math.floor(state.wallet) || 0);
  state.up = Object.fromEntries(Object.keys(PRICES).map(k => [k, Tools.clamp(Math.floor((state.up || {})[k]) || 0, 0, PRICES[k].length)]));
  state.known = E.PARTNERS.filter(p => Array.isArray(state.known) && state.known.includes(p));
  if (!state.known.includes(state.partner)) state.partner = null;
  const after = i => L.order[L.order.indexOf(i) + 1];
  const isOpen = i => { const p = L.order.indexOf(i); return p === 0 || state.levels[i].done || state.levels[L.order[p - 1]].done || (i < L.count && i <= state.open); };
  const unlocked = () => Math.max(...L.order.filter(i => i < L.count && isOpen(i)));
  state.level = Math.floor(state.level) || 0;
  if (!L.order.includes(state.level) || !isOpen(state.level)) state.level = 0;
  const levelName = i => L.isBoss(i) ? t('bossN', { n: i - L.count + 1 }) : t('level', { n: i + 1 });
  const golds = i => state.levels[i].gold.filter(Boolean).length;

  /* ---------- Game flow ---------- */
  let game = null, phase = 'idle', hint = 0, hintKey = 'run', hintVars = {}, barrelTold = false;
  const cv = $('cv'), ctx = cv.getContext('2d'), field = $('field'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const say = s => { $('status').textContent = s; };
  const input = { left: false, right: false, jump: false };
  const release = () => { input.left = input.right = input.jump = false; touches.clear(); for (const b of document.querySelectorAll('#pad button')) b.classList.remove('down'); };

  function load() { game = E.createGame({ level: L.get(state.level), difficulty: state.difficulty, partner: state.partner, known: state.known, hearts: state.up.heart, shield: state.up.shield > 0, magnet: !!state.up.magnet, clock: !!state.up.clock }); fx = []; hudKey = ''; camera(true); }
  function start() {
    load(); release(); tip('run'); barrelTold = false;
    setPhase('play');
    Tools.diag.log('start', { level: state.level + 1, difficulty: state.difficulty });
  }
  function tip(mode, vars = {}) { hintKey = mode; hintVars = vars; hint = 3.5; }
  function setPhase(p) {
    phase = p; field.dataset.phase = p;
    if (p === 'play') { last = 0; loop(); Tools.wakeLock.hold('game'); } else { release(); Tools.wakeLock.release('game'); }
    document.body.classList.toggle('playing', p === 'play');
    render(); draw();
  }
  function pause() { if (phase === 'play') setPhase('paused'); }
  function finish() {
    if (game.over === 'won') {
      const r = state.levels[state.level];
      r.done = true; r.bananas = Math.max(r.bananas, game.bananas);
      if (!r.time || game.time < r.time) r.time = Math.round(game.time * 10) / 10;
      game.level.golds.forEach((id, k) => { if (game.gold.has(id)) r.gold[k] = true; });
      for (const n of game.rooms) r.rooms[n] = true;
      if (game.letters.size === E.WORD) r.word = true;
      state.wallet += game.bananas; save();
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 170, i * 0.09)); buzz([40, 40, 40, 40, 120]);
      say(t('won'));
    } else { tone(330, 160, 0); tone(247, 180, 0.15); tone(165, 350, 0.32); say(t('lost')); }
    Tools.diag.log('finished', { level: state.level + 1, result: game.over, seconds: Math.round(game.time), falls: game.falls });
    setPhase('over');
  }

  /* ---------- Score bar and card ---------- */
  const text = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
  let hudKey = '';
  function renderHud() {
    const show = phase !== 'idle';
    $('btnPause').hidden = phase !== 'play';
    $('tapHint').hidden = phase !== 'play' || hint <= 0; text('tapHint', hintKey.startsWith('pi_') ? t(hintKey) : t('tip_' + hintKey, hintVars));
    $('hudBox').hidden = !show; $('letters').hidden = !show || L.isBoss(state.level) || !!game.room;
    if (!show) return;
    const fight = game.boss && game.boss.mode !== 'sleep' && game.boss.mode !== 'down', left = game.room ? Math.max(0, Math.ceil(game.room.left)) : '';
    const key = [game.hearts, game.bananas, game.gold.size, [...game.letters].join(''), left, fight ? game.boss.hp : '', t('title')].join();
    if (key === hudKey) return;
    hudKey = key;
    const icons = (host, n, all, name) => { host.replaceChildren(...Array.from({ length: all }, (_, i) => { const s = document.createElement('span'); s.innerHTML = Tools.icon(name); if (i < n) s.className = 'on'; return s; })); };
    // More than five hearts: one heart and the number
    if (Math.max(game.hearts, game.max) > 5) { icons($('hearts'), 1, 1, 'heart'); $('hearts').append(Object.assign(document.createElement('b'), { textContent: game.hearts })); }
    else icons($('hearts'), game.hearts, Math.max(game.hearts, game.max), 'heart'); $('hearts').setAttribute('aria-label', t('heartsL', { n: game.hearts }));
    text('hudBananas', num(game.bananas)); $('hudBananas').setAttribute('aria-label', t('bananasL', { n: game.bananas }));
    $('hudGold').hidden = !!game.room || L.isBoss(state.level); goldRow($('hudGold'), game.gold.size);
    $('hudRoom').hidden = !game.room; if (game.room) { text('roomLeft', num(left)); $('hudRoom').setAttribute('aria-label', t('roomLeft', { n: left })); $('hudRoom').classList.toggle('hurry', left <= 5); }
    $('hudBoss').hidden = !fight; if (fight) { icons($('hudBoss'), game.boss.hp, game.boss.max, 'crown'); $('hudBoss').setAttribute('aria-label', t('bossL', { n: game.boss.hp })); }
    letterRow($('letters'), game.letters);
  }
  function letterRow(host, have) {
    host.replaceChildren(...[...t('word')].map((ch, i) => Object.assign(document.createElement('span'), { textContent: ch, className: have.has(i) ? 'on' : '' })));
    host.setAttribute('aria-label', t('letters', { w: t('word'), n: have.size }));
  }
  function goldRow(host, n) {
    host.replaceChildren(...[0, 1, 2].map(i => {
      const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d');
      c.width = c.height = 24 * d; x.scale(d * 26, -d * 26); x.translate(0.46, -0.46);
      if (i >= n) c.className = 'off';
      D.banana(x, true, false); return c;
    }));
    host.setAttribute('aria-label', t('goldL', { n }));
  }
  function render() {
    renderHud();
    const show = phase !== 'play', idle = phase === 'idle', over = phase === 'over', won = over && game.over === 'won', lost = over && !won, r = state.levels[state.level];
    $('panel').hidden = !show;
    $('pad').hidden = phase !== 'play' && phase !== 'paused';
    $('panel').toggleAttribute('data-idle', idle);
    if (!show) return;
    text('panelTitle', idle ? t('title') : phase === 'paused' ? t('paused') : won ? t(after(state.level) === undefined ? 'allDone' : 'won') : t('lost'));
    const boss = L.isBoss(state.level);
    $('panelGold').hidden = !won || boss; if (won) goldRow($('panelGold'), game.gold.size);
    $('panelLetters').hidden = !won || boss; if (won) letterRow($('panelLetters'), game.letters);
    text('panelText', idle ? t('intro') : won ? t('result', { b: num(game.bananas), t: time(game.time) }) + (boss ? '' : '\n' + t('rooms', { n: game.rooms.size })) + '\n' + t('gain', { b: num(game.bananas) }) : lost ? t('lostText') : ''); $('panelText').hidden = phase === 'paused';
    $('diff').hidden = $('levels').hidden = $('info').hidden = $('btnShop').hidden = !idle; $('partners').hidden = !idle || !state.known.length;
    if (idle) {
      for (const b of document.querySelectorAll('#diff button')) b.setAttribute('aria-pressed', String(b.dataset.diff === state.difficulty));
      renderLevels();
      renderPartners(); renderShop();
      const list = L.rides(state.level).map(m => t('ride_' + m)).join(', ');
      text('info', (boss ? `${levelName(state.level)} · ${t('boss_' + L.get(state.level).boss.type)}` : `${levelName(state.level)} · ${t('rides', { r: list })}`) + (r.done && !boss ? `\n${t('rooms', { n: r.rooms.filter(Boolean).length })}${r.word ? ' · ' + t('wordDone', { w: t('word') }) : ''}` : '') + (r.done ? '\n' + t('bestLine', { b: num(r.bananas), t: time(r.time) }) : ''));
    }
    text('startLabel', phase === 'paused' ? t('resume') : won ? t(after(state.level) !== undefined ? 'next' : 'again') : lost ? t('goOn') : t('play'));
    $('btnAgain').hidden = !over || (won && after(state.level) === undefined); $('btnLevels').hidden = idle;
  }
  function renderLevels() {
    const box = $('levels');
    box.replaceChildren(...L.order.map((i, at) => {
      const l = state.levels[i], open = isOpen(i), boss = L.isBoss(i), b = document.createElement('button'), bar = document.createElement('i'), n = golds(i);
      b.type = 'button'; b.className = 'lvl'; b.disabled = !open;
      b.setAttribute('aria-pressed', String(i === state.level));
      b.setAttribute('aria-label', (boss ? levelName(i) + ', ' : t('lvlL', { n: i + 1, s: '' })) + (!open ? t('lvlLocked') : !l.done ? t('lvlOpen') : boss ? t('won') : t('goldL', { n })));
      bar.dataset.n = boss ? (l.done ? 3 : 0) : n; if (boss) b.innerHTML = Tools.icon('crown'); else b.append(String(i + 1)); b.append(bar);
      b.addEventListener('click', () => { state.level = i; save(); load(); render(); draw(); box.children[at].focus({ preventScroll: true }); });
      return b;
    }));
  }
  function picture(who) {   // small picture of a partner
    const c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d');
    c.width = c.height = 30 * d; x.scale(d * 30, -d * 30); x.translate(0.52, -0.92); D.face(x, who, 0.9); return c;
  }
  function renderPartners() {
    const box = $('partners');
    box.replaceChildren(...[null, ...E.PARTNERS].map((p, at) => {
      const b = document.createElement('button'), name = p ? t('p_' + p) : t('solo'), free = !p || state.known.includes(p);
      b.type = 'button'; b.disabled = !free; b.setAttribute('aria-pressed', String(state.partner === p));
      if (p && free) { b.append(picture(p)); b.title = t('pi_' + p); }
      if (!free) b.setAttribute('aria-label', t('pLocked', { p: name }));
      b.append(Object.assign(document.createElement('span'), { textContent: name }));
      b.addEventListener('click', () => { state.partner = p; save(); load(); render(); draw(); box.children[at].focus({ preventScroll: true }); });
      return b;
    }));
    $('partnerInfo').hidden = !state.partner; if (state.partner) text('partnerInfo', t('pi_' + state.partner));
  }

  /* ---------- Shop ---------- */
  function renderShop() {
    text('wallet', num(state.wallet)); text('shopWallet', num(state.wallet)); $('btnShop').title = t('shopIn', { n: num(state.wallet) });
    $('ups').replaceChildren(...Object.keys(PRICES).map(k => {
      const n = state.up[k], price = PRICES[k][n], li = document.createElement('li'), txt = document.createElement('div'), b = document.createElement('button');
      li.innerHTML = Tools.icon(UP_ICON[k]); li.firstElementChild.classList.add('big');
      const add = (host, tag, cls, s) => host.append(Object.assign(document.createElement(tag), { className: cls, textContent: s }));
      add(txt, 'b', '', t('u_' + k)); add(txt, 'span', 'upd', t('d_' + k)); add(txt, 'span', 'upd', t('have', { n, of: PRICES[k].length }));
      b.type = 'button'; b.className = 'btn'; b.dataset.buy = k;
      if (price === undefined) { b.disabled = true; b.textContent = t('maxed'); }
      else { b.innerHTML = Tools.icon('shopping-cart'); add(b, 'span', '', num(price)); b.disabled = state.wallet < price; b.setAttribute('aria-label', t('buy', { u: t('u_' + k), n: num(price) })); }
      b.addEventListener('click', () => buy(k));
      li.append(txt, b);
      if (price > state.wallet) add(li, 'span', 'why', t('needMore', { n: num(price - state.wallet) }));
      return li;
    }));
  }
  function buy(k) {
    const price = PRICES[k][state.up[k]];
    if (phase !== 'idle' || price === undefined || state.wallet < price) return;
    state.wallet -= price; state.up[k]++; save(); load(); render(); draw();
    tone(659, 90, 0); tone(988, 160, 0.08); text('shopInfo', t('bought', { u: t('u_' + k) }));
    const b = document.querySelector(`[data-buy="${k}"]`); (b.disabled ? $('shopDlg').querySelector('[data-close]') : b).focus({ preventScroll: true });
    Tools.diag.log('bought', { what: k, level: state.up[k] });
  }
  $('btnShop').addEventListener('click', () => { text('shopInfo', ''); unlockAudio(); $('shopDlg').showModal(); });
  for (const b of $('shopDlg').querySelectorAll('[data-close]')) b.addEventListener('click', () => $('shopDlg').close());
  for (const b of document.querySelectorAll('#diff button')) b.addEventListener('click', () => { state.difficulty = b.dataset.diff; save(); load(); render(); });
  function fullscreen() { unlockAudio(); const fs = Tools.fullscreen; if (state.fullscreen && fs.supported() && !fs.active()) fs.enter(document.documentElement); }
  $('btnStart').addEventListener('click', () => {
    fullscreen();
    if (phase === 'paused') setPhase('play');
    else if (phase === 'over' && game.over === 'lost') { E.goOn(game); hudKey = ''; tip(game.mode); camera(true); setPhase('play'); }
    else { if (phase === 'over' && after(state.level) !== undefined) { state.level = after(state.level); save(); } start(); }
    cv.focus({ preventScroll: true });
  });
  $('btnAgain').addEventListener('click', () => { fullscreen(); start(); cv.focus({ preventScroll: true }); });
  $('btnPause').addEventListener('click', pause);
  $('btnLevels').addEventListener('click', async () => {
    if (phase === 'paused' && !await Tools.confirm(t('newQ'), { action: 'leave' })) return;
    load(); setPhase('idle');
  });
  $('btnClearBest').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    state.levels = state.levels.map(() => ({ done: false, gold: [false, false, false], rooms: [false, false], word: false, bananas: 0, time: null })); Object.assign(state, { level: 0, open: 0, wallet: 0, partner: null, known: [], up: Object.fromEntries(Object.keys(PRICES).map(k => [k, 0])) }); save(); load(); setPhase('idle'); Tools.menu.close();
  });
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', release);
  for (const [id, k] of [['optSound', 'sound'], ['optVibrate', 'vibrate'], ['optFullscreen', 'fullscreen']]) {
    $(id).checked = !!state[k];
    $(id).addEventListener('change', e => { state[k] = e.target.checked; save(); });
  }
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();

  /* ---------- Controls: a thumb may slide between left and right; touching the picture jumps too ---------- */
  const touches = new Map();
  function apply() {
    for (const k of ['left', 'right', 'jump']) { input[k] = [...touches.values()].includes(k); const b = $(k === 'jump' ? 'kJump' : k === 'left' ? 'kLeft' : 'kRight'); b.classList.toggle('down', input[k]); }
  }
  const hold = (id, k) => { if (k) touches.set(id, k); else touches.delete(id); apply(); };
  const dirs = $('dirs'), sideOf = e => { const r = dirs.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? 'left' : 'right'; };
  function press(el, key) {
    el.addEventListener('pointerdown', e => {
      if (phase !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); unlockAudio();
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      hold(e.pointerId, key(e));
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => hold(e.pointerId, null));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  press(dirs, sideOf); press($('kJump'), () => 'jump'); press(cv, () => 'jump');
  dirs.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) hold(e.pointerId, sideOf(e)); });
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,dialog'))) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); return; }
    // Space and Enter on a focused control button hold that button
    const on = e.target.closest && e.target.closest('#pad button'), k = on && (e.key === ' ' || e.key === 'Enter') ? { kLeft: 'left', kRight: 'right', kJump: 'jump' }[on.id] : KEYS[e.key];
    if (!k || (!on && e.target.closest && e.target.closest('button'))) return;
    e.preventDefault(); hold('key' + e.key.toLowerCase(), k);
  });
  document.addEventListener('keyup', e => hold('key' + e.key.toLowerCase(), null));

  /* ---------- Loop, camera, events ---------- */
  let raf = 0, last = 0, clock = 0, fx = [], cam = { x: 0, y: 0, left: 0.4 }, geo = { w: 1, h: 1, dpr: 1, T: 30 };
  function camera(jump, dt = 0) {
    const auto = game.mode === 'cart' || game.mode === 'rocket' || game.mode === 'bird', left = auto ? 0.26 : game.boss || game.barrel !== null ? 0.5 : 0.4;
    const y = E.wet(game.mode) ? Math.max(-6, Math.min(-1, game.y + 1)) : game.y < -0.6 ? Math.max(-6, game.y + 1) : Math.max(0, game.y - 3.5), k = jump ? 1 : 1 - Math.exp(-dt * 5);
    cam.x = game.x; cam.y += (y - cam.y) * k; cam.left += (left - cam.left) * (jump ? 1 : 1 - Math.exp(-dt * 2));
  }
  const SOUND = { jump: [330, 560, 110], land: [150, 110, 50], banana: [880, 1175, 70], gold: [659, 1319, 350], stomp: [240, 120, 120], crate: [190, 90, 130], spring: [260, 900, 260], swim: [260, 390, 90], flap: [300, 230, 70], heart: [523, 1047, 300], ride: [392, 784, 260], barrel: [180, 260, 90], shot: [140, 520, 200], letter: [784, 1568, 220], word: [523, 1568, 500], partner: [440, 1047, 350], room: [262, 1047, 450], roomWon: [523, 1319, 450], roomLost: [300, 150, 350], locked: [160, 120, 160], shield: [700, 350, 250], unseated: [330, 140, 250], thud: [110, 50, 220], throw: [420, 260, 90], bossHit: [600, 180, 260], bossDown: [262, 1319, 700], hurt: [300, 110, 260] };
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; clock += dt; hint = Math.max(0, hint - dt);
    for (const ev of E.step(game, { dir: (input.right ? 1 : 0) - (input.left ? 1 : 0), jump: input.jump }, dt)) {
      const s = SOUND[ev.type];
      if (s && state.sound) Tools.audio.tone({ freq: s[0], to: s[1], ms: s[2], type: 'triangle', vol: ev.type === 'land' || ev.type === 'flap' ? 0.05 : 0.1 });
      if (['banana', 'gold', 'stomp', 'crate', 'spring', 'letter', 'partner', 'ride', 'shot', 'bossHit', 'bossDown', 'unseated'].includes(ev.type)) fx.push({ type: ev.type, x: ev.x, y: ev.y, t: 0 });
      if (ev.type === 'ride') tip(ev.mode);
      news(ev);
      if (ev.type === 'hurt') { buzz([60, 40, 60]); say(t('sayHurt', { n: game.hearts })); if (ev.fall && !game.over) camera(true); }
      if (ev.type === 'gold') { buzz(40); say(t('sayGold', { n: game.gold.size })); }
    }
    fx = fx.filter(f => (f.t += dt) < 0.6);
    camera(false, dt);
    if (game.over) { finish(); return; }
    renderHud(); draw(); loop();
  }
  // Everything that needs a word on the screen
  function news(ev) {
    const w = t('word');
    if (ev.type === 'barrel' && !barrelTold) { barrelTold = true; tip('barrel'); }
    else if (ev.type === 'locked') tip('need_' + ev.need);
    else if (ev.type === 'room') { tip(ev.task); fx = []; camera(true); buzz(40); say(t('tip_' + ev.task)); }
    else if (ev.type === 'roomWon' || ev.type === 'roomLost') { tip(ev.type); fx = []; camera(true); say(t('tip_' + ev.type)); }
    else if (ev.type === 'letter') say(t('letters', { w, n: game.letters.size }));
    else if (ev.type === 'word') { tip('word', { w }); buzz([40, 40, 80]); }
    else if (ev.type === 'partner') {
      if (!state.known.includes(ev.who)) { state.known = E.PARTNERS.filter(p => p === ev.who || state.known.includes(p)); save(); }
      if (ev.joins) hintKey = 'pi_' + ev.who, hint = 4.5;
    }
    else if (ev.type === 'unseated') { tip('unseated'); buzz(60); }
    else if (ev.type === 'shield') { state.up.shield = Math.max(0, state.up.shield - 1); save(); tip('shield'); camera(game.falls > 0); }
    else if (ev.type === 'boss') tip(game.boss.type);
    else if (ev.type === 'bossHit') buzz(50);
    else if (ev.type === 'bossDown') { tip('bossDown'); buzz([60, 40, 120]); say(t('tip_bossDown')); }
  }
  function unlockAudio() { if (state.sound) Tools.audio.unlock(); }
  function tone(freq, ms, at) { if (state.sound) Tools.audio.tone({ freq, ms, at, type: 'triangle', vol: 0.1 }); }
  function buzz(p) { if (state.vibrate) Tools.vibrate(p); }
  function resize() {
    const r = field.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    geo = { w: r.width, h: r.height, dpr, T: Tools.clamp(Math.min(r.height / 10.5, r.width / 11.5), 16, 72) };
    draw();
  }
  function draw() {
    if (!game) return;
    ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    D.scene(ctx, game, { ...geo, camX: cam.x, camY: cam.y, left: cam.left, base: geo.h > geo.w ? 0.74 : 0.72, clock, fx, calm: calm.matches, word: t('word'), nose: !!state.up.nose });
  }
  load(); render(); resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field); else window.addEventListener('resize', resize);
  Tools.onLang(() => { hudKey = ''; render(); draw(); });
  Tools.diag.info(() => ({ phase, level: state.level + 1, difficulty: game.difficulty, ride: game.mode, x: Math.round(game.x * 10) / 10, y: Math.round(game.y * 10) / 10, hearts: game.hearts, bananas: game.bananas, gold: game.gold.size, tile: Math.round(geo.T), unlocked: unlocked() + 1, room: game.room ? game.level.name : null, barrel: game.barrel !== null, partner: game.partner, letters: game.letters.size, boss: game.boss ? [game.boss.type, game.boss.mode, game.boss.hp] : null, wallet: state.wallet, up: state.up }));

  /* ---------- WebMCP ---------- */
  const RIDES = { run: 'on foot', swim: 'swimming', boar: 'wild boar', fish: 'fish', cart: 'mine cart', bird: 'toucan', rocket: 'rocket' };
  const view = () => ({
    phase, level: L.isBoss(state.level) ? null : state.level + 1, boss: L.isBoss(state.level) ? state.level - L.count + 1 : null, difficulty: phase === 'idle' ? state.difficulty : game.difficulty, ride: phase === 'idle' ? null : RIDES[game.mode],
    hearts: phase === 'idle' ? null : game.hearts, bananas: phase === 'idle' ? null : game.bananas, golden_bananas: phase === 'idle' ? null : game.gold.size,
    letters: phase === 'idle' ? null : game.letters.size, partner: phase === 'idle' ? state.partner : game.partner, partners_known: state.known, bananas_in_purse: state.wallet, shop: { ...state.up },
    bosses: L.order.filter(L.isBoss).map(i => ({ boss: i - L.count + 1, unlocked: isOpen(i), beaten: state.levels[i].done })),
    progress_percent: phase === 'idle' ? null : Math.min(100, Math.round((game.room ? game.room.saved.x : game.x) / L.get(state.level).goal * 100)), result: game.over,
    levels: state.levels.slice(0, L.count).map((l, i) => ({ level: i + 1, rides: L.rides(i).map(m => RIDES[m]), unlocked: isOpen(i), finished: l.done, golden_bananas: golds(i), bonus_rooms: l.rooms.filter(Boolean).length, all_letters: l.word, most_bananas: l.done ? l.bananas : null, best_seconds: l.time }))
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read the game', readOnly: true,
    description: 'Reads the monkey platform game: phase (idle, play, paused, over), level, difficulty (easy: 5 hearts, normal: 3), current ride, hearts, bananas, golden bananas found (of 3), way done in percent, letters found (of 4), partner (frog: second jump, squirrel: gliding, armadillo: knocks over crates), partners freed so far, bananas in the purse, things bought in the shop, bosses, result (won or lost) and for every level its rides, whether it is unlocked and finished, bonus rooms solved (of 2), whether all letters were found, and the best results.',
    execute: view
  });
  Tools.mcp.register({
    name: 'set_difficulty', title: 'Set the difficulty', label: 'mcp.set',
    description: 'Sets the difficulty for the next level, as on the start card. A running level is not changed. Returns the state.',
    inputSchema: { type: 'object', properties: { difficulty: { type: 'string', enum: DIFFS, description: 'easy: 5 hearts, normal: 3 hearts.' } }, required: ['difficulty'], additionalProperties: false },
    execute: ({ difficulty }) => { state.difficulty = difficulty; save(); if (phase === 'idle') { load(); render(); } return view(); }
  });
  Tools.mcp.register({
    name: 'start_level', title: 'Start a level', label: 'mcp.start',
    description: 'Starts an unlocked level, as if the user pressed Play. The user then steers; the agent cannot. Fails while a level is running or paused. Returns the state.',
    inputSchema: { type: 'object', properties: { level: { type: 'integer', minimum: 1, maximum: L.count, description: 'Level number.' } }, required: ['level'], additionalProperties: false },
    execute: ({ level }) => {
      if (phase === 'play' || phase === 'paused') throw new Error('A level is being played. The user has to leave it first.');
      if (!isOpen(level - 1)) throw new Error(`Level ${level} is still locked; the highest open level is ${unlocked() + 1}.`);
      state.level = level - 1; save(); start();
      return view();
    }
  });
})();
