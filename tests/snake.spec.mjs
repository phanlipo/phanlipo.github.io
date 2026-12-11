// Schlange: rules checked against values worked out here (moving, turning without reversing, the queue of turns,
// eating and growing, walls vs. open edge, biting itself, following the own tail, speed per bite, winning on a
// full field). In the page: arrow buttons, keyboard and swipes steer, pause freezes, a crash ends the game with
// the best score per speed and edge, settings, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('snake/engine.js', 'utf8'), { self: c, Math }); return c.SnakeEngine; })();
const { COLS, ROWS } = E;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const fresh = opts => { const g = E.createGame({ rng: lcg(1), ...opts }); g.food = [0, 0]; return g; };

test.describe('engine', () => {
  test('the snake starts with three cells moving right and moves one cell per step', () => {
    const g = fresh();
    expect(g.body).toEqual([[4, 9], [3, 9], [2, 9]]);
    expect(E.advance(g)).toEqual(['move']);
    expect(g.body).toEqual([[5, 9], [4, 9], [3, 9]]);
  });

  test('turns: no reversing, no repeats, up to three queued and taken one per step', () => {
    const g = fresh();
    expect(E.turn(g, 'left')).toBe(false);    // would reverse
    expect(E.turn(g, 'right')).toBe(false);   // already going right
    expect(E.turn(g, 'up')).toBe(true);
    expect(E.turn(g, 'down')).toBe(false);    // reverse of the queued turn
    expect(E.turn(g, 'left')).toBe(true);
    expect(E.turn(g, 'down')).toBe(true);
    expect(E.turn(g, 'right')).toBe(false);   // queue full
    E.advance(g); expect(g.body[0]).toEqual([4, 8]);
    E.advance(g); expect(g.body[0]).toEqual([3, 8]);
    E.advance(g); expect(g.body[0]).toEqual([3, 9]);
  });

  test('eating: a point, one cell longer on the next step, new food on a free cell', () => {
    const g = fresh();
    g.food = [5, 9];
    expect(E.advance(g)).toEqual(['move', 'eat']);
    expect(g.score).toBe(1);
    expect(g.body).toHaveLength(3);
    E.advance(g);
    expect(g.body).toHaveLength(4);
    expect(g.body.some(([x, y]) => x === g.food[0] && y === g.food[1])).toBe(false);
  });

  test('walls end the game; with the open edge the snake comes out on the other side', () => {
    let g = fresh();
    const steps = COLS - 1 - 4;
    for (let k = 0; k < steps; k++) expect(E.advance(g)).toEqual(['move']);
    expect(E.advance(g)).toEqual(['over']);
    expect(g.over).toBe(true);
    g = fresh({ walls: 'wrap' });
    for (let k = 0; k <= steps; k++) E.advance(g);
    expect(g.over).toBe(false);
    expect(g.body[0]).toEqual([0, 9]);
    E.turn(g, 'up');
    for (let k = 0; k < 10; k++) E.advance(g);
    expect(g.body[0]).toEqual([0, (9 - 10 + ROWS) % ROWS]);
  });

  test('biting itself ends the game; moving into the cell the tail just leaves does not', () => {
    // A square of four: right, down, left, up – the head follows the tail
    let g = fresh();
    g.body = [[5, 5], [4, 5], [4, 6], [5, 6]];
    g.dir = 'up';
    E.turn(g, 'right');   // to (6,5)
    E.advance(g);
    E.turn(g, 'down'); E.advance(g);   // (6,6)
    E.turn(g, 'left'); E.advance(g);   // (5,6): the tail left it this step
    expect(g.over).toBe(false);
    // Five cells long: the head runs into its body
    g = fresh();
    g.body = [[5, 5], [4, 5], [3, 5], [3, 6], [4, 6], [5, 6], [6, 6]];
    g.dir = 'right';
    E.turn(g, 'down'); E.advance(g);   // (5,6) is body
    expect(g.over).toBe(true);
  });

  test('speed: cells per second from the setting, a little faster per bite up to a limit', () => {
    const g = fresh({ speed: 'slow' });
    expect(E.rate(g)).toBe(E.SPEEDS.slow);
    g.score = 10;
    expect(E.rate(g)).toBeCloseTo(E.SPEEDS.slow + 10 * E.SPEEDUP, 10);
    g.score = 1000;
    expect(E.rate(g)).toBe(E.SPEEDS.slow + E.MAX_SPEEDUP);
    const h = fresh({ speed: 'fast' });
    const ev = E.step(h, 3 / E.SPEEDS.fast + 1e-9);
    expect(ev).toEqual(['move', 'move', 'move']);
  });

  test('the last free cell eaten: the field is full and the game is won', () => {
    const g = fresh();
    // The snake covers every cell but (1,0); its head at (2,0) heads left, still growing from the bite before
    const rest = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!(y === 0 && x <= 2)) rest.push([x, y]);
    g.body = [[2, 0], ...rest, [0, 0]];
    g.dir = 'left'; g.grow = 1; g.food = [1, 0];
    const ev = E.advance(g);
    expect(ev).toEqual(['move', 'eat', 'won']);
    expect(g.body).toHaveLength(COLS * ROWS);
    expect(g.won).toBe(true);
    expect(g.over).toBe(true);
    expect(E.step(g, 1)).toEqual([]);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return { head: get('head'), dir: get('dir'), score: get('score'), length: get('length'), cell: get('cell') };
};
async function finger(page, type, x, y) {
  await page.evaluate(([type, x, y]) => {
    const cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
      clientX: r.left + x, clientY: r.top + y, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  }, [type, x, y]);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('arrow buttons and keys steer; pause freezes the snake', async ({ page }) => {
    await page.goto('/snake/');
    await page.click('#speeds [data-speed="slow"]');
    await page.click('#btnStart');
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    await page.click('#kUp');
    await page.clock.runFor(1000);   // 5 cells per second
    let d = await diag(page);
    expect(d.dir).toBe('up');
    expect(d.head[1]).toBeLessThan(9);
    await page.keyboard.press('ArrowLeft');
    await page.clock.runFor(200);
    d = await diag(page);
    expect(d.dir).toBe('left');
    await page.keyboard.press('ArrowRight');   // reverse: ignored
    await page.clock.runFor(200);
    expect((await diag(page)).dir).toBe('left');
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#speeds')).toBeHidden();
    const frozen = (await diag(page)).head;
    await page.clock.runFor(2000);
    expect((await diag(page)).head).toEqual(frozen);
    await page.click('#btnStart');
    await page.clock.runFor(250);
    expect((await diag(page)).head[0]).toBeLessThan(frozen[0]);
  });

  test('a swipe on the field steers; several turns with one finger', async ({ page }) => {
    await page.goto('/snake/');
    await page.click('#speeds [data-speed="slow"]');
    await page.click('#btnStart');
    const { cell } = await diag(page);
    await finger(page, 'pointerdown', 150, 200);
    await finger(page, 'pointermove', 152, 200 + cell * 1.2);   // down
    await page.clock.runFor(450);
    expect((await diag(page)).dir).toBe('down');
    await finger(page, 'pointermove', 152 + cell * 1.2, 200 + cell * 1.3);   // then right, same finger
    await finger(page, 'pointerup', 152 + cell * 1.2, 200 + cell * 1.3);
    await page.clock.runFor(450);
    expect((await diag(page)).dir).toBe('right');
  });

  test('crashing into the wall ends the game; the best score is kept per speed and edge', async ({ page }) => {
    await page.goto('/snake/');
    await openMenuAt(page, '#optSound');
    await page.locator('#optSound').uncheck();
    await page.locator('#optVibrate').uncheck();
    await closeMenu(page);
    await page.click('#walls [data-walls="solid"]');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Mittel, Wände).');
    await page.click('#btnStart');
    // Steer greedily towards the food until it has eaten once, then let it run into a wall
    const state = () => page.evaluate(async () => { const txt = await Tools.diag.text(), g = k => JSON.parse(txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]); return { head: g('head'), food: g('food'), score: g('score') }; });
    const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
    let dir = 'right';
    for (let n = 0; n < 200; n++) {
      const { head, food, score } = await state();
      if (score > 0) break;
      const want = food[0] > head[0] ? 'right' : food[0] < head[0] ? 'left' : food[1] > head[1] ? 'down' : 'up';
      let next = want === opposite[dir] ? (head[1] > 1 ? 'up' : 'down') : want;
      if (food[0] === head[0] && opposite[dir] === want) next = head[0] > 1 ? 'left' : 'right';
      if (next !== dir) { await page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[next]); dir = next; }
      await page.clock.runFor(100);
    }
    await page.clock.runFor(10000);
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'over');
    const score = Number(await page.locator('#panelScore').textContent());
    await expect(page.locator('#panelTitle')).toHaveText(score ? 'Neuer Bestwert!' : 'Zusammengestoßen');
    await expect(page.locator('#startLabel')).toHaveText('Nochmal');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('snake.settings.v1')));
    expect(saved).toMatchObject({ speed: 'normal', walls: 'solid', sound: false, vibrate: false });
    expect(saved.best).toEqual(score ? { 'normal-solid': score } : {});
    if (score) {
      await page.reload();
      await expect(page.locator('#best')).toHaveText(`Bestwert (Mittel, Wände): ${score}`);
      await page.click('#walls [data-walls="wrap"]');
      await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Mittel, Offen).');
    }
    expect(score).toBeGreaterThan(0);
  });

  test('open edge: the snake does not crash at the edge', async ({ page }) => {
    await page.goto('/snake/');
    await page.click('#walls [data-walls="wrap"]');
    await expect(page.locator('#panelText')).toContainText('gegenüber wieder heraus');
    await page.click('#btnStart');
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(4000);   // 30+ cells: around the field and back
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'play');
  });

  test('the arrow buttons can be turned off', async ({ page }) => {
    await page.goto('/snake/');
    await expect(page.locator('#pad')).toBeVisible();
    await openMenuAt(page, '#optButtons');
    await page.locator('#optButtons').uncheck();
    await closeMenu(page);
    await expect(page.locator('#pad')).toBeHidden();
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/snake/');
      await expect(page.locator('#panelTitle')).toHaveText('Snake');
      await expect(page.locator('#best')).toHaveText('No best score yet (medium, walls).');
      await expect(page.locator('#kUp')).toHaveAttribute('aria-label', 'Up');
      await page.click('#btnStart');
      await expect(page.locator('#hudSpeed')).toHaveText('medium');
    });
  });
});
