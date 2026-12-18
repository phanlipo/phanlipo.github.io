// Turmverteidigung: rules checked against values worked out here (path length, building and its problems, prices,
// upgrading, selling in full before the first wave and 70 % after, waves and their attackers, towers hitting,
// splash and slowing, losing lives, winning after wave 20, keeping the game between waves). In the page: building
// by tapping and by keyboard, selecting, upgrading and selling, a wave without towers costs lives, game over with
// the best result per map and difficulty, the game survives a reload, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('tower-defense/engine.js', 'utf8'), { self: c, Math }); return c.TowerEngine; })();
const run = (g, s) => { const ev = []; for (let k = 0; k < s * 10 && !g.over; k++) ev.push(...E.step(g, 0.1)); return ev; };
const enemy = (g, type, d, p = 0) => { g.enemies.push({ id: g.nextId++, type, hp: E.ENEMIES[type].hp, max: E.ENEMIES[type].hp, d, p, speed: 0, armor: E.ENEMIES[type].armor, slowT: 0, slowF: 1, burnT: 0, burnDps: 0 }); return g.enemies.at(-1); };

test.describe('engine', () => {
  test('paths: length along the waypoints, path cells are not buildable', () => {
    expect(E.PATHS.meadow.paths[0].len).toBe(3 + 6 + 3 + 6 + 3 + 6 + 3 + 3 + 2);
    expect(E.PATHS.canyon.paths[0].len).toBe(4 + 3 + 4 + 6 + 6);
    // fork: 5 down and 3 across to the meeting point (4, 4), then 3 + 3 + 3 + 3 + 3 together
    expect(E.PATHS.fork.paths.map(p => p.len)).toEqual([8 + 15, 8 + 15]);
    const g = E.createGame();
    expect(E.pos(g, 0)).toEqual([1.5, -0.5]);
    expect(E.pos(g, 4.5)).toEqual([3, 2.5]);   // 3 cells down to (1.5, 2.5), then 1.5 to the right
    expect(E.onPath(g, 1, 0)).toBe(true);
    expect(E.onPath(g, 4, 2)).toBe(true);
    expect(E.onPath(g, 4, 3)).toBe(false);
    expect(E.buildProblem(g, 'arrow', 4, 2)).toBe('path');
    expect(E.buildProblem(g, 'arrow', 9, 3)).toBe('outside');
    expect(E.buildProblem(g, 'laser', 4, 3)).toBe('type');
  });

  test('building costs gold; a taken cell and too little gold are refused', () => {
    const g = E.createGame({ difficulty: 'normal' });
    expect(g.gold).toBe(130);
    expect(E.build(g, 'cannon', 4, 3)).toMatchObject({ type: 'cannon', level: 1, spent: 80 });
    expect(g.gold).toBe(50);
    expect(E.buildProblem(g, 'arrow', 4, 3)).toBe('taken');
    expect(E.buildProblem(g, 'frost', 4, 4)).toBe('gold');
    expect(E.build(g, 'frost', 4, 4)).toBe(null);
    expect(E.build(g, 'arrow', 4, 4)).not.toBe(null);
    expect(g.gold).toBe(0);
  });

  test('upgrading: prices per level, stronger and further, at most level 3', () => {
    const g = E.createGame({ difficulty: 'easy' });
    const tw = E.build(g, 'arrow', 4, 3);
    expect(E.upgradeCost(tw)).toBe(40);
    expect(E.upgrade(g, tw)).toBe(true);
    expect(E.upgradeCost(tw)).toBe(70);
    expect(E.upgrade(g, tw)).toBe(true);
    expect(tw.level).toBe(3);
    expect(E.upgradeCost(tw)).toBe(null);
    expect(E.upgrade(g, tw)).toBe(false);
    expect(g.gold).toBe(160 - 50 - 40 - 70);
    expect(tw.spent).toBe(160);
    const s = E.stats('arrow', 3);
    expect(s.dmg).toBeCloseTo(9 * 1.6 * 1.6, 10);
    expect(s.range).toBeCloseTo(2.6 + 0.6, 10);
    expect(s.cd).toBeCloseTo(0.5 * 0.81, 10);
    expect(E.stats('frost', 2).slow).toBeCloseTo(0.47, 10);
  });

  test('selling: everything back before the tower has seen a wave, then 70 percent', () => {
    const g = E.createGame();
    let tw = E.build(g, 'arrow', 4, 3);
    expect(E.sell(g, tw)).toBe(50);
    expect(g.gold).toBe(130);
    tw = E.build(g, 'arrow', 4, 3);
    E.upgrade(g, tw);   // spent 90
    E.startWave(g);
    expect(E.sellValue(tw)).toBe(63);
    expect(E.sell(g, tw)).toBe(63);
    expect(g.towers).toHaveLength(0);
  });

  test('fork: attackers take turns on the two entries and leave through the same gate', () => {
    const g = E.createGame({ map: 'fork' });
    for (const [x, y] of [[1, 0], [7, 0], [2, 4], [6, 4], [4, 12]]) expect(E.onPath(g, x, y), `${x},${y}`).toBe(true);
    expect(E.onPath(g, 4, 0)).toBe(false);
    expect(E.pos(g, 0, 0)).toEqual([1.5, -0.5]);
    expect(E.pos(g, 0, 1)).toEqual([7.5, -0.5]);
    expect(E.pos(g, 8, 0)).toEqual([4.5, 4.5]);
    expect(E.pos(g, 8, 1)).toEqual([4.5, 4.5]);
    E.startWave(g);
    run(g, 1.5);
    expect(g.enemies.map(e => e.p)).toEqual([0, 1]);
    const ev = run(g, 60);
    expect(ev.filter(e => e.type === 'leak')).toHaveLength(7);
  });

  test('lightning jumps from attacker to attacker; armour does not help', () => {
    const g = E.createGame();
    g.wave = 1; g.inWave = true;
    E.build(g, 'lightning', 4, 3);                  // centre (4.5, 3.5), range 2.5
    // a (6, 2.5) is the one furthest along within range; the bolt jumps 1.5 to b (7.5, 2.5) and 1.5 on to c (7.5, 4);
    // d (7.5, 5.5) is close enough but the chain ends after three; e (3.5, 2.5) is 2.5 from a, too far for a jump
    const a = enemy(g, 'brute', 7.5), b = enemy(g, 'brute', 9), c = enemy(g, 'brute', 10.5), d = enemy(g, 'brute', 12), e = enemy(g, 'brute', 5);
    const ev = run(g, 0.05);
    expect(ev.find(x => x.type === 'zap').points).toEqual([[4.5, 3.5], [6, 2.5], [7.5, 2.5], [7.5, 4]]);
    expect([a.hp, b.hp, c.hp, d.hp, e.hp]).toEqual([190 - 18, 190 - 18, 190 - 18, 190, 190]);
    expect(E.stats('lightning', 3).chain).toBe(5);
  });

  test('fire sets attackers near the target alight; burning ignores armour', () => {
    const g = E.createGame();
    g.wave = 1; g.inWave = true;
    E.build(g, 'fire', 4, 3);                       // range 1.8
    const a = enemy(g, 'brute', 6), b = enemy(g, 'brute', 5.5);
    run(g, 0.2);                                    // the first flame has landed on a (furthest along)
    expect(a.burnT).toBeGreaterThan(1.5);
    expect(b.burnT).toBeGreaterThan(1.5);           // 0.5 away from a: within the splash
    expect(a.burnDps).toBe(7);
    g.towers = [];
    const hb = b.hp;
    run(g, 1);
    expect(hb - b.hp).toBeCloseTo(7, 5);            // 7 per second, the armour of 4 makes no difference
  });

  test('waves: the attackers of a wave', () => {
    const count = w => E.waveList(w).reduce((n, e) => ({ ...n, [e.type]: (n[e.type] || 0) + 1 }), {});
    expect(count(1)).toEqual({ soldier: 7 });
    expect(count(3)).toEqual({ soldier: 9, scout: 5 });
    expect(count(5)).toEqual({ soldier: 11, scout: 6, brute: 1 });
    expect(count(10)).toEqual({ soldier: 16, brute: 3, giant: 1 });
    expect(count(20)).toEqual({ soldier: 26, brute: 8, giant: 2 });
    expect(E.waveList(1)[0].gap).toBe(0);
    expect(E.hpScale(3)).toBeCloseTo(1.13 * 1.13, 10);
  });

  test('a wave without towers: every attacker costs lives, then the wave bonus', () => {
    const g = E.createGame();
    expect(E.startWave(g)).toBe(true);
    expect(E.startWave(g)).toBe(false);   // already running
    const ev = run(g, 60);
    expect(ev.filter(e => e.type === 'leak')).toHaveLength(7);
    expect(g.lives).toBe(15 - 7);
    expect(ev.at(-1)).toEqual({ type: 'waveDone', wave: 1, bonus: 22 });
    expect(g.gold).toBe(130 + 22);
    expect(g.inWave).toBe(false);
  });

  test('an archer shoots the attacker furthest along and earns gold for the kill', () => {
    const g = E.createGame();
    g.wave = 1; g.inWave = true;
    E.build(g, 'arrow', 4, 3);                    // centre (4.5, 3.5)
    const near = enemy(g, 'soldier', 6), far = enemy(g, 'soldier', 7.5);   // (4.5, 2.5) and (6, 2.5)
    const gold = g.gold;
    const ev = run(g, 4);
    expect(ev.find(e => e.type === 'kill')).toMatchObject({ enemy: 'soldier', gold: 5 });
    expect(far.hp).toBeLessThanOrEqual(0);
    expect(g.kills).toBeGreaterThanOrEqual(1);
    expect(g.gold).toBeGreaterThanOrEqual(gold + 5);
    // 9 damage every 0.5 s: 60 hp take 7 hits, the first at once, so the far one is down after 3 s; then the near one
    expect(near.hp).toBeLessThan(60);
  });

  test('cannon: hits everyone near the impact, armour takes off a part; frost slows', () => {
    let g = E.createGame();
    g.wave = 1; g.inWave = true;
    E.build(g, 'cannon', 4, 3);
    const a = enemy(g, 'brute', 6), b = enemy(g, 'brute', 6.5), c = enemy(g, 'brute', 12);   // c is far away
    run(g, 0.6);
    expect(a.hp).toBe(190 - (26 - 4));
    expect(b.hp).toBe(190 - (26 - 4));
    expect(c.hp).toBe(190);
    g = E.createGame();
    g.wave = 1; g.inWave = true;
    E.build(g, 'frost', 4, 3);
    const s = enemy(g, 'soldier', 6);
    s.speed = 1;
    run(g, 0.5);
    expect(s.slowF).toBeCloseTo(1 - 0.55, 10);
    expect(s.slowT).toBeGreaterThan(1);
    expect(s.hp).toBe(60 - 4);
  });

  test('losing the last life ends the game; surviving wave 20 wins it', () => {
    let g = E.createGame({ difficulty: 'hard' });
    g.lives = 1;
    E.startWave(g);
    const ev = run(g, 60);
    expect(ev.at(-1)).toEqual({ type: 'over' });
    expect(g.over).toBe(true);
    expect(g.won).toBe(false);
    expect(g.lives).toBe(0);
    expect(E.build(g, 'arrow', 4, 3)).toBe(null);
    g = E.createGame();
    g.wave = 19;
    E.startWave(g);
    expect(g.wave).toBe(20);
    g.queue = [];
    expect(E.step(g, 0.1)).toEqual([{ type: 'won' }]);
    expect(g.won).toBe(true);
    expect(E.startWave(g)).toBe(false);
  });

  test('snapshot between waves and back; nothing during a wave; bad data is refused', () => {
    const g = E.createGame({ map: 'canyon', difficulty: 'easy' });
    const tw = E.build(g, 'frost', 3, 1);
    E.upgrade(g, tw);
    E.build(g, 'arrow', 2, 2);
    E.startWave(g);
    expect(E.snapshot(g)).toBe(null);
    run(g, 90);
    const s = JSON.parse(JSON.stringify(E.snapshot(g)));
    expect(s).toMatchObject({ map: 'canyon', difficulty: 'easy', wave: 1, gold: g.gold, lives: g.lives });
    const h = E.restore(s);
    expect(h.towers.map(t => [t.type, t.x, t.y, t.level, t.spent, t.fresh])).toEqual([['frost', 3, 1, 2, 105, false], ['arrow', 2, 2, 1, 50, false]]);
    expect(h).toMatchObject({ gold: g.gold, lives: g.lives, wave: 1, inWave: false });
    expect(E.restore({ ...s, map: 'moon' })).toBe(null);
    expect(E.restore({ ...s, wave: 20 })).toBe(null);
    expect(E.restore(null)).toBe(null);
    expect(E.restore({ ...s, towers: [{ type: 'arrow', x: 4, y: 0, level: 1 }, { type: 'arrow', x: 0, y: 0, level: 9 }] }).towers).toHaveLength(0);   // on the path; bad level
  });
});

