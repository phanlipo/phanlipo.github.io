// Affentour: a search proves that every level can be finished without a scratch, that all golden bananas, letters and
// doors are in reach, every bonus room can be solved in time and every boss beaten (monkey-bot.mjs). Rules worked out by hand: jump height, stomping, crates, falls, hearts, every ride.
// In the page: thumb buttons, keys, pause, winning opens the next level, going on after losing all hearts.
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';
import { E, L, finish, reachItem, solveRoom, beatBoss, search } from './monkey-bot.mjs';

const run = (g, input, s) => { const ev = []; for (let t = 0; t < s - 1e-9 && !g.over; t += 1 / 60) ev.push(...E.step(g, input, 1 / 60)); return ev; };
const types = ev => ev.map(e => e.type);
// A game at a place inside a part of a level, without other foes unless wanted
function place(level, part, dx, y = 0) {
  const lv = L.get(level), p = lv.parts.find(q => q.name === part), g = E.createGame({ level: lv });
  g.x = p.x + dx; g.y = y; g.section = lv.sections.findIndex(s => g.x >= s.x0 && g.x < s.x1); g.mode = lv.sections[g.section].mode; g.ground = y === 0;
  return Object.assign(g, { at: p.x });
}

test.describe('levels', () => {
  for (let i = 0; i < L.count; i++) test(`level ${i + 1}: can be finished unhurt, golden bananas and letters can be reached`, () => {
    const r = finish(i);
    expect(r.failed ? `stuck at ${r.best.x.toFixed(1)} of ${r.best.level.goal}` : r.game.over).toBe('won');
    const lv = L.get(i), things = lv.items.filter(n => n.kind === 'gold' || n.kind === 'letter');
    expect(lv.golds).toHaveLength(3);
    expect(things.filter(n => n.kind === 'letter').map(n => n.n).sort()).toEqual([0, 1, 2, 3]);
    expect(things.filter(n => reachItem(i, n).failed)).toEqual([]);
  });

  for (let i = 0; i < L.count; i++) test(`level ${i + 1}: both doors open only for the right partner or ride, both bonus rooms can be solved`, () => {
    const doors = L.get(i).items.filter(n => n.kind === 'door');
    expect(doors.map(d => d.n)).toEqual([0, 1]);
    for (const d of doors) {
      if (d.need) {   // at the door without the right one: it stays shut
        const g = E.createGame({ level: L.get(i) }), k = L.get(i).sections.findIndex(s => d.x >= s.x0 && d.x < s.x1);
        Object.assign(g, { x: d.x, y: d.y - 0.5, section: k, mode: E.wet(L.get(i).sections[k].mode) ? 'swim' : 'run' });
        expect(run(g, {}, 0.05)).toContainEqual({ type: 'locked', need: d.need }); expect(g.room).toBeNull();
      }
      const r = solveRoom(i, d);
      expect(r.failed ? `${L.get(i).rooms[d.n].name}: unsolved` : 'solved').toBe('solved');
      expect(r.game.room).toBeNull(); expect(r.game.level).toBe(L.get(i)); expect(r.game.hearts).toBe(3);
    }
  });

  for (const i of L.order.filter(L.isBoss)) test(`boss ${i - L.count + 1} can be beaten unhurt, then the way to the flag is open`, () => {
    const r = beatBoss(i);
    expect(r.failed ? `${r.best.boss.hp} hits left` : r.game.boss.hp).toBe(0);
    expect(finish(i, g => { g.boss.mode = 'down'; }).failed).toBeUndefined();
    expect(finish(i, g => { g.boss.mode = 'warn'; g.x = g.level.boss.x0 + 1; }, 3).failed).toBe(true);
  });

  test('water can be crossed without the fish', () => {
    for (let i = 0; i < L.count; i++) {
      const lv = L.get(i), k = lv.sections.findIndex(s => s.mode === 'fish'); if (k < 0) continue;
      const g = E.createGame({ level: lv }); g.x = lv.sections[k].x0 + 3; g.y = -4; g.section = k; g.mode = 'swim'; g.rooms.add(0).add(1);
      const r = search(g, q => q.section > k, q => q.mode === 'fish' ? -99 : q.x, { seconds: 60 });
      expect(r.failed ? `level ${i + 1} stuck at ${r.best.x}` : r.game.mounted.size).toBe(0);
    }
  });

  test('every ride appears, every part is used', () => {
    expect(new Set(Array.from({ length: L.count }, (_, i) => L.rides(i)).flat())).toEqual(new Set(['boar', 'fish', 'cart', 'bird', 'rocket']));
    const used = new Set(Array.from({ length: L.total }, (_, i) => L.get(i)).flatMap(l => l.parts.map(p => p.name)));
    expect(Object.values(L.PARTS).flatMap(Object.keys).filter(n => !used.has(n))).toEqual([]);
    const rooms = new Set(Array.from({ length: L.count }, (_, i) => L.get(i).rooms.map(r => r.name)).flat());
    expect(Object.keys(L.ROOMS).filter(n => !rooms.has(n))).toEqual([]);
  });
});

