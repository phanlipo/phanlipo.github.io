// Gartenflitzer: rules checked against values worked out here (jump, duck, obstacles, clover, dandelion, points) and a
// bot proving that random paths can be run. In the page: swipes, taps, keys, pause, end with best score, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';

const E = (() => { const c = {}; vm.compileFunction(readFileSync('garden-dash/engine.js', 'utf8'), ['self'])(c); return c.GardenEngine; })();
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
/** An endless path with only the given things on it */
const path = (...items) => { const g = E.createGame({ rng: lcg(1) }); g.items = items; g.nextRow = 1e9; return g; };
const run = (g, s) => { const ev = []; for (let k = 0; k < Math.round(s * 120); k++) ev.push(...E.step(g, E.DT + 1e-12)); return ev; };

test.describe('engine', () => {
  test('a jump reaches 1.5 m after 0.31 s and lands after 0.62 s; no second jump in the air', () => {
    const g = path();
    expect(E.jump(g)).toBe(true);
    run(g, 0.31);
    expect(g.y).toBeCloseTo(1.5, 2);
    expect(E.jump(g)).toBe(false);
    expect(run(g, 0.33)).toEqual(['land']);
    expect(g.y).toBe(0);
  });

  test('lanes: one per move, 0.15 s each, never off the path', () => {
    const g = path();
    expect(E.move(g, -1)).toBe(true);
    run(g, 0.075);
    expect(g.x).toBeCloseTo(-0.5, 1);
    run(g, 0.1);
    expect(g.x).toBe(-1);
    expect(E.move(g, -1)).toBe(false);
  });

  // The start speed is 11 m/s: a thing 11 m ahead is reached after about 1 s
  for (const [type, jump, duck] of [['stone', null, 'stone'], ['ivy', 'ivy', null], ['pot', 'pot', 'pot']]) {
    test(`${type}: running, jumping, ducking and the next lane`, () => {
      const thing = () => path({ type, z: 11, lane: 0 });
      let g = thing(); run(g, 1.3); expect(g.over).toBe(type);
      g = thing(); run(g, 0.7); E.jump(g); run(g, 0.6); expect(g.over).toBe(jump);
      g = thing(); run(g, 0.7); E.duck(g); run(g, 0.6); expect(g.over).toBe(duck);
      g = thing(); E.move(g, 1); run(g, 1.3); expect(g.over).toBe(null);
    });
  }

  test('ducking in the air drops the mouse to the ground, ducked', () => {
    const g = path();
    E.jump(g); run(g, 0.3); E.duck(g); run(g, 0.13);
    expect(g.y).toBe(0);
    expect(g.duck).toBeGreaterThan(0.5);
  });

  test('a clover absorbs one collision, the next one ends the game', () => {
    const g = path({ type: 'clover', z: 5, lane: 0, y: 0.5 }, { type: 'pot', z: 11, lane: 0 }, { type: 'pot', z: 40, lane: 0 });
    expect(run(g, 2)).toEqual(['clover', 'bump']);
    expect(g.clover).toBe(false);
    expect(run(g, 2)).toEqual(['over']);
  });

  test('a dandelion carries over everything for 5 s, with berries on the way, and lands softly', () => {
    const g = path({ type: 'puff', z: 5, lane: 0, y: 0.5 }, ...[15, 30, 45, 58].map(z => ({ type: 'pot', z, lane: 0 })));
    const ev = run(g, 5.3);
    expect(ev[0]).toBe('puff');
    expect(ev).not.toContain('over');
    expect(g.berries).toBeGreaterThan(3);
    run(g, 1);
    expect([g.y, g.over]).toEqual([0, null]);
  });

  test('1 point per metre, 5 per berry; berries in other lanes stay', () => {
    const g = path({ type: 'berry', z: 5, lane: 0, y: 0.5 }, { type: 'berry', z: 6, lane: 1, y: 0.5 });
    run(g, 1);                                   // 11 m, a little more as it gets faster
    expect(g.berries).toBe(1);
    expect(E.score(g)).toBe(16);
  });

  for (const level of ['calm', 'normal', 'wild']) {
    test(`random paths (${level}) can be run and never have three pots side by side`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const g = E.createGame({ rng: lcg(seed), level });
        let mostPots = 0;                        // expect() in every step would take minutes
        while (!g.over && g.d < 2500) {
          const ahead = g.items.filter(o => o.y === undefined && o.z > g.d - 0.6);
          if (ahead.length) {
            const z = ahead[0].z, row = ahead.filter(o => o.z === z), kind = l => row.find(o => o.lane === l)?.type;
            mostPots = Math.max(mostPots, row.filter(o => o.type === 'pot').length);
            const lane = [-1, 0, 1].filter(l => kind(l) !== 'pot').sort((a, b) => Math.abs(a - g.lane) - Math.abs(b - g.lane))[0];
            if (lane !== g.lane) E.move(g, Math.sign(lane - g.lane));
            const eta = (z - g.d) / E.speed(g);
            if (kind(lane) === 'stone' && eta < 0.31 && eta > 0) E.jump(g);
            if (kind(lane) === 'ivy' && eta < 0.2 && eta > 0 && !g.duck) E.duck(g);
          }
          g.clover = false;                      // without help
          E.step(g, E.DT + 1e-12);
        }
        expect(mostPots).toBe(2);
        expect(g.over, `seed ${seed}, ${Math.round(g.d)} m`).toBe(null);
      }
    });
  }
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  return Object.fromEntries(['metres', 'lane', 'y', 'ducked', 'score'].map(k => [k, JSON.parse(txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1])]));
};
const pointer = (page, type, x, y) => page.locator('#cv').dispatchEvent(type, { pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0, buttons: 1, clientX: x, clientY: y });
const swipe = async (page, dx, dy) => { await pointer(page, 'pointerdown', 180, 400); await pointer(page, 'pointermove', 180 + dx, 400 + dy); await pointer(page, 'pointerup', 180 + dx, 400 + dy); };
const tap = async (page, x, y) => { await pointer(page, 'pointerdown', x, y); await pointer(page, 'pointerup', x, y); };

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('swipes, taps and keys steer; pause freezes, then a second to get ready', async ({ page }) => {
    await page.goto('/garden-dash/');
    await page.click('#btnStart');
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    await expect(page.locator('#tapHint')).toBeVisible();
    await swipe(page, -60, 5);
    expect(await diag(page)).toMatchObject({ lane: -1 });
    await tap(page, 350, 400);
    expect(await diag(page)).toMatchObject({ lane: 0 });
    await page.keyboard.press('ArrowRight');
    expect(await diag(page)).toMatchObject({ lane: 1 });
    await swipe(page, 4, -60);
    await page.clock.runFor(200);
    expect((await diag(page)).y).toBeGreaterThan(0.5);
    await swipe(page, 4, 60);
    expect(await diag(page)).toMatchObject({ ducked: true });
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#levels')).toBeHidden();
    const frozen = await diag(page);
    await page.clock.runFor(1000);
    expect(await diag(page)).toEqual(frozen);
    await page.click('#btnStart');
    await page.clock.runFor(700);
    expect((await diag(page)).metres).toBe(frozen.metres);
    await page.clock.runFor(700);
    expect((await diag(page)).metres).toBeGreaterThan(frozen.metres);
  });

  test('a collision ends the game and saves the best score per difficulty; deleting asks first', async ({ page }) => {
    await page.goto('/garden-dash/');
    await page.click('#levels [data-level="wild"]');
    await page.click('#btnStart');
    for (let i = 0; i < 60 && await page.locator('#field').getAttribute('data-phase') === 'play'; i++) await page.clock.runFor(1000);
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Neuer Bestwert!');
    const { score } = await diag(page);
    expect(score).toBeGreaterThan(30);
    await expect(page.locator('#panelScore')).toHaveText(String(score));
    await page.reload();
    await expect(page.locator('#levels [data-level="wild"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#best')).toHaveText(`Bestwert (Wild): ${score}`);
    await page.click('#levels [data-level="calm"]');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Ruhig).');
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnClearBest');
    await page.click('#btnClearBest');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('garden-dash.settings.v1')).best)).toEqual({});
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/garden-dash/');
      await expect(page.locator('#panelTitle')).toHaveText('Garden Dash');
      await expect(page.locator('#best')).toHaveText('No best score yet (medium).');
      await page.click('#btnStart');
      await expect(page.locator('#tapHint')).toHaveText('Swipe to dodge, jump and duck');
    });
  });
});
