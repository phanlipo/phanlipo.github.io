// Edelstein-Tausch: matches, special gems and their effects on boards laid out by hand, falling, goals, never a board
// without a move; every level can be won. In the page: swipe, tap and keys, a finished level opens the next, pause, endless.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';
import { play } from '../scripts/gem-levels.mjs';

const c = {}; for (const f of ['levels', 'engine']) vm.runInNewContext(readFileSync(`gem-swap/${f}.js`, 'utf8'), { self: c, Math });
const E = c.GemEngine, LEVELS = c.GemLevels;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
// No two equal gems side by side in rows or columns, and nothing to match by chance: colours 0…5 in a fixed pattern
const base = () => Array.from({ length: 56 }, (_, i) => [(i % 7 + Math.floor(i / 7) * 2) % 6, null]);
const at = (x, y) => y * 7 + x;
const game = (put, extra = {}) => { const b = base(); for (const [x, y, k, s = null] of put) b[at(x, y)] = [k, s]; return Object.assign(E.createGame({ board: b, rng: lcg(3) }), extra); };
const firstClear = r => r.steps.find(s => s.type === 'clear');

test.describe('engine', () => {
  test('a swap needs a row of three; otherwise nothing changes and no move is used', () => {
    const g = game([]);
    expect(E.groups(g)).toEqual([]);
    const before = JSON.stringify(g.cells), r = E.swap(g, at(0, 0), at(1, 0));
    expect(r).toEqual({ ok: false, steps: [{ type: 'back', a: 0, b: 1 }] });
    expect(JSON.stringify(g.cells)).toBe(before);
    expect(g.used).toBe(0);
    expect(E.swap(g, at(0, 0), at(2, 0)).steps).toEqual([]);   // no neighbours
  });

  // Row 7 from the pattern: colours (x + 14) % 6 = 2 3 4 5 0 1 2
  test('three in a row: 30 points, the gems are gone and the column is filled again', () => {
    const g = game([[0, 7, 1], [1, 7, 1], [2, 6, 1]]);
    const r = E.swap(g, at(2, 6), at(2, 7)), s = firstClear(r);
    expect(s.gone.map(x => x.cell).sort((a, b) => a - b)).toEqual([at(0, 7), at(1, 7), at(2, 7)]);
    expect(s).toMatchObject({ points: 30, mult: 1, made: [] });
    expect(g.cells.every(Boolean)).toBe(true);
    expect(g.used).toBe(1);
  });

  test('four make a line gem, five a rainbow gem, an L a bomb gem – where the moved gem lands', () => {
    let s = firstClear(E.swap(game([[0, 7, 1], [1, 7, 1], [3, 7, 1], [2, 6, 1]]), at(2, 6), at(2, 7)));
    expect(s.made).toEqual([expect.objectContaining({ cell: at(2, 7), c: 1, s: 'row' })]);
    s = firstClear(E.swap(game([[0, 7, 1], [1, 7, 1], [3, 7, 1], [4, 7, 1], [2, 6, 1]]), at(2, 6), at(2, 7)));
    expect(s.made).toEqual([expect.objectContaining({ cell: at(2, 7), c: -1, s: 'star' })]);
    s = firstClear(E.swap(game([[0, 5, 1], [1, 5, 1], [2, 6, 1], [2, 7, 1], [3, 5, 1], [2, 5, 4]]), at(3, 5), at(2, 5)));
    expect(s.made).toEqual([expect.objectContaining({ cell: at(2, 5), c: 1, s: 'bomb' })]);
  });

  test('special gems: a line clears its row, a bomb 3 × 3, a rainbow gem its neighbour’s colour', () => {
    let s = firstClear(E.swap(game([[0, 7, 1, 'row'], [1, 7, 1], [2, 6, 1]]), at(2, 6), at(2, 7)));
    expect(s.gone).toHaveLength(7);
    s = firstClear(E.swap(game([[0, 6, 1], [1, 6, 1, 'bomb'], [2, 5, 1]]), at(2, 5), at(2, 6)));
    expect(s.gone).toHaveLength(9);   // the box around (1, 6) holds the row itself
    const g = game([[3, 3, -1, 'star']]), k = g.cells[at(4, 3)].c, n = g.cells.filter(p => p.c === k).length;
    s = firstClear(E.swap(g, at(3, 3), at(4, 3)));
    expect(s.gone).toHaveLength(n + 1);
    expect(s.points).toBe((n + 1) * 10);
  });

  test('two special gems: two lines a cross, two bombs 5 × 5, two rainbow gems everything', () => {
    const cleared = (a, b) => firstClear(E.swap(game([[3, 4, ...a], [4, 4, ...b]]), at(3, 4), at(4, 4))).gone.length;
    expect(cleared([1, 'row'], [2, 'row'])).toBe(7 + 8 - 1);
    expect(cleared([1, 'bomb'], [2, 'bomb'])).toBe(5 * 5);
    expect(cleared([-1, 'star'], [-1, 'star'])).toBe(56);
  });

  test('ice breaks layer by layer, collected gems count down, the last goal wins', () => {
    const map = Array(8).fill('.......'); map[7] = '211....';
    const b = base(); for (const [x, y] of [[0, 7], [1, 7], [2, 6]]) b[at(x, y)] = [1, null];
    const g = E.createGame({ level: { map, moves: 9, collect: { 1: 3 }, colors: 6 }, board: b, rng: () => 0.99 });
    expect(E.goalsLeft(g)).toEqual({ score: 0, collect: { 1: 3 }, ice: 4 });
    E.swap(g, at(2, 6), at(2, 7));
    expect(E.goalsLeft(g).collect).toEqual({ 1: 0 });
    expect(g.ice[at(0, 7)]).toBeLessThanOrEqual(1);
    expect([g.ice[at(1, 7)], g.ice[at(2, 7)]]).toEqual([0, 0]);
    expect(g.over).toBe(E.reached(g) ? 'won' : null);
  });

  test('stars by the moves left: a third for three, a sixth for two', () => {
    expect([[6, 18], [12, 18], [13, 18], [15, 18], [16, 18]].map(([used, moves]) => E.stars({ used, moves }))).toEqual([3, 3, 2, 2, 1]);
  });

  test('2000 random moves: the board is always full, without rows and with a move left', () => {
    const rnd = lcg(9);
    let g = E.createGame({ rng: rnd });
    for (let n = 0; n < 2000; n++) {
      const all = E.moves(g);
      if (!all.length || E.groups(g).length || g.cells.some(p => !p)) throw new Error(`broken board after move ${n}`);
      E.swap(g, ...all[Math.floor(rnd() * all.length)]);
    }
    expect(new Set(g.cells.map(p => p.id)).size).toBe(56);
  });

  test('every level can be won within its moves by a simple player', () => {
    expect(LEVELS).toHaveLength(40);
    const lost = LEVELS.map((l, i) => Array.from({ length: 12 }, (_, k) => play(l, 77 * i + k + 5, l.moves)).some(Number.isFinite) ? null : i + 1).filter(Boolean);
    expect(lost).toEqual([]);
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });
  const diag = page => page.evaluate(async () => { const x = await Tools.diag.text(), g = k => JSON.parse(x.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]); return { score: g('score'), used: g('used'), hint: g('hint'), cell: g('cell'), origin: g('origin'), busy: g('busy'), level: g('level') }; });
  const settle = async page => { for (let i = 0; i < 60; i++) { await page.clock.runFor(200); if (!(await diag(page)).busy) return; } };
  const middle = (d, box, i) => [box.x + d.origin[0] + (i % 7 + 0.5) * d.cell, box.y + d.origin[1] + (Math.floor(i / 7) + 0.5) * d.cell];
  async function swipe(page) {
    const d = await diag(page), box = await page.locator('#cv').boundingBox(), [ax, ay] = middle(d, box, d.hint[0]), [bx, by] = middle(d, box, d.hint[1]);
    await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by); await page.mouse.up();
    await settle(page);
  }

  test('swiping, tapping and keys swap gems; pause and resume keep the level', async ({ page }) => {
    await page.goto('/gem-swap/');
    await expect(page.locator('.lvl')).toHaveCount(40);
    await expect(page.locator('.lvl:enabled')).toHaveCount(1);
    await page.click('#btnStart');
    await expect(page.locator('body > header')).toBeHidden();
    await swipe(page);
    let d = await diag(page);
    expect(d.used).toBe(1);
    expect(d.score).toBeGreaterThanOrEqual(30);
    await expect(page.locator('#hudMoves')).toHaveText(`Züge ${LEVELS[0].moves - 1}`);
    const box = await page.locator('#cv').boundingBox();   // tap one, then its neighbour
    for (const i of d.hint) await page.mouse.click(...middle(d, box, i));
    await settle(page);
    d = await diag(page);
    expect(d.used).toBe(2);
    // Keyboard: the first arrow key shows the cursor at row 4, column 1
    await page.keyboard.press('ArrowUp');
    const [a, b] = d.hint, dy = Math.floor(a / 7) - 3;
    for (let i = 0; i < Math.abs(dy); i++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
    for (let i = 0; i < a % 7; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press(' ');
    await page.keyboard.press(b === a + 1 ? 'ArrowRight' : 'ArrowDown');
    await settle(page);
    expect((await diag(page)).used).toBe(3);
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await page.click('#btnStart');
    expect((await diag(page)).used).toBe(3);
  });

  test('winning gives stars and opens the next level', async ({ page }) => {
    await page.goto('/gem-swap/');
    await page.evaluate(() => { GemLevels[0].score = 30; });
    await page.click('#btnStart');
    await swipe(page);
    await expect(page.locator('#panelTitle')).toHaveText('Geschafft!');
    await expect(page.locator('#panelStars')).toHaveAttribute('aria-label', '3 von 3 Sternen');
    await expect(page.locator('#startLabel')).toHaveText('Nächstes Level');
    await page.click('#btnStart');
    expect((await diag(page)).level).toBe(2);
    await page.reload();
    await expect(page.locator('.lvl:enabled')).toHaveCount(2);
    await expect(page.locator('.lvl').first()).toHaveAttribute('aria-label', 'Level 1, 3 von 3 Sternen');
  });

  test('out of moves: play again', async ({ page }) => {
    await page.goto('/gem-swap/');
    await page.evaluate(() => { GemLevels[0].score = 1e6; GemLevels[0].moves = 1; });
    await page.click('#btnStart');
    await swipe(page);
    await expect(page.locator('#panelTitle')).toHaveText('Keine Züge mehr');
    await page.click('#btnStart');
    expect(await diag(page)).toMatchObject({ used: 0, level: 1 });
  });

  test('the endless game survives a reload; settings are kept', async ({ page }) => {
    await page.goto('/gem-swap/');
    await openMenuAt(page, '#optSound');
    await page.locator('#optSound').uncheck();
    await closeMenu(page);
    await page.click('[data-mode="endless"]');
    await page.click('#btnStart');
    await swipe(page);
    const { score } = await diag(page);
    expect(score).toBeGreaterThan(0);
    await page.reload();
    await expect(page.locator('#best')).toHaveText(`Bestwert: ${score.toLocaleString('de-DE')}`);
    await page.click('#btnStart');
    expect((await diag(page)).score).toBe(score);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gem-swap.state.v1')).sound)).toBe(false);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/gem-swap/');
      await expect(page.locator('#panelTitle')).toHaveText('Gem Swap');
      await expect(page.locator('.lvl').nth(1)).toHaveAttribute('aria-label', 'Level 2, still locked');
      await expect(page.locator('#btnStart')).toHaveText('Play');
    });
  });
});
