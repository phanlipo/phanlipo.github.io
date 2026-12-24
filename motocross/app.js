/* Motocross – page script: choosing a track, the flow of a race, controls, ghost, drawing, sounds, best times, WebMCP.
   Tracks: tracks.js; building them and the physics without DOM: engine.js (window.MotoEngine). See README.md. */
(function () {
  'use strict';
  Tools.i18n({
    de: {
      sec: '{n} s', min: '{m}:{s}', goalBest: 'Bestzeit {t}', goalMedal: '{medal}: {t}', locked: 'Gesperrt', noTime: 'Noch keine Zeit',
      medal0: 'Gold', medal1: 'Silber', medal2: 'Bronze', trackOf: '{n}. {name}', lenLine: '{n} m · {d}',
      medalsLine: 'Gold {a} · Silber {b} · Bronze {c}', profileL: 'Höhenprofil: {name}', unlockHint: 'Erst die vorige Strecke schaffen',
      paused: 'Pause', resume: 'Weiterfahren', toCp: 'Zum Checkpoint', again: 'Nochmal', next: 'Nächste Strecke', finished: 'Im Ziel!',
      record: 'Neue Bestzeit!', first: 'Geschafft!', behind: '{d} hinter deiner Bestzeit', faults: 'Stürze: {n}', flips: 'Saltos: {n} (−{n} s)',
      nextMedal: 'Für {medal}: {t}', allGold: 'Gold – besser geht nur noch gegen dich selbst.', newTrack: 'Neue Strecke frei: {name}',
      popCp: 'Checkpoint', popFlip: 'Salto! −1 s', popCrash: 'Sturz!', sayReady: '{name}. Die Uhr läuft, sobald du Gas gibst.', tapGas: 'Gas geben!',
      sayFinish: 'Im Ziel: {t}', clearQ: 'Alle Bestzeiten, Bestfahrten und freigeschalteten Strecken löschen?', cleared: 'Gelöscht',
      'mcp.track': 'Strecke gewählt', 'mcp.start': 'Rennen gestartet',
      't.meadow': 'Wiesenrunde', 't.whoops': 'Buckelpiste', 't.mud': 'Schlammloch', 't.canyon': 'Canyon', 't.dunes': 'Dünenritt',
      't.mesa': 'Tafelberg', 't.stadium': 'Stadion', 't.supercross': 'Supercross', 't.mountain': 'Bergpass', 't.finale': 'Finale',
      'd.meadow': 'zwei Sprünge zum Eingewöhnen', 'd.whoops': 'viele kurze Buckel', 'd.mud': 'mit Schwung durch den Schlamm', 'd.canyon': 'Gräben und tiefe Landungen',
      'd.dunes': 'hohe, rutschige Dünen', 'd.mesa': 'weite Sprünge und Stufen', 'd.stadium': 'Sprung auf Sprung', 'd.supercross': 'enger Rhythmus',
      'd.mountain': 'lange Anstiege im Schnee', 'd.finale': 'alles auf einmal'
    },
    en: {
      title: 'Motocross', pause: 'Pause', restart: 'Restart', worldL: 'Track', cvLabel: 'Motorbike on the track', tracksL: 'Tracks', tracks: 'Tracks', go: 'Ride',
      back: 'Back', backL: 'Back: shift your weight (hold)', backT: 'Weight back – nose up', fwd: 'Forward', fwdL: 'Forward: shift your weight (hold)', fwdT: 'Weight forward – nose down',
      brake: 'Brake', brakeL: 'Brake (hold; reverses when standing)', brakeT: 'Brake – reverses when standing', gas: 'Gas', gasL: 'Gas (hold)', gasT: 'Gas',
      settingsH: 'Settings', sound: 'Sounds (engine, signals)', vibrate: 'Vibrate', ghostOpt: 'Show the ghost of the best run',
      fsOpt: 'Full screen while riding (no status and navigation bar)', clearAll: 'Delete all best times',
      sec: '{n} s', min: '{m}:{s}', goalBest: 'Best time {t}', goalMedal: '{medal}: {t}', locked: 'Locked', noTime: 'No time yet',
      medal0: 'Gold', medal1: 'Silver', medal2: 'Bronze', trackOf: '{n}. {name}', lenLine: '{n} m · {d}',
      medalsLine: 'Gold {a} · Silver {b} · Bronze {c}', profileL: 'Elevation profile: {name}', unlockHint: 'Finish the previous track first',
      paused: 'Paused', resume: 'Keep riding', toCp: 'To the checkpoint', again: 'Again', next: 'Next track', finished: 'Finished!',
      record: 'New best time!', first: 'You made it!', behind: '{d} behind your best time', faults: 'Crashes: {n}', flips: 'Flips: {n} (−{n} s)',
      nextMedal: 'For {medal}: {t}', allGold: 'Gold – now it is only you against yourself.', newTrack: 'New track unlocked: {name}',
      popCp: 'Checkpoint', popFlip: 'Flip! −1 s', popCrash: 'Crash!', sayReady: '{name}. The clock starts when you press the gas.', tapGas: 'Press the gas!',
      sayFinish: 'Finished: {t}', clearQ: 'Delete all best times, best runs and unlocked tracks?', cleared: 'Deleted',
      'mcp.track': 'track chosen', 'mcp.start': 'race started',
      't.meadow': 'Meadow Loop', 't.whoops': 'Whoops', 't.mud': 'Mud Hole', 't.canyon': 'Canyon', 't.dunes': 'Dune Ride',
      't.mesa': 'Mesa', 't.stadium': 'Stadium', 't.supercross': 'Supercross', 't.mountain': 'Mountain Pass', 't.finale': 'Finale',
      'd.meadow': 'two jumps to get started', 'd.whoops': 'lots of short humps', 'd.mud': 'carry your speed through the mud', 'd.canyon': 'ditches and deep landings',
      'd.dunes': 'high, slippery dunes', 'd.mesa': 'long jumps and steps', 'd.stadium': 'jump after jump', 'd.supercross': 'tight rhythm',
      'd.mountain': 'long climbs in the snow', 'd.finale': 'everything at once'
    }
  });
  const t = Tools.t, $ = Tools.$, E = window.MotoEngine, TRACKS = window.MotoTracks.map(E.buildTrack), N = TRACKS.length;
  const name = i => t('t.' + TRACKS[i].id);
  // 12,34 s – from a minute on 1:02,34. Cut off to hundredths, as the engine compares them for the medals
  function fmtT(s) {
    const c = E.cs(Math.max(0, s)) / 100;
    if (c < 60) return t('sec', { n: Tools.fmt(c, 2) });
    const r = Tools.fmt(c % 60, 2);
    return t('min', { m: Math.floor(c / 60), s: c % 60 < 10 ? '0' + r : r });
  }
  const fmtDiff = d => (d < 0 ? '−' : '+') + t('sec', { n: Tools.fmt(Math.abs(d), 2) });
  const medalDot = m => m < 3 ? `<span class="medal m${m}" aria-hidden="true"></span>` : '';

  /* ---------- Stored ----------
     settings.v1: chosen track and options. best.v1: per track id { time, faults, flips, splits (time at each checkpoint),
     ghost ([x, y, angle] in hundredths, one after the other, every GHOST_DT seconds) }. A track is open when the one before it has a time. */
  const LS = 'motocross.settings.v1', LB = 'motocross.best.v1', GHOST_DT = 0.1;
  const settings = Object.assign({ track: 0, sound: true, vibrate: true, ghost: true, fullscreen: true }, Tools.load(LS, {}));
  const nums = a => Array.isArray(a) && a.every(Number.isFinite);
  let best = {};
  const raw = Tools.load(LB, {});
  for (const tr of TRACKS) {
    const b = raw && raw[tr.id];
    if (b && Number.isFinite(b.time) && b.time > 0) best[tr.id] = { time: b.time, faults: b.faults | 0, flips: b.flips | 0, splits: nums(b.splits) ? b.splits : [], ghost: nums(b.ghost) ? b.ghost : [] };
  }
  const bestOf = i => best[TRACKS[i].id] || null;
  const isOpen = i => i === 0 || !!bestOf(i - 1) || !!bestOf(i);
  settings.track = Math.max(0, Math.min(N - 1, Math.floor(settings.track) || 0));
  if (!isOpen(settings.track)) settings.track = 0;
  const save = () => Tools.save(LS, settings);

  /* ---------- Flow ---------- phase: 'pick' (choosing a track), 'play', 'paused', 'over' (result) */
  const cv = $('cv'), ctx = cv.getContext('2d'), world = $('world');
  let phase = 'pick', game = E.createGame(TRACKS[settings.track]), rec = [], result = null, overT = 0;
  let pops = [], dust = [], thrown = null, cam = null;
  function fresh() { game = E.createGame(TRACKS[settings.track]); rec = []; result = null; overT = 0; pops = []; dust = []; thrown = null; cam = null; }
  const say = s => { $('status').textContent = s; };
  function start() {
    if (!isOpen(settings.track)) return;
    fresh(); setPhase('play');
    Tools.diag.log('race start', { track: TRACKS[settings.track].id });
    say(t('sayReady', { name: name(settings.track) }));
  }
  function setPhase(p) {
    phase = p;
    if (p === 'play') { last = 0; acc = 0; startLoop(); Tools.wakeLock.hold('game'); }
    else { stopLoop(); Tools.wakeLock.release('game'); releaseInput(); engineSound(false); }
    document.body.classList.toggle('playing', p === 'play');
    document.body.classList.toggle('choosing', p === 'pick');
    renderPanel(); renderHud(); draw();
  }
  function pause() { if (phase === 'play' && !result) { setPhase('paused'); Tools.diag.log('paused'); } }
  // At the finish: compare, store the best time with its ghost; the card follows after a moment of rolling out
  function finish() {
    const i = settings.track, old = bestOf(i), time = E.cs(E.total(game)) / 100, record = !old || time < old.time;
    const opens = i + 1 < N && !isOpen(i + 1);
    result = { time, medal: E.medal(game.track, time), record, old: old && old.time, opens };
    if (record) {
      best[TRACKS[i].id] = { time, faults: game.faults, flips: game.flips, splits: game.splits.map(s => E.cs(s) / 100), ghost: rec.slice() };
      Tools.save(LB, best);
    }
    say(t('sayFinish', { t: fmtT(time) }));
    Tools.diag.log('finish', { track: TRACKS[i].id, time, faults: game.faults, flips: game.flips, record });
  }
  function choose(i) { settings.track = i; save(); fresh(); renderPanel(); renderHud(); draw(); }

  /* ---------- Cards ---------- */
  const word = text => Object.assign(document.createElement('span'), { textContent: text });
  function setBtn(id, icon, text) { const b = $(id); b.innerHTML = icon; b.append(word(text)); }
  function renderPanel() {
    $('panel').hidden = phase === 'play'; $('pads').hidden = phase !== 'play';
    $('btnPause').disabled = $('btnRestart').disabled = phase !== 'play';
    if (phase === 'play') return;
    const pick = phase === 'pick';
    $('pick').hidden = !pick; $('runCard').hidden = pick; $('panel').classList.toggle('full', pick);
    if (pick) return renderPick();
    const paused = phase === 'paused', i = settings.track, tr = TRACKS[i];
    $('panelTitle').textContent = paused ? t('paused') : t('finished');
    $('runTime').textContent = fmtT(paused ? E.total(game) : result.time);
    $('runMedal').hidden = paused;
    const facts = [t('faults', { n: game.faults })];
    if (game.flips) facts.push(t('flips', { n: game.flips }));
    if (!paused) {
      const m = result.medal;
      $('runMedal').innerHTML = medalDot(m);
      $('runMedal').append((m < 3 ? t('medal' + m) + ' – ' : '') + (!result.old ? t('first') : result.record ? t('record') : t('behind', { d: t('sec', { n: Tools.fmt(result.time - result.old, 2) }) })));
    }
    $('runInfo').textContent = facts.join(' · ');
    $('runNext').textContent = paused ? '' : result.opens ? t('newTrack', { name: name(i + 1) })
      : result.medal ? t('nextMedal', { medal: t('medal' + (result.medal - 1)), t: fmtT(tr.medals[result.medal - 1]) }) : t('allGold');
    if (paused) setBtn('btnMain', Tools.icon('player-play'), t('resume')); else setBtn('btnMain', Tools.icon('restore'), t('again'));
    $('btnSecond').hidden = !paused && !(i + 1 < N);
    $('btnSecond').disabled = paused && game.phase !== 'ride';
    if (paused) setBtn('btnSecond', Tools.icon('flag'), t('toCp')); else setBtn('btnSecond', Tools.icon('chevron-right'), t('next'));
  }
  function renderPick() {
    const i = settings.track, tr = TRACKS[i], [a, b, c] = tr.medals.map(fmtT);
    $('panelTitle').textContent = t('tracks');
    $('trackName').textContent = t('trackOf', { n: i + 1, name: name(i) });
    $('trackDesc').textContent = t('lenLine', { n: Tools.fmt(tr.finish, 0), d: t('d.' + tr.id) });
    $('trackMedals').textContent = t('medalsLine', { a, b, c });
    $('profile').setAttribute('aria-label', t('profileL', { name: name(i) }));
    const focus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.track;
    $('tracks').replaceChildren(...TRACKS.map((_, k) => {
      const li = document.createElement('li'), btn = document.createElement('button'), s = document.createElement('small'), bt = bestOf(k), open = isOpen(k);
      btn.type = 'button'; btn.dataset.track = k; btn.disabled = !open;
      btn.setAttribute('aria-pressed', String(k === i));
      btn.append(t('trackOf', { n: k + 1, name: name(k) }), s);
      if (!open) { s.textContent = t('locked'); btn.title = t('unlockHint'); }
      else if (!bt) s.textContent = t('noTime');
      else { const m = E.medal(TRACKS[k], bt.time); s.innerHTML = medalDot(m); s.append((m < 3 ? t('medal' + m) + ' · ' : '') + fmtT(bt.time)); }
      li.append(btn);
      return li;
    }));
    if (focus) { const f = document.querySelector(`#tracks [data-track="${focus}"]`); if (f) f.focus({ preventScroll: true }); }
    drawProfile();
  }
  $('tracks').addEventListener('click', e => { const b = e.target.closest('button[data-track]'); if (b) choose(Number(b.dataset.track)); });
  function renderHud() {
    const tr = game.track, b = bestOf(settings.track);
    $('hudTime').textContent = fmtT(E.total(game));
    // The next goal: the best time once there is one, before that the next medal still in reach
    const m = tr.medals.findIndex(x => E.cs(E.total(game)) <= E.cs(x));
    $('hudGoal').textContent = b && !(result && !result.old) ? t('goalBest', { t: fmtT(result && result.old ? result.old : b.time) })
      : m >= 0 ? t('goalMedal', { medal: t('medal' + m), t: fmtT(tr.medals[m]) }) : t('noTime');
    const pct = x => Math.max(0, Math.min(100, x / tr.finish * 100)) + '%';
    $('progMe').style.left = pct(game.x);
    const gh = ghostAt(game.time);
    $('progGhost').hidden = !gh;
    if (gh) $('progGhost').style.left = pct(gh.x);
  }
  function ghostAt(time) {
    const b = settings.ghost && !result && bestOf(settings.track), g = b && b.ghost, n = g ? Math.floor(g.length / 3) : 0;
    if (!n || phase === 'pick') return null;
    const u = Math.min(n - 1, time / GHOST_DT), i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, i + 1), f = Math.abs(g[3 * j] - g[3 * i]) > 500 ? 0 : u - i;   // no gliding back to a checkpoint
    const [x, y, a] = [0, 1, 2].map(k => (g[3 * i + k] * (1 - f) + g[3 * j + k] * f) / 100);
    return { x, y, a };
  }

  /* ---------- Settings ---------- */
  for (const [id, k] of [['optSound', 'sound'], ['optVibrate', 'vibrate'], ['optGhost', 'ghost'], ['optFullscreen', 'fullscreen']]) {
    $(id).checked = settings[k];
    $(id).addEventListener('change', e => { settings[k] = e.target.checked; save(); if (k === 'sound') unlockAudio(); renderHud(); draw(); });
  }
  $('fsRow').hidden = !Tools.fullscreen.supported() || Tools.fullscreen.system();
  $('btnClear').addEventListener('click', async () => {
    if (!await Tools.confirm(t('clearQ'), { action: 'delete' })) return;
    best = {}; Tools.save(LB, best); settings.track = 0; save();
    fresh(); setPhase('pick'); Tools.toast(t('cleared')); Tools.menu.close();
  });

  /* ---------- Buttons; full screen only right after a tap (browser rule) ---------- */
  function enterFullscreen() {
    const fs = Tools.fullscreen;
    if (!settings.fullscreen || !fs.supported() || fs.active()) return;
    Promise.resolve(fs.enter(document.documentElement)).catch(() => {});
  }
  Tools.fullscreen.onChange(active => { if (!active) pause(); });
  const byTap = fn => () => { unlockAudio(); enterFullscreen(); fn(); cv.focus({ preventScroll: true }); };
  const resume = () => { setPhase('play'); Tools.diag.log('resumed'); };
  const toCheckpoint = () => { if (E.respawn(game)) { thrown = null; cam = null; Tools.diag.log('to checkpoint', { cp: game.cp }); } };
  $('btnGo').addEventListener('click', byTap(start));
  $('btnMain').addEventListener('click', byTap(() => { if (phase === 'paused') resume(); else start(); }));
  $('btnSecond').addEventListener('click', byTap(() => {
    if (phase === 'paused') { toCheckpoint(); resume(); } else { settings.track++; save(); start(); }
  }));
  $('btnTracks').addEventListener('click', () => { fresh(); setPhase('pick'); });
  $('btnPause').addEventListener('click', pause);
  $('btnRestart').addEventListener('click', () => { start(); cv.focus({ preventScroll: true }); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- Controls: held down, several fingers at once; keys ---------- */
  const held = { back: false, fwd: false, brake: false, gas: false }, keys = new Set();
  function bindPad(el, k) {
    const ids = new Set();
    const set = () => { held[k] = ids.size > 0; el.setAttribute('aria-pressed', String(held[k])); };
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); unlockAudio(); ids.add(e.pointerId); set();
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, e => { ids.delete(e.pointerId); set(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); ids.add('key'); set(); } });
    el.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { ids.delete('key'); set(); } });
    el.addEventListener('blur', () => { ids.delete('key'); set(); });
    return () => { ids.clear(); set(); };
  }
  const releasers = [bindPad($('padBack'), 'back'), bindPad($('padFwd'), 'fwd'), bindPad($('padBrake'), 'brake'), bindPad($('padGas'), 'gas')];
  const KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'back', KeyA: 'back', ArrowRight: 'fwd', KeyD: 'fwd' };
  document.addEventListener('keydown', e => {
    if (phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, dialog, .menu-panel')) return;
    if (e.code === 'KeyP' || e.key === 'Escape') { e.preventDefault(); pause(); }
    else if (e.code === 'KeyR' && !e.repeat) start();
    else if (e.code === 'KeyC' && !e.repeat) toCheckpoint();
    else if (KEYS[e.code]) { e.preventDefault(); keys.add(e.code); }
  });
  document.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  function releaseInput() { keys.clear(); for (const r of releasers) r(); }
  let input = { gas: false, brake: false, lean: 0 };
  function readInput() {
    const on = k => held[k] || [...keys].some(c => KEYS[c] === k);
    return (input = { gas: on('gas'), brake: on('brake'), lean: (on('fwd') ? 1 : 0) - (on('back') ? 1 : 0) });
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
    while (acc >= E.DT) {
      acc -= E.DT;
      for (const ev of E.step(game, inp)) onEvent(ev);
      if (game.phase !== 'done') while (rec.length / 3 * GHOST_DT <= game.time) rec.push(Math.round(game.x * 100), Math.round(game.y * 100), Math.round(game.a * 100));
    }
    effects(dt);
    if (result && (overT += dt) > 1.3) { setPhase('over'); return; }
    engineSound(true); renderHud(); draw();
    raf = requestAnimationFrame(frame);
  }
  const pop = (text, color = '#ffd34d') => { pops.push({ text, color, t: 0 }); say(text); };
  function onEvent(ev) {
    switch (ev) {
      case 'cp': {
        const b = bestOf(settings.track), s = b && b.splits[game.cp], d = s ? E.cs(game.splits[game.cp]) / 100 - s : null;
        pop(d == null ? t('popCp') : t('popCp') + ' ' + fmtDiff(d), d == null ? '#ffffff' : d <= 0 ? '#8ff0a4' : '#ffb3a8');
        beep(880, 0.1, 0.1); break;
      }
      case 'flip': pop(t('popFlip')); beep(700, 0.1, 0.1); beep(1050, 0.18, 0.1, 0.1); break;
      case 'land': buzz(30); beep(110, 0.08, 0.1); burst(8, 2); break;
      case 'hit': beep(90, 0.08, Math.min(0.15, game.hit / 60)); break;
      case 'crash':
        pop(t('popCrash'), '#ffb3a8'); beep(160, 0.3, 0.16); beep(90, 0.4, 0.14, 0.12); buzz([60, 40, 120]); burst(14, 3);
        thrown = { x: game.x, y: game.y + 0.6, vx: game.vx * 0.8, vy: Math.max(2, game.vy * 0.3 + 3), a: game.a, w: game.w * 0.6 - 4 };
        Tools.diag.log('crash', { x: Math.round(game.x) }); break;
      case 'respawn': thrown = null; break;
      case 'finish': finish(); beep(660, 0.12, 0.12); beep(880, 0.12, 0.12, 0.13); beep(1320, 0.3, 0.12, 0.26); buzz([40, 40, 80]); break;
    }
  }

  /* ---------- Dust and the thrown rider: only for the eye, no part of the physics ---------- */
  function burst(n, v) { for (let k = 0; k < n; k++) spray(game.wheels[k % 2], v); }
  function spray(w, v) {
    if (dust.length > 90) dust.shift();
    dust.push({ x: w.x, y: w.y - E.BIKE.wheelR, vx: (Math.random() - 0.7) * v, vy: Math.random() * v, t: 0, r: 0.08 + Math.random() * 0.14, mud: E.inMud(game.track, w.x) });
  }
  function effects(dt) {
    const w = game.wheels[0];
    if (w.contact && game.phase === 'ride' && (input.gas && Math.abs(game.vx) < 22 || E.inMud(game.track, w.x)) && game.vx > 1) spray(w, 2.6);
    for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 5 * dt; }
    dust = dust.filter(d => d.t < 0.7);
    for (const p of pops) p.t += dt;
    pops = pops.filter(p => p.t < 1.6);
    if (thrown) {
      const r = thrown, floor = E.height(game.track, r.x) + 0.25;
      r.vy -= E.G * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.w * dt;
      if (r.y < floor) { r.y = floor; r.vy = Math.abs(r.vy) * 0.25; r.vx *= 0.7; r.w *= 0.6; }
    }
  }

  /* ---------- Sounds (generated, no files) and vibration ---------- */
  function unlockAudio() { if (settings.sound) Tools.audio.unlock(); }
  function beep(freq, dur, vol, at = 0) { if (settings.sound) Tools.audio.tone({ freq, ms: dur * 1000, type: 'sine', vol, at }); }
  function buzz(p) { if (settings.vibrate) Tools.vibrate(p); }
  // Two-stroke hum: a sawtooth through a low-pass, pitch from the rear wheel; revs up in the air
  let eng = null;
  function engineSound(on) {
    const c = settings.sound && Tools.audio.ready() ? Tools.audio.context() : null;
    if (!on || !c) {
      if (eng) { const e = eng; eng = null; e.g.gain.setTargetAtTime(0, e.c.currentTime, 0.05); setTimeout(() => { try { e.o.stop(); } catch { /* stopped */ } }, 300); }
      return;
    }
    if (!eng) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0;
      o.connect(f).connect(g).connect(c.destination); o.start();
      eng = { c, o, g };
    }
    const rpm = Math.min(1, Math.abs(game.wheels[0].spin) * E.BIKE.wheelR / E.BIKE.vmax), off = game.phase === 'crashed' || game.phase === 'done';
    eng.o.frequency.setTargetAtTime(70 + 170 * rpm + (input.gas && !off ? 35 : 0), c.currentTime, 0.06);
    eng.g.gain.setTargetAtTime(off ? 0.012 : input.gas ? 0.06 : 0.028, c.currentTime, 0.08);
  }

  /* ---------- Drawing ---------- World: metres, y up; screen: y down. Colours per theme, day and night (dark mode) */
  const PAL = {
    forest: [['#8ecdf0', '#e4f4fb', '#a5cfa9', '#79b07c', '#8a5c36', '#a9774a', '#5f3d22', '#3f7f45', '#fff6b0'], ['#0c1a2c', '#25405c', '#1d3829', '#25492f', '#47301d', '#6b4a2e', '#2b1c10', '#1f5128', '#e8eef7']],
    desert: [['#f2b66b', '#fde9c6', '#dfa06a', '#c9804e', '#b8683a', '#d98f58', '#84441f', '#4f8a4a', '#fffbe6'], ['#1b1230', '#53304a', '#47293a', '#5b3530', '#5f3722', '#8a5534', '#3b2113', '#2f5a34', '#f1e6d0']],
    night: [['#1a2548', '#4b5a92', '#2b3765', '#222c52', '#7c5232', '#a06f45', '#50331d', '#f3e9b6', '#fff3c0'], ['#070b1a', '#1c2547', '#141c38', '#10162d', '#543722', '#7a5233', '#331f11', '#c9bf8c', '#efe6bb']],
    snow: [['#a5c5de', '#f2f7fb', '#c6d7e4', '#a9c0d1', '#7d8c9b', '#ffffff', '#59656f', '#3f6b5c', '#ffffff'], ['#0a1322', '#25384f', '#283a4f', '#324761', '#34414f', '#c3d0db', '#1f2730', '#24463b', '#e6eef6']],
  };
  let W = 1, H = 1, dpr = 1;
  function resize() {
    const r = world.getBoundingClientRect();
    dpr = Math.min(3, window.devicePixelRatio || 1); W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cam = null; draw(); if (phase === 'pick') drawProfile();
  }
  const colors = tr => { const p = PAL[tr.theme][Tools.theme.dark() ? 1 : 0]; return { sky0: p[0], sky1: p[1], far: p[2], near: p[3], ground: p[4], top: p[5], deep: p[6], plant: p[7], sun: p[8] }; };
  const frac = x => x - Math.floor(x), hash = i => frac(Math.sin(i * 127.1 + 11.7) * 43758.5453);   // scenery only
  const hills = x => 0.5 + 0.22 * Math.sin(x) + 0.17 * Math.sin(x * 2.3 + 1) + 0.11 * Math.sin(x * 4.9 + 2);
  const TAU = 2 * Math.PI;
  function draw() {
    const g = game, tr = g.track, C = colors(tr), spd = E.speed(g);
    const base = Math.max(16, Math.min(58, Math.min(W / 13, H / 8)));
    const want = { x: g.x + Math.max(-1.5, Math.min(4.5, g.vx * 0.26)), y: g.y, z: base / (1 + spd / 55) };
    if (!cam || phase === 'pick') cam = want; else for (const k of ['x', 'y', 'z']) cam[k] += (want[k] - cam[k]) * (k === 'z' ? 0.03 : 0.14);
    const s = cam.z, ox = W * 0.36 - cam.x * s, oy = H * (H > 420 ? 0.54 : 0.5) + cam.y * s, X = x => ox + x * s, Y = y => oy - y * s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.8);
    sky.addColorStop(0, C.sky0); sky.addColorStop(1, C.sky1); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (tr.theme !== 'night') { ctx.fillStyle = C.sun; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.16, Math.min(W, H) * 0.06, 0, TAU); ctx.fill(); }
    for (const [par, col, amp, b] of [[0.12, C.far, 0.26, 0.6], [0.3, C.near, 0.18, 0.68]]) {
      // Fixed scale (base, not the zoom), otherwise zooming would shift the hills sideways
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let px = 0; px <= W + 8; px += 8) {
        let h = hills((px + cam.x * base * par) / 120 + par * 40);
        if (tr.theme === 'desert') h = Math.round(h * 5) / 5;          // flat-topped mesas
        ctx.lineTo(px, H * b - H * amp * h + cam.y * base * par * 0.25);
      }
      ctx.lineTo(W, H); ctx.fill();
    }
    const x0 = -ox / s - 1, x1 = (W - ox) / s + 1;
    if (tr.theme === 'night') stands(C, cam.x * base * 0.6);
    scenery(tr, C, X, Y, s, x0, x1);
    // Ground with a lighter top layer; mud on top
    const pts = [];
    for (let x = Math.floor(x0 / E.SEG) * E.SEG; x <= x1 + E.SEG; x += E.SEG) pts.push([X(x), Y(E.height(tr, x))]);
    ctx.beginPath(); ctx.moveTo(pts[0][0], H + 10); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(pts[pts.length - 1][0], H + 10);
    const gr = ctx.createLinearGradient(0, Y(g.y), 0, Y(g.y) + 9 * s); gr.addColorStop(0, C.ground); gr.addColorStop(1, C.deep);
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.strokeStyle = C.top; ctx.lineWidth = Math.max(3, 0.26 * s);
    ctx.beginPath(); pts.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](p[0], p[1] + ctx.lineWidth / 2)); ctx.stroke();
    ctx.fillStyle = C.deep; ctx.globalAlpha = 0.55;                    // stones
    for (let i = Math.floor(x0 / 1.7); i <= x1 / 1.7; i++) { const x = (i + hash(i)) * 1.7, d = 0.7 + 2.6 * hash(i + 99); ctx.beginPath(); ctx.ellipse(X(x), Y(E.height(tr, x) - d), (0.07 + 0.12 * hash(i + 7)) * s, 0.07 * s, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const [a, b] of tr.mud) if (b > x0 && a < x1) {
      ctx.fillStyle = '#3b2415'; ctx.beginPath(); ctx.ellipse(X((a + b) / 2), Y(E.height(tr, a)) + 1, (b - a) / 2 * s, 0.34 * s, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#6b4a30'; for (let k = a + 1; k < b - 1; k += 1.8) { ctx.beginPath(); ctx.ellipse(X(k), Y(E.height(tr, a)) + 0.07 * s, 0.45 * s, 0.045 * s, 0, 0, TAU); ctx.fill(); }
    }
    tr.cps.forEach((x, i) => { if (x > x0 - 2 && x < x1 + 2) flag(X(x), Y(E.height(tr, x)), s, i <= g.cp); });
    for (const [x, n] of [[E.BIKE.anchors[1][0] + 0.6, 0], [tr.finish, 1]]) if (x > x0 - 5 && x < x1 + 5) arch(X(x), Y(E.height(tr, x)), s, n);
    const gh = phase === 'pick' ? null : ghostAt(g.time);
    if (gh) { ctx.globalAlpha = 0.38; bike(ghostPose(gh, tr), X, Y, s, true); ctx.globalAlpha = 1; }
    for (const d of dust) { ctx.globalAlpha = 0.6 * (1 - d.t / 0.7); ctx.fillStyle = d.mud ? '#4a2e1b' : C.top; ctx.beginPath(); ctx.arc(X(d.x), Y(d.y), (d.r + d.t * 0.25) * s, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    bike(g, X, Y, s, false);
    if (thrown) { ctx.save(); ctx.translate(X(thrown.x), Y(thrown.y)); ctx.rotate(-thrown.a); ctx.scale(s, -s); ctx.translate(0.05, -0.65); rider(0, false); ctx.restore(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = (str, px, py, size, col) => {
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      const w = ctx.measureText(str).width / 2 + 6; px = Math.max(w, Math.min(W - w, px));
      ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#1c1c1e'; ctx.strokeText(str, px, py); ctx.fillStyle = col; ctx.fillText(str, px, py);
    };
    pops.forEach((p, k) => { ctx.globalAlpha = Math.max(0, Math.min(1, 2 - p.t / 0.8)); text(p.text, X(g.x), Math.max(20 + 28 * pops.length, Y(g.y + 2.4) - p.t * 14) - (pops.length - 1 - k) * 28, 22, p.color); });
    ctx.globalAlpha = 1;
    if (phase === 'play' && g.phase === 'ready') text(t('tapGas'), W / 2, H * 0.18, 26, '#ffffff');
  }
  // Grandstands with a crowd and floodlights, far behind the night tracks
  function stands(C, shift) {
    const top = H * 0.34, u = Math.max(9, H / 50);
    ctx.fillStyle = C.near; ctx.fillRect(0, top, W, H);
    for (let r = 0; r < 7; r++) for (let i = Math.floor(shift / u) - 1; i <= (shift + W) / u + 1; i++) {
      ctx.fillStyle = ['#d9705c', '#e0c25a', '#6f9fd8', '#dfe3ea', '#6cb98a'][Math.floor(hash(i * 7 + r * 131) * 5)];
      ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(i * u - shift + (r % 2) * u / 2, top + (r + 1) * u * 1.05, u * 0.24, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const gap = 340;
    for (let i = Math.floor(shift / gap) - 1; i <= (shift + W) / gap + 1; i++) {
      const px = i * gap + 90 - shift, y = H * 0.07;
      ctx.fillStyle = C.far; ctx.fillRect(px - 3, y, 6, top - y); ctx.fillRect(px - 32, y - 4, 64, 24);
      const glow = ctx.createRadialGradient(px, y + 8, 4, px, y + 8, 95); glow.addColorStop(0, 'rgba(255,243,192,.55)'); glow.addColorStop(1, 'rgba(255,243,192,0)');
      ctx.fillStyle = glow; ctx.fillRect(px - 95, y - 87, 190, 190);
      ctx.fillStyle = C.sun; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(px - 22 + (k % 4) * 14.5, y + 2 + (k > 3 ? 11 : 0), 4, 0, TAU); ctx.fill(); }
    }
  }
  // Trees, cacti or tyre stacks standing behind the track
  function scenery(tr, C, X, Y, s, x0, x1) {
    for (let i = Math.floor(x0 / 7) - 1; i <= x1 / 7 + 1; i++) {
      const r = hash(i + 500), x = (i + 0.7 * hash(i + 300)) * 7; if (r < 0.25) continue;
      ctx.save(); ctx.translate(X(x), Y(E.height(tr, x)) + 0.15 * s); ctx.scale(s, s);
      if (tr.theme === 'desert') {
        const h = 1.4 + r * 1.4; ctx.strokeStyle = C.plant; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 0.42; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h);
        ctx.stroke(); ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(0, -h * 0.4); ctx.lineTo(0.55, -h * 0.4); ctx.lineTo(0.55, -h * 0.72); ctx.moveTo(0, -h * 0.55); ctx.lineTo(-0.5, -h * 0.55); ctx.lineTo(-0.5, -h * 0.82); ctx.stroke();
      } else if (tr.theme === 'night') {
        for (let k = 0; k < 3; k++) { ctx.fillStyle = k % 2 ? '#e9e9ec' : '#c8372d'; ctx.beginPath(); ctx.roundRect(-0.42, -0.3 * (k + 1) - 0.1, 0.84, 0.28, 0.1); ctx.fill(); }
      } else {
        const h = 2.6 + r * 2.4; ctx.fillStyle = '#5b3d26'; ctx.fillRect(-0.12, -h * 0.3, 0.24, h * 0.3);
        for (let k = 0; k < 3; k++) {
          const y = -h * (0.18 + 0.24 * k), w = h * (0.3 - 0.07 * k);
          ctx.fillStyle = C.plant; ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - h * 0.36); ctx.lineTo(w, y); ctx.fill();
          if (tr.theme === 'snow') { ctx.fillStyle = C.top; ctx.beginPath(); ctx.moveTo(-w * 0.45, y - h * 0.2); ctx.lineTo(0, y - h * 0.36); ctx.lineTo(w * 0.45, y - h * 0.2); ctx.fill(); }
        }
      }
      ctx.restore();
    }
  }
  function flag(px, py, s, done) {
    ctx.strokeStyle = '#e9e9ec'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, 0.09 * s); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 2.6 * s); ctx.stroke();
    ctx.fillStyle = done ? '#2f9e4f' : '#e8632b'; ctx.beginPath(); ctx.moveTo(px, py - 2.6 * s); ctx.lineTo(px + 1.15 * s, py - 2.2 * s); ctx.lineTo(px, py - 1.8 * s); ctx.fill();
  }
  // Start (plain) and finish (chequered) arch
  function arch(px, py, s, finish) {
    const w = 1.5 * s, h = 4 * s, q = 0.3 * s;
    ctx.fillStyle = '#c8372d'; ctx.fillRect(px - w, py - h, 0.2 * s, h); ctx.fillRect(px + w - 0.2 * s, py - h, 0.2 * s, h);
    ctx.fillStyle = finish ? '#f4f4f4' : '#c8372d'; ctx.fillRect(px - w, py - h, 2 * w, 3 * q);
    ctx.fillStyle = finish ? '#1c1c1e' : '#f4f4f4';
    if (finish) { for (let r = 0; r < 3; r++) for (let c = r % 2; c < 10; c += 2) ctx.fillRect(px - w + c * q, py - h + r * q, q, q); }
    else ctx.fillRect(px - w + q, py - h + q, 2 * w - 2 * q, q);
  }
  // The ghost has only place and angle: its wheels hang on the ground or stretched out in the air
  function ghostPose(p, tr) {
    const c = { ...p, lean: 0 };
    c.wheels = E.BIKE.anchors.map(([lx, ly]) => {
      const [ax, ay] = E.toWorld(c, lx, ly), dx = Math.sin(c.a), dy = -Math.cos(c.a);
      let len = E.BIKE.rest; while (len > 0.1 && ay + dy * len - E.BIKE.wheelR < E.height(tr, ax + dx * len)) len -= 0.04;
      return { x: ax + dx * len, y: ay + dy * len, turn: -p.x / E.BIKE.wheelR };
    });
    return c;
  }
  const line = (w, col, ...p) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); ctx.stroke(); };
  const poly = (col, ...p) => { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); ctx.closePath(); ctx.fill(); };
  function bike(g, X, Y, s, ghost) {
    const R = E.BIKE.wheelR, body = ghost ? '#8fa3b8' : '#e8571e', dark = '#26282c',
      tyre = Tools.theme.dark() || game.track.theme === 'night' ? '#4b4e56' : '#1c1c1e';   // lighter against a night sky
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const w of g.wheels) {
      const cx = X(w.x), cy = Y(w.y), r = R * s;
      ctx.strokeStyle = tyre; ctx.lineWidth = 0.1 * s; ctx.beginPath(); ctx.arc(cx, cy, r - 0.05 * s, 0, TAU); ctx.stroke();
      ctx.lineWidth = 0.07 * s; ctx.setLineDash([0.06 * s, 0.0885 * s]); ctx.lineDashOffset = w.turn * r; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';   // knobbly tyre
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = Math.max(1, 0.022 * s);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, TAU); ctx.stroke();
      for (let k = 0; k < 8; k++) { const a = -w.turn + k * TAU / 8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72); ctx.stroke(); }
      ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(cx, cy, 0.07 * s, 0, TAU); ctx.fill();
    }
    // Fork and swingarm from the frame to the hubs
    const seg = (w, lx, ly, col, lw) => { const [px, py] = E.toWorld(g, lx, ly); ctx.strokeStyle = col; ctx.lineWidth = lw * s; ctx.beginPath(); ctx.moveTo(X(px), Y(py)); ctx.lineTo(X(w.x), Y(w.y)); ctx.stroke(); };
    seg(g.wheels[0], -0.12, -0.18, '#8a9099', 0.09); seg(g.wheels[0], -0.4, 0.2, '#e0b23c', 0.05);
    seg(g.wheels[1], 0.5, 0.42, '#d8a93a', 0.075);
    ctx.save(); ctx.translate(X(g.x), Y(g.y)); ctx.rotate(-g.a); ctx.scale(s, -s);
    line(0.07, dark, 0.48, 0.38, 0.3, -0.2, -0.15, -0.24, -0.15, 0.2, 0.48, 0.38);
    ctx.fillStyle = '#5a6069'; ctx.beginPath(); ctx.roundRect(-0.14, -0.24, 0.42, 0.34, 0.07); ctx.fill();
    ctx.fillStyle = '#8a9099'; ctx.beginPath(); ctx.arc(0.04, -0.1, 0.1, 0, TAU); ctx.fill();
    line(0.07, '#a7adb5', 0.22, -0.02, 0.3, -0.24, -0.2, -0.16, -0.45, 0.1, -0.82, 0.2);                         // exhaust
    poly(body, -1.02, 0.34, -0.55, 0.32, -0.1, 0.3, 0.12, 0.36, 0.42, 0.4, 0.5, 0.26, 0.24, 0.02, -0.1, 0.14, -0.5, 0.18);   // tail, tank, shroud
    poly('#f4f4f4', -0.62, 0.3, -0.3, 0.3, -0.36, 0.1, -0.56, 0.16);                                             // number plate
    poly(dark, -0.75, 0.36, 0.1, 0.42, 0.12, 0.35, -0.7, 0.29);                                                  // seat
    poly(body, 0.46, 0.2, 1.12, 0.1, 0.72, 0.28);                                                                // front fender
    poly('#f4f4f4', 0.52, 0.34, 0.6, 0.6, 0.68, 0.56, 0.62, 0.3);                                                // front plate
    line(0.05, '#c9ced6', 0.48, 0.42, 0.44, 0.66, 0.36, 0.68);
    if (ghost || !thrown) rider(g.lean, ghost);
    ctx.restore();
  }
  // Rider standing on the pegs, in the bike's coordinates; lean −1 back … 1 forward moves hips and shoulders. The helmet
  // stays close to BIKE.head, which is what counts for a crash.
  function rider(lean, ghost) {
    const suit = ghost ? '#6f8296' : '#1f4e9c', trim = ghost ? '#dfe6ee' : '#ffd34d';
    const hx = -0.3 + lean * 0.16, hy = 0.6 - Math.abs(lean) * 0.03, sx = 0.02 + lean * 0.13, sy = 0.92 - Math.max(0, lean) * 0.03, px = 0.02 + lean * 0.1;
    line(0.15, suit, hx, hy, 0.14, 0.36, -0.02, 0.02); line(0.13, '#26282c', 0.05, 0.14, -0.02, -0.12, 0.1, -0.13);   // leg, boot
    line(0.23, suit, hx, hy, sx - 0.03, sy - 0.08); line(0.06, trim, hx + 0.03, hy + 0.06, sx - 0.04, sy - 0.08);
    line(0.1, suit, sx, sy - 0.05, sx + 0.24, sy - 0.24, 0.38, 0.69); line(0.1, trim, 0.36, 0.69, 0.4, 0.68);
    ctx.save(); ctx.translate(px + 0.04, 1.1);
    ctx.fillStyle = ghost ? '#dfe6ee' : '#f4f4f4'; ctx.beginPath(); ctx.arc(0, 0, 0.19, 0, TAU); ctx.fill();
    poly(ghost ? '#dfe6ee' : '#f4f4f4', 0.05, -0.18, 0.28, -0.1, 0.24, 0.0, 0.05, 0.02); poly(ghost ? '#8fa3b8' : '#e8571e', -0.08, 0.2, 0.36, 0.17, 0.12, 0.08);   // chin, peak
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.ellipse(0.13, 0.02, 0.08, 0.06, 0, 0, TAU); ctx.fill();
    line(0.045, ghost ? '#8fa3b8' : '#e8571e', -0.17, 0.03, 0.04, 0.03); ctx.restore();
  }
  // The whole chosen track as an elevation profile, heights exaggerated, with its checkpoints
  function drawProfile() {
    const el = $('profile'), r = el.getBoundingClientRect(), tr = TRACKS[settings.track];
    if (!r.width || !r.height) return;
    const d = Math.min(3, window.devicePixelRatio || 1), c = el.getContext('2d'), css = getComputedStyle(document.documentElement), accent = css.getPropertyValue('--accent').trim();
    el.width = Math.round(r.width * d); el.height = Math.round(r.height * d); c.setTransform(d, 0, 0, d, 0, 0);
    const lo = Math.min(...tr.h), hi = Math.max(...tr.h), sx = r.width / tr.finish, sy = Math.min(4 * sx, (r.height - 22) / (hi - lo)), Y = x => r.height - 6 - (E.height(tr, x) - lo) * sy;
    c.beginPath(); c.moveTo(0, r.height); for (let px = 0; px <= r.width; px++) c.lineTo(px, Y(px / sx)); c.lineTo(r.width, r.height);
    c.globalAlpha = 0.22; c.fillStyle = accent; c.fill(); c.globalAlpha = 1;
    c.beginPath(); for (let px = 0; px <= r.width; px++) c.lineTo(px, Y(px / sx)); c.strokeStyle = accent; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = accent; for (const x of tr.cps) { const px = x * sx, y = Y(x); c.fillRect(px, y - 15, 1.5, 15); c.beginPath(); c.moveTo(px, y - 15); c.lineTo(px + 9, y - 11.5); c.lineTo(px, y - 8); c.fill(); }
    c.lineWidth = 5; c.strokeStyle = '#7a4a28'; for (const [a, b] of tr.mud) { c.beginPath(); c.moveTo(a * sx, Y(a) + 2); c.lineTo(b * sx, Y(b) + 2); c.stroke(); }
  }
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(world); else window.addEventListener('resize', resize);
  const refresh = () => { renderPanel(); renderHud(); draw(); };
  Tools.theme.onChange(refresh); Tools.onLang(refresh);
  renderPanel(); renderHud(); resize();

  const r2 = v => Math.round(v * 100) / 100;
  Tools.diag.info(() => ({ phase, game: game.phase, track: game.track.id, pos: [r2(game.x), r2(game.y)], angle: r2(game.a), v: r2(E.speed(game)), time: r2(game.time),
    cp: game.cp, faults: game.faults, flips: game.flips, input: [input.gas, input.brake, input.lean], grounded: game.grounded, finished: Object.keys(best).length,
    ghost: !!ghostAt(0), view: [Math.round(W), Math.round(H)] }));

  /* ---------- WebMCP ---------- */
  const MEDAL = ['gold', 'silver', 'bronze', null];
  const state = () => ({
    phase: phase === 'pick' ? 'choosing' : phase === 'over' || result ? 'finished' : phase === 'paused' ? 'paused' : game.phase === 'ready' ? 'ready' : 'riding',
    track: TRACKS[settings.track].id,
    tracks: TRACKS.map((tr, i) => ({ id: tr.id, length_m: Math.round(tr.finish), unlocked: isOpen(i), best_time_s: bestOf(i) ? bestOf(i).time : null,
      medal: bestOf(i) ? MEDAL[E.medal(tr, bestOf(i).time)] : null, medal_times_s: { gold: tr.medals[0], silver: tr.medals[1], bronze: tr.medals[2] } })),
    race: phase === 'pick' ? null : { time_s: E.cs(E.total(game)) / 100, distance_m: Math.max(0, Math.round(Math.min(game.x, game.track.finish))), checkpoints: game.cp + 1, crashes: game.faults, flips: game.flips },
  });
  const busy = () => phase === 'play' || phase === 'paused';
  Tools.mcp.register({
    name: 'get_state', title: 'Read game state', readOnly: true,
    description: 'Reads the motocross game: phase (choosing, ready, riding, paused, finished), the chosen track, every track with its length, whether it is unlocked, best time, medal and medal times in seconds, and for a race its time (flips already subtracted), distance, checkpoints passed, crashes and flips.',
    execute: state
  });
  Tools.mcp.register({
    name: 'choose_track', title: 'Choose a track', label: 'mcp.track',
    description: 'Chooses an unlocked track in the list, as if the user tapped it. Not during a race (riding or paused). Returns the game state.',
    inputSchema: { type: 'object', properties: { track: { type: 'string', enum: TRACKS.map(tr => tr.id), description: 'Track id; must be unlocked (see get_state).' } }, required: ['track'], additionalProperties: false },
    execute: ({ track }) => {
      if (busy()) throw new Error('A race is going on. The user has to finish it first.');
      const i = TRACKS.findIndex(tr => tr.id === track);
      if (i < 0 || !isOpen(i)) throw new Error(`Track ${track} is locked; the user has to finish the track before it.`);
      choose(i); if (phase !== 'pick') setPhase('pick');
      return state();
    }
  });
  Tools.mcp.register({
    name: 'start_race', title: 'Start a race', label: 'mcp.start',
    description: 'Puts the bike at the start of the chosen track, as if the user pressed Ride. Not while a race is going on. The clock starts when the user presses the gas; only the user can ride. Returns the game state.',
    execute: () => {
      if (busy()) throw new Error('A race is going on already.');
      start(); return state();
    }
  });
})();
