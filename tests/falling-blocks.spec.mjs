// Fallende Blöcke: rules checked against values worked out here (shapes and turns, 7-bag, walls, lock delay,
// rows and points, levels, hold, game over). In the page: buttons, keyboard and swipes move, turn and drop the
// block, pause freezes it, a finished game lands in the best list and survives a reload, settings, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('falling-blocks/engine.js', 'utf8'), { self: c, Math }); return c.BlocksEngine; })();
const { COLS, ROWS, HIDDEN } = E;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const sorted = cells => cells.map(c => c.join(',')).sort();
// Fill a board row (0 = top visible row) except the given columns
const fillRow = (g, y, gaps = []) => { for (let x = 0; x < COLS; x++) g.board[(y + HIDDEN) * COLS + x] = gaps.includes(x) ? 0 : 7; };
const setPiece = (g, type, rot, x, y) => { g.piece = { type, rot, x, y }; g.lockTimer = 0; g.lockResets = 0; g.fall = 0; };

test.describe('engine', () => {
  test('shapes: four cells each, four turns lead back, the long piece stands upright after one turn', () => {
    for (const type of E.TYPES) {
      expect(E.cellsOf(type, 0)).toHaveLength(4);
      expect(sorted(E.cellsOf(type, 4))).toEqual(sorted(E.cellsOf(type, 0)));
    }
    expect(sorted(E.cellsOf('I', 0))).toEqual(sorted([[0, 1], [1, 1], [2, 1], [3, 1]]));
    expect(sorted(E.cellsOf('I', 1))).toEqual(sorted([[2, 0], [2, 1], [2, 2], [2, 3]]));
    expect(sorted(E.cellsOf('T', 1))).toEqual(sorted([[1, 0], [1, 1], [2, 1], [1, 2]]));
    expect(sorted(E.cellsOf('O', 1))).toEqual(sorted(E.cellsOf('O', 0)));
  });

  test('7-bag: every block once in each group of seven', () => {
    const g = E.createGame({ rng: lcg(3) });
    const seq = [g.piece.type, ...g.queue];
    while (seq.length < 21) { E.hardDrop(g); g.board.fill(0); seq.push(g.queue[g.queue.length - 1]); }
    for (let k = 0; k < 21; k += 7) expect(seq.slice(k, k + 7).sort()).toEqual(E.TYPES.slice().sort());
  });

  test('a new block appears in the middle at the top and stops at the walls', () => {
    const g = E.createGame({ rng: lcg(1) });
    setPiece(g, 'T', 0, 3, 0);
    let n = 0;
    while (E.move(g, -1)) n++;
    expect(n).toBe(3);
    expect(Math.min(...E.cellsOf('T', 0).map(([x]) => g.piece.x + x))).toBe(0);
    while (E.move(g, 1)) n++;
    expect(Math.max(...E.cellsOf('T', 0).map(([x]) => g.piece.x + x))).toBe(COLS - 1);
  });

  test('turning next to the wall kicks the block back inside', () => {
    const g = E.createGame({ rng: lcg(1) });
    setPiece(g, 'I', 1, -2, 5);   // upright in the first column (cells at x = 0)
    expect(E.cellsOf('I', 1).every(([x]) => g.piece.x + x === 0)).toBe(true);
    expect(E.rotate(g, 1)).toBe(true);
    const xs = E.cellsOf('I', g.piece.rot).map(([x]) => g.piece.x + x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(COLS);
  });

  test('gravity: one row per fall time; resting on the floor it locks only after the lock delay', () => {
    const g = E.createGame({ rng: lcg(2) });
    setPiece(g, 'O', 0, 4, 0);
    E.step(g, E.fallTime(1) * 3 + 1e-6);
    expect(g.piece.y).toBe(3);
    setPiece(g, 'O', 0, 4, ROWS - 2);
    expect(E.step(g, E.LOCK_DELAY - 0.05)).toEqual([]);
    expect(E.step(g, 0.06)).toContain('lock');
    expect(E.at(g, 4, ROWS - 1)).toBe(E.TYPES.indexOf('O') + 1);
    expect(E.at(g, 5, ROWS - 2)).toBe(E.TYPES.indexOf('O') + 1);
  });

  test('four rows at once: 800 × level plus 2 per row dropped, the rows above move down', () => {
    const g = E.createGame({ rng: lcg(4), startLevel: 3 });
    for (let y = ROWS - 4; y < ROWS; y++) fillRow(g, y, [0]);
    g.board[(ROWS - 5 + HIDDEN) * COLS + 5] = 2;   // one cell above the full rows
    setPiece(g, 'I', 1, -2, 2);                      // upright over the gap in column 0
    const ev = E.hardDrop(g);
    const dropped = ROWS - 4 - 2;                    // from y = 2 down to y = ROWS − 4
    expect(ev).toEqual(expect.arrayContaining(['drop', 'lock', 'clear4']));
    expect(g.lines).toBe(4);
    expect(g.score).toBe(800 * 3 + 2 * dropped);
    expect(g.board.filter(Boolean)).toHaveLength(1);
    expect(E.at(g, 5, ROWS - 1)).toBe(2);
  });

  test('points for 1, 2 and 3 rows; every 10 rows the level goes up and blocks fall faster', () => {
    expect(E.LINE_POINTS).toEqual([0, 100, 300, 500, 800]);
    expect(E.fallTime(2)).toBeCloseTo(0.8 * 0.85, 10);
    expect(E.fallTime(20)).toBeLessThan(E.fallTime(10));
    const g = E.createGame({ rng: lcg(5) });
    g.lines = 9;
    fillRow(g, ROWS - 1, [0]);
    setPiece(g, 'I', 1, -2, ROWS - 4);
    const ev = E.hardDrop(g);
    expect(ev).toEqual(expect.arrayContaining(['clear1', 'level']));
    expect(g.level).toBe(2);
    expect(g.score).toBe(100);
  });

  test('soft drop scores a point per row; hold swaps once per block', () => {
    const g = E.createGame({ rng: lcg(6) });
    setPiece(g, 'O', 0, 4, 0);
    E.setSoft(g, true);
    E.step(g, 5 / E.SOFT_RATE + 1e-6);
    expect(g.piece.y).toBe(5);
    expect(g.score).toBe(5);
    E.setSoft(g, false);
    const first = g.piece.type, next = g.queue[0];
    expect(E.hold(g)).toBe(true);
    expect(g.hold).toBe(first);
    expect(g.piece.type).toBe(next);
    expect(E.hold(g)).toBe(false);          // only once until it locks
    E.hardDrop(g);
    expect(E.hold(g)).toBe(true);
    expect(g.piece.type).toBe(first);
  });

  test('the game ends when a new block has no room', () => {
    const g = E.createGame({ rng: lcg(7) });
    for (let y = 0; y < ROWS; y++) fillRow(g, y, [y % COLS]);
    setPiece(g, 'O', 0, 0, -2);
    const ev = E.hardDrop(g);
    expect(ev).toContain('over');
    expect(g.over).toBe(true);
    expect(E.step(g, 1)).toEqual([]);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return { piece: get('piece'), filled: get('filled'), score: get('score'), hold: get('hold'), cell: get('cell') };
};
async function finger(page, type, id, x, y) {
  await page.evaluate(([type, id, x, y]) => {
    const cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
      clientX: r.left + x, clientY: r.top + y, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  }, [type, id, x, y]);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 11; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('buttons shift, turn, hold and drop the block; pause freezes it', async ({ page }) => {
    await page.goto('/falling-blocks/');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert.');
    await page.click('#btnStart');
    await expect(page.locator('#well')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    let d = await diag(page);
    const [type, x] = d.piece;
    await page.click('#kLeft');
    await page.click('#kLeft');
    expect((await diag(page)).piece[1]).toBe(x - 2);
    await page.click('#kRight');
    expect((await diag(page)).piece[1]).toBe(x - 1);
    await page.click('#kRotate');
    expect((await diag(page)).piece[3]).toBe(type === 'O' ? 0 : 1);
    await page.click('#kHold');
    d = await diag(page);
    expect(d.hold).toBe(type);
    await page.click('#kDrop');
    d = await diag(page);
    expect(d.filled).toBe(4);
    expect(d.score).toBeGreaterThan(30);   // 2 points per row, the block fell from the top
    await expect(page.locator('#hudScore')).toHaveText(String(d.score));
    // Pause: nothing falls
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    const frozen = (await diag(page)).piece;
    await page.clock.runFor(3000);
    expect((await diag(page)).piece).toEqual(frozen);
    await page.click('#btnStart');
    await page.clock.runFor(2000);
    expect((await diag(page)).piece[2]).toBeGreaterThan(frozen[2]);
  });

  test('keyboard: arrows shift, up turns, space drops, P pauses', async ({ page }) => {
    await page.goto('/falling-blocks/');
    await page.click('#btnStart');
    const x = (await diag(page)).piece[1];
    await page.keyboard.press('ArrowRight');
    expect((await diag(page)).piece[1]).toBe(x + 1);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');
    expect((await diag(page)).filled).toBe(4);
    await page.keyboard.press('p');
    await expect(page.locator('#well')).toHaveAttribute('data-phase', 'paused');
  });

  test('swipes: drag sideways shifts by cells, a tap turns, a quick swipe down drops', async ({ page }) => {
    await page.goto('/falling-blocks/');
    await page.click('#btnStart');
    const { cell, piece } = await diag(page);
    await finger(page, 'pointerdown', 1, 100, 200);
    await finger(page, 'pointermove', 1, 100 + cell * 2.4, 202);
    await finger(page, 'pointerup', 1, 100 + cell * 2.4, 202);
    let d = await diag(page);
    expect(d.piece[1]).toBe(piece[1] + 2);
    expect(d.piece[3]).toBe(0);
    await finger(page, 'pointerdown', 2, 100, 200);
    await finger(page, 'pointerup', 2, 101, 201);
    d = await diag(page);
    expect(d.piece[3]).toBe(piece[0] === 'O' ? 0 : 1);
    // Quick swipe down (the events come within a few milliseconds)
    await finger(page, 'pointerdown', 3, 100, 100);
    await finger(page, 'pointermove', 3, 100, 100 + cell * 3);
    await finger(page, 'pointerup', 3, 100, 100 + cell * 3);
    expect((await diag(page)).filled).toBe(4);
  });

  test('a finished game goes into the best list and survives a reload; settings are kept', async ({ page }) => {
    await page.goto('/falling-blocks/');
    await openMenuAt(page, '#optLevel [data-v="5"]');
    await page.click('#optLevel [data-v="5"]');
    await page.locator('#optSound').uncheck();
    await page.locator('#optVibrate').uncheck();
    await page.locator('#optGhost').uncheck();
    await closeMenu(page);
    await page.click('#btnStart');
    await expect(page.locator('#hudLevel')).toHaveText('Stufe 5');
    // Dropping every block straight down stacks them in the middle until there is no room
    for (let n = 0; n < 40 && await page.locator('#well').getAttribute('data-phase') === 'play'; n++) await page.click('#kDrop');
    await expect(page.locator('#well')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Neuer Bestwert!');
    const score = Number(await page.locator('#panelScore').textContent());
    expect(score).toBeGreaterThan(0);
    await expect(page.locator('#startLabel')).toHaveText('Nochmal');
    await expect(page.locator('#status')).toHaveText(`Spiel vorbei: ${score} Punkte, 0 Reihen.`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('falling-blocks.settings.v1')));
    expect(saved).toMatchObject({ startLevel: 5, ghost: false, buttons: true, sound: false, vibrate: false });
    expect(saved.best).toHaveLength(1);
    expect(saved.best[0]).toMatchObject({ score, lines: 0, level: 5 });
    await page.reload();
    await expect(page.locator('#best')).toHaveText(`Bestwert: ${score}`);
    await openMenuAt(page, '#bestList');
    await expect(page.locator('#bestList li')).toHaveCount(1);
    await expect(page.locator('#bestList .name')).toHaveText(`${score} Punkte · 0 Reihen · Stufe 5`);
    await expect(page.locator('#optLevel [data-v="5"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the buttons under the board can be turned off', async ({ page }) => {
    await page.goto('/falling-blocks/');
    await expect(page.locator('#pad')).toBeVisible();
    await openMenuAt(page, '#optButtons');
    await page.locator('#optButtons').uncheck();
    await closeMenu(page);
    await expect(page.locator('#pad')).toBeHidden();
    await page.reload();
    await expect(page.locator('#pad')).toBeHidden();
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/falling-blocks/');
      await expect(page.locator('#panelTitle')).toHaveText('Falling Blocks');
      await expect(page.locator('#best')).toHaveText('No best score yet.');
      await expect(page.locator('#kDrop')).toHaveAttribute('aria-label', 'Drop');
      await page.click('#btnStart');
      await expect(page.locator('#hudLevel')).toHaveText('Level 1');
      await expect(page.locator('#hudLines')).toHaveText('0 rows');
    });
  });
});
