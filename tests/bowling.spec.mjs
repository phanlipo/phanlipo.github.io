// Bowling & Kegeln: scoring against sheets added up by hand, turns, the physics (gutter, bumpers, spin, a pin that falls
// back), the computer's strengths. In the page: throwing with the button, by swipe and with keys, a game that survives a
// reload, end of a game with best result, group and computer turns, English. The page tests stop the page's clock and
// fix Math.random so that a throw does not deviate.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, menuClosed, onDialog } from './helpers.mjs';

const ctx = {};
for (const f of ['engine.js', 'rules.js']) vm.runInNewContext(readFileSync(`bowling/${f}`, 'utf8'), { self: ctx, Math, Object });
const E = ctx.BowlEngine, R = ctx.BowlRules;
const LS = 'bowling.settings.v1', LS_GAME = 'bowling.game.v1';
const plain = v => JSON.parse(JSON.stringify(v));
const first = n => Array.from({ length: n }, (_, i) => i);
// Same sequence of random numbers in every run
const random = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

test.describe('rules', () => {
  test('bowling: totals per frame', () => {
    const totals = rolls => plain(R.frames(rolls).map(f => f.total));
    expect(totals(Array(12).fill(10))).toEqual([30, 60, 90, 120, 150, 180, 210, 240, 270, 300]);
    expect(totals(Array(21).fill(5)).at(-1)).toBe(150);
    // X | 7/ | 9– | X | –8 | 8/ | –6 | X | X | X81
    const rolls = [10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1];
    expect(totals(rolls)).toEqual([20, 39, 48, 66, 74, 84, 90, 120, 148, 167]);
    expect(R.score('bowling', rolls)).toBe(167);
    expect(plain(R.frames(rolls).map(f => R.marks(f.rolls).join('')))).toEqual(['X', '7/', '9–', 'X', '–8', '8/', '–6', 'X', 'X', 'X81']);
    // Open strike and spare: no total yet, but the pins count in the score
    expect(totals([10, 3]).slice(0, 2)).toEqual([null, null]);
    expect(R.score('bowling', [10, 3])).toBe(16);
    expect(totals([4, 6]).slice(0, 1)).toEqual([null]);
    expect(plain(R.marks([0, 10]))).toEqual(['–', '/']);
  });

  test('bowling: frames, pins set up again, up to three throws in the tenth', () => {
    const m = R.create('bowling', 2);
    expect(R.enter(m, first(7))).toMatchObject({ n: 7, kind: 'pins', turnOver: false });
    expect(plain(m.players[0].left)).toEqual([7, 8, 9]);
    expect(R.enter(m, [7, 8, 9])).toMatchObject({ n: 3, kind: 'spare', turnOver: true });
    expect(m.turn).toBe(1);
    expect(R.enter(m, first(10))).toMatchObject({ kind: 'strike', strikes: 1, turnOver: true });
    expect(m.turn).toBe(0);
    expect(m.players[0].left).toHaveLength(10);
    const s = R.create('bowling', 1);
    for (let i = 1; i <= 12; i++) expect(R.enter(s, first(10))).toMatchObject({ kind: 'strike', strikes: i, over: i === 12 });
    const t = R.create('bowling', 1);
    for (let i = 0; i < 18; i++) R.enter(t, [0]);
    R.enter(t, first(10));
    expect(R.enter(t, first(4))).toMatchObject({ kind: 'pins', over: false });
    expect(R.enter(t, [4, 5, 6, 7, 8, 9])).toMatchObject({ kind: 'spare', over: true });
    expect(R.score('bowling', t.players[0].rolls)).toBe(9 + 20);   // pin 1 falls once per frame, then strike + 4 + 6
  });

  test('ninepins: all nine again in the first half, clearing in the second, turns of five', () => {
    const m = R.create('kegeln', 2), p = m.players[0];
    expect(R.enter(m, first(9))).toMatchObject({ kind: 'nine' });
    expect(R.enter(m, [0, 1, 2, 3, 5, 6, 7, 8])).toMatchObject({ n: 8, kind: 'wreath' });
    expect(R.enter(m, first(8))).toMatchObject({ n: 8, kind: 'pins' });
    expect(p.left).toHaveLength(9);
    expect(R.enter(m, [])).toMatchObject({ n: 0, kind: 'miss', turnOver: false });
    expect(R.enter(m, [0])).toMatchObject({ turnOver: true });
    for (let i = 0; i < 5; i++) R.enter(m, []);
    for (let i = 0; i < 5; i++) R.enter(m, []);
    for (let i = 0; i < 5; i++) R.enter(m, []);
    expect([m.turn, p.rolls.length]).toEqual([0, 10]);
    expect(R.enter(m, first(6))).toMatchObject({ n: 6 });
    expect(plain(p.left)).toEqual([6, 7, 8]);
    expect(R.enter(m, [6, 7, 8])).toMatchObject({ n: 3, kind: 'cleared' });
    expect(p.left).toHaveLength(9);
    expect(R.score('kegeln', p.rolls)).toBe(9 + 8 + 8 + 0 + 1 + 9);
    expect(R.valid(plain(m))).toBe(true);
    expect(R.valid({ ...plain(m), turn: 2 })).toBe(false);
    expect(R.valid({ ...plain(m), players: [{ rolls: [11], left: [0] }] })).toBe(false);
  });
});

