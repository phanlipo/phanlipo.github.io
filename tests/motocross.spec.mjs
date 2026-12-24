// Motocross: the tracks (heights joined without steps, flat checkpoints, medals in order); the physics against values
// computed here (springs carry the weight, engine limit, braking, leaning, crash and checkpoint, flips, mud, medals);
// the bot finishes every track without a fault within the gold time. In the page: the bot rides a whole race (medal, best
// time, ghost, next track unlocked, survives a reload), the pads and keys, pause, checkpoint, restart, deleting, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const ctx = {};
for (const f of ['engine.js', 'tracks.js']) vm.runInNewContext(readFileSync(`motocross/${f}`, 'utf8'), { self: ctx, Math });
const E = ctx.MotoEngine, { DT, G, BIKE } = E, TRACKS = ctx.MotoTracks.map(E.buildTrack);
const FLAT = E.buildTrack({ id: 'flat', mu: 1, medals: [10, 20, 30], parts: 'f 100|c|f 200' });
const NONE = { gas: false, brake: false, lean: 0 }, GAS = { ...NONE, gas: true };
const run = (g, secs, inp = NONE) => { const ev = []; for (let k = 0; k < Math.round(secs / DT); k++) ev.push(...E.step(g, inp)); return ev; };
const started = () => { const g = E.createGame(FLAT); E.step(g, GAS); return g; };

