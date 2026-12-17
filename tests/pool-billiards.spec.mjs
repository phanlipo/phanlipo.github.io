// Poolbillard: physics checked against values computed here (head-on and cut collisions keep the momentum and split
// it along the line of centres, the cushion gives back its share, the rolling distance), pockets (diagonal into the
// corner, straight into the side, along the rail past the side pocket, off a jaw), the rack, the 8-ball rules (groups,
// fouls, ball in hand, the 8 early, late, with a foul and on the break), the computer pots more the stronger it is,
// the hard one beats the easy one, places the cue ball legally and plans fast enough; saving a game. In the page: a
// break with the power bar and the computer's reply, aiming by tapping and with the fine buttons, ball in hand only
// behind the head string, a won game goes into the record, the running game survives a reload, two players, a foul
// message, sideways on a wide screen, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, onDialog } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('pool-billiards/engine.js', 'utf8'), { self: c, Math }); return c.PoolEngine; })();
const { W, H, R, DT, HEAD_Y, FOOT, E_BALL, E_RAIL, RAIL_SLIDE, VMAX } = E;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
// A game after the break with only the given balls on the table: { n: [x, y] }
function setup(pos, more = {}) {
  const g = E.createGame({ rng: lcg(1) });
  for (const b of g.balls) b.on = false;
  for (const [n, [x, y]] of Object.entries(pos)) Object.assign(g.balls[n], { x, y, on: true });
  return Object.assign(g, { brk: false, inHand: null }, more);
}
const roll = g => { const ev = []; for (let k = 0; g.phase === 'roll' && k < 20000; k++) ev.push(...E.step(g)); return ev; };
const angleTo = (g, x, y) => Math.atan2(y - g.balls[0].y, x - g.balls[0].x);
// Shoot from the cue ball at a point; runs until all balls stopped
function shot(g, x, y, power) { E.shoot(g, angleTo(g, x, y), power); return roll(g); }
// The cue ball straight behind ball n on the line to the bottom right corner pocket
const pocketBR = E.POCKETS[5];

