// Springreiten: the engine against values worked out here (jump arc, best take-off, speed per clear jump, points per
// run), the course (same for a seed, sorted, inside the track, kinds unlocked in order, every side step reachable
// between two jumps), a player who steers and jumps on time clears 80 fences at every tempo; knock-downs (no jump,
// too early), riding past, water, three faults end the round. In the page: start card, steering with keys and
// buttons, jumping by key, button and tap, a clear jump scores, faults cost hearts, round over with best score that
// survives a reload, the fences drawn where the game has them (also in the next round), pause, tempo choice, deleting
// best scores, English. The page tests stop the page's clock and fix its random numbers: the same courses every run.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('horse-jump/engine.js', 'utf8'), { self: c, Math }); return c.HorseEngine; })();
const LS = 'horse-jump.settings.v1';

// A player who steers to the middle of the next fence and takes off `early` seconds before the best point
function ride(g, { early = 0, jump = true, steerTo = f => f.x, until = () => false, maxTime = 400 } = {}) {
  const events = [];
  while (!g.over && g.time < maxTime && !until(g, events)) {
    const f = E.nextFence(g);
    let steer = 0, press = false;
    if (f) {
      steer = Math.max(-1, Math.min(1, (steerTo(f) - g.x) * 3));
      if (jump && !g.air && g.z >= E.takeoffZ(g, f) - early * g.v) press = true;
    }
    for (const e of E.step(g, { steer, jump: press })) events.push(e);
  }
  return events;
}
const types = evs => evs.map(e => e.type).filter(t => t !== 'jump' && t !== 'land');

