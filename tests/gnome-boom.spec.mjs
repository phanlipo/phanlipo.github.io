// Wichtel-Wumms: rules checked in small mazes set up here (walking and corners, blast and chain reaction, crates and
// their extras, kick, shield, falling walls, door and lives), generated levels, computer players against each other.
// In the page: sliding thumb and bomb button, keys for one and two people, pause, record, best score, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu, onDialog } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('gnome-boom/engine.js', 'utf8'), { self: c, Math }); return c.GnomeEngine; })();
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const run = (g, seconds, ...inputs) => { const ev = []; for (let k = 0; k < Math.round(seconds / E.DT); k++) ev.push(...E.step(g, inputs)); return ev; };
const types = ev => ev.map(e => e.type);
// Two people, no crates; the second waits in the far corner
function arena() {
  const g = E.createDuel({ players: [{}, {}], rng: lcg(1) });
  g.cells = g.cells.map(c => c === E.CRATE ? E.EMPTY : c); g.hidden = {};
  return g;
}
const at = (g, x, y) => E.idx(g, x, y);
const UP = 0, RIGHT = 1, DOWN = 2;

test.describe('engine', () => {
  test('walks at its speed, stops at pillars and the edge, turns into a lane it has just passed', () => {
    const g = arena(), a = g.actors[0];
    run(g, 1, { dir: RIGHT });
    expect(a.x).toBeCloseTo(E.BASE_SPEED, 5);
    expect(a.y).toBe(0);
    // 0.4 past column 3 (a pillar below): slides on 0.6 to column 4, the rest of the way goes down
    run(g, 0.5, { dir: DOWN });
    expect(a.x).toBe(4);
    expect(a.y).toBeCloseTo(E.BASE_SPEED * 0.5 - 0.6, 5);
    run(g, 5, { dir: UP });
    expect([a.x, a.y]).toEqual([4, 0]);
    run(g, 5, { dir: RIGHT });
    expect(a.x).toBe(g.w - 1);
  });

  test('a bomb goes off after its fuse, up to pillars and the first crate; the crate shows its extra when the fire is out', () => {
    const g = arena();
    g.actors[0].x = 4; g.actors[0].y = 4; g.actors[0].range = 3;
    g.cells[at(g, 6, 4)] = E.CRATE; g.cells[at(g, 7, 4)] = E.CRATE; g.hidden[at(g, 6, 4)] = 'flame';
    expect(E.placeBomb(g, g.actors[0])).toBe(true);
    expect(E.placeBomb(g, g.actors[0])).toBe(false);   // one per cell, and only one at a time
    Object.assign(g.actors[0], { x: 0, y: 0 });
    expect(types(run(g, E.FUSE - 0.05))).not.toContain('boom');
    expect(types(run(g, 0.1))).toContain('boom');
    const burning = [...g.flames.keys()].filter(i => g.flames[i] > 0).map(i => [i % g.w, Math.floor(i / g.w)].join());
    expect(burning.sort()).toEqual(['4,4', '1,4', '2,4', '3,4', '5,4', '6,4', '4,1', '4,2', '4,3', '4,5', '4,6', '4,7'].sort());
    expect(g.actors[0].placed).toBe(0);
    expect(g.items[at(g, 6, 4)]).toBeUndefined();
    run(g, E.FLAME);
    expect(g.cells[at(g, 6, 4)]).toBe(E.EMPTY);
    expect(g.cells[at(g, 7, 4)]).toBe(E.CRATE);
    expect(g.items[at(g, 6, 4)]).toBe('flame');
    Object.assign(g.actors[0], { x: 6, y: 4 });
    run(g, 0.05);
    expect(g.actors[0].range).toBe(4);
    expect(g.items[at(g, 6, 4)]).toBeUndefined();
  });

  test('chain reaction: a bomb in the fire goes off at once, one behind a pillar does not', () => {
    const g = arena();
    g.bombs.push({ x: 4, y: 4, owner: 0, range: 2, fuse: 0.01, dir: -1 }, { x: 6, y: 4, owner: 0, range: 2, fuse: 2, dir: -1 }, { x: 5, y: 6, owner: 0, range: 2, fuse: 2, dir: -1 });
    g.actors[0].placed = 3;
    expect(types(run(g, 0.05)).filter(x => x === 'boom')).toHaveLength(2);
    expect(g.bombs).toHaveLength(1);
    // The computer players expect the same: cells of a chained bomb burn with the first one
    const h = arena();
    h.bombs.push({ x: 4, y: 4, owner: 0, range: 2, fuse: 1, dir: -1 }, { x: 6, y: 4, owner: 0, range: 2, fuse: 2, dir: -1 });
    const d = E.danger(h);
    expect(d[at(h, 8, 4)]).toBeCloseTo(1, 5);
    expect(d[at(h, 0, 0)]).toBe(Infinity);
  });

  test('bombs block the way; with the boot they slide until something stops them', () => {
    const g = arena(), a = g.actors[0];
    g.bombs.push({ x: 2, y: 0, owner: 1, range: 2, fuse: 9, dir: -1 });
    g.actors[1].placed = 1;
    run(g, 1, { dir: RIGHT });
    expect(a.x).toBe(1);
    a.kick = true;
    g.cells[at(g, 8, 0)] = E.CRATE;
    expect(types(run(g, 1.5, { dir: RIGHT }))).toContain('kick');
    expect([g.bombs[0].x, g.bombs[0].y, g.bombs[0].dir]).toEqual([7, 0, -1]);
  });

  test('fire ends the round; a shield takes one hit; both in the fire is a draw', () => {
    let g = arena();
    g.actors[0].shield = true;
    g.bombs.push({ x: 0, y: 0, owner: 0, range: 2, fuse: 0.01, dir: -1 });
    expect(types(run(g, 1))).toContain('shield');
    expect(g.actors[0]).toMatchObject({ alive: true, shield: false });
    g.bombs.push({ x: 0, y: 0, owner: 0, range: 2, fuse: 1, dir: -1 });
    expect(types(run(g, 3))).toEqual(expect.arrayContaining(['die', 'over']));
    expect(g.winner).toBe(1);
    expect(E.step(g)).toEqual([]);
    g = arena();
    Object.assign(g.actors[1], { x: 2, y: 0 });
    g.bombs.push({ x: 1, y: 0, owner: 0, range: 2, fuse: 0.01, dir: -1 });
    run(g, 2);
    expect(g.over).toBe(true);
    expect(g.winner).toBe(null);
  });

  test('in a duel walls close the maze from the outside: every free cell once, first the corner', () => {
    const g = arena();
    expect(new Set(g.shrink).size).toBe(g.w * g.h - 5 * 6);   // all but the pillars
    expect(g.shrink).toHaveLength(g.w * g.h - 5 * 6);
    g.time = E.SHRINK_AT - 0.05;
    g.actors[0].safe = 9;                                      // protection does not help against a wall
    const ev = run(g, 0.1);
    expect(types(ev)).toEqual(expect.arrayContaining(['wall', 'die']));
    expect(g.cells[0]).toBe(E.WALL);
  });

  test('adventure: the door opens when the monsters are gone; the next level keeps score and extras', () => {
    const g = E.createAdventure({ rng: lcg(3) }), a = g.actors[0];
    expect(g.monsters.map(m => m.kind)).toEqual(['slug', 'slug', 'slug']);
    expect(g.cells[g.exit]).toBe(E.CRATE);
    g.cells[g.exit] = E.EMPTY; g.exitSeen = true;
    Object.assign(a, { x: g.exit % g.w, y: Math.floor(g.exit / g.w), safe: 99, bombs: 3 });
    run(g, 0.1);
    expect(g.over).toBe(false);
    g.monsters = g.monsters.slice(0, 1);
    g.flames[E.cellOf(g, g.monsters[0])] = 0.1;
    const ev = run(g, 0.05);
    expect(types(ev)).toEqual(expect.arrayContaining(['monster', 'open', 'over']));
    expect(g.winner).toBe(0);
    expect(g.score).toBe(100 + 500);
    const n = E.nextLevel(g);
    expect(n).toMatchObject({ level: 2, score: 600, lives: 3 });
    expect(n.actors[0].bombs).toBe(3);
    n.level = 3;
    expect(E.nextLevel(n).lives).toBe(4);
  });

  test('adventure: a monster costs a life and a step of each extra; the last life ends the game', () => {
    const g = E.createAdventure({ lives: 2, powers: { bombs: 3, range: 4, speed: 0 }, rng: lcg(5) }), a = g.actors[0];
    const touch = () => { a.safe = 0; Object.assign(g.monsters[0], { x: a.x, y: a.y, goal: E.cellOf(g, a) }); };
    touch();
    expect(types(run(g, 1.5))).toEqual(expect.arrayContaining(['die', 'respawn']));
    expect(a).toMatchObject({ alive: true, x: 0, y: 0, bombs: 2, range: 3, speed: 0 });
    expect(g.lives).toBe(1);
    touch();
    run(g, 1.5);
    expect(g).toMatchObject({ over: true, winner: null, lives: 0 });
  });

  test('levels: monsters start away from you, the start is free, the door is always there', () => {
    for (let level = 1; level <= 40; level++) for (const [w, h] of [[11, 13], [13, 11]]) {
      const g = E.createAdventure({ w, h, level, rng: lcg(level * 31 + w) });
      expect([g.cells[0], g.cells[1], g.cells[w]], `level ${level}`).toEqual([0, 0, 0]);
      expect(g.cells[g.exit], `level ${level}`).toBe(E.CRATE);
      expect(g.hidden[g.exit]).toBeUndefined();
      expect(g.monsters).toHaveLength(Math.min(10, 2 + Math.ceil(level * 0.75)));
      for (const m of g.monsters) expect(m.x + m.y).toBeGreaterThanOrEqual(6);
    }
    expect(E.monstersFor(2)).not.toContain('ghost');
    expect(E.monstersFor(5)).toEqual(expect.arrayContaining(['ghost', 'hunter', 'slug']));
  });

  test('computer players: reach and beat someone who stands still; hard beats easy; every round ends', () => {
    const duel = (bots, seed) => {
      const g = E.createDuel({ players: bots.map(bot => ({ bot })), rng: lcg(seed * 7919) });
      let k = 0;
      while (!g.over && k++ < 200 / E.DT) E.step(g);
      expect(g.over).toBe(true);
      return g;
    };
    const seeds = [1, 2, 3, 4, 5, 6];
    expect(seeds.filter(s => duel([null, 'medium'], s).winner === 1).length).toBeGreaterThanOrEqual(5);
    expect(seeds.filter(s => duel(['easy', 'hard'], s).winner === 1).length).toBeGreaterThanOrEqual(4);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return { gnomes: get('gnomes'), bombs: get('bombs'), size: get('size'), clock: get('clock') };
};
const pointer = (page, sel, type, extra = {}) => page.locator(sel).dispatchEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, bubbles: true, ...extra });
const centre = async (page, sel) => { const b = await page.locator(sel).boundingBox(); return { clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }; };
const finishRound = async (page, phase) => {
  for (let n = 0; n < 150 && await page.locator('#field').getAttribute('data-phase') === 'play'; n++) await page.clock.runFor(2000);
  await expect(page.locator('#field')).toHaveAttribute('data-phase', phase);
};

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 9; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 740 });
  });

  test('adventure: the thumb slides from arrow to arrow, the button places a bomb; pause freezes the game', async ({ page }) => {
    await page.goto('/gnome-boom/');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert.');
    await expect(page.locator('#starts')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#hudLeft')).toHaveText('Level 1');
    await expect(page.locator('#livesN')).toHaveText('3');
    expect((await diag(page)).size).toEqual([11, 13]);
    await pointer(page, '.bomb-btn[data-p="0"]', 'pointerdown');
    await pointer(page, '.bomb-btn[data-p="0"]', 'pointerup');
    await page.clock.runFor(100);
    expect((await diag(page)).bombs).toBe(1);
    await pointer(page, '#pad0 [data-d="1"]', 'pointerdown', await centre(page, '#pad0 [data-d="1"]'));
    await page.clock.runFor(600);
    const [x, y] = (await diag(page)).gnomes[0];
    expect(x).toBeGreaterThanOrEqual(1);          // the cell beside the start is always free
    expect(y).toBe(0);
    await pointer(page, '#pad0 .cross', 'pointermove', await centre(page, '#pad0 [data-d="3"]'));
    await expect(page.locator('#pad0 [data-d="3"]')).toHaveClass(/\bon\b/);
    await expect(page.locator('#pad0 [data-d="1"]')).not.toHaveClass(/\bon\b/);
    await pointer(page, '#pad0 .cross', 'pointerup');
    await expect(page.locator('#pad .btn.on')).toHaveCount(0);
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    const frozen = await diag(page);
    await page.clock.runFor(1000);
    expect(await diag(page)).toEqual(frozen);
    await page.click('#btnStart');
    await page.clock.runFor(200);
    expect((await diag(page)).clock).toBeGreaterThan(frozen.clock);
  });

  test('two people: each has their own cross, bomb and keys', async ({ page }) => {
    await page.goto('/gnome-boom/');
    await expect(page.locator('#pad1')).toBeHidden();
    await page.click('#modes [data-mode="two"]');
    await expect(page.locator('#pad1')).toBeVisible();
    await expect(page.locator('#strength')).toBeHidden();   // no computer players chosen
    await page.click('#btnStart');
    await page.keyboard.down('ArrowUp');
    await page.clock.runFor(250);
    await page.keyboard.up('ArrowUp');
    let [a, b] = (await diag(page)).gnomes;
    expect(a).toEqual([0, 0, 1]);
    expect(b[1]).toBeLessThan(12);
    await page.keyboard.down('d');
    await page.clock.runFor(250);
    await page.keyboard.up('d');
    [a] = (await diag(page)).gnomes;
    expect(a[0]).toBeGreaterThan(0.5);
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await page.clock.runFor(50);
    expect((await diag(page)).bombs).toBe(2);
  });

  test('duel against the computer goes into the record; settings are kept', async ({ page }) => {
    await page.goto('/gnome-boom/');
    await openMenuAt(page, '#optRounds [data-v="1"]');
    await page.click('#optRounds [data-v="1"]');
    await page.locator('#optSound').uncheck();
    await closeMenu(page);
    await page.click('#modes [data-mode="cpu"]');
    await page.click('#strength [data-level="hard"]');
    await page.click('#foes [data-n="1"]');
    await expect(page.locator('#best')).toHaveText('Noch keine Spiele gegen „Schwer“.');
    await page.click('#btnStart');
    await expect(page.locator('#hudWins .win:visible')).toHaveCount(2);
    await page.keyboard.press('Space');           // you stay on your own bomb
    await finishRound(page, 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Verloren');
    await expect(page.locator('#panelScore')).toHaveText('0 : 1');
    await expect(page.locator('#best')).toHaveText('Bilanz (Schwer): 0 gewonnen, 1 verloren');
    await page.reload();
    await expect(page.locator('#best')).toHaveText('Bilanz (Schwer): 0 gewonnen, 1 verloren');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gnome-boom.settings.v1'))))
      .toEqual({ mode: 'cpu', strength: 'hard', foes: 1, foesTwo: 0, rounds: 1, fromReached: false, sound: false, fullscreen: true, vibrate: true, best: 0, reached: 1, record: { hard: { w: 0, l: 1 } } });
  });

  test('a level reached before can be the start; losing all lives keeps the best score; deleting asks first', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.length) localStorage.setItem('gnome-boom.settings.v1', JSON.stringify({ best: 20, reached: 4, sound: false })); });
    await page.goto('/gnome-boom/');
    await expect(page.locator('#best')).toHaveText('Bestwert: 20 Punkte');
    await page.click('#startN');
    await page.click('#btnStart');
    await expect(page.locator('#hudLeft')).toHaveText('Level 4');
    // Standing on one's own bomb three times
    for (let n = 0; n < 60 && await page.locator('#field').getAttribute('data-phase') === 'play'; n++) { await page.keyboard.press('Space'); await page.clock.runFor(1000); }
    await expect(page.locator('#panelTitle')).toHaveText('Spiel vorbei');
    await expect(page.locator('#livesN')).toHaveText('0');
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnClearBest');
    await page.click('#btnClearBest');
    await expect(page.locator('#starts')).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gnome-boom.settings.v1')))).toMatchObject({ best: 0, reached: 1, record: {} });
  });

  test('phone held sideways: a wide maze, controls beside it', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/gnome-boom/');
    await page.click('#modes [data-mode="two"]');
    await page.click('#btnStart');
    expect((await diag(page)).size).toEqual([13, 11]);
    const box = sel => page.locator(sel).boundingBox();
    const [left, field, right] = [await box('#pad0'), await box('#field'), await box('#pad1')];
    expect(left.x + left.width).toBeLessThanOrEqual(field.x);
    expect(right.x).toBeGreaterThanOrEqual(field.x + field.width);
    expect(right.y + right.height).toBeLessThanOrEqual(360);
    expect(field.height).toBeGreaterThan(280);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/gnome-boom/');
      await expect(page.locator('#panelTitle')).toHaveText('Gnome Boom');
      await expect(page.locator('.bomb-btn[data-p="0"]')).toHaveAttribute('aria-label', 'Place bomb');
      await page.click('#modes [data-mode="cpu"]');
      await expect(page.locator('#best')).toHaveText('No games against “Easy” yet.');
      await page.click('#btnStart');
      await expect(page.locator('#hudLeft')).toHaveText('Round 1');
      await expect(page.locator('#hudRight')).toHaveText('Walls in 90 s');
    });
  });
});
