// Obstkorb: merging and points worked out by hand, chains, two watermelons, the pile stays calm and inside the basket,
// the rim ends the game only after a while. In the page: drag and drop, keys, the running game survives a reload.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, onDialog } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('fruit-merge/engine.js', 'utf8'), { self: c, Math }); return c.FruitEngine; })();
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const run = (g, s) => { const ev = []; for (let t = 0; t < s; t += 1 / 60) ev.push(...E.step(g, 1 / 60)); return ev; };

test.describe('engine', () => {
  test('two equal fruits become the next one with its points; different ones do not', () => {
    const g = E.createGame({ rng: lcg(1) });
    E.add(g, 2, 5, 13); E.add(g, 2, 5.2, 10);
    const ev = run(g, 2);
    expect(ev).toEqual([expect.objectContaining({ type: 'merge', k: 3, points: 10 })]);   // 1 + 2 + 3 + 4
    expect(g.fruit.map(f => f.k)).toEqual([3]);
    expect(g).toMatchObject({ score: 10, merges: 1, biggest: 3 });
    E.add(g, 4, 5, 8);
    expect(run(g, 2)).toEqual([]);
    expect(g.fruit).toHaveLength(2);
  });

  test('a chain: the new fruit merges on; two watermelons disappear', () => {
    let g = E.createGame({ rng: lcg(1) });
    E.add(g, 2, 5, 12.7); E.add(g, 1, 5, 11.2); E.add(g, 1, 5, 9.9);
    expect(run(g, 3).map(e => e.k)).toEqual([2, 3]);
    expect(g.score).toBe(6 + 10);
    g = E.createGame({ rng: lcg(1) });
    E.add(g, 10, 2.8, 10.7); E.add(g, 10, 7.2, 10.7);
    expect(run(g, 1)).toEqual([expect.objectContaining({ k: null, points: 2 * 66 })]);   // 11 · 12 / 2 = 66
    expect(g.fruit).toEqual([]);
  });

  test('dropping: the next fruit moves up, a short wait, never outside the walls', () => {
    const g = E.createGame({ rng: lcg(4) }), next = g.next;
    E.aim(g, 99);
    const f = E.drop(g);
    expect(f.x).toBeCloseTo(E.W - E.R[f.k], 10);
    expect(g.cur).toBe(next);
    expect(E.drop(g)).toBeNull();
    run(g, E.WAIT + 0.05);
    expect(E.drop(g)).not.toBeNull();
  });

  test('a pile lies calm: no overlaps, inside the basket, almost no movement', () => {
    const g = E.createGame({ rng: lcg(2) });
    // Neighbours differ, so nothing merges at first
    [4, 6, 3, 7, 5, 2, 0, 1].forEach((k, i) => { E.add(g, k, 1.5 + (i % 4) * 2.3, 11 - Math.floor(i / 4) * 4); });
    run(g, 8);
    for (const a of g.fruit) {
      const r = E.R[a.k];
      expect(a.x).toBeGreaterThanOrEqual(r - 1e-9); expect(a.x).toBeLessThanOrEqual(E.W - r + 1e-9); expect(a.y).toBeLessThanOrEqual(E.H - r + 1e-9);
      expect(Math.hypot(a.vx, a.vy)).toBeLessThan(0.3);
      for (const b of g.fruit) if (a.id < b.id) expect(E.R[a.k] + E.R[b.k] - Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.05);
    }
  });

  test('over the rim: two seconds of grace, then the game is over', () => {
    const g = E.createGame({ rng: lcg(2) });
    // A tower that fills the basket: watermelons cannot fit side by side with melons on top
    E.add(g, 10, 2.8, 10.7); E.add(g, 9, 7.55, 11.05); E.add(g, 8, 7.8, 6.6); E.add(g, 9, 2.5, 5.4);
    E.add(g, 7, 6.2, 2.4);
    const ev = run(g, 1.5);
    expect(ev.filter(e => e.type === 'over')).toEqual([]);
    expect(run(g, 6).filter(e => e.type === 'over')).toHaveLength(1);
    expect(g.over).toBe(true);
    expect(E.step(g, 1)).toEqual([]);
  });

  test('saved games: the same fruit comes back, broken data is refused', () => {
    const g = E.createGame({ rng: lcg(6) });
    for (let i = 0; i < 12; i++) { E.aim(g, 1 + i * 0.7); E.drop(g); run(g, 0.7); }
    const s = JSON.parse(JSON.stringify(E.freeze(g)));
    expect(E.okSaved(s)).toBe(true);
    expect(E.freeze(E.createGame({ saved: s }))).toEqual(s);
    for (const bad of [null, {}, { ...s, cur: 9 }, { ...s, fruit: [[99, 1, 1]] }, { ...s, fruit: 'x' }, { ...s, score: -1 }]) expect(E.okSaved(bad)).toBe(false);
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });
  const diag = page => page.evaluate(async () => { const x = await Tools.diag.text(), g = k => { const v = x.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } }; return { fruit: g('fruit'), x: g('x'), unit: g('unit'), left: g('left'), phase: g('phase'), score: g('score') }; });

  test('drag and let go drops the fruit there; keys work too; the game survives a reload', async ({ page }) => {
    await page.goto('/fruit-merge/');
    await expect(page.locator('#order li')).toHaveCount(11);
    await page.click('#btnStart');
    const box = await page.locator('#cv').boundingBox(), { unit, left } = await diag(page);
    await page.mouse.move(box.x + 100, box.y + 200); await page.mouse.down();
    await page.mouse.move(box.x + left + 7 * unit, box.y + 200);
    expect((await diag(page)).x).toBeCloseTo(7, 1);
    expect((await diag(page)).fruit).toBe(0);
    await page.mouse.up();
    expect((await diag(page)).fruit).toBe(1);
    await page.clock.runFor(900);
    await page.keyboard.down('ArrowLeft'); await page.clock.runFor(600); await page.keyboard.up('ArrowLeft');
    expect((await diag(page)).x).toBeLessThan(4);
    await page.keyboard.press(' ');
    await page.clock.runFor(1500);
    const d = await diag(page);
    await page.click('#btnPause');
    await page.reload();
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#startLabel')).toHaveText('Weiterspielen');
    expect(await diag(page)).toMatchObject({ fruit: d.fruit, score: d.score });
  });

  test('a full basket ends the game with the best score; new game asks first', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('fruit-merge.state.v1')) localStorage.setItem('fruit-merge.state.v1', JSON.stringify({ sound: false, best: 100,
      game: { score: 500, merges: 9, biggest: 10, cur: 0, next: 1, fruit: [[10, 2.8, 10.7], [9, 7.55, 11.05], [8, 7.8, 6.6], [9, 2.5, 5.4], [7, 6.2, 2.4]] } })); });
    await page.goto('/fruit-merge/');
    await page.click('#btnStart');
    await page.clock.runFor(8000);
    await expect(page.locator('#panelTitle')).toHaveText('Neuer Bestwert!');
    await expect(page.locator('#panelText')).toHaveText('Größte Frucht: Wassermelone');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fruit-merge.state.v1')));
    expect(saved.best).toBeGreaterThanOrEqual(500);
    expect(saved.game).toBeNull();
    await page.click('#btnStart');
    await page.keyboard.press(' ');
    await page.click('#btnPause');
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#panelTitle')).toHaveText('Obstkorb');
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/fruit-merge/');
      await expect(page.locator('#panelTitle')).toHaveText('Fruit Basket');
      await expect(page.locator('#order li').last()).toHaveAttribute('aria-label', 'Watermelon');
    });
  });
});