test.describe('rules', () => {
  test('jump: v² / 2g high when held, clearly lower when tapped', () => {
    const top = held => { const g = place(0, 'start', 3); let m = 0; for (let t = 0; t < 60; t++) { E.step(g, { jump: held || t < 2 }, 1 / 60); m = Math.max(m, g.y); } return m; };
    expect(top(true)).toBeCloseTo(14.6 ** 2 / 80, 0);
    expect(top(false)).toBeLessThan(1.6);
  });

  test('same input, same run at every frame rate', () => {
    const go = fps => { const g = E.createGame({ level: L.get(0) }); for (let t = 0; t < fps; t++) E.step(g, { dir: 1, jump: t / fps >= 0.5 }, 1 / fps); return [g.x, g.y]; };
    const [a, b] = [go(60), go(120)];
    expect(a[0]).toBeCloseTo(b[0], 5); expect(a[1]).toBeCloseTo(b[1], 5);
  });

  test('a snail: from above it is gone, from the side it costs a heart and a moment of safety', () => {
    const snail = L.get(0).foes.find(f => f.type === 'snail');
    let g = E.createGame({ level: L.get(0) });
    g.time = -snail.phase / snail.speed; g.x = snail.x; g.y = 1; g.ground = false;
    expect(types(run(g, {}, 0.4))).toContain('stomp');
    expect(g.dead.has(snail.id)).toBe(true); expect(g.hearts).toBe(3);
    g = E.createGame({ level: L.get(0) });
    g.time = -snail.phase / snail.speed; g.x = snail.x - 0.6;
    expect(types(run(g, {}, 0.5))).toEqual(expect.arrayContaining(['hurt']));
    expect(g.hearts).toBe(2); expect(g.inv).toBeGreaterThan(0);
  });

  test('falling into a pit costs a heart and starts this part again', () => {
    const g = place(0, 'gap', 6, 0);
    g.ground = false;
    const ev = run(g, {}, 1.2);
    expect(ev.find(e => e.type === 'hurt')).toMatchObject({ fall: true });
    expect(g.hearts).toBe(2);
    expect(g.x).toBeCloseTo(g.at + 0.9, 3);
    expect(g.y).toBeCloseTo(0, 1);
  });

  test('crates stop the monkey, the boar runs them over; each holds two bananas', () => {
    const walk = place(0, 'crates', 3);
    run(walk, { dir: 1 }, 1);
    expect(walk.x).toBeCloseTo(walk.at + 5 - 0.32, 1);
    const boar = place(0, 'charge', 3);
    expect(types(run(boar, { dir: 1 }, 0.6)).filter(x => x === 'crate').length).toBeGreaterThanOrEqual(2);
    expect(boar.x).toBeGreaterThan(boar.at + 6);
  });

  test('fish: holding jump rises, letting go sinks', () => {
    const g = place(1, 'swim', 5, -5);
    run(g, { jump: true }, 0.5); const up = g.y; expect(up).toBeGreaterThan(-4);
    run(g, {}, 0.7); expect(g.y).toBeLessThan(up);
  });

  test('cart and rocket go by themselves at their speed; steering back does nothing', () => {
    const c = place(2, 'roll', 1), x = c.x; run(c, { dir: -1 }, 1); expect(c.x - x).toBeCloseTo(8, 1);
    const r = place(4, 'launch', 1, 3), y = r.x; run(r, { dir: -1, jump: true }, 1); expect(r.x - y).toBeCloseTo(8.5, 1); expect(r.y).toBeGreaterThan(3);
  });

  test('toucan: every press is a beat of the wings, holding glides at 3 tiles per second', () => {
    const g = place(3, 'drift', 4, 5);
    run(g, {}, 0.2); expect(g.vy).toBeLessThan(0);
    expect(types(run(g, { jump: true }, 1 / 60))).toEqual(['flap']);
    expect(g.vy).toBeGreaterThan(8);
    run(g, { jump: true }, 0.8); expect(g.vy).toBeCloseTo(-3, 5);
  });

  test('50 bananas give a heart back; no hearts end the game, going on keeps the gold', () => {
    const lv = L.get(0), g = E.createGame({ level: lv }), first = lv.items.find(i => i.kind === 'banana');
    g.bananas = 49; g.hearts = 2; g.x = first.x; g.gold.add(1);
    expect(types(E.step(g, {}, 1 / 60))).toEqual(expect.arrayContaining(['heart', 'banana']));
    expect(g.hearts).toBe(3);
    g.hearts = 1; g.x = lv.parts.find(p => p.name === 'gap').x + 6; g.ground = false;
    expect(types(run(g, {}, 2))).toEqual(expect.arrayContaining(['hurt', 'over']));
    expect(g.over).toBe('lost');
    E.goOn(g);
    expect(g).toMatchObject({ over: null, hearts: 3, bananas: 0 });
    expect(g.gold.size).toBe(1);
    run(g, {}, 0.5); expect(g.ground).toBe(true);
  });

  test('water: on foot the monkey swims, touching the fish mounts it', () => {
    const lv = L.get(1), s = lv.sections[1], g = E.createGame({ level: lv });
    Object.assign(g, { x: s.x0 - 1, section: 0 });
    expect(run(g, { dir: 1 }, 1).filter(e => e.type === 'ride').map(e => [e.from, e.mode])).toEqual([['run', 'swim'], ['swim', 'fish']]);
    const alone = E.createGame({ level: lv }); Object.assign(alone, { x: s.x0 + 6, y: -6, section: 1, mode: 'swim' });
    run(alone, { jump: true }, 0.4); expect(alone.y).toBeGreaterThan(-5.2); run(alone, {}, 1); expect(alone.vy).toBeCloseTo(-2.2, 1); expect(alone.mode).toBe('swim');
  });

  test('the boar comes along on foot until something hits it: no heart lost, but the boar', () => {
    const g = place(0, 'planks', 1); g.mode = 'boar';
    g.time = 0; const lv = g.level, bee = { type: 'hog', x: g.x + 2, y: 0.42, range: 0, axis: 'x', speed: 1, phase: 0, id: 'x' };
    g.level = { ...lv, foes: [bee] };
    expect(types(run(g, { dir: 1 }, 0.5))).toContain('unseated');
    expect(g).toMatchObject({ mode: 'run', hearts: 3 });
  });

  test('partners: frog jumps twice, squirrel glides at 2.5 tiles per second, armadillo rolls through crates', () => {
    const top = partner => { const g = place(0, 'start', 3); g.partner = partner; let m = 0; for (let t = 0; t < 70; t++) { E.step(g, { jump: t < 20 || t > 22 }, 1 / 60); m = Math.max(m, g.y); } return m; };
    expect(top('frog')).toBeGreaterThan(4); expect(top(null)).toBeLessThan(2.8);
    const s = place(0, 'start', 3, 8); s.partner = 'squirrel'; run(s, { jump: true }, 1); expect(s.vy).toBeCloseTo(-2.5, 5);
    const a = place(0, 'crates', 3); a.partner = 'armadillo';
    expect(types(run(a, { dir: 1 }, 0.8)).filter(x => x === 'crate').length).toBeGreaterThanOrEqual(3);
  });

  test('a cage frees a partner; one chosen before the level stays unless the new one is unknown', () => {
    const meet = o => { const g = E.createGame({ level: L.get(1), ...o }); g.x = 9.5; run(g, { dir: 1 }, 0.3); return g.partner; };
    expect(meet({})).toBe('frog');
    expect(meet({ partner: 'armadillo', known: ['armadillo', 'frog'] })).toBe('armadillo');
    expect(meet({ partner: 'armadillo', known: ['armadillo'] })).toBe('frog');
  });

  test('a barrel turns every 0.75 s and shoots straight for up to 10 tiles, only on a press', () => {
    const g = place(3, 'cannon', 5.5, 1.1); g.ground = false;
    expect(types(run(g, {}, 0.1))).toContain('barrel');
    const n = g.level.items.find(i => i.id === g.barrel);
    expect(n.dirs).toEqual([0, 1]);
    expect([0, 0.7, 0.8, 1.6].map(t => E.aim(n, t))).toEqual([0, 0, 1, 0]);
    run(g, {}, 3); expect(g.barrel).toBe(n.id);
    g.time = 0.8; const x = g.x, y = g.y;
    expect(types(run(g, { jump: true }, 0.2))).toContain('shot');
    expect(g.x - x).toBeCloseTo(17 * Math.SQRT1_2 * 0.2, 0); expect(g.x - x).toBeCloseTo(g.y - y, 5);
    expect(types(run(g, { jump: true }, 0.4))).toContain('barrel');   // the upper barrel, 6 right and 6 up
    expect([g.x - x, g.y - y].map(Math.round)).toEqual([6, 6]);
  });

  test('bonus room: a hit or the end of the time costs no heart, the level goes on at the door', () => {
    const lv = L.get(0), door = lv.items.find(i => i.kind === 'door'), g = E.createGame({ level: lv, clock: true });
    Object.assign(g, { x: door.x, y: door.y - 0.6, ground: true, bananas: 7 });
    expect(types(run(g, {}, 0.05))).toContain('room');
    expect(g.room.left).toBeCloseTo(16 + 5, 0);
    expect(types(run(g, {}, 22))).toContain('roomLost');
    expect(g).toMatchObject({ hearts: 3, room: null }); expect(g.level).toBe(lv); expect(g.x).toBeCloseTo(door.x, 1);
    run(g, {}, 1); expect(g.room).toBeNull();   // not in again without leaving the door first
  });

  test('four letters give 20 bananas and a heart; the bubble takes one hit', () => {
    const lv = L.get(0), g = E.createGame({ level: lv, shield: true }), last = lv.items.find(i => i.kind === 'letter' && i.n === 3);
    for (const n of [0, 1, 2]) g.letters.add(n);
    Object.assign(g, { hearts: 2, x: last.x, y: last.y - 0.5, ground: false, section: lv.sections.findIndex(s => last.x < s.x1) });
    expect(types(run(g, {}, 0.05))).toEqual(expect.arrayContaining(['letter', 'word']));
    expect(g.hearts).toBe(3); expect(g.bananas).toBeGreaterThanOrEqual(20);
    const p = place(0, 'gap', 6); Object.assign(p, { shield: true, ground: false });
    expect(types(run(p, {}, 1.2))).toContain('shield'); expect(p).toMatchObject({ hearts: 3, shield: false });
  });
});