test.describe('engine', () => {
  test('jump arc: 0 at take-off and landing, 1.6 m in the middle; best take-off half a jump before the fence', () => {
    expect(E.arc(0)).toBe(0);
    expect(E.arc(E.JUMP_TIME)).toBe(0);
    expect(E.arc(E.JUMP_TIME / 2)).toBeCloseTo(1.6, 6);
    // a quarter of the time: 4 · ¼ · ¾ = ¾ of the height
    expect(E.arc(E.JUMP_TIME / 4)).toBeCloseTo(1.6 * 0.75, 6);
    const g = E.createGame({ seed: 1, tempo: 'normal' }), f = g.fences[0];
    expect(E.takeoffZ(g, f)).toBeCloseTo(f.z - 10 * 0.8 / 2, 6);
  });

  test('course: the same for a seed, sorted, inside the track, kinds unlocked in order, side steps reachable', () => {
    const a = E.createGame({ seed: 42 }), b = E.createGame({ seed: 42 }), c = E.createGame({ seed: 43 });
    const sig = g => g.fences.map(f => [f.kind, f.x, f.z, f.w, f.h]);
    expect(sig(a)).toEqual(sig(b));
    expect(sig(a)).not.toEqual(sig(c));
    // Ride far with a perfect player and look at every fence that was planned
    const seen = new Map();
    const g = E.createGame({ seed: 5, tempo: 'fast' });
    ride(g, { until: g => { for (const f of g.fences) seen.set(f.id, f); return seen.size > 140; } });
    const all = [...seen.values()].sort((p, q) => p.id - q.id);
    expect(all[0].z).toBe(30);
    for (let i = 0; i < all.length; i++) {
      const f = all[i];
      expect(Math.abs(f.x) + f.w / 2, `fence ${f.id} inside`).toBeLessThanOrEqual(E.TRACK_HALF + 1e-9);
      if (i) expect(f.z).toBeGreaterThan(all[i - 1].z);
      const first = { vertical: 0, oxer: 3, wall: 6, water: 9 }[f.kind];
      expect(f.n, `${f.kind} not before fence ${first + 1}`).toBeGreaterThanOrEqual(first);
      expect(f.h).toBeLessThan(1.3);
      if (i) {
        // Ground time between landing behind the previous fence and the best take-off here, at the fastest speed
        // the horse can have there (every fence before clear: 1 % each)
        const p = all[i - 1], v = 12 * (1 + Math.min(0.4, f.n * 0.01));
        const ground = (f.z - p.z - v * E.JUMP_TIME) / v;
        if (!f.combo) expect(Math.abs(f.x - p.x), `side step to fence ${f.id}`).toBeLessThanOrEqual(Math.max(0.4, ground) * E.STEER_SPEED * 0.55 + 1e-9);
        // A combination: in line, and still a moment on the ground between the two jumps
        else {
          expect(f.x).toBe(p.x);
          expect(ground, `ground time before combination fence ${f.id}`).toBeGreaterThanOrEqual(0.35 - 1e-9);
        }
      }
    }
    for (const k of ['vertical', 'oxer', 'wall', 'water']) expect(all.some(f => f.kind === k), k).toBe(true);
    expect(all.some(f => f.combo)).toBe(true);
  });

  test('a player who steers and jumps on time clears 80 fences at every tempo; points grow with the run', () => {
    for (const tempo of ['calm', 'normal', 'fast']) {
      const g = E.createGame({ seed: 11, tempo });
      const evs = ride(g, { until: g => g.clears >= 80 });
      expect(types(evs).filter(t => t !== 'clear'), tempo).toEqual([]);
      expect(g.clears).toBe(80);
      // 100 + 20 per earlier jump in the run, at most +200
      let sum = 0;
      for (let i = 0; i < 80; i++) sum += 100 + 20 * Math.min(10, i);
      expect(g.score).toBe(sum);
      expect(g.lives).toBe(3);
      // speed: 1 % per clear jump, at most +40 %
      expect(g.v).toBeCloseTo(E.TEMPO[tempo] * 1.4, 1);
    }
    const g = E.createGame({ seed: 2, tempo: 'calm' });
    ride(g, { until: g => g.clears >= 10 });
    for (let i = 0; i < 240; i++) E.step(g, { steer: 0 });   // 2 s on: the speed has settled
    expect(g.v).toBeCloseTo(8 * 1.1, 2);
  });

  test('no jump: the pole comes down, a heart is lost and the horse slows; three faults end the round', () => {
    const g = E.createGame({ seed: 3 });
    const evs = ride(g, { jump: false, until: (g, evs) => evs.some(e => e.type === 'knock') });
    const k = evs.find(e => e.type === 'knock');
    expect(k.fence.state).toBe('knocked');
    expect(g.lives).toBe(2);
    expect(g.stumble).toBeGreaterThan(0.8);
    for (let i = 0; i < 60; i++) E.step(g, { steer: 0 });
    expect(g.v).toBeLessThan(10 * 0.8);
    const rest = ride(g, { jump: false });
    expect(g.over).toBe(true);
    expect(g.lives).toBe(0);
    expect(rest.at(-1).type).toBe('over');
    expect(E.step(g, { steer: 1, jump: true })).toEqual([]);   // nothing happens after the end
  });

  test('taking off much too early knocks the fence; riding past it is a fault too; water', () => {
    // 0.35 s early: at 10 m/s the hoof is already back on the ground before the fence (half the jump is 4 m)
    let g = E.createGame({ seed: 4 });
    let evs = ride(g, { early: 0.35, until: (g, evs) => types(evs).length > 0 });
    expect(types(evs)[0]).toBe('knock');
    // Steering to the other side of the track: past the first fence
    g = E.createGame({ seed: 4 });
    const f0 = g.fences[0];
    evs = ride(g, { steerTo: f => f.x > 0 ? -E.TRACK_HALF : E.TRACK_HALF, jump: false, until: (g, evs) => types(evs).length > 0 });
    if (Math.abs(f0.x) + f0.w / 2 + E.SIDE_GRACE + E.HORSE_HALF < E.TRACK_HALF * 2) expect(types(evs)[0]).toBe('miss');
    expect(f0.state).toBe('missed');
    expect(g.lives).toBe(2);
    // Water: ride on a perfect line until a water jump is next, then do not jump
    g = E.createGame({ seed: 9 });
    ride(g, { until: g => (E.nextFence(g) || {}).kind === 'water' });
    expect(g.lives).toBe(3);
    evs = ride(g, { jump: false, until: (g, evs) => types(evs).length > 0 });
    expect(types(evs)[0]).toBe('water');
  });

  test('a jump press just before landing is kept and jumps right away', () => {
    const g = E.createGame({ seed: 1 });
    E.step(g, { jump: true });
    expect(g.air).toBeTruthy();
    while (g.air.t < E.JUMP_TIME - 0.1) E.step(g, {});
    E.step(g, { jump: true });   // 0.1 s before landing
    let jumps = 0;
    for (let i = 0; i < 20; i++) for (const e of E.step(g, {})) if (e.type === 'jump') jumps++;
    expect(jumps).toBe(1);
    // A press long before landing (0.3 s) is forgotten
    const h = E.createGame({ seed: 1 });
    E.step(h, { jump: true });
    while (h.air.t < E.JUMP_TIME - 0.3) E.step(h, {});
    E.step(h, { jump: true });
    let again = 0;
    for (let i = 0; i < 60; i++) for (const e of E.step(h, {})) if (e.type === 'jump') again++;
    expect(again).toBe(0);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const m = txt.match(new RegExp(`^${k}: (.*)$`, 'm')); if (!m) return undefined; try { return JSON.parse(m[1]); } catch { return m[1]; } };
  return Object.fromEntries(['phase', 'webgl', 'score', 'clears', 'lives', 'pos', 'air', 'steer', 'next', 'tempo', 'speed', 'fencesOff'].map(k => [k, get(k)]));
};
// Rides with the keyboard in the page: steers to the next fence and jumps at the best take-off (or not)
async function rideKeys(page, { jump = true, until }) {
  let held = null;
  for (let i = 0; i < 2000; i++) {
    const d = await diag(page);
    if (await until(d)) break;
    // Without jumping every fence is a fault, knocked or passed by: no steering needed, and big steps of time are fine
    // (the game counts in fixed 1/120 s steps however long a frame is). fastForward draws one frame per step instead
    // of one per 16 ms – the 3D view in the test browser is drawn by the CPU and frames are what makes a ride slow.
    if (!jump) { await page.clock.fastForward(250); continue; }
    const dx = d.next.x - d.pos[0], want = Math.abs(dx) > 0.15 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : null;
    if (want !== held) { if (held) await page.keyboard.up(held); if (want) await page.keyboard.down(want); held = want; }
    if (jump && !d.air && d.pos[1] >= d.next.takeoff - 0.15) await page.keyboard.press('Space');
    // Small steps only shortly before a take-off; elsewhere 50 ms is fine for steering (the fences are ≥ 2.6 m wide)
    const near = jump && d.pos[1] > d.next.takeoff - d.speed * 0.2;
    await page.clock.runFor(near && Math.abs(dx) < 0.3 ? 16 : 50);
  }
  if (held) await page.keyboard.up(held);
  return diag(page);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    // The page's clock stands still; only the test moves it on (otherwise the horse gallops on in real time between
    // two looks of the test, and on a busy machine a take-off comes too late)
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.setViewportSize({ width: 375, height: 740 });
    // Fixed random numbers: every run rides the same courses
    await page.addInitScript(() => {
      let a = 1;
      Math.random = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    });
  });
  // Tests that ride whole rounds draw the course small: the 3D view in the test browser is drawn by the CPU, and full
  // size frames for a round made these tests slow on a busy runner. Nothing they check depends on the size.
  const smallView = page => page.addStyleTag({ content: '.field{flex:none!important;min-height:0!important;height:140px!important}' });
  const seed = (page, s) => page.addInitScript(s => { if (!localStorage.getItem('horse-jump.settings.v1')) localStorage.setItem('horse-jump.settings.v1', JSON.stringify(s)); }, s);

  test('start card; keys and buttons steer; a clear jump scores; faults cost hearts; after three the round is over with a best score that survives a reload', async ({ page }) => {
    await seed(page, { sound: false });
    await page.goto('/horse-jump/');
    await smallView(page);
    await expect(page.locator('#panel')).toBeVisible();
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Normal).');
    await expect(page.locator('#pad')).toBeHidden();
    expect((await diag(page)).webgl).toBe(true);
    await page.click('#btnStart');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('header')).toBeHidden();
    await expect(page.locator('#pad')).toBeVisible();
    await expect(page.locator('#hudHearts .ic.on')).toHaveCount(3);
    await expect(page.locator('#hudHearts')).toHaveAttribute('aria-label', '3 von 3 Herzen');
    // Arrow right: the horse moves to the right (x grows)
    let d = await diag(page);
    const x0 = d.pos[0];
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(300);
    d = await diag(page);
    expect(d.steer).toBe(1);
    expect(d.pos[0]).toBeGreaterThan(x0 + 0.5);
    await page.keyboard.up('ArrowRight');
    // Holding the "Left" button steers left
    const b = await page.locator('#btnLeft').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.clock.runFor(300);
    expect((await diag(page)).steer).toBe(-1);
    await expect(page.locator('#btnLeft')).toHaveClass(/held/);
    await page.mouse.up();
    await page.clock.runFor(50);
    expect((await diag(page)).steer).toBe(0);
    // Ride to the first fence and jump it clear
    d = await rideKeys(page, { until: d => d.clears >= 1 });
    expect(d.clears).toBe(1);
    expect(d.lives).toBe(3);
    expect(d.score).toBe(100);
    await expect(page.locator('#hudScore')).toHaveText('100');
    await expect(page.locator('#hudClears')).toHaveText('1 Sprung');
    // Then no more jumps: every fault costs a heart, after three the round is over
    d = await rideKeys(page, { jump: false, until: d => d.lives < 3 });
    await expect(page.locator('#hudHearts .ic.on')).toHaveCount(2);
    await expect(page.locator('#status')).toContainText('Noch 2 Herzen');
    d = await rideKeys(page, { jump: false, until: d => d.phase === 'over' });
    expect(d.lives).toBe(0);
    await expect(page.locator('#panel')).toBeVisible();
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('#pad')).toBeHidden();
    await expect(page.locator('#panelTitle')).toHaveText('Runde vorbei');
    await expect(page.locator('#panelScore')).toHaveText('100 Punkte');
    await expect(page.locator('#panelStats')).toHaveText('1 fehlerfreier Sprung · beste Serie 1');
    await expect(page.locator('#best')).toHaveText('Bestwert (Normal): 100 Punkte, 1 Sprung');
    await expect(page.locator('#startLabel')).toHaveText('Nochmal');
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).best, LS)).toEqual({ normal: { score: 100, clears: 1 } });
    await page.reload();
    await expect(page.locator('#best')).toHaveText('Bestwert (Normal): 100 Punkte, 1 Sprung');
  });

  test('the fences are drawn where the game has them: on the start card, in a round, in the next round, after a tempo change', async ({ page }) => {
    await seed(page, { sound: false });
    await page.goto('/horse-jump/');
    await page.clock.runFor(100);
    expect((await diag(page)).fencesOff).toBe(0);
    await page.click('#btnStart');
    await page.clock.runFor(100);
    expect((await diag(page)).fencesOff).toBe(0);
    // A new round (pause, "new round", ride off again) – the course is a new one
    await page.click('#btnPause');
    await onDialog(page, dl => dl.accept(), { once: true });
    await page.click('#btnNew');
    expect((await diag(page)).fencesOff).toBe(0);
    await page.click('#btnStart');
    await page.clock.runFor(100);
    expect((await diag(page)).fencesOff).toBe(0);
    await page.keyboard.press('p');
    await onDialog(page, dl => dl.accept(), { once: true });
    await page.click('#btnNew');
    await openMenuAt(page, '#optTempo');
    await page.click('#optTempo [data-v="calm"]');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect((await diag(page)).fencesOff).toBe(0);
    await page.click('#btnStart');
    await page.clock.runFor(100);
    expect((await diag(page)).fencesOff).toBe(0);
  });

  test('jump button and a short tap on the course jump; dragging on the course steers', async ({ page }) => {
    await seed(page, { sound: false });
    await page.goto('/horse-jump/');
    await page.click('#btnStart');
    await page.clock.runFor(100);
    const jb = await page.locator('#btnJump').boundingBox();
    await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
    await page.mouse.down();
    await page.clock.runFor(100);
    expect((await diag(page)).air).toBe(true);
    await page.mouse.up();
    await page.clock.runFor(1000);
    expect((await diag(page)).air).toBe(false);
    const cv = await page.locator('#cv').boundingBox();
    const cx = cv.x + cv.width / 2, cy = cv.y + cv.height * 0.6;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.up();
    await page.clock.runFor(100);
    expect((await diag(page)).air).toBe(true);
    await page.clock.runFor(1000);
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 30, cy, { steps: 3 });
    await page.clock.runFor(50);
    expect((await diag(page)).steer).toBe(-0.5);
    await page.mouse.move(cx + 100, cy, { steps: 3 });
    await page.clock.runFor(50);
    const d = await diag(page);
    expect(d.steer).toBe(1);
    expect(d.air).toBe(false);   // a drag is no tap
    await page.mouse.up();
  });

  test('a worse round keeps the best score', async ({ page }) => {
    await seed(page, { sound: false, tempo: 'fast', best: { fast: { score: 220, clears: 2 } } });
    await page.goto('/horse-jump/');
    await smallView(page);
    await page.click('#btnStart');
    await rideKeys(page, { jump: false, until: d => d.phase === 'over' });
    await expect(page.locator('#panelTitle')).toHaveText('Runde vorbei');
    await expect(page.locator('#best')).toHaveText('Bestwert (Schnell): 220 Punkte, 2 Sprünge');
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).best, LS)).toEqual({ fast: { score: 220, clears: 2 } });
  });

  test('pause by key and button, resume; leaving the app pauses; a new round only after asking', async ({ page }) => {
    await seed(page, { sound: false });
    await page.goto('/horse-jump/');
    await page.click('#btnStart');
    await page.clock.runFor(500);
    await page.keyboard.press('p');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    const z = (await diag(page)).pos[1];
    await page.clock.runFor(1000);
    expect((await diag(page)).pos[1]).toBe(z);
    await expect(page.locator('#startLabel')).toHaveText('Weiterreiten');
    await page.click('#btnStart');
    await page.clock.runFor(500);
    expect((await diag(page)).pos[1]).toBeGreaterThan(z + 3);
    await page.click('#btnPause');
    await expect(page.locator('#panel')).toBeVisible();
    await page.click('#btnStart');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect((await diag(page)).phase).toBe('paused');
    await page.evaluate(() => { delete document.hidden; });
    await onDialog(page, dl => dl.dismiss(), { once: true });
    await page.click('#btnNew');
    expect((await diag(page)).phase).toBe('paused');
    await onDialog(page, dl => dl.accept(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#panelTitle')).toHaveText('Springreiten');
    expect((await diag(page)).phase).toBe('idle');
  });

  test('tempo and take-off help in the settings; best scores per tempo; deleting them', async ({ page }) => {
    await seed(page, { sound: false, best: { normal: { score: 500, clears: 4 } } });
    await page.goto('/horse-jump/');
    await expect(page.locator('#best')).toHaveText('Bestwert (Normal): 500 Punkte, 4 Sprünge');
    await openMenuAt(page, '#optTempo');
    await page.click('#optTempo [data-v="fast"]');
    await expect(page.locator('#optTempo [data-v="fast"]')).toHaveAttribute('aria-pressed', 'true');
    await page.uncheck('#optHelp');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Schnell).');
    const s = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
    expect([s.tempo, s.help]).toEqual(['fast', false]);
    await page.click('#btnStart');
    await page.clock.runFor(2000);
    const d = await diag(page);
    expect(d.tempo).toBe('fast');
    expect(d.speed).toBeCloseTo(12, 1);
    await page.keyboard.press('Escape');
    await onDialog(page, dl => dl.accept(), { once: true });
    await openMenuAt(page, '#btnClearBest');
    await page.click('#btnClearBest');
    await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k)).best, LS)).toEqual({});
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts, hearts and the end of a round in English', async ({ page }) => {
      await seed(page, { sound: false, tempo: 'fast' });
      await page.goto('/horse-jump/');
      await smallView(page);
      await switchLang(page, 'en');
      await expect(page.locator('#panelTitle')).toHaveText('Show Jumping');
      await expect(page.locator('#startLabel')).toHaveText('Ride off');
      await expect(page.locator('#best')).toHaveText('No best score yet (Fast).');
      await page.click('#btnStart');
      await expect(page.locator('#btnJump')).toHaveText('Jump');
      await expect(page.locator('#hudHearts')).toHaveAttribute('aria-label', '3 of 3 hearts');
      await rideKeys(page, { jump: false, until: d => d.phase === 'over' });
      await expect(page.locator('#panelTitle')).toHaveText('Round over');
      await expect(page.locator('#panelScore')).toHaveText('0 points');
      await expect(page.locator('#startLabel')).toHaveText('Again');
    });
  });
});