test.describe('engine', () => {
  const shot = o => ({ x: 0, target: 0, spin: 0, speed: 8, ...o });
  test('a ball outside the pins hits nothing; the gutter swallows it, bumpers bring it back', () => {
    for (const game of ['bowling', 'kegeln']) {
      const w = E.createThrow(game, E.all(game), shot({ target: 1.6 }));
      expect(plain(E.run(w))).toEqual([]);
      expect(w.ball.gutter).toBe(1);
      const b = E.createThrow(game, E.all(game), shot({ target: 1 }), true);
      expect(E.run(b).length).toBeGreaterThan(0);
      expect(b.ball.gutter).toBe(0);
    }
  });

  test('straight without spin, curved with it; mirrored throws knock over mirrored pins', () => {
    const at = spin => { const w = E.createThrow('bowling', [], shot({ x: 0.2, target: -0.1, spin })); while (w.ball.y < 18.29) E.step(w); return w.ball.x; };
    expect(at(0)).toBeCloseTo(-0.1, 2);
    expect(at(1)).toBeGreaterThan(0.2);
    expect(at(-0.5)).toBeLessThan(-0.25);
    const mirror = [0, 2, 1, 5, 4, 3, 9, 8, 7, 6], run = target => plain(E.run(E.createThrow('bowling', [6, 9], shot({ target }))));
    expect(run(-0.45)).toEqual([6]);
    expect(run(0.45)).toEqual([6].map(i => mirror[i]));
  });

  test('a thin touch moves a pin that then falls back onto its foot', () => {
    const w = E.createThrow('bowling', [0], shot({ target: 0.1645, speed: 5.5 }));
    let most = 0;
    while (!w.done) { E.step(w); most = Math.max(most, w.pins[0].tilt); }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThan(0.2);
    expect(w.pins[0].tilt).toBe(0);
    expect(plain(E.knocked(w))).toEqual([]);
  });

  test('next to the front pin is better than far off; strikes are possible, not certain; every throw ends', () => {
    const from = (a, b) => first(20).map(i => { const w = E.createThrow('bowling', E.all('bowling'), shot({ x: (i % 5 - 2) * 0.08, target: a + (b - a) * i / 19, speed: 7 + i % 4 })), n = E.run(w).length; expect(w.time).toBeLessThan(10); return n; });
    const mean = a => a.reduce((x, y) => x + y) / a.length, pocket = from(0.04, 0.1);
    expect(mean(pocket)).toBeGreaterThan(8);
    expect(mean(from(0.3, 0.4))).toBeLessThan(6);
    const strikes = pocket.filter(n => n === 10).length;
    expect(strikes).toBeGreaterThan(3);
    expect(strikes).toBeLessThan(20);
  });

  test('the stronger computer scores more', () => {
    const mean = level => {
      const rng = random();
      let s = 0;
      for (let k = 0; k < 4; k++) {
        const m = R.create('bowling', 1);
        while (!R.over(m)) R.enter(m, E.run(E.createThrow('bowling', m.players[0].left, E.plan('bowling', m.players[0].left, level, rng))));
        s += R.score('bowling', m.players[0].rolls) / 4;
      }
      return s;
    };
    const easy = mean('easy'), hard = mean('hard');
    expect(easy).toBeGreaterThan(50);
    expect(hard).toBeGreaterThan(easy + 20);
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    // 0.25: the random deviation of a throw becomes 0 (cosine of a quarter turn)
    await page.addInitScript(() => { Math.random = () => 0.25; });
    await page.setViewportSize({ width: 375, height: 740 });
  });
  const open = async (page, settings = {}, game = null) => {
    await page.addInitScript(([a, b, s, g]) => {
      if (localStorage.getItem(a)) return;
      localStorage.setItem(a, s); if (g) localStorage.setItem(b, g);
    }, [LS, LS_GAME, JSON.stringify({ sound: false, vibrate: false, ...settings }), game && JSON.stringify(game)]);
    await page.goto('/bowling/');
    await page.clock.pauseAt(60000);
  };
  const act = page => page.locator('#lane').getAttribute('data-act');
  // Lets the ball roll until the result is shown
  const shown = async page => {
    for (let i = 0; i < 60 && await act(page) !== 'show'; i++) await page.clock.runFor(250);
    expect(await act(page)).toBe('show');
  };
  // The line starts at the far left: pressing twice at once from the left edge rolls into the gutter
  const gutterBall = async page => {
    await page.locator('#cv').focus();
    for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowLeft');
    await page.click('#btnThrow');
    await page.click('#btnThrow');
    await shown(page);
  };
  const cells = page => page.locator('#sheet .marks:not(.no)').allTextContents();

  test('button: the line swings, the second press throws; gutter; result on the sheet, kept over a reload', async ({ page }) => {
    await open(page);
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert');
    await page.click('#btnStart');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#msg')).toContainText('Hochwischen wirft');
    await expect(page.locator('#btnThrow')).toHaveText('Zielen');
    await page.click('#btnThrow');
    await expect(page.locator('#btnThrow')).toHaveText('Werfen');
    await page.clock.runFor(650);   // a quarter of the sweep: the middle
    await page.click('#btnThrow');
    expect(await act(page)).toBe('roll');
    await expect(page.locator('#btnThrow')).toBeDisabled();
    await shown(page);
    const n = 10 - await page.locator('#rack .up').count();
    expect(n).toBeGreaterThan(4);
    await expect(page.locator('#flash')).toHaveText(n === 10 ? 'Strike!' : `${n} Pins`);
    expect(await cells(page)).toEqual([n === 10 ? 'X' : String(n)]);
    await page.reload();
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#msg')).toHaveText('Spiel fortgesetzt.');
    expect(await cells(page)).toEqual([n === 10 ? 'X' : String(n)]);
    await gutterBall(page);
    expect((await cells(page)).join(' ')).toMatch(/–$/);
  });

  test('swipe up throws in its direction, sideways moves the ball, pulling back cancels', async ({ page }) => {
    await open(page);
    await page.click('#btnStart');
    const b = await page.locator('#cv').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * 0.8;
    const line = async () => { const d = await page.evaluate(() => Tools.diag.text()); return { x: Number(d.match(/^ballX: (.*)$/m)[1]), throws: [...d.matchAll(/throw .*?"target":(-?[\d.]+)/g)].map(m => Number(m[1])) }; };
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 20, y); await page.mouse.move(x + 50, y - 5); await page.mouse.up();
    expect((await line()).x).toBeGreaterThan(0.15);
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 20, y); await page.mouse.move(x - 50, y); await page.mouse.up();
    expect(Math.abs((await line()).x)).toBeLessThan(0.02);
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 100); await page.mouse.move(x, y - 5); await page.mouse.up();
    expect(await act(page)).toBe('aim');
    await expect(page.locator('#msg')).toHaveText('Schneller nach oben wischen, um zu werfen.');
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 10, y - 80); await page.mouse.move(x + 20, y - 160); await page.mouse.up();
    expect(await act(page)).toBe('roll');
    const { throws } = await line();
    expect(throws).toHaveLength(1);
    expect(throws[0]).toBeGreaterThan(0.1);
    expect(throws[0]).toBeLessThan(0.7);
  });

  test('last throw of a game: score, best result; not counted with bumpers', async ({ page }) => {
    // Eleven strikes and a gutter ball: 8 · 30 + 30 + 20 = 290
    const game = { mode: 'solo', level: 'medium', bumped: false, match: { game: 'bowling', turn: 0, players: [{ rolls: Array(11).fill(10), left: first(10) }] } };
    await open(page, { best: { bowling: 120 } }, game);
    await expect(page.locator('#msg')).toHaveText('Spiel fortgesetzt.');
    await gutterBall(page);
    await expect(page.locator('#flash')).toHaveText('Rinne!');
    await page.clock.runFor(2500);
    await expect(page.locator('#panelTitle')).toHaveText('290 Punkte');
    await expect(page.locator('#best')).toHaveText('Neuer Bestwert!');
    expect(await page.evaluate(k => localStorage.getItem(k), LS_GAME)).toBeNull();
    await page.reload();
    await expect(page.locator('#best')).toHaveText('Bestwert: 290');
    await openMenuAt(page, '#btnClearBest');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnClearBest');
    await expect(page.locator('#toast')).toHaveText('Bestwerte gelöscht');
    await menuClosed(page);
    await page.evaluate(([k, g]) => localStorage.setItem(k, g), [LS_GAME, JSON.stringify({ ...game, bumped: true })]);
    await page.reload();
    await gutterBall(page);
    await page.clock.runFor(2500);
    await expect(page.locator('#panelTitle')).toHaveText('290 Punkte');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert');
  });

  test('against the computer: it throws by itself after your frame', async ({ page }) => {
    await open(page, { mode: 'cpu', level: 'hard' });
    await page.click('#btnStart');
    await gutterBall(page); await page.clock.runFor(2500);
    await gutterBall(page); await page.clock.runFor(2200);
    await expect(page.locator('#players .pl').nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#btnThrow')).toBeDisabled();
    await shown(page);
    await expect(page.locator('#players .pl').nth(0).locator('b')).toHaveText('0');
    expect(Number(await page.locator('#players .pl').nth(1).locator('b').textContent())).toBeGreaterThan(0);
  });

  test('ninepins in a group: names, five throws in a row, winner; new game asks', async ({ page }) => {
    const rolls = n => Array(n).fill(4);
    await open(page, { game: 'kegeln', mode: 'group', count: 3, names: ['Ada', '', 'Cem'] }, { mode: 'group', level: 'medium', bumped: false,
      match: { game: 'kegeln', turn: 2, players: [{ rolls: rolls(20), left: first(9) }, { rolls: [...rolls(19), 9], left: first(9) }, { rolls: rolls(19), left: [4] }] } });
    await expect(page.locator('#players .name')).toHaveText(['Ada', 'Spieler 2', 'Cem']);
    await expect(page.locator('#players b')).toHaveText(['80', '85', '76']);
    await expect(page.locator('#rack')).toHaveAttribute('aria-label', 'Es stehen 1: 5');
    await gutterBall(page);
    await expect(page.locator('#msg')).toHaveText('Cem: Pudel!');
    await page.clock.runFor(2500);
    await expect(page.locator('#panelTitle')).toHaveText('Spieler 2 gewinnt');
    await expect(page.locator('#places li')).toHaveText(['1.Spieler 285', '2.Ada80', '3.Cem76']);
    await page.click('#btnStart');
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('#players .pl').nth(0)).toHaveAttribute('aria-current', 'true');
      await gutterBall(page); await page.clock.runFor(2500);
    }
    await expect(page.locator('#msg')).toHaveText('Spieler 2: in die Vollen, Wurf 1 von 20');
    await openMenuAt(page, '#btnNew');
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#panel')).toBeHidden();
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#panel')).toBeVisible();
  });

  test('held sideways the start button is in sight and the controls stand next to the lane', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await open(page, { mode: 'cpu' });
    await expect(page.locator('#btnStart')).toBeInViewport({ ratio: 1 });
    await page.click('#btnStart');
    const c = await page.locator('#cv').boundingBox(), b = await page.locator('#btnThrow').boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(c.x + c.width);
    expect(b.y + b.height).toBeLessThanOrEqual(360);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await open(page, { game: 'kegeln' });
      await expect(page.locator('#panelTitle')).toHaveText('Bowling & Ninepins');
      await expect(page.locator('#rules')).toHaveText('10 throws at all nine, 10 clearing');
      await page.click('#btnStart');
      await gutterBall(page);
      await expect(page.locator('#flash')).toHaveText('Gutter!');
      await expect(page.locator('#sheet')).toHaveAttribute('aria-label', 'You, full 1: – = 0');
    });
  });
});
