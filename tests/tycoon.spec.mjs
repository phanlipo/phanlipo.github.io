// Build-up game for any theme (assets/shared/tycoon.js, tycoon-ui.js), tested with a small flea market theme that has
// nothing to do with the brewery: rules checked against values worked out here (quality, times, early collecting,
// prices, saturation, training, moving, contests, goals, clock set back, damaged saves), then the screens with it.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect } from './helpers.mjs';

// Every feature switched to plain numbers; written as source so the page test can serve it as theme.js
const MARKET = `(root => { root.BreweryTheme = {
  start: { money: 1000, materials: { wood: 20, box: 5 } },
  materials: [{ id: 'box', icon: 'package', name: ['Kartons', 'Boxes'], lot: 10, price: 100, sell: true }, { id: 'wood', icon: 'tool', name: ['Holz', 'Wood'], unit: ['kg', 'kg'], lot: 10, price: 200 }],
  pack: 'box',
  tours: [{ id: 'cellar', icon: 'home', name: ['Keller ausräumen', 'Clear a cellar'], minutes: 10, finds: { box: [10, 10], wood: [4, 4] } }],
  params: [{ id: 'sand', name: ['Schliff', 'Sanding'], unit: ['min', 'min'], min: 0, max: 40, step: 1, start: 20, material: 'wood', per: 0.1, low: ['rau', 'rough'], high: ['zu dünn', 'too thin'] },
    { id: 'wax', name: ['Wachs', 'Wax'], unit: ['g', 'g'], min: 0, max: 40, step: 1, start: 20, low: ['matt', 'dull'], high: ['klebrig', 'sticky'] }],
  products: [{ id: 'chair', icon: 'tag', name: ['Stuhl', 'Chair'], text: ['Vier Beine.', 'Four legs.'], minutes: 100, price: 1000, level: 0, ideal: { sand: [20, 2, 40], wax: [10, 2, 40] } },
    { id: 'table', icon: 'tag', name: ['Tisch', 'Table'], text: ['Auch vier Beine.', 'Four legs, too.'], minutes: 200, price: 3000, level: 1, ideal: { sand: [30, 2, 40], wax: [20, 2, 40] } }],
  craft: 'join',
  skills: [{ id: 'join', icon: 'book', name: ['Tischlern', 'Joinery'], text: ['Neue Möbel.', 'New furniture.'], max: 2, cost: 500, minutes: 10, effects: { calm: 1 } }],
  extras: [{ id: 'dog', icon: 'star', name: ['Hofhund', 'Yard dog'], text: ['Hält Motten fern.', 'Keeps moths away.'], cost: 300, stage: 1, effects: { protect: 1, gather: 0.5 } }],
  stages: [{ id: 'stall', icon: 'home', name: ['Stand', 'Stall'], text: ['Ein Tapeziertisch.', 'A trestle table.'], slots: 1, size: 10, market: 10, prize: 1, cost: 0, rep: 0 },
    { id: 'shop', icon: 'building-store', name: ['Laden', 'Shop'], text: ['Mit Schaufenster.', 'With a window.'], slots: 2, size: 20, market: 50, prize: 2, cost: 600, rep: 1 }],
  rivals: [{ id: 'eva', name: ['Evas Trödel', 'Eva’s Junk'], text: ['Kauft alles.', 'Buys everything.'], rep: 5, skill: 10 }],
  contest: { units: 2, money: [1000, 500], rep: [10, 5] },
  ranks: [{ rep: 0, name: ['Trödler:in', 'Junk dealer'] }, { rep: 10, name: ['Antiquar:in', 'Antiquarian'] }],
  goals: [{ stat: 'tours', n: 1, money: 50, text: ['Räum einen Keller aus.', 'Clear a cellar.'] }, { stat: 'batches', n: 1, money: 70, text: ['Restauriere etwas.', 'Restore something.'] }],
  icons: { gather: { icon: 'package' }, make: { icon: 'tool' }, market: { icon: 'building-store' }, grow: { icon: 'hammer' }, contest: { icon: 'trophy' } },
  text: { de: { 'ty.wishHigh.sand': 'Glatter!', 'ty.wishLow.sand': 'Rauer!', 'ty.wishHigh.wax': 'Glänzender!', 'ty.wishLow.wax': 'Matter!' }, en: { 'ty.wishHigh.sand': 'Smoother!', 'ty.wishLow.sand': 'Rougher!', 'ty.wishHigh.wax': 'Shinier!', 'ty.wishLow.wax': 'Duller!' } },
  agent: { product: 'piece of furniture', batch: 'batch of furniture', unit: 'piece', tour: 'cellar clearance' },
}; })(window);`;

