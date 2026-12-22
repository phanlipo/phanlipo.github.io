// Glockenwurf: the engine against values worked out here (flight, preview, breaking, ringing, splitting, stars), every
// level stands still by itself and can be won within par with a stored solution (scripts/bell-solve.mjs). In the page:
// pull and let go, cancel, keyboard, splitting by tap, won and lost, stars survive a reload, level choice, English.
// The page tests stop the page's clock.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';

const ctx = {};
for (const f of ['engine.js', 'levels.js']) vm.runInNewContext(readFileSync(`bell-toss/${f}`, 'utf8'), { self: ctx, Math });
const E = ctx.BellEngine, LEVELS = ctx.BellLevels;
const LS = 'bell-toss.settings.v1';

// Per level: [angle, power, time of the split] for each ball
const SOLUTIONS = [
  [[19, 0.94]], [[4, 0.91]], [[68, 0.76]], [[67, 0.85], [1, 0.99]], [[65, 0.72, 0.3]],
  [[19, 0.94]], [[7, 0.84], [50, 0.65]], [[69, 0.85]], [[44, 0.66]], [[19, 0.94]],
  [[36, 0.84], [45, 0.88]], [[66, 0.89]], [[75, 0.91, 0.53]], [[53, 0.8], [1, 0.99]], [[19, 0.63]],
];
function fly(g, splitAt) {
  const events = [];
  while (g.phase === 'fly') { if (splitAt && g.shotTime >= splitAt) E.split(g); events.push(...E.step(g)); }
  return events;
}
const level = o => ({ balls: ['clay'], par: 1, bells: [[18, 0]], ...o });
const ball = g => g.bodies.find(b => b.kind === 'ball');

test.describe('engine', () => {
  test('a ball follows the parabola, and the preview shows it', () => {
    const g = E.createGame(level());
    E.shoot(g, 45, 0.5);
    // 4 + 12 · 0.5 = 10 m/s, at 45° 7.0711 each way; after 0.5 s (60 steps)
    for (let i = 0; i < 60; i++) E.step(g);
    expect(ball(g).x).toBeCloseTo(2 + 7.0711 * 0.5, 2);
    expect(Math.abs(ball(g).y - (1.3 + 7.0711 * 0.5 - 9.8 * 0.25 / 2))).toBeLessThan(0.03);
    const [x, y] = E.preview('clay', 45, 0.5, 1, 0.5)[0];
    expect(x).toBeCloseTo(5.5355, 3);
    expect(y).toBeCloseTo(3.6105, 3);
    // Iron leaves 14 % slower
    expect(Math.hypot(...Object.values(E.velocity('iron', 45, 0.5)))).toBeCloseTo(8.6, 6);
  });

  test('glass breaks, stone does not; a gentle touch does not ring a bell, a hard one does', () => {
    const broken = mat => { const g = E.createGame(level({ blocks: [[mat, 6, 0, 0.4, 2.5]] })); E.shoot(g, 5, 0.9); return fly(g).some(e => e.type === 'break'); };
    expect(broken('glass')).toBe(true);
    expect(broken('stone')).toBe(false);
    for (const [v, rung] of [[1, false], [4, true]]) {
      const g = E.createGame(level({ bells: [[8, 3, 'hang']] }));
      E.shoot(g, 0, 0);
      Object.assign(ball(g), { x: 7.3, y: 3.2, vx: v, vy: 0 });
      for (let i = 0; i < 40; i++) E.step(g);
      expect(E.rungCount(g), `${v} m/s`).toBe(rung ? 1 : 0);
    }
  });

  test('the triplet splits once in flight, not after a hit; other balls do not split', () => {
    const g = E.createGame(level({ balls: ['trio'] }));
    expect(E.split(g)).toBe(false);
    E.shoot(g, 45, 0.5); E.step(g);
    expect(E.split(g)).toBe(true);
    expect(g.bodies.filter(b => b.kind === 'ball')).toHaveLength(3);
    expect(E.split(g)).toBe(false);
    const h = E.createGame(level({ balls: ['trio'] }));
    E.shoot(h, -10, 0.2);
    for (let i = 0; i < 120; i++) E.step(h);
    expect(E.split(h)).toBe(false);
    const c = E.createGame(level()); E.shoot(c, 45, 0.5); E.step(c);
    expect(E.split(c)).toBe(false);
  });

  test('stars: three within par, one less per further ball, at least one; no balls left is lost', () => {
    const at = (used, par) => E.stars({ phase: 'won', used, level: { par } });
    expect([at(1, 2), at(2, 2), at(3, 2), at(4, 2), at(5, 2)]).toEqual([3, 3, 2, 1, 1]);
    const g = E.createGame(level());
    E.shoot(g, 80, 0);
    expect(fly(g).at(-1)).toEqual({ type: 'lost' });
    expect(E.shoot(g, 45, 1)).toBe(false);
  });

  test('every level stands still by itself', () => {
    for (const [i, l] of LEVELS.entries()) {
      const g = E.createGame(l), from = g.bodies.map(b => [b.x, b.y]);
      g.phase = 'fly'; g.still = false;
      const events = fly(g);
      expect(events.filter(e => e.type === 'ring' || e.type === 'break'), `level ${i + 1}`).toEqual([]);
      for (const [k, b] of g.bodies.entries()) expect(Math.hypot(b.x - from[k][0], b.y - from[k][1]), `level ${i + 1}`).toBeLessThan(0.03);
    }
  });

  test('every level can be won within par', () => {
    expect(SOLUTIONS).toHaveLength(LEVELS.length);
    for (const [i, shots] of SOLUTIONS.entries()) {
      const g = E.createGame(LEVELS[i]);
      for (const [a, p, at] of shots) { expect(E.shoot(g, a, p)).toBe(true); fly(g, at); }
      expect(g.phase, `level ${i + 1}`).toBe('won');
      expect(E.stars(g), `level ${i + 1}`).toBe(3);
    }
  });
});

