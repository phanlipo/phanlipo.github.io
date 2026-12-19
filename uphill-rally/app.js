/* Bergauf-Rallye – page script: garage (stages, upgrades, coins), game flow, pedals and keys, drawing, sounds,
   best distances, WebMCP. Terrain, pickups and the car physics without DOM: engine.js (window.RallyEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      paused: 'Pause', resume: 'Weiterfahren', stop: 'Aufhören', again: 'Nochmal', garage: 'Garage',
      overCrash: 'Überschlag!', overFuel: 'Kein Sprit mehr', overQuit: 'Fahrt beendet',
      record: 'Neue Bestweite!', bestWas: 'Bestweite: {m}', bestNone: 'Noch keine Bestweite.',
      m: '{n} m', coinsLine: 'Münzen: {n}', bonusLine: 'Boni (Saltos, Sprünge): {n}', totalLine: 'Zusammen: {n} Münzen',
      flipsLine: '{n} Salto', flipsLineN: '{n} Saltos',
      'stage.meadow': 'Hügelwiese', 'stage.desert': 'Dünen', 'stage.snow': 'Schneepass', 'stage.moon': 'Mondkrater', 'stage.quarry': 'Steinbruch',
      'desc.meadow': 'Sanfte Hügel, später steile Kuppen.', 'desc.desert': 'Lange, hohe Dünen, weicher Sand mit weniger Grip.',
      'desc.snow': 'Rutschig: wenig Grip, gefühlvoll Gas geben.', 'desc.moon': 'Wenig Schwerkraft – weite Sprünge, Saltos.',
      'desc.quarry': 'Kurze, steile Buckel und Stufen.',
      stageOf: '{name} ({n}/{of})', locked: 'Gesperrt', unlockFor: 'Freischalten für {n} Münzen',
      unlockWhy: 'Dir fehlen noch {n} Münzen.', unlockQ: '„{name}“ für {n} Münzen freischalten?', unlocked: '„{name}“ freigeschaltet',
      lockedGo: 'Diese Strecke ist noch gesperrt.',
      'up.engine': 'Motor', 'up.suspension': 'Federung', 'up.tires': 'Reifen', 'up.tank': 'Tank',
      'upd.engine': 'Mehr Kraft und Tempo', 'upd.suspension': 'Steifer, mehr Federweg', 'upd.tires': 'Mehr Grip', 'upd.tank': 'Länger fahren',
      level: 'Stufe {n}/{of}', buy: 'Kaufen für {n} Münzen', buyShort: '{n}', maxed: 'Voll', needMore: 'Noch {n} Münzen',
      bought: '{name}: Stufe {n}', sayStart: '{name}. Gas rechts, Bremse links.', sayCrash: 'Überschlag. Die Fahrt ist zu Ende.',
      sayFuel: 'Kein Sprit mehr.', sayEmpty: 'Tank leer!', sayCan: 'Getankt', flip: 'Salto! +{n}', flipN: '{k}× Salto! +{n}',
      air: 'Weiter Sprung +{n}', low: 'Sprit fast leer!',
      clearQ: 'Alle Münzen, Verbesserungen, freigeschalteten Strecken und Bestweiten löschen?', cleared: 'Gelöscht',
      'mcp.stage': 'Strecke gewählt', 'mcp.start': 'Fahrt gestartet'
    },
    en: {
      title: 'Uphill Rally', pause: 'Pause', coinsRunL: 'Coins this run', distL: 'Distance', fuel: 'Fuel', worldL: 'Track',
      cvLabel: 'Off-roader on the track', brake: 'Brake', gas: 'Gas', brakeL: 'Brake (hold; reverses when standing)',
      brakeT: 'Brake – reverses when standing, tilts forwards in the air', gasL: 'Gas (hold)', gasT: 'Gas – tilts backwards in the air',
      walletL: 'Your coins', prev: 'Previous stage', next: 'Next stage', go: 'Drive', upsL: 'Upgrades', settingsH: 'Settings',
      sound: 'Sounds (engine, coins)', vibrate: 'Vibrate', fsOpt: 'Full screen while driving (no status and navigation bar)',
      clearAll: 'Delete coins, upgrades and best distances',
      paused: 'Paused', resume: 'Keep driving', stop: 'Stop', again: 'Again', garage: 'Garage',
      overCrash: 'Flipped over!', overFuel: 'Out of fuel', overQuit: 'Run ended',
      record: 'New best distance!', bestWas: 'Best distance: {m}', bestNone: 'No best distance yet.',
      m: '{n} m', coinsLine: 'Coins: {n}', bonusLine: 'Bonuses (flips, jumps): {n}', totalLine: 'Total: {n} coins',
      flipsLine: '{n} flip', flipsLineN: '{n} flips',
      'stage.meadow': 'Rolling Meadow', 'stage.desert': 'Dunes', 'stage.snow': 'Snow Pass', 'stage.moon': 'Moon Craters', 'stage.quarry': 'Quarry',
      'desc.meadow': 'Gentle hills, steep crests later.', 'desc.desert': 'Long, high dunes, soft sand with less grip.',
      'desc.snow': 'Slippery: little grip, go easy on the gas.', 'desc.moon': 'Low gravity – long jumps, flips.',
      'desc.quarry': 'Short, steep humps and steps.',
      stageOf: '{name} ({n}/{of})', locked: 'Locked', unlockFor: 'Unlock for {n} coins',
      unlockWhy: 'You need {n} more coins.', unlockQ: 'Unlock “{name}” for {n} coins?', unlocked: '“{name}” unlocked',
      lockedGo: 'This stage is still locked.',
      'up.engine': 'Engine', 'up.suspension': 'Suspension', 'up.tires': 'Tyres', 'up.tank': 'Tank',
      'upd.engine': 'More power and speed', 'upd.suspension': 'Stiffer, more travel', 'upd.tires': 'More grip', 'upd.tank': 'Drive longer',
      level: 'Level {n}/{of}', buy: 'Buy for {n} coins', buyShort: '{n}', maxed: 'Full', needMore: '{n} more coins',
      bought: '{name}: level {n}', sayStart: '{name}. Gas on the right, brake on the left.', sayCrash: 'Flipped over. The run is over.',
      sayFuel: 'Out of fuel.', sayEmpty: 'Tank empty!', sayCan: 'Refuelled', flip: 'Flip! +{n}', flipN: '{k}× flip! +{n}',
      air: 'Long jump +{n}', low: 'Fuel almost empty!',
      clearQ: 'Delete all coins, upgrades, unlocked stages and best distances?', cleared: 'Deleted',
      'mcp.stage': 'stage chosen', 'mcp.start': 'run started'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.RallyEngine, N = E.STAGES.length;
  const fmt = n => Tools.fmt(n, 0);

  /* ---------- Stored: coins, upgrades, unlocked stages, best distances, settings ---------- */
  const LS = 'uphill-rally.settings.v1';
  const settings = Object.assign({ stage: 0, coins: 0, up: {}, unlocked: [0], best: {}, sound: true, vibrate: true, fullscreen: true },
    Tools.load(LS, {}));
  settings.coins = Math.max(0, Math.floor(Number(settings.coins)) || 0);
  if (!Array.isArray(settings.unlocked)) settings.unlocked = [0];
  settings.unlocked = [...new Set([0, ...settings.unlocked.filter(i => Number.isInteger(i) && i >= 0 && i < N)])].sort((a, b) => a - b);
  if (!settings.up || typeof settings.up !== 'object') settings.up = {};
  for (const k of E.UPGRADES) settings.up[k] = Math.max(0, Math.min(E.MAX_UP, Math.floor(settings.up[k]) || 0));
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  settings.stage = Math.max(0, Math.min(N - 1, Math.floor(settings.stage) || 0));
  const save = () => Tools.save(LS, settings);
  const isOpen = i => settings.unlocked.includes(i);
  const best = i => Math.max(0, Math.floor(Number(settings.best[i])) || 0);
  const stageName = i => t('stage.' + E.STAGES[i].id);

  /* ---------- Game state ----------
     phase: 'garage' (start card), 'play', 'paused', 'over' (result card). The engine's own phase says whether the
     car still drives, crashed or rolls out without fuel. */
  let phase = 'garage', game = E.createGame(settings.stage, settings.up), record = false, credited = false;
  const pedal = { gas: false, brake: false }, keys = new Set();
  const cv = $('cv'), ctx = cv.getContext('2d'), world = $('world');
  let pops = [];          // floating texts: { text, t }
  let lowWarned = false;

  function freshGame() { game = E.createGame(settings.stage, settings.up); cam = null; pops = []; lowWarned = false; draw(); }
  function startRun() {
    if (!isOpen(settings.stage)) { Tools.toast(t('lockedGo')); return; }
    freshGame(); record = false; credited = false;
    setPhase('play');
    Tools.diag.log('run start', { stage: E.STAGES[settings.stage].id, up: settings.up });
    say(t('sayStart', { name: stageName(settings.stage) }));
  }
  function setPhase(p) {
    phase = p;
    world.dataset.phase = p;
    if (p === 'play') { last = 0; acc = 0; startLoop(); Tools.wakeLock.hold('game'); engineSound(true); }
    else { stopLoop(); Tools.wakeLock.release('game'); releaseInput(); engineSound(false); }
    document.body.classList.toggle('playing', p === 'play');
    renderPanel(); renderHud(); draw();
  }
  function pause() { if (phase === 'play') { setPhase('paused'); Tools.diag.log('paused'); } }
  const say = s => { $('status').textContent = s; };

  // End of a run: coins into the purse, best distance; once per run
  function finish() {
    if (credited) return;
    credited = true;
    const m = E.metres(game), i = game.stage;
    record = m > best(i) && best(i) > 0;
    if (m > best(i)) settings.best[i] = m;
    settings.coins += E.total(game);
    save();
    Tools.diag.log('run over', { reason: game.reason, m, coins: game.coins, bonus: game.bonus, record });
  }
  function over() {
    finish();
    say(game.reason === 'crash' ? t('sayCrash') : game.reason === 'fuel' ? t('sayFuel') : t('overQuit'));
    setPhase('over');
  }

  /* ---------- Panel: garage, pause, result ---------- */
  const UP_ICON = { engine: { icon: 'engine' }, suspension: { icon: 'car-suspension' }, tires: { icon: 'wheel' }, tank: { icon: 'gas-station' } };
  function renderPanel() {
    const panel = $('panel'), show = phase !== 'play';
    panel.hidden = !show;
    $('btnPause').hidden = phase !== 'play';
    $('pedals').hidden = phase !== 'play';
    if (!show) return;
    const inGarage = phase === 'garage';
    $('garage').hidden = !inGarage; $('runCard').hidden = inGarage;
    if (inGarage) return renderGarage();
    const paused = phase === 'paused', m = E.metres(game);
    $('panelTitle').textContent = paused ? t('paused')
      : game.reason === 'crash' ? t('overCrash') : game.reason === 'fuel' ? t('overFuel') : t('overQuit');
    $('runDist').textContent = t('m', { n: fmt(m) });
    $('runRecord').textContent = !paused && record ? t('record')
      : best(game.stage) ? t('bestWas', { m: t('m', { n: fmt(best(game.stage)) }) }) : t('bestNone');
    const lines = [t('coinsLine', { n: fmt(game.coins) }), t('bonusLine', { n: fmt(game.bonus) })];
    if (game.flips) lines.push(t(game.flips === 1 ? 'flipsLine' : 'flipsLineN', { n: fmt(game.flips) }));
    if (!paused) lines.push(t('totalLine', { n: fmt(E.total(game)) }));
    $('runResult').replaceChildren(...lines.map(s => Object.assign(document.createElement('p'), { textContent: s })));
    $('btnMain').innerHTML = (paused ? Tools.icon('player-play') : Tools.icon('restore')) + '<span id="mainLabel"></span>';
    $('mainLabel').textContent = paused ? t('resume') : t('again');
    $('secondLabel').textContent = paused ? t('stop') : t('garage');
  }
  function renderGarage() {
    const i = settings.stage, S = E.STAGES[i], open = isOpen(i);
    $('panelTitle').textContent = t('title');
    $('wallet').textContent = fmt(settings.coins);
    $('stageName').textContent = t('stageOf', { name: stageName(i), n: i + 1, of: N });
    $('btnPrev').disabled = i <= 0;
    $('btnNext').disabled = i >= N - 1;
    $('stageDesc').textContent = t('desc.' + S.id);
    $('stageBest').textContent = open ? (best(i) ? t('bestWas', { m: t('m', { n: fmt(best(i)) }) }) : t('bestNone')) : t('locked');
    $('stageLock').hidden = open;
    $('unlockLabel').textContent = t('unlockFor', { n: fmt(S.cost) });
    $('btnUnlock').disabled = settings.coins < S.cost;
    $('unlockWhy').textContent = settings.coins < S.cost ? t('unlockWhy', { n: fmt(S.cost - settings.coins) }) : '';
    $('btnGo').disabled = !open;
    $('ups').replaceChildren(...E.UPGRADES.map(k => {
      const lvl = settings.up[k], p = E.price(lvl), li = document.createElement('li');
      li.innerHTML = Tools.icon(UP_ICON[k].icon);
      li.firstElementChild.classList.add('big');
      const txt = document.createElement('div');
      txt.append(Object.assign(document.createElement('b'), { textContent: t('up.' + k) }),
        Object.assign(document.createElement('span'), { className: 'lvl', textContent: t('level', { n: lvl, of: E.MAX_UP }) + ' · ' + t('upd.' + k) }));
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.dataset.up = k;
      if (p == null) { b.disabled = true; b.textContent = t('maxed'); }
      else {
        b.innerHTML = Tools.icon('coin');
        b.append(Object.assign(document.createElement('span'), { textContent: t('buyShort', { n: fmt(p) }) }));
        b.setAttribute('aria-label', t('up.' + k) + ': ' + t('buy', { n: fmt(p) }));
        b.title = t('buy', { n: fmt(p) });
        b.disabled = settings.coins < p;
      }
      li.append(txt, b);
      if (p != null && settings.coins < p) li.append(Object.assign(document.createElement('span'), { className: 'why', textContent: t('needMore', { n: fmt(p - settings.coins) }) }));
      return li;
    }));
  }
  function renderHud() {
    $('hudCoinsN').textContent = fmt(E.total(game));
    $('hudDist').textContent = t('m', { n: fmt(E.metres(game)) });
    const f = Math.round(game.fuel * 100), m = $('fuelMeter');
    m.firstElementChild.style.width = f + '%';
    m.setAttribute('aria-valuenow', String(f));
    m.className = 'meter ' + (f > 40 ? 'ok' : f > 20 ? 'warn' : 'err');
  }
  function chooseStage(i) {
    settings.stage = Math.max(0, Math.min(N - 1, i)); save();
    freshGame(); renderPanel(); renderHud();
  }
  $('btnPrev').addEventListener('click', () => chooseStage(settings.stage - 1));
  $('btnNext').addEventListener('click', () => chooseStage(settings.stage + 1));
  $('btnUnlock').addEventListener('click', async () => {
    const i = settings.stage, S = E.STAGES[i];
    if (isOpen(i) || settings.coins < S.cost) return;
    if (!await Tools.confirm(t('unlockQ', { name: stageName(i), n: fmt(S.cost) }), { action: 'ok' })) return;
    settings.coins -= S.cost; settings.unlocked = [...settings.unlocked, i].sort((a, b) => a - b); save();
    Tools.toast(t('unlocked', { name: stageName(i) }));
    Tools.diag.log('stage unlocked', { stage: S.id });
    renderPanel(); $('btnGo').focus();
  });
  $('ups').addEventListener('click', e => {
    const b = e.target.closest('button[data-up]'), k = b && b.dataset.up;
    if (!k) return;
    const p = E.price(settings.up[k]);
    if (p == null || settings.coins < p) return;
    settings.coins -= p; settings.up[k]++; save();
    beep(660, 0.08, 0.1); beep(990, 0.12, 0.1, 0.08);
    Tools.toast(t('bought', { name: t('up.' + k), n: settings.up[k] }));
    Tools.diag.log('upgrade', { k, level: settings.up[k] });
    freshGame(); renderPanel();
    const again = document.querySelector(`#ups button[data-up="${k}"]`);
    if (again && !again.disabled) again.focus(); else $('btnGo').focus();
  });

  /* ---------- Settings ---------- */
  function renderSettings() {
    $('optSound').checked = settings.sound;
    $('optVibrate').checked = settings.vibrate;
    $('optFullscreen').checked = settings.fullscreen;
    $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  }
  $('optSound').addEventListener('change', e => { settings.sound = e.target.checked; save(); unlockAudio(); });
  $('optVibrate').addEventListener('change', e => { settings.vibrate = e.target.checked; save(); });
  $('optFullscreen').addEventListener('change', e => { settings.fullscreen = e.target.checked; save(); });
  $('btnClear').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    if (phase === 'play' || phase === 'paused') { credited = true; setPhase('garage'); }
    Object.assign(settings, { stage: 0, coins: 0, up: Object.fromEntries(E.UPGRADES.map(k => [k, 0])), unlocked: [0], best: {} }); save();
    freshGame(); setPhase('garage'); Tools.toast(t('cleared')); Tools.menu.close();
  });

  /* ---------- Buttons on the cards; full screen only right after a tap (browser rule) ---------- */
  function enterFullscreen() {
    const fs = Tools.fullscreen;
    if (!settings.fullscreen || !fs.supported() || fs.active()) return;
    Promise.resolve(fs.enter(document.documentElement)).catch(() => {});
  }
  Tools.fullscreen.onChange(active => { if (!active && phase === 'play') pause(); });
  const goPlay = () => { unlockAudio(); enterFullscreen(); startRun(); cv.focus({ preventScroll: true }); };
  $('btnGo').addEventListener('click', goPlay);
  $('btnMain').addEventListener('click', () => {
    if (phase === 'paused') { unlockAudio(); enterFullscreen(); setPhase('play'); Tools.diag.log('resumed'); cv.focus({ preventScroll: true }); }
    else goPlay();
  });
  $('btnSecond').addEventListener('click', () => {
    if (phase === 'paused') { E.quit(game); over(); return; }
    freshGame(); setPhase('garage');
  });
  $('btnPause').addEventListener('click', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // Closing the app in the middle of a run: its coins are credited (the run itself is not kept)
  window.addEventListener('pagehide', () => { if (phase === 'play' || phase === 'paused') finish(); });

  /* ---------- Pedals (held down, several fingers at once) and keys ---------- */
  function bindPedal(el, k) {
    const held = new Set();
    const set = () => { pedal[k] = held.size > 0; el.setAttribute('aria-pressed', String(pedal[k])); };
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); unlockAudio();
      held.add(e.pointerId); set();
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    const up = e => { held.delete(e.pointerId); set(); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, up);
    el.addEventListener('contextmenu', e => e.preventDefault());
    // Keyboard and screen readers: Space/Enter on the button is a short press
    el.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); held.add('key'); set(); } });
    el.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { held.delete('key'); set(); } });
    el.addEventListener('blur', () => { held.delete('key'); set(); });
    el.addEventListener('click', e => e.preventDefault());
    return () => { held.clear(); set(); };
  }
  const releasers = [bindPedal($('pedGas'), 'gas'), bindPedal($('pedBrake'), 'brake')];
  const KEYS = { ArrowRight: 'gas', KeyD: 'gas', ArrowUp: 'gas', KeyW: 'gas', ArrowLeft: 'brake', KeyA: 'brake', ArrowDown: 'brake', KeyS: 'brake' };
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || e.target.closest('input, textarea, select, dialog, .menu-panel')) return;
    if (e.code === 'KeyP' || e.key === 'Escape') { e.preventDefault(); pause(); return; }
    if (!KEYS[e.code]) return;
    e.preventDefault(); keys.add(e.code);
  });
  document.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  function releaseInput() { keys.clear(); for (const r of releasers) r(); }
  let input = { gas: false, brake: false }, source = '-';
  function readInput() {
    const kg = [...keys].some(c => KEYS[c] === 'gas'), kb = [...keys].some(c => KEYS[c] === 'brake');
    input = { gas: pedal.gas || kg, brake: pedal.brake || kb };
    source = pedal.gas || pedal.brake ? 'pedal' : kg || kb ? 'keys' : '-';
    return input;
  }

  /* ---------- Loop: fixed physics steps, one drawing per frame ---------- */
  let raf = 0, last = 0, acc = 0;
  function startLoop() { if (!raf) raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    if (phase !== 'play') return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : E.DT;
    last = now; acc += dt;
    const inp = readInput();
    while (acc >= E.DT && phase === 'play') {
      for (const ev of E.step(game, inp.gas, inp.brake)) onEvent(ev);
      acc -= E.DT;
    }
    for (const p of pops) p.t += dt;
    pops = pops.filter(p => p.t < 1.6);
    if (game.fuel < 0.2 && game.phase === 'play' && !lowWarned) { lowWarned = true; say(t('low')); }
    if (game.fuel > 0.3) lowWarned = false;
    engineSound(phase === 'play');
    renderHud(); draw();
    if (phase === 'play') raf = requestAnimationFrame(frame);
  }
  function pop(text) { pops.push({ text, t: 0 }); say(text); }
  function onEvent(ev) {
    switch (ev) {
      case 'coin': beep(1180, 0.06, 0.06); break;
      case 'fuel': beep(520, 0.08, 0.1); beep(780, 0.14, 0.1, 0.07); pop(t('sayCan')); Tools.diag.log('fuel can', { m: E.metres(game) }); break;
      case 'flip': { const b = game.lastBonus; pop(b.n > 1 ? t('flipN', { k: b.n, n: fmt(b.coins) }) : t('flip', { n: fmt(b.coins) })); beep(700, 0.1, 0.1); beep(1050, 0.18, 0.1, 0.1); break; }
      case 'air': pop(t('air', { n: fmt(game.lastBonus.coins) })); beep(600, 0.12, 0.08); break;
      case 'land': buzz(30); break;
      case 'hit': beep(90, 0.08, Math.min(0.15, game.hullHit / 60)); break;
      case 'empty': say(t('sayEmpty')); Tools.diag.log('tank empty', { m: E.metres(game) }); break;
      case 'crash': beep(160, 0.3, 0.16); beep(90, 0.4, 0.14, 0.12); buzz([60, 40, 120]); Tools.diag.log('crash', { m: E.metres(game) }); break;
      case 'over': over(); break;
    }
  }

  /* ---------- Sounds (Web Audio, generated – no files) and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, delay = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at: delay }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }
  // Engine hum: one sawtooth through a low-pass, pitch from the wheel speed, louder with gas
  let eng = null;
  function engineSound(on) {
    const c = settings.sound && Tools.audio.ready() ? Tools.audio.context() : null;
    if (!on || !c || game.phase === 'over') {
      if (eng) { const e = eng; eng = null; e.g.gain.setTargetAtTime(0, e.c.currentTime, 0.05); setTimeout(() => { try { e.o.stop(); } catch { /* stopped */ } }, 300); }
      return;
    }
    if (!eng) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0;
      o.connect(f).connect(g).connect(c.destination); o.start();
      eng = { c, o, g };
    }
    const rpm = Math.min(1, Math.abs(game.wheels[0].spin) * E.WHEEL_R / game.spec.vmax), driving = game.phase === 'play' && game.fuel > 0;
    eng.o.frequency.setTargetAtTime(driving ? 45 + 110 * rpm + (input.gas ? 20 : 0) : 30, c.currentTime, 0.08);
    eng.g.gain.setTargetAtTime(driving ? (input.gas || input.brake ? 0.07 : 0.035) : 0, c.currentTime, 0.1);
  }

  /* ---------- Drawing ----------
     World colours per stage, a lighter day and a night version for the dark mode. Screen: y down; world: y up. */
  const PAL = {
    meadow: [['#8fd3f4', '#dff3ff', '#9fd09a', '#6fb36a', '#7a5230', '#3f9b3a', '#5e3d22', '#fff6b0'],
      ['#0d1b2e', '#253d60', '#1e3a2c', '#24492f', '#3d2a1a', '#2f7d2c', '#2a1c10', '#e8eef7']],
    desert: [['#f3c477', '#fdebc4', '#e6b979', '#d9a25e', '#c98a4b', '#ecc27c', '#a8703a', '#fffbe6'],
      ['#1d1430', '#4a2e4a', '#4a3326', '#5d4030', '#6b4a2e', '#977245', '#4e351f', '#f1e6d0']],
    snow: [['#a9c6dc', '#eef4f9', '#c9d8e4', '#aec3d3', '#6f7f8f', '#f6f9fc', '#55626e', '#ffffff'],
      ['#0b1424', '#22344d', '#2a3a4e', '#34475d', '#2c3744', '#c8d4de', '#1f2730', '#e6eef6']],
    moon: [['#05060c', '#1d2238', '#3a3d48', '#55596a', '#7d808c', '#b0b3bd', '#5c5f6a', '#cfe3ff'],
      ['#030308', '#141829', '#2c2e37', '#40434f', '#5d606b', '#8e919b', '#45474f', '#cfe3ff']],
    quarry: [['#b8c4cf', '#ece7dd', '#a59d92', '#8c8378', '#7a6e62', '#aa9c89', '#5c5248', '#fff6d8']],
  };
  PAL.quarry.push(['#141619', '#2e2f33', '#3b3631', '#4a433c', '#4d453d', '#73685c', '#3a332d', '#e8e2d6']);
  const CAR = { body: '#1f6f8b', trim: '#14485a', light: '#7cc6dd', tyre: '#1c1c1e', rim: '#c9ced6', seat: '#2b2b2b', suit: '#e8632b', helmet: '#f4f4f4', visor: '#263238' };
  let W = 1, H = 1, dpr = 1, cam = null;
  function resize() {
    const r = world.getBoundingClientRect();
    dpr = Math.min(3, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    draw();
  }
  function colors() { const p = PAL[E.STAGES[game.stage].id][Tools.theme.dark() ? 1 : 0]; return { sky0: p[0], sky1: p[1], far: p[2], near: p[3], ground: p[4], top: p[5], deep: p[6], sun: p[7] }; }
  function draw() {
    const g = game, C = colors();
    // Camera: a little ahead of the car, smoothed; zoom out a bit when fast
    const ppm0 = Math.max(18, Math.min(64, Math.min(W / 12, H / 7))), spd = E.speed(g);
    const target = { x: g.x + Math.max(-2, Math.min(5, g.vx * 0.3)), y: g.y + 0.6, z: ppm0 / (1 + spd / 45) };
    if (!cam || phase !== 'play') cam = { ...target };
    else for (const k of ['x', 'y', 'z']) cam[k] += (target[k] - cam[k]) * (k === 'z' ? 0.03 : 0.12);
    const s = cam.z, ox = W * 0.36 - cam.x * s, oy = H * (W < H ? 0.6 : 0.45) + cam.y * s;
    const X = x => ox + x * s, Y = y => oy - y * s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Sky, sun or moon, two layers of hills far away (moving slower)
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, C.sky0); sky.addColorStop(1, C.sky1);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.sun; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18, Math.min(W, H) * 0.07, 0, 2 * Math.PI); ctx.fill(); ctx.globalAlpha = 1;
    if (E.STAGES[g.stage].id === 'moon') {   // stars
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 40; k++) { const px = ((k * 97.3 - cam.x * 2) % W + W) % W, py = (k * 53.7) % (H * 0.6); ctx.fillRect(px, py, 1.5, 1.5); }
    }
    for (const [par, col, amp, base] of [[0.15, C.far, 0.22, 0.55], [0.35, C.near, 0.16, 0.66]]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let px = 0; px <= W + 8; px += 8) {
        // Parallax with the fixed scale ppm0, not the zoom s: with s, zooming in or out shifts the hills by
        // cam.x · Δs · par – hundreds of pixels far along the track, so they raced past when rolling back.
        const wx = (px + cam.x * ppm0 * par) / 90;
        ctx.lineTo(px, H * base - H * amp * (0.5 + 0.5 * E.noise(wx, 31 + par * 100)) + (cam.y * ppm0 * par * 0.3));
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
    // Ground: filled down to the bottom, a band of grass / sand / snow on top
    const x0 = (0 - ox) / s - 1, x1 = (W - ox) / s + 1, st = Math.max(E.SEG, 3 / s);
    const pts = [];
    for (let x = Math.floor(x0 / E.SEG) * E.SEG; x <= x1 + st; x += st) pts.push([X(x), Y(E.height(g.stage, x))]);
    ctx.beginPath(); ctx.moveTo(pts[0][0], H + 10);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    ctx.lineTo(pts[pts.length - 1][0], H + 10); ctx.closePath();
    const gr = ctx.createLinearGradient(0, Y(g.y), 0, Y(g.y) + 8 * s);
    gr.addColorStop(0, C.ground); gr.addColorStop(1, C.deep);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = C.top; ctx.lineWidth = Math.max(3, 0.35 * s); ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py + ctx.lineWidth / 2) : ctx.moveTo(px, py + ctx.lineWidth / 2)); ctx.stroke();
    // Distance posts every 100 m, the best distance as a flag
    ctx.font = `600 ${Math.max(11, Math.round(0.42 * s))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (let m = Math.max(100, Math.ceil(x0 / 100) * 100); m <= x1; m += 100) post(m, t('m', { n: fmt(m) }), '#ffffff', '#33404a');
    const b = best(g.stage);
    if (b > 0 && b >= x0 && b <= x1) post(b, t('m', { n: fmt(b) }), '#ffd34d', '#5a4300', true);
    function post(m, label, fill, ink, flag) {
      const gy = Y(E.height(g.stage, m)), px = X(m), top = gy - 2.2 * s;
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, 0.08 * s);
      ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px, top); ctx.stroke();
      const w = ctx.measureText(label).width + 0.4 * s, h = 0.6 * s;
      ctx.fillStyle = fill; ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      if (flag) { ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px + w, top + h / 2); ctx.lineTo(px, top + h); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.fillRect(px - w / 2, top - h, w, h); ctx.strokeRect(px - w / 2, top - h, w, h); }
      ctx.fillStyle = ink;
      ctx.fillText(label, flag ? px + w / 2 - 0.1 * s : px, flag ? top + h * 0.85 : top - 0.08 * s);
    }
    // Coins and fuel cans
    for (const p of E.pickups(g.stage, x0, x1)) {
      if (g.taken.has(p.id)) continue;
      const px = X(p.x), py = Y(p.y);
      if (p.kind === 'coin') {
        const r = 0.36 * s;
        ctx.fillStyle = '#c99500'; ctx.beginPath(); ctx.arc(px, py, r, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(px, py, r * 0.78, 0, 2 * Math.PI); ctx.fill();
        if (r > 9) {
          ctx.fillStyle = '#7a5a00'; ctx.font = `700 ${Math.round(r * 0.9)}px system-ui, sans-serif`; ctx.textBaseline = 'middle';
          ctx.fillText(String(p.value), px, py + 1); ctx.textBaseline = 'bottom';
        }
      } else fuelCan(px, py, s);
    }
    drawCar(g, X, Y, s);
    // Floating bonus texts above the car
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    pops.forEach((p, k) => {
      const a = Math.max(0, 1 - p.t / 1.6);
      ctx.globalAlpha = a; ctx.font = `800 ${Math.round(Math.max(18, 0.7 * s))}px system-ui, sans-serif`;
      const px = X(g.x), py = Y(g.y + 2.6 + p.t * 1.2) - k * 26;
      ctx.lineWidth = 4; ctx.strokeStyle = '#1c1c1e'; ctx.strokeText(p.text, px, py);
      ctx.fillStyle = '#ffd34d'; ctx.fillText(p.text, px, py);
    });
    ctx.globalAlpha = 1;
  }
  function fuelCan(px, py, s) {
    const w = 0.62 * s, h = 0.78 * s;
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = '#d23c2a'; ctx.strokeStyle = '#6e1a10'; ctx.lineWidth = Math.max(1.5, 0.05 * s);
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.1 * s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6e1a10'; ctx.fillRect(w * 0.12, -h / 2 - 0.12 * s, w * 0.28, 0.14 * s);   // spout
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, 0.07 * s);
    ctx.beginPath(); ctx.moveTo(-w * 0.28, -h * 0.28); ctx.lineTo(w * 0.28, h * 0.28); ctx.moveTo(w * 0.28, -h * 0.28); ctx.lineTo(-w * 0.28, h * 0.28); ctx.stroke();
    ctx.restore();
  }
  function drawCar(g, X, Y, s) {
    // Suspension struts and wheels (world positions from the engine), then the body turned with the car
    const L = (lx, ly) => { const [x, y] = E.toWorld(g, lx, ly); return [X(x), Y(y)]; };
    ctx.lineCap = 'round';
    g.wheels.forEach((w, i) => {
      const [ax, ay] = L(E.ANCHORS[i][0], E.ANCHORS[i][1]);
      ctx.strokeStyle = CAR.trim; ctx.lineWidth = Math.max(3, 0.14 * s);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(X(w.x), Y(w.y)); ctx.stroke();
    });
    for (const w of g.wheels) {
      const cx = X(w.x), cy = Y(w.y), r = E.WHEEL_R * s;
      ctx.fillStyle = CAR.tyre; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = CAR.rim; ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = CAR.tyre; ctx.lineWidth = Math.max(1.5, 0.05 * s);
      for (let k = 0; k < 5; k++) {
        const a = -w.turn + k * 2 * Math.PI / 5;   // screen y is down: turn the other way
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55); ctx.stroke();
      }
      // Tread blocks so the turning shows on the tyre too
      ctx.fillStyle = '#3a3a3e';
      for (let k = 0; k < 8; k++) { const a = -w.turn + k * Math.PI / 4; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85, r * 0.1, 0, 2 * Math.PI); ctx.fill(); }
    }
    ctx.save();
    ctx.translate(X(g.x), Y(g.y)); ctx.rotate(-g.a); ctx.scale(s, -s);   // local metres, y up
    ctx.lineJoin = 'round';
    // Driver: seat, body, arm to the wheel, helmet with visor (drawn first, the door covers the legs)
    ctx.fillStyle = CAR.seat; ctx.beginPath(); ctx.roundRect(-0.62, 0.15, 0.2, 0.62, 0.06); ctx.fill();
    ctx.fillStyle = CAR.suit; ctx.beginPath(); ctx.roundRect(-0.45, 0.2, 0.42, 0.58, 0.14); ctx.fill();
    ctx.strokeStyle = CAR.suit; ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(-0.2, 0.62); ctx.lineTo(0.22, 0.48); ctx.stroke();
    ctx.strokeStyle = CAR.seat; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(0.18, 0.32); ctx.lineTo(0.3, 0.6); ctx.stroke();          // steering column
    ctx.fillStyle = CAR.helmet; ctx.beginPath(); ctx.arc(E.HEAD[0], E.HEAD[1], E.HEAD_R, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = CAR.trim; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = CAR.visor; ctx.beginPath(); ctx.ellipse(E.HEAD[0] + 0.12, E.HEAD[1] + 0.02, 0.12, 0.09, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = CAR.body; ctx.fillRect(E.HEAD[0] - 0.24, E.HEAD[1] + 0.06, 0.2, 0.05);   // stripe
    // Body: low tub with a raised bonnet, bumpers, a roll-over hoop behind the seat
    ctx.fillStyle = CAR.body; ctx.strokeStyle = CAR.trim; ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(-1.45, -0.22); ctx.lineTo(1.5, -0.22); ctx.lineTo(1.5, 0.08); ctx.lineTo(1.25, 0.22); ctx.lineTo(0.45, 0.3);
    ctx.lineTo(0.3, 0.32); ctx.lineTo(-0.05, 0.12); ctx.lineTo(-0.85, 0.12); ctx.lineTo(-1.1, 0.34); ctx.lineTo(-1.42, 0.34); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAR.light; ctx.beginPath(); ctx.moveTo(0.45, 0.3); ctx.lineTo(0.25, 0.62); ctx.lineTo(0.31, 0.63); ctx.lineTo(0.55, 0.3); ctx.closePath(); ctx.fill();   // windscreen
    ctx.fillStyle = CAR.trim;
    ctx.fillRect(1.42, -0.3, 0.16, 0.18); ctx.fillRect(-1.52, -0.3, 0.16, 0.18);   // bumpers
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(1.44, 0.12, 0.06, 0, 2 * Math.PI); ctx.fill();   // headlight
    ctx.strokeStyle = CAR.trim; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(-0.95, 0.14); ctx.lineTo(-0.85, 0.62); ctx.lineTo(-0.6, 0.62); ctx.stroke();   // hoop
    ctx.restore();
  }
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(world); else window.addEventListener('resize', resize);
  Tools.theme.onChange(() => draw());
  Tools.onLang(() => { renderPanel(); renderHud(); draw(); });
  renderSettings(); renderPanel(); renderHud(); resize();

  const r2 = v => Math.round(v * 100) / 100;
  Tools.diag.info(() => ({ phase, game: game.phase, reason: game.reason, stage: E.STAGES[game.stage].id, up: settings.up,
    unlocked: settings.unlocked, coins: settings.coins, run: [game.coins, game.bonus], m: E.metres(game), fuel: r2(game.fuel),
    pos: [r2(game.x), r2(game.y)], angle: r2(game.a), v: r2(E.speed(game)), input: [input.gas, input.brake], source,
    grounded: game.grounded, view: [Math.round(W), Math.round(H)] }));

  /* ---------- WebMCP ---------- */
  const state = () => ({
    phase, stage: E.STAGES[settings.stage].id, coins: settings.coins,
    stages: E.STAGES.map((S, i) => ({ id: S.id, unlocked: isOpen(i), cost: S.cost, best_distance_m: best(i) || null })),
    upgrades: Object.fromEntries(E.UPGRADES.map(k => [k, { level: settings.up[k], max: E.MAX_UP, next_price: E.price(settings.up[k]) }])),
    run: phase === 'garage' ? null : { distance_m: E.metres(game), coins: game.coins, bonus: game.bonus, fuel_percent: Math.round(game.fuel * 100), flips: game.flips, ended: phase === 'over' ? game.reason : null },
  });
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the uphill rally: phase (garage, play, paused, over), the chosen stage, the coins in the purse, every stage (unlocked, cost, best distance in metres), the upgrade levels with the price of the next level, and for a running or finished run its distance, coins, bonus, fuel and how it ended (crash, fuel, quit).',
    execute: state
  });
  Tools.mcp.register({
    name: 'choose_stage', title: 'Choose a stage', label: 'mcp.stage',
    description: 'Chooses an unlocked stage in the garage, as with the arrows there. Not during a run (playing or paused). Returns the game state.',
    inputSchema: { type: 'object', properties: { stage: { type: 'string', enum: E.STAGES.map(S => S.id), description: 'Stage id; must be unlocked (see get_state).' } },
      required: ['stage'], additionalProperties: false },
    execute: ({ stage }) => {
      if (phase === 'play' || phase === 'paused') throw new Error('A run is going on. The user has to finish it first.');
      const i = E.STAGES.findIndex(S => S.id === stage);
      if (i < 0 || !isOpen(i)) throw new Error(`Stage ${stage} is locked; the user can unlock it with coins in the garage.`);
      chooseStage(i); if (phase !== 'garage') setPhase('garage');
      return state();
    }
  });
  Tools.mcp.register({
    name: 'start_run', title: 'Start a run', label: 'mcp.start',
    description: 'Starts a run on the chosen stage, as if the user pressed Drive. Not while a run is going on. The user then drives with the pedals; the agent cannot. Returns the game state.',
    execute: () => {
      if (phase === 'play' || phase === 'paused') throw new Error('A run is going on already.');
      if (!isOpen(settings.stage)) throw new Error('The chosen stage is locked.');
      startRun(); return state();
    }
  });
})();