const ctx = { Math, Date }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync('assets/shared/tycoon.js', 'utf8'), ctx);
vm.runInContext(MARKET, ctx);
const T = ctx.Tycoon, theme = ctx.BreweryTheme;
const MIN = 60000;
const plain = x => JSON.parse(JSON.stringify(x));
function play(seed = 1, state = null) {
  const clock = { now: new Date(2026, 5, 10, 8).getTime() };
  const g = T.create(theme, { seed, state, now: () => clock.now });
  return { g, s: g.state, wait: min => { clock.now += min * MIN; g.sync(); }, clock };
}
const GOOD = { sand: 20, wax: 10 };

test.describe('rules', () => {
  test('quality: 100 for the ideal, one tolerance off costs an eighth of the weight, four or more all of it', () => {
    expect(T.taste(theme, 'chair', GOOD)).toBe(100);
    expect(T.taste(theme, 'chair', { sand: 22, wax: 10 })).toBeCloseTo(100 - 40 / 8, 6);
    expect(T.taste(theme, 'chair', { sand: 28, wax: 10 })).toBeCloseTo(60, 6);
    expect(T.taste(theme, 'chair', { sand: 40, wax: 40 })).toBeCloseTo(20, 6);
    // a jury that wants more sanding: target 24, that value counts double
    expect(T.taste(theme, 'chair', { sand: 24, wax: 10 }, { param: 'sand', dir: 1 })).toBe(100);
    expect(T.taste(theme, 'chair', GOOD, { param: 'sand', dir: 1 })).toBeCloseTo(100 - 80 * Math.pow(0.5, 1.5), 6);
    const { g } = play();
    expect(plain(g.hints('chair', { sand: 15, wax: 12 }))).toEqual([{ param: 'sand', dir: -1, much: true }, { param: 'wax', dir: 1, much: false }]);
    expect(plain(g.hints('chair', { sand: 21, wax: 10 }))).toEqual([]);
  });

  test('a round takes its time, only one at a time, and pays the goal once', () => {
    const { g, s, wait } = play();
    expect(g.startTour('cellar').ok).toBe(true);
    expect(g.startTour('cellar')).toMatchObject({ ok: false, why: 'busy' });
    wait(9);
    expect(s.materials.box).toBe(5);
    wait(1);
    expect(plain(s.materials)).toEqual({ wood: 24, box: 15 });
    expect(s.money).toBe(1050);
    expect(g.takeNews().map(e => e.k)).toEqual(['start', 'found', 'goal']);
    g.startTour('cellar'); wait(10);
    expect(s.money).toBe(1050);
  });

  test('a batch uses the material of the recipe, needs packaging and never gets worse by waiting', () => {
    const { g, s, wait } = play();
    expect(g.startBatch('table', GOOD)).toMatchObject({ ok: false, why: 'level', level: 1 });
    expect(g.startBatch('chair', { sand: 40, wax: 10 })).toMatchObject({ ok: false, why: 'material', material: 'wood', missing: 20 });
    const { id } = g.startBatch('chair', GOOD);
    expect(s.materials.wood).toBe(0);   // 20 × 0.1 × 10 pieces
    expect(g.startBatch('chair', GOOD)).toMatchObject({ ok: false, why: 'full' });
    Object.assign(s.batches[0], { luck: 6, pest: false });
    wait(59);
    expect(g.collect(id)).toMatchObject({ ok: false, why: 'early' });
    wait(41);
    expect(g.collect(id)).toMatchObject({ ok: false, why: 'material', material: 'box', missing: 5 });
    s.materials.box = 10;
    wait(50);   // rested half as long again as it took: 2.5 of 5 points
    expect(g.collect(id)).toMatchObject({ ok: true, units: 10, lost: 0, quality: Math.round(100 - 6 + 2.5), better: true });
    expect(s.materials.box).toBe(0);
  });

  test('collecting early: half is lost at 60 % of the time, three eighths at 70 %; pests take 15 %', () => {
    for (const [min, lost, quality] of [[60, 5, 85], [70, 4, 89]]) {
      const { g, s, wait } = play();
      s.materials.box = 10;
      const { id } = g.startBatch('chair', GOOD);
      Object.assign(s.batches[0], { luck: 0, pest: false });
      wait(min);
      expect(g.collect(id)).toMatchObject({ units: 10 - lost, lost, quality });
    }
    const { g, s, wait } = play();
    s.materials.box = 10;
    const { id } = g.startBatch('chair', GOOD);
    Object.assign(s.batches[0], { luck: 0, pest: true });
    wait(100);
    expect(g.collect(id)).toMatchObject({ units: 8, pests: 2, quality: 100 });
  });

  test('selling: every unit lowers the price, which halves its way back every two hours', () => {
    const { g, s, wait } = play();
    s.lots.push({ id: 90, p: 'chair', v: GOOD, n: 10, q: 100, adj: 0 });
    const unit = 1000 * 1.2 * g.demand('chair');
    let sum = 0; for (let i = 0; i < 5; i++) sum += unit / (1 + i / 10);
    const before = s.money;
    expect(g.sell(90, 5)).toEqual({ ok: true, money: Math.round(sum) });
    expect(s.money).toBe(before + Math.round(sum));
    expect(g.sell(90, 6)).toMatchObject({ ok: false, why: 'stock' });
    expect(s.sat.chair).toBe(5);
    wait(120);
    expect(s.sat.chair).toBeCloseTo(2.5, 6);
    g.sell(90, 5);
    expect(s.lots).toHaveLength(0);
  });

  test('buying: price of the day, the same after a reload; too little money changes nothing', () => {
    const { g, s } = play();
    const price = g.materialPrice('wood');
    expect(price).toBeGreaterThanOrEqual(160); expect(price).toBeLessThanOrEqual(250);
    expect(g.buy('wood', 2)).toEqual({ ok: true, cost: 2 * price, amount: 20 });
    expect(s.materials.wood).toBe(40);
    expect(play(99, plain(s)).g.materialPrice('wood')).toBe(price);
    expect(g.buy('wood', 100)).toMatchObject({ ok: false, why: 'money' });
    expect(s.materials.wood).toBe(40);
    expect(g.sellMaterial('wood', 1).ok).toBe(false);   // only boxes can be sold
    expect(g.sellMaterial('box', 5).ok).toBe(true);
    // missing material is bought in whole lots
    s.materials.wood = 1;
    expect(plain(g.missing({ sand: 40, wax: 0 }))).toEqual({ lots: { wood: 4 }, cost: 4 * price });
  });

  test('training unlocks products; moving needs fame and money; extras need their stage', () => {
    const { g, s, wait } = play();
    expect(plain(g.training('join'))).toEqual({ level: 1, cost: 500, minutes: 10 });
    g.startTraining('join');
    expect(s.money).toBe(500);
    wait(10);
    expect(s.skills.join).toBe(1);
    expect(plain(g.training('join'))).toEqual({ level: 2, cost: 1100, minutes: 20 });
    expect(g.takeNews().map(e => e.k)).toEqual(['start', 'trained', 'unlocked']);
    s.materials.wood = 100;
    expect(g.startBatch('table', { sand: 30, wax: 20 }).ok).toBe(true);
    expect(g.buyExtra('dog')).toMatchObject({ ok: false, why: 'stage' });
    expect(g.upgrade()).toMatchObject({ ok: false, why: 'rep', missing: 1 });
    s.rep = 1;
    expect(g.upgrade()).toMatchObject({ ok: false, why: 'money', missing: 100 });
    s.money = 900;
    expect(g.upgrade().ok).toBe(true);
    expect(g.buyExtra('dog').ok).toBe(true);
    expect(s.money).toBe(0);
    expect(g.effect('gather')).toBe(0.5);
    expect(g.upgrade()).toMatchObject({ ok: false, why: 'max' });
  });

  test('contest: once a day with the right product, the next days are known and stay the same', () => {
    const { g, s, wait } = play();
    const known = plain(s.contests);
    expect(known).toHaveLength(3);
    const c = g.today(), v = { ...GOOD, [c.param]: GOOD[c.param] + c.dir * 4 };   // exactly the jury's wish
    s.lots.push({ id: 90, p: 'chair', v, n: 3, q: 80, adj: 0 });
    // the rival (skill 10 ± 10) has no chance
    expect(g.enterContest(90)).toMatchObject({ ok: true, place: 1, money: 1000, score: 100 });
    expect(s.lots[0].n).toBe(1);
    expect(s.rep).toBe(10);
    expect(s.rivals.eva).toBe(6);
    expect(g.enterContest(90)).toMatchObject({ ok: false, why: 'done' });
    wait(24 * 60);
    expect(plain(s.contests.slice(0, 2))).toEqual(known.slice(1));
    expect(g.enterContest(90)).toMatchObject({ ok: false, why: 'stock' });
  });

  test('clock set back: running work keeps its remaining time', () => {
    const { g, s, wait, clock } = play();
    g.startTour('cellar'); wait(4);
    clock.now -= 3 * 24 * 60 * MIN; g.sync();
    expect(s.tour.end - clock.now).toBe(6 * MIN);
    wait(6);
    expect(s.tour).toBe(null);
  });

  test('damaged or foreign saves: what is valid stays, the rest starts fresh', () => {
    const a = play();
    a.s.money = 4321; a.s.lots.push({ id: 7, p: 'chair', v: GOOD, n: 3, q: 80, adj: 0 });
    const saved = plain(a.s);
    expect(plain(play(5, saved).s)).toEqual(saved);
    const b = play(5, { ...saved, stage: 99, skills: { join: 9, old: 3 }, tour: { id: 'gone', at: 1, end: 2 }, batches: 'x', lots: [...saved.lots, { p: 'sofa', n: 1 }, null], materials: { box: -4 } });
    expect(b.s).toMatchObject({ money: 4321, stage: 1, tour: null });
    expect(plain(b.s.skills)).toEqual({ join: 2 });
    expect(b.s.lots).toHaveLength(1);
    expect(plain(b.s.materials)).toEqual({ box: 0, wood: 20 });
    expect(play(5, { version: 77 }).s.money).toBe(1000);
  });
});