/* ---------- Page ---------- */
const info = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1];
  return { phase: get('phase').replace(/"/g, ''), balls: Number(get('balls')), angle: Number(get('angle')), power: Number(get('power')), bodies: Number(get('bodies')) };
};
const open = async (page, stored) => {
  if (stored) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [LS, JSON.stringify({ sound: false, vibrate: false, ...stored })]);
  await page.goto('/bell-toss/');
};
// From the start values 35° and 70 % to angle and power with the arrow keys, then shoot
async function keysShoot(page, angle, percent) {
  await page.focus('#cv');
  for (let i = 0; i < Math.abs(angle - 35); i++) await page.keyboard.press(angle < 35 ? 'ArrowDown' : 'ArrowUp');
  for (let i = 0; i < Math.abs(percent - 70); i++) await page.keyboard.press(percent < 70 ? 'ArrowLeft' : 'ArrowRight');
  await page.keyboard.press(' ');
}
test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('pull and let go shoots away from the pull; pulling back cancels', async ({ page }) => {
    await open(page);
    await expect(page.locator('#tip')).toContainText('Finger aufsetzen');
    await page.mouse.move(250, 400);
    await page.mouse.down();
    await page.mouse.move(190, 460);
    // 60 px left and 60 px down: 45°, √(60² + 60²) / 130 = 65 %
    await expect(page.locator('#hudAim')).toHaveText('Ton · 45° · 65 %');
    await page.mouse.move(251, 401);
    await page.mouse.up();
    expect(await info(page)).toMatchObject({ phase: 'aim', balls: 3 });
    await page.mouse.move(250, 400);
    await page.mouse.down();
    await page.mouse.move(190, 460);
    await page.mouse.up();
    expect(await info(page)).toMatchObject({ phase: 'fly', balls: 2, angle: 45, power: 0.65 });
    await expect(page.locator('#hudAim')).toHaveText('Kugeln: 2');
  });

  test('won: result with stars, kept over a reload, next level', async ({ page }) => {
    await open(page, { level: 1 });
    await keysShoot(page, 19, 94);
    await page.clock.runFor(4000);
    await expect(page.locator('#panelTitle')).toHaveText('Alle Glocken läuten!');
    await expect(page.locator('#panelText')).toHaveText('Geschafft mit 1 Kugel.');
    await expect(page.locator('#panelStars')).toHaveAttribute('aria-label', '3 von 3 Sternen');
    await expect(page.locator('#hudCount')).toHaveText('1/1');
    await page.click('#btnNext');
    await expect(page.locator('#levelName')).toHaveText('Level 2');
    await expect(page.locator('#panel')).toBeHidden();
    await page.reload();
    await expect(page.locator('#levelName')).toHaveText('Level 2');
    await page.click('#btnLevels');
    await expect(page.locator('#levelTiles [data-level="1"]')).toHaveAttribute('aria-label', 'Level 1, 3 von 3 Sternen');
    await page.click('#levelTiles [data-level="7"]');
    await expect(page.locator('#levelDialog')).toBeHidden();
    await expect(page.locator('#levelName')).toHaveText('Level 7');
  });

  test('lost after the last ball; try again and restart give all balls back', async ({ page }) => {
    await open(page, { level: 1 });
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => document.querySelector('#cv').focus());
      if (!i) for (let k = 0; k < 70; k++) await page.keyboard.press('ArrowLeft');
      await page.keyboard.press(' ');
      await page.clock.runFor(10000);
    }
    await expect(page.locator('#panelTitle')).toHaveText('Keine Kugeln mehr');
    await expect(page.locator('#panelText')).toHaveText('0 von 1 Glocken haben geläutet.');
    await expect(page.locator('#btnNext')).toBeHidden();
    await page.click('#btnAgain');
    expect(await info(page)).toMatchObject({ phase: 'aim', balls: 3 });
    await page.keyboard.press(' ');
    await page.click('#btnRestart');
    expect(await info(page)).toMatchObject({ phase: 'aim', balls: 3 });
  });

  test('a tap in flight splits the triplet', async ({ page }) => {
    await open(page, { level: 5 });
    await expect(page.locator('#tip')).toContainText('Drilling');
    const { bodies } = await info(page);
    await keysShoot(page, 60, 70);
    await page.clock.runFor(200);
    expect((await info(page)).bodies).toBe(bodies + 1);
    await page.locator('#cv').click();
    expect((await info(page)).bodies).toBe(bodies + 3);
  });

  test('deleting the stars asks first', async ({ page }) => {
    await open(page, { stars: { 1: 3 } });
    await openMenuAt(page, '#btnClearStars');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnClearStars');
    await expect(page.locator('#toast')).toHaveText('Sterne gelöscht');
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).stars, LS)).toEqual({});
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await open(page, { level: 6 });
      await expect(page.locator('#hudAim')).toHaveText('Iron · 35° · 70%');
      await expect(page.locator('#tip')).toHaveText('Iron: heavy, flies less far, clears stones away.');
    });
  });
});
