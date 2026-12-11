// Glibber-Volleyball: physics checked against values computed here (side walls, net post, a blob sends the ball
// off at the hit speed, rallies get faster, jump height, blobs stay on their side), points on the ground and for a
// fourth touch, serve by the side that scored, game end; the computer scores against a passive player at every
// strength and the hard one beats the easy one. In the page: held buttons run and jump, two players with their own
// buttons and keys, pause, a finished game goes into the record, settings, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('jelly-volleyball/engine.js', 'utf8'), { self: c, Math }); return c.VolleyEngine; })();
const { W, NET_X, NET_H, NET_R, BLOB_R, BALL_R, DT, G_BALL, HIT_SPEED } = E;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const steps = (g, n) => { const ev = []; for (let k = 0; k < n; k++) ev.push(...E.step(g)); return ev; };
// A rally in progress with the blobs out of the way at their back walls
const rally = () => { const g = E.createGame(); g.phase = 'rally'; g.blobs[0].x = BLOB_R; g.blobs[1].x = W - BLOB_R; return g; };

test.describe('engine', () => {
  test('the ball bounces off a side wall keeping the wall share of its speed', () => {
    const g = rally();
    Object.assign(g.ball, { x: W - 30, y: 200, vx: 200, vy: 0 });
    const ev = steps(g, Math.round(0.2 / DT));
    expect(ev).toContain('wall');
    expect(g.ball.vx).toBeCloseTo(-200 * E.WALL_E, 6);
    expect(g.ball.vy).toBeCloseTo(-G_BALL * Math.round(0.2 / DT) * DT, 6);
  });

  test('the net post throws the ball back; above it the ball flies over', () => {
    let g = rally();
    Object.assign(g.ball, { x: NET_X - 40, y: 40, vx: 150, vy: 60 });
    let ev = steps(g, 60);
    expect(ev).toContain('net');
    expect(g.ball.x).toBeLessThan(NET_X);
    expect(g.ball.vx).toBeLessThan(0);
    g = rally();
    Object.assign(g.ball, { x: NET_X - 40, y: NET_H + 60, vx: 150, vy: 0 });
    ev = steps(g, 60);
    expect(ev).not.toContain('net');
    expect(g.ball.x).toBeGreaterThan(NET_X);
  });

  test('a ball dropping onto a standing blob goes straight up at the hit speed; each hit makes the rally faster', () => {
    const g = rally();
    g.blobs[0].x = 100;
    Object.assign(g.ball, { x: 100, y: BLOB_R * 2 + BALL_R + 3, vx: 0, vy: -50 });
    const ev = steps(g, 10);
    expect(ev).toContain('hit0');
    expect(g.tempo).toBeCloseTo(1 + E.TEMPO_STEP, 10);
    expect(g.ball.vx).toBeCloseTo(0, 6);
    // Speed right after the hit, then slowed by gravity × tempo² for the remaining steps
    const hitStep = ev.indexOf('hit0'), left = 10 - 1 - hitStep;
    expect(g.ball.vy).toBeGreaterThan(HIT_SPEED * g.tempo - G_BALL * g.tempo ** 2 * DT * (left + 2));
    expect(g.ball.vy).toBeLessThanOrEqual(HIT_SPEED * g.tempo);
    expect(g.touches).toBe(1);
    expect(g.lastSide).toBe(0);
    // Faster rally: the same path, only quicker – gravity grows with the square of the tempo
    g.tempo = 2;
    Object.assign(g.ball, { x: 300, y: 200, vx: 0, vy: 0 });
    E.step(g);
    expect(g.ball.vy).toBeCloseTo(-G_BALL * 4 * DT, 6);
  });

  test('blobs stay on their side and jump about v² / 2g high', () => {
    const g = E.createGame();
    E.setInput(g, 0, { right: true });
    E.setInput(g, 1, { left: true });
    steps(g, 240);
    expect(g.blobs[0].x).toBe(NET_X - NET_R - BLOB_R);
    expect(g.blobs[1].x).toBe(NET_X + NET_R + BLOB_R);
    E.setInput(g, 0, { right: false, jump: true });
    let top = 0;
    for (let k = 0; k < 120; k++) { E.step(g); top = Math.max(top, g.blobs[0].y - BLOB_R); if (k === 0) E.setInput(g, 0, { jump: false }); }
    expect(top).toBeGreaterThan(E.JUMP_V ** 2 / (2 * E.G_BLOB) - 2);
    expect(top).toBeLessThan(E.JUMP_V ** 2 / (2 * E.G_BLOB) + 1);
    expect(g.blobs[0].y).toBe(BLOB_R);
  });

  test('the ball on the ground scores for the other side, who then serves after a pause', () => {
    const g = rally();
    Object.assign(g.ball, { x: 300, y: 30, vx: 0, vy: -100 });
    const ev = steps(g, 30);
    expect(ev).toContain('point0');
    expect(g.score).toEqual([1, 0]);
    expect(g.lastPoint).toEqual({ side: 0, why: 'ground' });
    expect(g.phase).toBe('point');
    const ev2 = steps(g, Math.ceil(E.PAUSE_POINT / DT) + 1);
    expect(ev2).toContain('serve');
    expect(g.phase).toBe('serve');
    expect(g.server).toBe(0);
    expect([g.ball.x, g.ball.y]).toEqual([E.SERVE_X, E.SERVE_Y]);
    // The serve hangs until someone touches it
    steps(g, 240);
    expect([g.ball.x, g.ball.y]).toEqual([E.SERVE_X, E.SERVE_Y]);
  });

  test('a fourth touch in a row gives the point to the other side; the game ends at the points to win', () => {
    const g = E.createGame({ pointsToWin: 2 });
    g.phase = 'rally'; g.lastSide = 1; g.touches = 3; g.score = [1, 1];
    g.blobs[1].x = 300;
    Object.assign(g.ball, { x: 300, y: BLOB_R * 2 + BALL_R + 2, vx: 0, vy: -50 });
    const ev = steps(g, 10);
    expect(ev).toEqual(expect.arrayContaining(['hit1', 'point0']));
    expect(g.lastPoint).toEqual({ side: 0, why: 'touches' });
    const ev2 = steps(g, Math.ceil(E.PAUSE_POINT / DT) + 1);
    expect(ev2).toContain('over');
    expect(g.phase).toBe('over');
    expect(g.winner).toBe(0);
    expect(E.step(g)).toEqual([]);
  });

  test('predict follows the ball to the height where it comes down', () => {
    const g = rally();
    g.blobs[0].x = 30; g.blobs[1].x = W - 30;
    Object.assign(g.ball, { x: 120, y: 150, vx: 60, vy: 100 });
    const p = E.predict(g, 60);
    for (let k = 0; k < 600; k++) { E.step(g); if (g.ball.vy < 0 && g.ball.y <= 60) break; }
    expect(Math.abs(p.x - g.ball.x)).toBeLessThan(1);
  });

  // Whole games with fixed random numbers: computer (right) against a player who never moves (left)
  function vsPassive(level, seed) {
    const g = E.createGame({ pointsToWin: 5, server: 1 }), rng = lcg(seed), mem = {};
    for (let k = 0; k < 120 / DT && g.phase !== 'over'; k++) {
      if (g.phase === 'serve' && g.server === 0) break;   // the passive player would never serve
      E.setInput(g, 1, E.aiInput(g, 1, level, mem, rng));
      E.step(g);
    }
    return g;
  }
  test('the computer scores against a passive player at every strength', () => {
    for (const level of ['easy', 'medium', 'hard']) {
      const won = [1, 2, 3].filter(s => vsPassive(level, s).score[1] >= 3).length;
      expect(won, level).toBeGreaterThanOrEqual(2);
    }
  });

  test('the hard computer beats the easy one', () => {
    let hardWins = 0;
    for (const seed of [1, 2, 3]) {
      const g = E.createGame({ pointsToWin: 5 }), rng = lcg(seed), mem = [{}, {}];
      for (let k = 0; k < 600 / DT && g.phase !== 'over'; k++) {
        E.setInput(g, 0, E.aiInput(g, 0, 'easy', mem[0], rng));
        E.setInput(g, 1, E.aiInput(g, 1, 'hard', mem[1], rng));
        E.step(g);
      }
      if (g.winner === 1) hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(2);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return { blobs: get('blobs'), ball: get('ball'), rally: get('rally'), score: get('score'), keys: get('keys') };
};
// Hold a pad button for ms (pointer down, clock runs, pointer up)
async function hold(page, selector, ms) {
  const b = page.locator(selector);
  await b.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
  await page.clock.runFor(ms);
  await b.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 9; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('against the computer: held buttons run and jump; pause and resume', async ({ page }) => {
    await page.goto('/jelly-volleyball/');
    await expect(page.locator('#record')).toHaveText('Noch keine Spiele gegen „Mittel“.');
    await expect(page.locator('#g1')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#court')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    await expect(page.locator('#hudLeft')).toHaveText('Du');
    const x0 = (await diag(page)).blobs[0][0];
    await hold(page, '#g0 [data-k="right"]', 250);
    let d = await diag(page);
    expect(d.blobs[0][0]).toBeGreaterThan(x0 + 25);
    expect(d.keys).toEqual(['-', '-']);   // released
    await page.locator('#gJump .btn').dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', button: 0, buttons: 1 });
    await page.clock.runFor(150);
    d = await diag(page);
    expect(d.blobs[0][1]).toBeGreaterThan(BLOB_R + 20);
    await page.locator('#gJump .btn').dispatchEvent('pointerup', { pointerId: 8, pointerType: 'touch', button: 0, buttons: 0 });
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('#startLabel')).toHaveText('Weiterspielen');
    const frozen = (await diag(page)).blobs;
    await page.clock.runFor(1000);
    expect((await diag(page)).blobs).toEqual(frozen);
    await page.click('#btnStart');
    await expect(page.locator('#court')).toHaveAttribute('data-phase', 'play');
  });

  test('two players: each has their own buttons and keys', async ({ page }) => {
    await page.goto('/jelly-volleyball/');
    await page.click('#modes [data-mode="two"]');
    await expect(page.locator('#levels')).toBeHidden();
    await expect(page.locator('#g1')).toBeVisible();
    await expect(page.locator('#gJump')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#hudRight')).toHaveText('Rot');
    const [b0, b1] = (await diag(page)).blobs;
    await hold(page, '#g1 [data-k="left"]', 250);
    let d = await diag(page);
    expect(d.blobs[1][0]).toBeLessThan(b1[0] - 25);
    expect(d.blobs[0]).toEqual(b0);
    await page.keyboard.down('d');
    await page.clock.runFor(250);
    await page.keyboard.up('d');
    d = await diag(page);
    expect(d.blobs[0][0]).toBeGreaterThan(b0[0] + 25);
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(250);
    await page.keyboard.up('ArrowRight');
    expect((await diag(page)).blobs[1][0]).toBeGreaterThan(d.blobs[1][0] + 25);
  });

  test('a finished game against the computer goes into the record; settings are kept', async ({ page }) => {
    await page.goto('/jelly-volleyball/');
    await openMenuAt(page, '#optPoints [data-v="5"]');
    await page.click('#optPoints [data-v="5"]');
    await page.locator('#optSound').uncheck();
    await page.locator('#optVibrate').uncheck();
    await closeMenu(page);
    await page.click('#levels [data-level="hard"]');
    await page.click('#btnStart');
    // You only serve (jump under the hanging ball), then stand still
    for (let n = 0; n < 200 && await page.locator('#court').getAttribute('data-phase') !== 'over'; n++) {
      const d = await diag(page);
      if (d.rally === 'serve' && d.ball[0] < NET_X) await hold(page, '#gJump .btn', 200);
      else await page.clock.runFor(1000);
    }
    await expect(page.locator('#court')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Verloren');
    await expect(page.locator('#panelScore')).toHaveText(/^\d : 5$/);
    await expect(page.locator('#record')).toHaveText('Bilanz (Schwer): 0 Siege · 1 Niederlage');
    await expect(page.locator('#status')).toContainText('Punkt für Computer.');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('jelly-volleyball.settings.v1')));
    expect(saved).toEqual({ mode: 'cpu', level: 'hard', points: 5, sound: false, fullscreen: true, vibrate: false, record: { hard: { w: 0, l: 1 } } });
    await page.reload();
    await expect(page.locator('#levels [data-level="hard"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#record')).toHaveText('Bilanz (Schwer): 0 Siege · 1 Niederlage');
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/jelly-volleyball/');
      await expect(page.locator('#panelTitle')).toHaveText('Jelly Volleyball');
      await expect(page.locator('#record')).toHaveText('No games against “Medium” yet.');
      await expect(page.locator('#gJump .btn')).toHaveAttribute('aria-label', 'Jump');
      await page.click('#btnStart');
      await expect(page.locator('#hudLeft')).toHaveText('You');
      await expect(page.locator('#hudRight')).toHaveText('Computer');
    });
  });
});