test('the screens work with any theme: names, areas and a whole round of play', async ({ page }) => {
  await page.route('**/brewery/theme.js', r => r.fulfill({ contentType: 'text/javascript', body: MARKET }));
  await page.clock.install({ time: new Date(2026, 5, 10, 8) });
  await page.goto('/brewery/');
  await expect(page.locator('#ty-goal')).toContainText('Räum einen Keller aus.');
  await expect(page.locator('#ty-scene')).toHaveCount(0);   // no picture in this theme
  await page.click('[data-open="gather"]');
  await expect(page.locator('#ty-tours')).toContainText('bringt etwa 10 Kartons, 4 kg Holz');
  await page.click('[data-do="tour:cellar"]');
  await page.clock.fastForward('10:01');
  await expect(page.locator('#toast')).toContainText('Keller ausräumen: 10 Kartons, 4 kg Holz mitgebracht.');
  await page.click('[data-tab="make"]');
  await expect(page.locator('#ty-sliders input')).toHaveCount(2);
  await page.locator('#ty-p-wax').fill('10');
  await page.click('[data-do="batch"]');
  await page.clock.fastForward('01:40:01');
  await page.click('#ty-kettles [data-do^="collect:"]');
  await page.click('[data-tab="market"]');
  await expect(page.locator('#ty-stock')).toContainText('Alles stimmt.');
  await page.click('[data-tab="contest"]');
  await expect(page.locator('#ty-board')).toContainText('Evas Trödel');
  expect(await page.locator('#game').innerText()).not.toMatch(/Bier|Sud|Flasche|brau|ty\./i);
});