test.describe('engine', () => {
  test('head-on: the object ball takes (1 + e) / 2 of the speed, the cue ball keeps (1 − e) / 2; momentum is kept', () => {
    const g = setup({ 0: [50, 150], 1: [50, 100] });
    E.shoot(g, -Math.PI / 2, 0.5);
    let ev;
    do ev = E.step(g); while (!ev.some(e => e.t === 'hit'));
    const c = g.balls[0], b = g.balls[1];
    const v = ev.find(e => e.t === 'hit').v;
    // Speeds right after the impulse (this step's rolling resistance on top, at most (ROLL + DRAG v)·DT)
    const tol = (E.ROLL + E.DRAG * v) * DT + 1e-6;
    expect(Math.abs(-b.vy - (1 + E_BALL) / 2 * v)).toBeLessThan(tol);
    expect(Math.abs(-c.vy - (1 - E_BALL) / 2 * v)).toBeLessThan(tol);
    expect(Math.abs(c.vx) + Math.abs(b.vx)).toBeLessThan(1e-9);
    expect(g.shot.first).toBe(1);
  });

  test('a cut sends the object ball along the line of centres and the cue ball off at right angles – as the aiming line says', () => {
    for (const cut of [10, 30, 50]) for (const power of [0.2, 0.6, 1]) {
      // Object ball at (50, 100); the cue ball comes from below so that the ghost ball sits at the given cut angle
      const a = cut * Math.PI / 180;
      const gx = 50 - 2 * R * Math.sin(a), gy = 100 + 2 * R * Math.cos(a);
      const g = setup({ 0: [gx, gy + 40], 1: [50, 100] });
      const aim = angleTo(g, gx, gy);
      const tr = E.traceAim(g, aim);
      expect(tr).toMatchObject({ type: 'ball', n: 1 });
      expect(tr.cut * 180 / Math.PI).toBeCloseTo(cut, 6);
      E.shoot(g, aim, power);
      let ev;
      do ev = E.step(g); while (!ev.some(e => e.t === 'hit'));
      const b = g.balls[1], c = g.balls[0];
      const objDir = Math.atan2(b.vy, b.vx), wantObj = Math.atan2(tr.obj.y, tr.obj.x);
      expect(Math.abs(objDir - wantObj)).toBeLessThan(0.002);
      // The cue ball goes off along the tangent (plus the small (1 − e)/2 share along the line of centres)
      const along = c.vx * tr.obj.x + c.vy * tr.obj.y, across = c.vx * tr.cue.x + c.vy * tr.cue.y;
      const vIn = Math.hypot(b.vx, b.vy) / ((1 + E_BALL) / 2);
      expect(Math.abs(along - (1 - E_BALL) / 2 * vIn)).toBeLessThan(1);
      expect(across).toBeGreaterThan(0);
    }
  });

  test('the cushion gives back its share of the speed into it and keeps most of the speed along it', () => {
    const g = setup({ 0: [20, 100 + 30] });
    E.shoot(g, Math.atan2(-1, -1), 0.6);   // up and to the left at 45° into the left cushion
    let before = null, ev;
    for (let k = 0; k < 2000; k++) {
      const v = { vx: g.balls[0].vx, vy: g.balls[0].vy };
      ev = E.step(g);
      if (ev.some(e => e.t === 'rail')) { before = v; break; }
    }
    const c = g.balls[0], fr = s => 1 - (E.ROLL + E.DRAG * s) * DT / s;   // this step's rolling resistance
    const sp = Math.hypot(before.vx * E_RAIL, before.vy * RAIL_SLIDE);
    expect(c.vx).toBeCloseTo(-before.vx * E_RAIL * fr(sp), 6);
    expect(c.vy).toBeCloseTo(before.vy * RAIL_SLIDE * fr(sp), 6);
    expect(c.x).toBeGreaterThanOrEqual(R);
  });

  test('a ball rolls as far as speedFor says', () => {
    for (const d of [20, 60, 150]) {
      const g = setup({ 0: [50, 190] });
      E.shoot(g, -Math.PI / 2, E.speedFor(d, 0) / VMAX);
      roll(g);
      expect(Math.abs(190 - g.balls[0].y - d), `${d}`).toBeLessThan(2.5);
    }
  });

  test('pockets: into the corner on the diagonal and the side pocket straight on; along the rail past the side pocket; off the jaw', () => {
    // Diagonal into the top left corner
    let g = setup({ 0: [50, 50], 1: [30, 30] });
    shot(g, 30, 30, 0.5);
    expect(g.last.potted).toContain(1);
    // Straight into the left side pocket, also a little off the middle
    for (const dy of [0, 2.5, -2.5]) {
      g = setup({ 0: [60, H / 2 + dy], 3: [30, H / 2 + dy] });
      shot(g, 30, H / 2 + dy, 0.5);
      expect(g.last.potted, `side ${dy}`).toEqual([3]);
    }
    // Rolling along the left cushion past the side pocket: stays on the table
    g = setup({ 0: [R, 160] });
    E.shoot(g, -Math.PI / 2, E.speedFor(100, 0) / VMAX);
    roll(g);
    expect(g.balls[0].on).toBe(true);
    expect(g.balls[0].y).toBeLessThan(H / 2 - 20);
    // Too far off the middle of the side pocket: the jaw throws it back
    g = setup({ 0: [60, H / 2 + E.SG + 0.5], 2: [30, H / 2 + E.SG + 0.5] });
    shot(g, 30, H / 2 + E.SG + 0.5, 0.4);
    expect(g.last.potted).toEqual([]);
    expect(g.balls[2].x).toBeGreaterThan(0);
  });

  test('the rack: 15 balls in a triangle on the foot spot, the 8 in the middle, a solid and a stripe in the back corners', () => {
    for (let seed = 1; seed < 20; seed++) {
      const g = E.createGame({ rng: lcg(seed) }), spots = E.rackSpots();
      const at = i => g.balls.find(b => b.n && Math.hypot(b.x - spots[i].x, b.y - spots[i].y) < 1e-9).n;
      expect(spots[0]).toEqual(FOOT);
      expect(at(4)).toBe(8);
      expect([E.groupOf(at(10)), E.groupOf(at(14))].sort()).toEqual(['solid', 'stripe']);
      for (const a of g.balls) for (const b of g.balls) if (a.n < b.n) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * R);
      expect(g).toMatchObject({ brk: true, open: true, inHand: 'kitchen', turn: 0, phase: 'aim' });
      expect(g.balls[0].y).toBeGreaterThanOrEqual(HEAD_Y);
    }
  });

  test('cue ball in hand: below the head string for the break, anywhere after a foul, never on another ball', () => {
    const g = E.createGame({ rng: lcg(2) });
    expect(E.placeCue(g, 30, 60)).toBe(true);
    expect(g.balls[0].y).toBeGreaterThanOrEqual(HEAD_Y);
    g.inHand = 'table';
    expect(E.placeCue(g, 30, 60)).toBe(true);
    expect(g.balls[0]).toMatchObject({ x: 30, y: 60 });
    // On a racked ball: moved to the nearest free place
    E.placeCue(g, FOOT.x, FOOT.y);
    expect(E.canPlace(g, g.balls[0].x, g.balls[0].y)).toBe(true);
    expect(Math.hypot(g.balls[0].x - FOOT.x, g.balls[0].y - FOOT.y)).toBeLessThan(2 * R + 1);
    g.inHand = null;
    expect(E.placeCue(g, 50, 100)).toBe(false);
  });

  test('rules: the first ball pocketed after the break picks the groups, an own ball keeps the turn, another one passes it', () => {
    // Open table: a stripe drops – player 0 plays the stripes and goes on
    let g = setup({ 0: [60, 160], 9: [80, 180], 1: [20, 40], 8: [50, 50] });
    shot(g, 80, 180, 0.4);
    expect(g.last).toMatchObject({ potted: [9], foul: null, assigned: 'stripe', cont: true });
    expect(g).toMatchObject({ groups: ['stripe', 'solid'], open: false, turn: 0, inHand: null });
    // Combination: the own stripe first, it sends the other player's solid into the pocket – no foul, but the turn passes
    g = setup({ 0: [60, 160], 10: [70, 170], 2: [80, 180], 8: [50, 50], 11: [20, 40] }, { open: false, groups: ['stripe', 'solid'] });
    shot(g, 70, 170, 0.6);
    expect(g.last).toMatchObject({ first: 10, potted: [2], foul: null, cont: false });
    expect(g).toMatchObject({ turn: 1, inHand: null });
    // The other player's ball first is a foul
    g = setup({ 0: [60, 160], 2: [70, 170], 8: [50, 50], 11: [20, 40] }, { open: false, groups: ['stripe', 'solid'] });
    shot(g, 70, 170, 0.3);
    expect(g.last).toMatchObject({ first: 2, foul: 'wrong' });
    // Nothing on the break keeps the table open and passes the turn; a ball on the break keeps it
    g = E.createGame({ rng: lcg(3) });
    shot(g, 50, 0, 0.05);
    expect(g.last).toMatchObject({ brk: true, potted: [] });
    expect(g).toMatchObject({ open: true, turn: 1, brk: false });
  });

  test('fouls: cue ball pocketed, nothing hit, the wrong ball first – ball in hand for the other player', () => {
    // Scratch: the cue ball straight into a pocket
    let g = setup({ 0: [80, 180], 1: [20, 40], 9: [30, 40], 8: [50, 50] });
    shot(g, pocketBR.x, pocketBR.y, 0.4);
    expect(g.last).toMatchObject({ foul: 'scratch', potted: [0] });
    expect(g).toMatchObject({ turn: 1, inHand: 'table' });
    expect(g.balls[0].on).toBe(true);
    // Nothing hit
    g = setup({ 0: [50, 150], 1: [20, 40], 8: [80, 40] });
    shot(g, 50, 160, 0.1);
    expect(g.last.foul).toBe('nohit');
    // On an open table the 8 first is a foul
    g = setup({ 0: [50, 150], 8: [50, 120], 3: [10, 10] });
    shot(g, 50, 120, 0.25);
    expect(g.last).toMatchObject({ foul: 'wrong', first: 8 });
    expect(g).toMatchObject({ turn: 1, inHand: 'table', phase: 'aim' });
    // A foul doesn't pick the groups, even if a ball drops: the 8 first sends the 12 in
    g = setup({ 0: [60, 160], 8: [70, 170], 12: [80, 180], 1: [20, 40] });
    shot(g, 70, 170, 0.6);
    expect(g.last).toMatchObject({ first: 8, potted: [12], foul: 'wrong', assigned: null });
    expect(g).toMatchObject({ open: true, groups: [null, null], turn: 1, inHand: 'table' });
  });

  test('the 8: won after all own balls, lost too early or with a foul, put back on its spot on the break', () => {
    // On the 8 (all solids gone): pot it – won
    let g = setup({ 0: [60, 160], 8: [80, 180], 9: [20, 40] }, { open: false, groups: ['solid', 'stripe'] });
    expect(E.legalTargets(g)).toEqual([8]);
    shot(g, 80, 180, 0.4);
    expect(g).toMatchObject({ phase: 'over', winner: 0, winReason: 'eight' });
    // Too early (a solid still on the table)
    g = setup({ 0: [60, 160], 8: [80, 180], 1: [20, 40], 9: [30, 40] }, { open: false, groups: ['solid', 'stripe'] });
    shot(g, 80, 180, 0.4);
    expect(g).toMatchObject({ phase: 'over', winner: 1, winReason: 'eightEarly' });
    // On the 8, but the other player's ball first knocks it in: lost with a foul
    g = setup({ 0: [60, 160], 1: [70, 170], 8: [80, 180] }, { open: false, groups: ['stripe', 'solid'] });
    expect(E.legalTargets(g)).toEqual([8]);
    shot(g, 70, 170, 0.6);
    expect(g.last).toMatchObject({ first: 1, potted: [8], foul: 'wrong' });
    expect(g).toMatchObject({ phase: 'over', winner: 1, winReason: 'eightFoul' });
    // On the break: back on the foot spot, the game goes on
    g = E.createGame({ rng: lcg(4) });
    for (const b of g.balls) if (b.n !== 0 && b.n !== 8) b.on = false;
    Object.assign(g.balls[8], { x: 80, y: 180 });
    Object.assign(g.balls[0], { x: 60, y: 160 });
    shot(g, 80, 180, 0.3);
    expect(g.last).toMatchObject({ respot8: true });
    expect(g.phase).toBe('aim');
    expect(g.balls[8]).toMatchObject({ on: true, x: FOOT.x, y: FOOT.y });
  });

  test('the stronger computer pots more often, places the cue ball legally and plans quickly', () => {
    const rate = {};
    for (const level of ['easy', 'medium', 'hard']) {
      let ok = 0, slow = 0;
      const rng = lcg(11);
      for (let k = 0; k < 30; k++) {
        // Random spread of a few balls, open table, ball in hand on every third position
        const pos = { 0: [10 + rng() * 80, 20 + rng() * 160] };
        for (const n of [1, 2, 3, 9, 10, 11, 8]) pos[n] = [8 + rng() * 84, 8 + rng() * 184];
        const g = setup(pos, { inHand: k % 3 === 0 ? 'table' : null });
        if (!g.inHand && !E.canPlace(g, g.balls[0].x, g.balls[0].y, 'table')) continue;
        const t0 = Date.now();
        const plan = E.aiPlan(g, level, rng);
        slow = Math.max(slow, Date.now() - t0);
        if (plan.place) {
          expect(E.canPlace(g, plan.place.x, plan.place.y, 'table')).toBe(true);
          E.placeCue(g, plan.place.x, plan.place.y);
        }
        E.shoot(g, plan.angle, plan.power);
        roll(g);
        if (!g.last.foul && g.last.cont) ok++;
      }
      rate[level] = ok;
      expect(slow, level).toBeLessThan(1500);
    }
    expect(rate.hard).toBeGreaterThan(rate.medium);
    expect(rate.medium).toBeGreaterThan(rate.easy);
    expect(rate.hard).toBeGreaterThanOrEqual(18);
  });

  test('the hard computer beats the easy one', () => {
    let hard = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const rng = lcg(seed), g = E.createGame({ rng, first: seed % 2 });
      for (let k = 0; g.phase !== 'over' && k < 300; k++) {
        const plan = E.aiPlan(g, g.turn === 0 ? 'hard' : 'easy', rng);
        if (plan.place) E.placeCue(g, plan.place.x, plan.place.y);
        E.shoot(g, plan.angle, plan.power);
        roll(g);
      }
      expect(g.phase).toBe('over');
      if (g.winner === 0) hard++;
    }
    expect(hard).toBeGreaterThanOrEqual(3);
  });

  test('a game at rest is saved and restored; broken data is rejected', () => {
    const g = setup({ 0: [60, 160], 3: [20, 40], 12: [30, 50], 8: [50, 50] }, { open: false, groups: ['solid', 'stripe'], turn: 1, inHand: 'table', shots: 7 });
    const r = E.restore(JSON.parse(JSON.stringify(E.serialize(g))));
    expect(r).toMatchObject({ open: false, groups: ['solid', 'stripe'], turn: 1, inHand: 'table', shots: 7, brk: false, phase: 'aim' });
    expect(r.balls.filter(b => b.on).map(b => b.n)).toEqual([0, 3, 8, 12]);
    expect(r.balls[12]).toMatchObject({ x: 30, y: 50 });
    expect(E.restore({ v: 1, balls: [] })).toBe(null);
    expect(E.restore({ v: 2 })).toBe(null);
    expect(E.restore(null)).toBe(null);
    // Without the 8 there is no game
    const s = E.serialize(g); s.balls[8] = null;
    expect(E.restore(s)).toBe(null);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return { engine: get('engine'), turn: get('turn'), aim: get('aim'), onTable: get('onTable'), inHand: get('inHand'), rotated: get('rotated'), shots: get('shots'), cpu: get('cpu') };
};
// Saved game in the format of app.js (pool-billiards.game.v1), balls as { n: [x, y] }
const saved = (pos, more = {}) => {
  const balls = Array.from({ length: 16 }, (_, n) => pos[n] || null);
  return { mode: 'cpu', level: 'easy', ...more.app, game: { v: 1, balls, turn: 0, groups: [null, null], open: true, brk: false, inHand: null, shots: 3, ...more.game } };
};
const preload = (page, game, settings) => page.addInitScript(([g, s]) => {
  if (!sessionStorage.getItem('pb-loaded')) {
    sessionStorage.setItem('pb-loaded', '1');
    localStorage.setItem('pool-billiards.settings.v1', JSON.stringify({ sound: false, vibrate: false, ...s }));
    if (g) localStorage.setItem('pool-billiards.game.v1', JSON.stringify(g));
  }
}, [game, settings || {}]);
// Table point → page coordinates (portrait, as in app.js resize(): the table with its rail as large as fits)
const RAIL = 6.5;
const pagePoint = (page, x, y) => page.evaluate(([x, y, W, H, RAIL]) => {
  const r = document.getElementById('cv').getBoundingClientRect(), RW = W + 2 * RAIL, RH = H + 2 * RAIL;
  const rot = r.width > r.height * 1.1, tw = rot ? RH : RW, th = rot ? RW : RH, s = Math.min(r.width / tw, r.height / th);
  const ox = (r.width - tw * s) / 2, oy = (r.height - th * s) / 2, rx = x + RAIL, ry = y + RAIL;
  return rot ? [r.left + ox + ry * s, r.top + oy + (RW - rx) * s] : [r.left + ox + rx * s, r.top + oy + ry * s];
}, [x, y, W, H, RAIL]);
async function pullAndRelease(page, share) {
  const b = await page.locator('#power').boundingBox();
  await page.mouse.move(b.x + 8, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 8 + b.width * 0.8 * share, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
}
// Let the balls roll (and the computer think and shoot) until the engine waits for a shot again
async function settle(page, ms = 15000) {
  for (let t = 0; t < ms; t += 500) {
    await page.clock.runFor(500);
    const d = await diag(page);
    if (d.engine !== 'roll' && !d.cpu) return d;
  }
  return diag(page);
}
// Straight in: the 8 (or another ball) at (80, 180) on the diagonal to the bottom right corner, the cue ball behind it
const STRAIGHT = { 0: [60, 160], 8: [80, 180] };

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('break with the power bar; the computer then plays its turn until it is the player\'s turn again', async ({ page }) => {
    await preload(page, null, { level: 'easy' });
    await page.addInitScript(() => { let s = 42; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.goto('/pool-billiards/');
    await expect(page.locator('#panel')).toBeVisible();
    await expect(page.locator('#cueBar')).toHaveAttribute('aria-disabled', 'true');
    await page.click('#btnStart');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#msg')).toHaveText('Anstoß: Weiße hinter der Linie hinlegen, zielen und stoßen.');
    await expect(page.locator('#pl0')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#cueBar')).toHaveAttribute('aria-disabled', 'false');
    // The cue points at the apex of the rack
    let d = await diag(page);
    expect(d).toMatchObject({ engine: 'aim', inHand: 'kitchen', onTable: 16 });
    expect(d.aim).toBeCloseTo(-Math.PI / 2, 2);
    // Pulling shows the power, letting go breaks
    const b = await page.locator('#power').boundingBox();
    await page.mouse.move(b.x + 8, b.y + 20); await page.mouse.down();
    await page.mouse.move(b.x + 8 + b.width * 0.4, b.y + 20, { steps: 3 });
    await expect(page.locator('#power')).toHaveAttribute('aria-valuenow', '50');
    await expect(page.locator('#powerLabel')).toHaveText('Loslassen: 50 %');
    await page.mouse.move(b.x + 8 + b.width * 0.9, b.y + 20, { steps: 3 });
    await expect(page.locator('#power')).toHaveAttribute('aria-valuenow', '100');
    await page.mouse.up();
    await expect(page.locator('#power')).toHaveAttribute('aria-valuenow', '0');
    expect((await diag(page)).engine).toBe('roll');
    await expect(page.locator('#cueBar')).toHaveAttribute('aria-disabled', 'true');
    // Play on until the player is up again (the computer's turns run by themselves)
    for (let k = 0; k < 20; k++) {
      d = await settle(page);
      if (d.turn === 0 && d.engine === 'aim') break;
    }
    expect(d).toMatchObject({ turn: 0, engine: 'aim' });
    expect(d.shots).toBeGreaterThanOrEqual(1);
    await expect(page.locator('#pl0')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#msg')).toContainText(/Du bist (weiter )?dran\./);
    await expect(page.locator('#cueBar')).toHaveAttribute('aria-disabled', 'false');
  });

  test('aiming: tapping turns the cue to the finger, the fine buttons and arrow keys turn it a little', async ({ page }) => {
    await preload(page, saved({ 0: [50, 150], 1: [20, 40], 8: [50, 50] }));
    await page.goto('/pool-billiards/');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#msg')).toHaveText('Spiel fortgesetzt. Du bist dran.');
    const [x, y] = await pagePoint(page, 80, 120);
    await page.mouse.click(x, y);
    let d = await diag(page);
    expect(d.aim).toBeCloseTo(Math.atan2(-30, 30), 2);
    const a0 = d.aim;
    await page.click('#btnRight');
    expect((await diag(page)).aim).toBeCloseTo(a0 + Math.PI / 1800, 4);
    await page.click('#btnLeft'); await page.click('#btnLeft');
    expect((await diag(page)).aim).toBeCloseTo(a0 - Math.PI / 1800, 4);
    await page.focus('#cv');
    await page.keyboard.press('ArrowRight');
    expect((await diag(page)).aim).toBeCloseTo(a0 + 9 * Math.PI / 1800, 4);
    // The power bar works with the keyboard too
    await page.focus('#power');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    await expect(page.locator('#power')).toHaveAttribute('aria-valuenow', '10');
    await page.keyboard.press('Enter');
    expect((await diag(page)).engine).toBe('roll');
  });

  test('ball in hand for the break: the cue ball moves with the finger, but not above the head string', async ({ page }) => {
    await preload(page, null);
    await page.goto('/pool-billiards/');
    await page.click('#btnStart');
    const [x0, y0] = await pagePoint(page, 50, 162);
    const [x1, y1] = await pagePoint(page, 20, 175);
    const [x2, y2] = await pagePoint(page, 70, 100);
    await page.mouse.move(x0, y0); await page.mouse.down();
    await page.mouse.move(x1, y1, { steps: 4 });
    await page.mouse.move(x2, y2, { steps: 4 });
    await page.mouse.up();
    // Stopped at the head string; the cue still points where it did
    const pos = await page.evaluate(() => JSON.parse(localStorage.getItem('pool-billiards.game.v1')).game.balls[0]);
    expect(pos[0]).toBeCloseTo(70, 0);
    expect(pos[1]).toBeCloseTo(150, 1);
  });

  test('pocketing the 8 at the end wins the game; the record counts it and the saved game is gone', async ({ page }) => {
    await preload(page, saved(STRAIGHT, { game: { open: false, groups: ['solid', 'stripe'] }, app: { level: 'hard' } }), { level: 'hard' });
    await page.goto('/pool-billiards/');
    await expect(page.locator('#pl0 .pl-group')).toHaveText('Volle: Acht');
    await expect(page.locator('#pl1 .pl-group')).toHaveText('Halbe: Acht');   // no stripes left either
    // The cue points at the 8 (the nearest ball allowed), straight at the pocket
    expect((await diag(page)).aim).toBeCloseTo(Math.PI / 4, 3);
    await pullAndRelease(page, 0.35);
    await settle(page);
    await expect(page.locator('#panel')).toBeVisible();
    await expect(page.locator('#panelTitle')).toHaveText('Gewonnen!');
    await expect(page.locator('#panelText')).toHaveText('Du hast die Acht versenkt.');
    await expect(page.locator('#record')).toHaveText('Bilanz (Schwer): 1 Sieg · 0 Niederlagen');
    expect(await page.evaluate(() => localStorage.getItem('pool-billiards.game.v1'))).toBe(null);
    await expect(page.locator('#startLabel')).toHaveText('Nochmal');
  });

  test('the running game survives a reload, also after a shot', async ({ page }) => {
    await preload(page, saved({ 0: [60, 160], 9: [80, 180], 1: [20, 40], 8: [50, 50] }, { app: { mode: 'two' } }));
    await page.goto('/pool-billiards/');
    await expect(page.locator('#pl0 .pl-name')).toHaveText('Spieler 1');
    await expect(page.locator('#pl1 .pl-name')).toHaveText('Spieler 2');
    await pullAndRelease(page, 0.35);
    await settle(page);
    await expect(page.locator('#msg')).toHaveText('Spieler 1 spielt die Halbe. Spieler 1 ist weiter dran.');
    await expect(page.locator('#pl0 .pl-group')).toHaveText('Halbe: Acht');   // the only stripe is gone: on the 8
    await page.reload();
    await expect(page.locator('#panel')).toBeHidden();
    const d = await diag(page);
    expect(d).toMatchObject({ onTable: 3, turn: 0, engine: 'aim' });
    await expect(page.locator('#pl0 .pl-group')).toHaveText('Halbe: Acht');
    await expect(page.locator('#pl1 .pl-group')).toHaveText('Volle: 1');
    await expect(page.locator('#pl1 .pl-balls .mb')).toHaveCount(1);
    // A new game asks first and starts with the start card
    await onDialog(page, dlg => dlg.accept());
    await page.click('#btnNew');
    await expect(page.locator('#panel')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pool-billiards.game.v1'))).toBe(null);
  });

  test('two players: a scratch is a foul and gives the other player ball in hand anywhere', async ({ page }) => {
    await preload(page, saved({ 0: [80, 180], 1: [20, 40], 9: [30, 60], 8: [50, 50] }, { app: { mode: 'two' } }));
    await page.goto('/pool-billiards/');
    const [x, y] = await pagePoint(page, 99, 199);
    await page.mouse.click(x, y);
    await pullAndRelease(page, 0.3);
    await settle(page);
    await expect(page.locator('#msg')).toHaveText('Foul: Weiße versenkt. Spieler 2 ist dran. Spieler 2 hat Ball in der Hand.');
    await expect(page.locator('#pl1')).toHaveAttribute('aria-current', 'true');
    expect(await diag(page)).toMatchObject({ turn: 1, inHand: 'table' });
    // Anywhere: also high up on the table
    const c = await page.evaluate(() => JSON.parse(localStorage.getItem('pool-billiards.game.v1')).game.balls[0]);
    const [cx, cy] = await pagePoint(page, c[0], c[1]);
    const [tx, ty] = await pagePoint(page, 70, 30);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 5 }); await page.mouse.up();
    const pos = await page.evaluate(() => JSON.parse(localStorage.getItem('pool-billiards.game.v1')).game.balls[0]);
    expect(pos[0]).toBeCloseTo(70, 0);
    expect(pos[1]).toBeCloseTo(30, 0);
  });

  test('on a wide screen the table lies sideways and a tap still aims where it lands', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 700 });
    await preload(page, saved({ 0: [50, 150], 1: [20, 40], 8: [50, 50] }));
    await page.goto('/pool-billiards/');
    expect((await diag(page)).rotated).toBe(true);
    const [x, y] = await pagePoint(page, 80, 120);
    await page.mouse.click(x, y);
    expect((await diag(page)).aim).toBeCloseTo(Math.atan2(-30, 30), 2);
  });
});

test.describe('page in English', () => {
  test.use({ locale: 'en-US' });
  test('start card and messages', async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
    await preload(page, null);
    await page.goto('/pool-billiards/');
    await expect(page.locator('#panelText')).toHaveText('Tap to aim, drag on the bar at the bottom and let go to shoot. You break.');
    await expect(page.locator('#record')).toHaveText('No games against “Medium” yet.');
    await page.click('#modes [data-mode="two"]');
    await expect(page.locator('#levels')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#msg')).toHaveText('Break: place the cue ball behind the line, aim and shoot.');
    await expect(page.locator('#pl0 .pl-name')).toHaveText('Player 1');
    await expect(page.locator('#pl0 .pl-group')).toHaveText('Table open');
    await expect(page.locator('#powerLabel')).toHaveText('Drag and let go');
  });
});