/* ---------- Page ---------- */
const info = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const v = txt.match(new RegExp(`^${k}: (.*)$`, 'm'))[1]; try { return JSON.parse(v); } catch { return v; } };
  return Object.fromEntries(['phase', 'wave', 'inWave', 'gold', 'lives', 'towers', 'enemies', 'cell', 'origin', 'flip'].map(k => [k, get(k)]));
};
// Taps the middle of cell (x, y) of the portrait field
async function tapCell(page, x, y) {
  const { cell, origin: [ox, oy], flip } = await info(page);
  const [px, py] = flip ? [ox + (y + 0.5) * cell, oy + (x + 0.5) * cell] : [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];
  await page.evaluate(([px, py]) => {
    const cv = document.getElementById('cv'), r = cv.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', isPrimary: true,
      bubbles: true, cancelable: true, clientX: r.left + px, clientY: r.top + py, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  }, [px, py]);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
    await page.addInitScript(() => { if (!localStorage.getItem('tower-defense.settings.v1')) localStorage.setItem('tower-defense.settings.v1', JSON.stringify({ sound: false, vibrate: false })); });
  });

  test('tap to build, select, upgrade and sell; the game survives a reload', async ({ page }) => {
    await page.goto('/tower-defense/');
    await expect(page.locator('#hudGold')).toHaveText('130');
    await page.click('#btnStart');
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('body > header')).toBeHidden();
    await expect(page.locator('#waveLabel')).toHaveText('Welle 1 starten');
    await tapCell(page, 4, 2);   // path
    await expect(page.locator('#toast')).toHaveText('Auf dem Weg kann man nicht bauen.');
    await tapCell(page, 4, 3);
    await expect(page.locator('#hudGold')).toHaveText('80');
    await page.click('#buildBar [data-tower="cannon"]');
    await expect(page.locator('#buildBar [data-tower="cannon"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#buildBar [data-tower="frost"]')).not.toHaveClass(/poor/);
    await tapCell(page, 4, 6);
    await expect(page.locator('#hudGold')).toHaveText('0');
    await expect(page.locator('#buildBar [data-tower="frost"]')).toHaveClass(/poor/);
    await tapCell(page, 2, 3);
    await expect(page.locator('#toast')).toHaveText('Zu wenig Gold – es fehlen 80.');
    // Select the archer: upgrade is too dear, selling gives everything back before the first wave
    await tapCell(page, 4, 3);
    await expect(page.locator('#towerBar')).toBeVisible();
    await expect(page.locator('#info')).toContainText('Bogen · Stufe 1 · Schaden 9 · Reichweite 2,6');
    await expect(page.locator('#upgradeLabel')).toHaveText('Stufe 2 · 40');
    await expect(page.locator('#btnUpgrade')).toBeDisabled();
    await expect(page.locator('#sellLabel')).toHaveText('Verkaufen +50');
    await page.click('#btnSell');
    await expect(page.locator('#hudGold')).toHaveText('50');
    await expect(page.locator('#buildBar')).toBeVisible();
    await page.click('#buildBar [data-tower="arrow"]');
    await tapCell(page, 4, 3);
    await page.reload();
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'paused');
    await expect(page.locator('#panelText')).toHaveText('Wiese · Mittel · Welle 1 von 20');
    await page.click('#btnStart');
    expect(await info(page)).toMatchObject({ towers: 2, gold: 0, wave: 0 });
  });

  test('keyboard: move the marker, build, start the wave; leaking attackers cost lives', async ({ page }) => {
    await page.goto('/tower-defense/');
    await page.click('#btnStart');
    await page.keyboard.press('3');
    await expect(page.locator('#buildBar [data-tower="frost"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowUp');   // marker appears in the middle (4, 6), then one up: (4, 5) is path
    await page.keyboard.press('Enter');
    expect((await info(page)).towers).toBe(0);
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown');   // (2, 6)
    await page.keyboard.press('Enter');
    expect(await info(page)).toMatchObject({ towers: 1, gold: 70 });
    await page.keyboard.press('n');
    await expect(page.locator('#btnWave')).toBeHidden();
    await expect(page.locator('#info')).toContainText('Welle 1: noch');
    expect((await info(page)).inWave).toBe(true);
    await page.clock.runFor(60000);
    const s = await info(page);
    expect(s.inWave).toBe(false);
    expect(s.lives).toBeLessThan(15);
    await expect(page.locator('#hudLives')).toHaveText(String(s.lives));
    await expect(page.locator('#waveLabel')).toHaveText('Welle 2 starten');
    await expect(page.locator('#info')).toContainText('Als Nächstes: 8 Krieger.');
    await page.keyboard.press('p');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
  });

  test('all lives gone: game over, best result per map and difficulty', async ({ page }) => {
    await page.goto('/tower-defense/');
    await page.click('#diffs [data-diff="hard"]');
    await expect(page.locator('#hudLives')).toHaveText('10');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Wiese, Schwer).');
    await page.click('#btnStart');
    await page.click('#btnWave');
    await page.clock.runFor(60000);   // 7 get through: 3 lives left
    await page.click('#btnWave');
    await page.clock.runFor(60000);
    await expect(page.locator('#field')).toHaveAttribute('data-phase', 'over');
    await expect(page.locator('#panelTitle')).toHaveText('Neuer Bestwert!');
    await expect(page.locator('#panelBig')).toHaveText('1 von 20 Wellen');
    await expect(page.locator('#startLabel')).toHaveText('Nochmal');
    const saved = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('tower-defense.settings.v1')), g: localStorage.getItem('tower-defense.game.v1') }));
    expect(saved.s).toMatchObject({ map: 'meadow', difficulty: 'hard', best: { 'meadow-hard': 1 } });
    expect(saved.g).toBe(null);
    await page.click('#maps [data-map="canyon"]');
    await expect(page.locator('#best')).toHaveText('Noch kein Bestwert (Schlucht, Schwer).');
    await openMenuAt(page, '#optAuto');
    await page.locator('#optAuto').check();
    await closeMenu(page);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tower-defense.settings.v1')).auto)).toBe(true);
  });

  test('the next wave starts by itself when set', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tower-defense.settings.v1', JSON.stringify({ sound: false, vibrate: false, auto: true, difficulty: 'easy' })));
    await page.goto('/tower-defense/');
    await page.click('#btnStart');
    await page.click('#btnWave');
    await page.clock.runFor(60000);
    expect(await info(page)).toMatchObject({ wave: 2, inWave: true });
  });

  test('speed: the button shows 1×, 2× or 4× and goes round; the first version’s double speed is kept', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tower-defense.settings.v1', JSON.stringify({ sound: false, vibrate: false, fast: true })));
    await page.goto('/tower-defense/');
    await page.click('#btnStart');
    await expect(page.locator('#speedLabel')).toHaveText('2×');
    await expect(page.locator('#btnSpeed')).toHaveAttribute('aria-label', 'Tempo 2×');
    await expect(page.locator('#btnSpeed')).toHaveClass(/\bon\b/);
    await page.click('#btnSpeed');
    await expect(page.locator('#speedLabel')).toHaveText('4×');
    await page.click('#btnSpeed');
    await expect(page.locator('#speedLabel')).toHaveText('1×');
    await expect(page.locator('#btnSpeed')).not.toHaveClass(/\bon\b/);
    let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tower-defense.settings.v1')));
    expect(saved.speed).toBe(1);
    expect(saved.fast).toBeUndefined();
    await page.click('#btnSpeed'); await page.click('#btnSpeed');   // 4×: the wave of 7 is through in about a quarter of the time
    await page.click('#btnWave');
    await page.clock.runFor(14000);
    expect((await info(page)).inWave).toBe(false);
  });

  test('Auto next to the wave button: on, the next wave comes 5 seconds after the last', async ({ page }) => {
    await page.goto('/tower-defense/');
    await page.click('#btnStart');
    await expect(page.locator('#btnAuto')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#btnWave');
    await page.click('#btnAuto');
    await expect(page.locator('#btnAuto')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tower-defense.settings.v1')).auto)).toBe(true);
    await page.clock.runFor(52000);
    expect(await info(page)).toMatchObject({ wave: 2, inWave: true });
    await page.click('#btnAuto');
    await expect(page.locator('#btnAuto')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#btnPause');   // the header with the menu is hidden while playing
    await openMenuAt(page, '#optAuto');
    await expect(page.locator('#optAuto')).not.toBeChecked();
  });

  test('a mistap is undone: the tower goes and all the gold comes back', async ({ page }) => {
    await page.goto('/tower-defense/');
    await page.click('#btnStart');
    await tapCell(page, 4, 3);
    await expect(page.locator('#hudGold')).toHaveText('80');
    await expect(page.locator('#toast')).toContainText('Bogen gebaut.');
    await page.locator('#toast button').click();
    await expect(page.locator('#hudGold')).toHaveText('130');
    expect((await info(page)).towers).toBe(0);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tower-defense.game.v1'))).towers).toEqual([]);
    await page.click('#buildBar [data-tower="lightning"]');
    await tapCell(page, 2, 3);
    await expect(page.locator('#hudGold')).toHaveText('30');
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/tower-defense/');
      await expect(page.locator('#panelTitle')).toHaveText('Tower Defense');
      await expect(page.locator('#best')).toHaveText('No best result yet (Meadow, Medium).');
      await page.click('#btnStart');
      await expect(page.locator('#waveLabel')).toHaveText('Start wave 1');
      await expect(page.locator('#buildBar [data-tower="cannon"]')).toHaveText('Cannon 80');
      await page.click('#btnWave');
      await page.clock.runFor(60000);
      await expect(page.locator('#info')).toContainText('Next: 8 warriors.');
    });
  });
});