test.describe('engine', () => {
  test('building a track: pieces laid end to end, checkpoints, mud, finish', () => {
    const tr = E.buildTrack({ id: 'x', mu: 1, medals: [1, 2, 3], parts: 'f 10|s 10 2|c|m 4|k 5 1|l 5 3|w 2 4 1' });
    expect(tr.finish).toBe(42);                                   // 10 + 10 + 4 + 5 + 5 + 2 · 4
    expect(tr.cps).toEqual([20]);
    expect(tr.mud).toEqual([[20, 24]]);
    for (const [x, y] of [[-5, 0], [5, 0], [15, 1], [20, 2], [24, 2], [29, 3], [34, 0], [36, 1], [38, 0], [40, 1], [42, 0], [60, 0]]) expect(E.height(tr, x), `x ${x}`).toBeCloseTo(y, 9);
    expect(E.inMud(tr, 21)).toBe(true); expect(E.inMud(tr, 24)).toBe(false);
    expect(E.height(tr, -E.BACK - 1)).toBeCloseTo(2, 9);          // wall behind the start
    expect(() => E.buildTrack({ parts: 'z 3' })).toThrow('Unknown track piece');
  });

  test('every track: climbs that can be ridden, no steps, checkpoints on flat ground, medals in order, unique ids', () => {
    expect(new Set(TRACKS.map(tr => tr.id)).size).toBe(TRACKS.length);
    for (const tr of TRACKS) {
      // Climbs at most 0.85 steep (nobody gets stuck in a ditch); drops may be steeper, but are no vertical steps
      for (let i = 1; i < tr.h.length; i++) {
        const steep = (tr.h[i] - tr.h[i - 1]) / E.SEG;
        expect(steep, `${tr.id} sample ${i}`).toBeLessThan(0.85); expect(steep, `${tr.id} sample ${i}`).toBeGreaterThan(-2.55);
      }
      expect(tr.cps.length, tr.id).toBeGreaterThan(0);
      for (const x of tr.cps) for (const d of [-1.5, 1.5]) expect(E.height(tr, x + d), `${tr.id} checkpoint ${x}`).toBeCloseTo(E.height(tr, x), 9);
      expect(tr.medals[0]).toBeLessThan(tr.medals[1]); expect(tr.medals[1]).toBeLessThan(tr.medals[2]);
    }
  });

  test('ready: the clock waits for the gas; at rest the springs carry the weight', () => {
    const g = E.createGame(FLAT), y0 = g.y;
    expect(run(g, 1)).toEqual([]);
    expect(g).toMatchObject({ phase: 'ready', time: 0 });
    // Compression m·g / 2k per wheel
    expect(y0).toBeCloseTo(BIKE.wheelR + BIKE.rest - BIKE.mass * G / (2 * BIKE.k) - BIKE.anchors[0][1], 9);
    expect(E.step(g, GAS)).toEqual(['start']);
    run(g, 2);
    expect(g.time).toBeCloseTo(2 + DT, 6);
    expect(Math.abs(g.y - y0)).toBeLessThan(0.01);
    expect(Math.abs(g.a)).toBeLessThan(0.02);
  });

  test('gas accelerates up to the engine limit, the brake stops and then reverses slowly', () => {
    const g = started();
    let vmax = 0;
    for (let k = 0; k < 9 / DT; k++) { E.step(g, { ...GAS, lean: g.a > 0.1 ? 1 : 0 }); vmax = Math.max(vmax, g.vx); }
    expect(g.faults).toBe(0);
    expect(vmax).toBeGreaterThan(14); expect(vmax).toBeLessThanOrEqual(BIKE.vmax);
    const x = g.x, v = g.vx;
    let secs = 0;
    while (g.vx > 0.2 && secs < 6) { E.step(g, { ...NONE, brake: true, lean: g.a < -0.05 ? -1 : 0 }); secs += DT; }
    expect(g.faults).toBe(0);
    expect(secs).toBeLessThan(5);
    expect(g.x - x).toBeGreaterThan(v * v / (2 * G) * 0.9);        // grip 1: never shorter than v² / 2g
    run(g, 3, { ...NONE, brake: true });
    expect(g.vx).toBeLessThan(-1); expect(g.vx).toBeGreaterThan(-BIKE.vrev - 0.2);
  });

  test('leaning: back lifts the nose, forward lowers it, in the air at most spinMax; letting go calms the turn', () => {
    for (const [lean, sign] of [[-1, 1], [1, -1]]) {
      const g = started(); g.y += 30;
      run(g, 1, { ...NONE, lean });
      expect(Math.sign(g.a)).toBe(sign);
      expect(Math.abs(g.w)).toBeCloseTo(BIKE.spinMax, 3);
      run(g, 0.5);
      expect(Math.abs(g.w)).toBeCloseTo(BIKE.spinMax * Math.exp(-0.5 * BIKE.calm), 1);
    }
    // Without leaning gas in the air lifts the nose slowly, the brake lowers it
    for (const [inp, w] of [[GAS, BIKE.gasSpin], [{ ...NONE, brake: true }, -BIKE.gasSpin], [NONE, 0]]) {
      const g = started(); g.y += 30; run(g, 2, inp);
      expect(g.w).toBeCloseTo(w, 2);
    }
  });

  test('crash: the helmet on the ground, back at the last checkpoint after a moment, the clock keeps running', () => {
    const g = started();
    Object.assign(g, { cp: 0, x: 130, y: 1.1, a: Math.PI });
    expect(E.step(g, NONE)).toContain('crash');
    expect(g).toMatchObject({ phase: 'crashed', faults: 1 });
    const before = g.time;
    expect(run(g, E.RESPAWN + 0.02, GAS)).toContain('respawn');
    expect(g).toMatchObject({ phase: 'ride', faults: 1 });
    expect(g.x).toBeCloseTo(100, 0);
    expect(g.time - before).toBeGreaterThan(E.RESPAWN);
    // By hand: also a fault; not possible before the start
    g.x = 120; expect(E.respawn(g)).toBe(true); expect(g).toMatchObject({ x: 100, faults: 2, vx: 0 });
    expect(E.respawn(E.createGame(FLAT))).toBe(false);
  });

  test('a flip landed on the wheels takes a second off; half a turn does not count', () => {
    for (const [turn, n] of [[2 * Math.PI, 1], [-2 * Math.PI, 1], [4 * Math.PI, 2], [Math.PI, 0]]) {
      const g = started(); run(g, 1);
      g.airT = 1; g.airRot = turn; g.grounded = false;
      const ev = E.step(g, NONE);
      expect(ev.includes('flip')).toBe(n > 0);
      expect(g.flips).toBe(n);
      expect(E.total(g)).toBeCloseTo(Math.max(0, g.time - n), 9);
    }
  });

  test('mud slows down', () => {
    const roll = parts => { const g = E.createGame(E.buildTrack({ id: 'm', mu: 1, medals: [1, 2, 3], parts })); E.step(g, GAS); g.vx = 10; for (const w of g.wheels) w.spin = -10 / BIKE.wheelR; run(g, 1.5); return g.vx; };
    expect(roll('m 100')).toBeLessThan(roll('f 100') - 3);
  });

  test('checkpoints and finish count once; medals by hundredths, cut off', () => {
    const g = started(), ev = [];
    while (g.phase !== 'done' && g.time < 60) ev.push(...E.step(g, E.bot(g, [30])));
    expect(ev.filter(e => e === 'cp')).toHaveLength(1);
    expect(ev.filter(e => e === 'finish')).toHaveLength(1);
    expect(g.splits).toHaveLength(1);
    const end = g.time; run(g, 1); expect(g.time).toBe(end);
    expect([10, 10.009, 10.01, 20, 20.01, 30, 30.01].map(s => E.medal(FLAT, s))).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  test('holding nothing but the gas crashes on most tracks', () => {
    const clean = TRACKS.filter(tr => { const g = E.createGame(tr); while (g.phase !== 'done' && !g.faults && g.time < 60) E.step(g, GAS); return !g.faults; });
    expect(clean.length).toBeLessThanOrEqual(2);
  });

  for (const tr of TRACKS) test(`the bot reaches gold on ${tr.id} without a fault or flip; no wheel sinks through`, () => {
    let gold = false;
    for (const cap of [30, 22, 18, 15, 12, 10]) {
      if (gold) break;
      const g = E.createGame(tr);
      let gap = Infinity;
      while (g.phase !== 'done' && g.time < 60 && !g.faults) {
        const inp = E.bot(g, [cap]);
        for (let k = 0; k < 4; k++) { E.step(g, inp); for (const w of g.wheels) gap = Math.min(gap, w.y - E.height(tr, w.x)); }
      }
      expect(gap).toBeGreaterThan(0);
      if (g.phase === 'done' && !g.faults && !g.flips && E.medal(tr, g.time) === 0) gold = true;
    }
    expect(gold).toBe(true);
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
  });
  const LS = 'motocross.settings.v1', LB = 'motocross.best.v1';
  const seed = (page, best = {}, s = {}) => page.addInitScript(([best, s, LS, LB]) => {
    if (localStorage.getItem(LS)) return;
    localStorage.setItem(LS, JSON.stringify({ sound: false, fullscreen: false, ...s })); localStorage.setItem(LB, JSON.stringify(best));
  }, [best, s, LS, LB]);
  const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
  const diag = page => page.evaluate(async () => {
    const txt = await Tools.diag.text(), get = k => (txt.match(new RegExp(`^${k}: (.*)$`, 'm')) || [])[1];
    return { phase: get('phase'), game: get('game'), pos: get('pos'), v: Number(get('v')), input: get('input'), cp: get('cp'), faults: get('faults'), ghost: get('ghost') };
  });
  const letBotRide = page => page.evaluate(() => { const step = window.MotoEngine.step; window.MotoEngine.step = g => step(g, window.MotoEngine.bot(g, [30])); });
  const press = (page, sel, type) => page.dispatchEvent(sel, type, { pointerId: 5, pointerType: 'touch', button: 0, bubbles: true });
  const time = s => ({ time: s, faults: 0, flips: 0, splits: [], ghost: [] });

  test('a whole race: medal, best time and ghost stored, the next track opens; it survives a reload', async ({ page }) => {
    await seed(page);
    await page.goto('/motocross/');
    await expect(page.locator('#tracks button')).toHaveCount(10);
    await expect(page.locator('#tracks button:disabled')).toHaveCount(9);
    await expect(page.locator('#tracks button').nth(1)).toHaveText('2. BuckelpisteGesperrt');
    await letBotRide(page);
    await page.click('#btnGo');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#hudGoal')).toHaveText('Gold: 13,20 s');
    await page.clock.runFor(16000);
    await expect(page.locator('#panelTitle')).toHaveText('Im Ziel!');
    await expect(page.locator('#runMedal')).toHaveText('Gold – Geschafft!');
    await expect(page.locator('#runNext')).toHaveText('Neue Strecke frei: Buckelpiste');
    const b = (await stored(page, LB)).meadow;
    expect(b).toMatchObject({ faults: 0, flips: 0 });
    expect(b.time).toBeLessThanOrEqual(13.2);
    expect(b.splits).toHaveLength(1);
    expect(b.ghost.length / 3).toBe(Math.floor(b.time * 10 + 1e-6) + 1);         // a place every 0.1 s, the start included
    await expect(page.locator('#runTime')).toHaveText(`${b.time.toFixed(2).replace('.', ',')} s`);
    await page.reload();
    await expect(page.locator('#tracks button:disabled')).toHaveCount(8);
    await expect(page.locator('#tracks button').first()).toContainText('Gold · ');
    // The second time against the ghost
    await page.click('#btnGo');
    await expect(page.locator('#hudGoal')).toContainText('Bestzeit');
    expect((await diag(page)).ghost).toBe('true');
    await expect(page.locator('#progGhost')).toHaveCount(1);
  });

  test('a slower race keeps the best time; the next track starts from the card', async ({ page }) => {
    await seed(page, { meadow: { ...time(5), splits: [1] } });
    await page.goto('/motocross/');
    await letBotRide(page);
    await page.click('#btnGo');
    await page.clock.runFor(16000);
    await expect(page.locator('#runMedal')).toContainText('hinter deiner Bestzeit');
    expect((await stored(page, LB)).meadow.time).toBe(5);
    await page.click('#btnSecond');
    await expect(page.locator('#panel')).toBeHidden();
    expect((await stored(page, LS)).track).toBe(1);
  });

  test('pads: gas and weight at the same time; pause stops the time; checkpoint and restart', async ({ page }) => {
    await seed(page);
    await page.goto('/motocross/');
    await page.click('#btnGo');
    await page.clock.runFor(1000);
    await expect(page.locator('#hudTime')).toHaveText('0,00 s');
    await press(page, '#padGas', 'pointerdown');
    await page.dispatchEvent('#padFwd', 'pointerdown', { pointerId: 6, pointerType: 'touch', button: 0, bubbles: true });
    await expect(page.locator('#padGas')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(1500);
    let d = await diag(page);
    expect(d).toMatchObject({ phase: 'play', game: 'ride', input: '[true,false,1]' });
    expect(d.v).toBeGreaterThan(3);
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    d = await diag(page);
    await page.clock.runFor(2000);
    expect((await diag(page)).pos).toBe(d.pos);
    await page.click('#btnSecond');                                        // to the checkpoint: here the start
    await page.clock.runFor(100);
    d = await diag(page);
    expect(d).toMatchObject({ phase: 'play', faults: '1', input: '[false,false,0]' });
    expect(d.v).toBeLessThan(0.2);
    await page.click('#btnRestart');
    await page.clock.runFor(200);
    expect(await diag(page)).toMatchObject({ game: 'ready', faults: '0' });
    await expect(page.locator('#hudTime')).toHaveText('0,00 s');
  });

  test('keys: gas, weight, checkpoint, restart, pause', async ({ page }) => {
    await seed(page);
    await page.goto('/motocross/');
    await page.click('#btnGo');
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('KeyD');
    await page.clock.runFor(800);
    expect(await diag(page)).toMatchObject({ game: 'ride', input: '[true,false,1]' });
    await page.keyboard.up('KeyD');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('KeyC');
    expect((await diag(page)).faults).toBe('1');
    await page.keyboard.press('KeyR');
    expect(await diag(page)).toMatchObject({ game: 'ready', faults: '0' });
    await page.keyboard.press('KeyP');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#btnSecond')).toBeDisabled();               // nothing to go back to before the start
  });

  test('damaged data is ignored; deleting all best times asks first', async ({ page }) => {
    await seed(page, { meadow: time(14), whoops: time(75.5), mud: { time: 'x' } }, { track: 2 });
    await page.goto('/motocross/');
    await expect(page.locator('#trackName')).toHaveText('3. Schlammloch');
    await expect(page.locator('#tracks button').nth(0)).toContainText('Silber · 14,00 s');
    await expect(page.locator('#tracks button').nth(1)).toHaveText('2. Buckelpiste1:15,50');
    await expect(page.locator('#tracks button').nth(2)).toContainText('Noch keine Zeit');
    await onDialog(page, d => d.dismiss(), { once: true });
    await openMenuAt(page, '#btnClear');
    await page.click('#btnClear');
    expect((await stored(page, LB)).meadow.time).toBe(14);
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnClear');
    await expect(page.locator('#toast')).toHaveText('Gelöscht');
    await expect(page.locator('#tracks button:disabled')).toHaveCount(9);
    expect(await stored(page, LB)).toEqual({});
  });

  test('English', async ({ page }) => {
    await seed(page, { meadow: time(16) });
    await page.goto('/motocross/');
    await switchLang(page, 'en');
    await expect(page.locator('#trackName')).toHaveText('1. Meadow Loop');
    await expect(page.locator('#trackMedals')).toHaveText('Gold 13.20 s · Silver 16.50 s · Bronze 24.00 s');
    await expect(page.locator('#tracks button').first()).toContainText('Silver · 16.00 s');
    await expect(page.locator('#btnGo')).toHaveText('Ride');
    await expect(page.locator('#padFwd')).toHaveText('Forward');
  });
});
