// Glühwürmchen: rules checked against values worked out here (wing beat, hovering, light, dewdrops, collisions,
// free height beside dripstones) and a search over all reachable flight paths proving that random caves can be
// flown. In the page: taps and keys beat the wings, pause, end of the game with best score, settings, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';

// compileFunction instead of a new context: global lookups there made the flight search below take a minute
const E = (() => { const c = {}; vm.compileFunction(readFileSync('firefly-cave/engine.js', 'utf8'), ['self'])(c); return c.FireflyEngine; })();
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
/** A wide, straight and empty cave from 10 to 90 */
const empty = opts => {
  const g = E.createGame({ rng: lcg(1), ...opts });
  g.nodes = [{ x: -500, c: 50, h: 40 }];
  for (let x = -500 + E.NODE; x < 5000; x += E.NODE) g.nodes.push({ x, c: 50, h: 40 });
  g.spikes = []; g.dew = []; g.nextSpike = g.nextDrop = 1e9;
  return g;
};
const run = (g, s) => { const ev = []; for (let k = 0; k < Math.round(s * 120); k++) ev.push(...E.step(g, E.DT + 1e-12)); return ev; };

test.describe('engine', () => {
  test('hovers until the first beat; a beat lifts by about v²/2g, then the firefly sinks', () => {
    const g = empty();
    run(g, 1);
    expect([g.x, g.y, g.light]).toEqual([0, 50, 1]);
    E.beat(g);
    run(g, 1 / 3);                               // top of the arc: v/g = 50/150 s
    expect(50 - g.y).toBeGreaterThan(7.8);       // 50²/(2·150) = 8.33, a little less with fixed steps
    expect(50 - g.y).toBeLessThan(8.4);
    run(g, 1 / 3);
    expect(Math.abs(g.y - 50)).toBeLessThan(0.6);
  });

  test('without beats it falls onto the floor: the game ends', () => {
    const g = empty();
    E.beat(g);
    expect(run(g, 3)).toEqual(['over']);
    expect(g.over).toBe('crash');
    expect(g.y + E.RADIUS).toBeGreaterThan(90);
    expect(E.beat(g)).toBe(false);
  });

  test('a dewdrop gives 5 points and 35 % light; 1 point per metre', () => {
    const g = empty();
    g.light = 0.5; g.x = 200;
    g.dew = [{ x: 202, y: 50 }];
    E.beat(g);
    expect(run(g, 1 / 120)).toEqual(['drop']);
    expect(g.light).toBeCloseTo(0.85, 2);
    expect(E.score(g)).toBe(25);                 // 200 units = 20 m, plus 5
    g.light = 0.9; g.dew = [{ x: g.x, y: g.y }];
    run(g, 1 / 120);
    expect(g.light).toBe(1);
  });

  test('the light warns below a quarter and ends the game at zero', () => {
    const g = empty({ level: 'normal' });         // loses 6.5 % per second
    g.light = 0.28;
    const ev = [];
    let s = 0;
    for (; !g.over && s < 10; s += 0.1) { if (g.y > 50) E.beat(g); if (!g.flying) E.beat(g); ev.push(...run(g, 0.1)); }
    expect(ev).toEqual(['dim', 'over']);
    expect(g.over).toBe('dark');
    expect(s).toBeGreaterThan(4.2);              // 0.28 / 0.065 = 4.3 s
    expect(s).toBeLessThan(4.6);
  });

  test('dripstones narrow the opening linearly to their tip', () => {
    const g = empty();
    g.spikes = [{ x: 100, w: 8, top: true, base: 10, tip: 50 }];
    expect(E.opening(g, 100)).toEqual([50, 90]);
    expect(E.opening(g, 104)[0]).toBeCloseTo(30, 10);
    expect(E.opening(g, 108)).toEqual([10, 90]);
  });

  for (const level of ['calm', 'normal', 'wild']) {
    test(`random caves (${level}) keep the free height and can be flown`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const g = E.createGame({ rng: lcg(seed), level });
        g.flying = true;
        let states = new Map([[0, [50, 0]]]), narrowest = Infinity;
        while (states.size && g.x < 1500) {
          // Limits for the centre of the firefly during the next 1/6 s
          const lim = [];
          for (let i = 0; i < 20; i++) {
            g.x += E.speed(g) * E.DT;
            let a = 0, b = E.HEIGHT;
            for (const k of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) {
              const [top, bottom] = E.opening(g, g.x + k * E.RADIUS), d = E.RADIUS * Math.sqrt(1 - k * k);
              a = Math.max(a, top + d); b = Math.min(b, bottom - d);
            }
            lim.push([a, b]);
          }
          // All heights and speeds that can be reached with or without a beat
          const next = new Map();
          for (const [y0, v0] of states.values()) for (const v1 of [v0, -E.BEAT]) {
            let y = y0, v = v1, alive = true;
            for (const [a, b] of lim) { v = Math.min(85, v + E.GRAVITY * E.DT); y += v * E.DT; if (y < a || y > b) { alive = false; break; } }
            if (alive) next.set(Math.round(y) * 1000 + Math.round(v / 5), [y, v]);
          }
          states = next;
          for (const s of g.spikes) { const [top, bottom] = E.opening(g, s.x); narrowest = Math.min(narrowest, bottom - top); }
          E.step(g, 0);                          // builds the cave further ahead
        }
        expect(narrowest).toBeGreaterThan(E.LEVELS[level].gap - 1e-6);
        expect(states.size, `seed ${seed}, stuck at ${Math.round(g.x / 10)} m`).toBeGreaterThan(0);
      }
    });
  }
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => JSON.parse(txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]);
  return { x: get('x'), y: get('y'), score: get('score'), flying: get('flying') };
};
const tap = page => page.locator('#cv').dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0, buttons: 1 });

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('waits for the first tap; taps and keys lift; pause freezes and hovers afterwards', async ({ page }) => {
    await page.goto('/firefly-cave/');
    await page.click('#btnStart');
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    await expect(page.locator('#tapHint')).toBeVisible();
    await page.clock.runFor(1000);
    expect(await diag(page)).toMatchObject({ x: 0, y: 50, flying: false });
    await tap(page);
    await expect(page.locator('#tapHint')).toBeHidden();
    await page.clock.runFor(200);
    const a = await diag(page);
    expect(a.x).toBeGreaterThan(0);
    expect(a.y).toBeLessThan(46);
    await page.keyboard.press(' ');
    await page.clock.runFor(200);
    expect((await diag(page)).y).toBeLessThan(a.y);
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#levels')).toBeHidden();
    const frozen = await diag(page);
    await page.clock.runFor(1000);
    expect(await diag(page)).toEqual(frozen);
    await page.click('#btnStart');
    await page.clock.runFor(500);
    expect((await diag(page)).x).toBe(frozen.x);
    await expect(page.locator('#tapHint')).toBeVisible();
  });

  test('a crash ends the game and saves the best score per difficulty; deleting asks first', async ({ page }) => {
    await page.goto('/firefly-cave/');
    await page.click('#levels [data-level="calm"]');
    await page.click('#btnStart');
    await tap(page);
    await page.clock.runFor(3000);               // no more beats: falls onto the floor
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Neuer Bestwert!');
    const { score } = await diag(page);
    expect(score).toBeGreaterThan(0);
    await expect(page.locator('#panelScore')).toHaveText(String(score));
    await page.reload();
    await expect(page.locator('#levels [data-level="calm"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#best')).toHaveText(`Bestwert (Ruhig): ${score}`);
    await page.click('#levels [data-level="wild"]');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Wild).');
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnClearBest');
    await page.click('#btnClearBest');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('firefly-cave.settings.v1')).best)).toEqual({});
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/firefly-cave/');
      await expect(page.locator('#panelTitle')).toHaveText('Firefly Cave');
      await expect(page.locator('#best')).toHaveText('No best score yet (medium).');
      await page.click('#btnStart');
      await expect(page.locator('#tapHint')).toHaveText('Tap to fly');
    });
  });
});