test.describe('page', () => {
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: 0 }); await page.setViewportSize({ width: 375, height: 740 }); });
  const diag = page => page.evaluate(async () => { const x = await Tools.diag.text(), g = k => { const v = x.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } }; return { x: g('x'), y: g('y'), level: g('level'), hearts: g('hearts'), unlocked: g('unlocked') }; });
  const touch = (page, sel, type, id, fx = 0.5) => page.evaluate(([sel, type, id, fx]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', bubbles: true, cancelable: true, clientX: r.left + r.width * fx, clientY: r.top + r.height / 2 })); }, [sel, type, id, fx]);

  test('thumbs: walk and jump at once, slide from right to left; pause freezes', async ({ page }) => {
    await page.goto('/monkey-ride/');
    await expect(page.locator('#pad')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#tapHint')).toHaveText('Halte den Sprungknopf für hohe Sprünge');
    await touch(page, '#dirs', 'pointerdown', 1, 0.75);
    await expect(page.locator('#kRight')).toHaveClass(/down/);
    await page.clock.runFor(700);
    await touch(page, '#kJump', 'pointerdown', 2);
    await page.clock.runFor(250);
    let d = await diag(page);
    expect(d.x).toBeGreaterThan(5); expect(d.y).toBeGreaterThan(1);
    await touch(page, '#kJump', 'pointerup', 2);
    await touch(page, '#dirs', 'pointermove', 1, 0.2);
    await expect(page.locator('#kLeft')).toHaveClass(/down/);
    await page.clock.runFor(600);
    expect((await diag(page)).x).toBeLessThan(d.x);
    await page.click('#btnPause');
    d = await diag(page);
    await page.clock.runFor(1000);
    expect(await diag(page)).toEqual(d);
    await page.click('#btnStart');   // the thumb was lifted by the pause
    await page.clock.runFor(500);
    expect((await diag(page)).x).toBeCloseTo(d.x, 0);
  });

  test('reaching the flag opens the next level and keeps the results', async ({ page }) => {
    await page.goto('/monkey-ride/');
    await expect(page.locator('.lvl:enabled')).toHaveCount(1);
    await page.evaluate(() => { MonkeyLevels.get(0).goal = 5; });
    await page.click('#btnStart');
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(1500);
    await expect(page.locator('#panelTitle')).toHaveText('Geschafft!');
    await expect(page.locator('#panelGold')).toHaveAttribute('aria-label', '0 von 3 goldenen Bananen');
    await page.keyboard.up('ArrowRight');
    await page.click('#btnStart');
    expect(await diag(page)).toMatchObject({ level: 2, unlocked: 2 });
    await page.reload();
    await expect(page.locator('.lvl:enabled')).toHaveCount(2);
    const l = (await page.evaluate(() => JSON.parse(localStorage.getItem('monkey-ride.state.v1')))).levels[0];
    expect(l).toMatchObject({ done: true, gold: [false, false, false] });
    expect(l.time).toBeGreaterThan(0);
  });

  test('all hearts gone: go on in the same place; difficulty sets the hearts', async ({ page }) => {
    await page.goto('/monkey-ride/');
    await page.click('[data-diff="normal"]');
    await page.evaluate(() => { MonkeyLevels.get(0).top.forEach((_, x) => { if (x > 7 && x < 12) for (let y = -12; y < 0; y++) MonkeyLevels.get(0).tiles[(y + 12) * MonkeyLevels.get(0).w + x] = 0; }); });
    await page.click('#btnStart');
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', '3 Herzen');
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(9000);
    await expect(page.locator('#panelTitle')).toHaveText('Aua!');
    await expect(page.locator('#startLabel')).toHaveText('Hier weitermachen');
    await page.keyboard.up('ArrowRight');
    await page.click('#btnStart');
    expect(await diag(page)).toMatchObject({ level: 1, hearts: 3 });
  });

  test('shop: bananas buy a heart that counts in the next level; the purse and the partner are kept', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('monkey-ride.state.v1')) localStorage.setItem('monkey-ride.state.v1', JSON.stringify({ sound: false, wallet: 130, known: ['frog'], levels: [] })); });
    await page.goto('/monkey-ride/');
    await page.getByRole('button', { name: 'Quaki', exact: true }).click();
    await expect(page.locator('#partnerInfo')).toHaveText('Frosch Quaki: in der Luft noch einmal springen');
    await expect(page.locator('#partners button').nth(2)).toBeDisabled();
    await page.click('#btnShop');
    await expect(page.locator('[data-buy="magnet"]')).toBeDisabled();
    await page.click('[data-buy="heart"]');
    await expect(page.locator('#shopWallet')).toHaveText('30');
    await expect(page.locator('[data-buy="heart"]')).toBeDisabled();
    await page.click('#shopDlg [data-close]');
    await page.reload();
    await expect(page.locator('#wallet')).toHaveText('30');
    await page.click('#btnStart');
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', '6 Herzen');
    expect(await page.evaluate(() => Tools.diag.text())).toMatch(/partner: "?frog/);
  });

  test('saved games from before the bosses: open levels stay open, the best bananas fill the purse', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('monkey-ride.state.v1', JSON.stringify({ sound: false, level: 5, levels: Array.from({ length: 12 }, (_, i) => ({ done: i < 5, gold: [true, false, false], bananas: i < 5 ? 30 : 0, time: 50 })) })));
    await page.goto('/monkey-ride/');
    await expect(page.locator('#wallet')).toHaveText('150');
    await expect(page.locator('#info')).toContainText('Level 6');
    await expect(page.locator('.lvl:enabled')).toHaveCount(7);   // levels 1–6 and the first boss
  });

  test('settings are kept', async ({ page }) => {
    await page.goto('/monkey-ride/');
    await openMenuAt(page, '#optSound');
    await page.locator('#optSound').uncheck();
    await closeMenu(page);
    await page.reload();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('monkey-ride.state.v1')).sound)).toBe(false);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/monkey-ride/');
      await expect(page.locator('#panelTitle')).toHaveText('Monkey Tour');
      await expect(page.locator('#info')).toHaveText('Level 1 · With: wild boar');
      await expect(page.locator('.lvl').nth(3)).toHaveAttribute('aria-label', 'Level 4, still locked');
    });
  });
});
