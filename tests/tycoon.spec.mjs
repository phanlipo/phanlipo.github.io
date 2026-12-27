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
    expect(plain(g.missing({ sand: 40, wax: 0 }))).toEqual({ lots: { wood: 4 }, cost: 4 * price, short: {} });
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

// The optional rules: staff, funding, needs, places to fill, automation (a workshop on top of the market theme)
test.describe('staff, funding and automation', () => {
  const shop = {
    ...theme, hands: 1, uses: { box: 1 }, pack: null, craft: undefined,
    materials: theme.materials.map(m => (m.id === 'box' ? { ...m, buy: false } : m)),
    stream: { material: 'box', perHour: 1 },
    products: [{ ...theme.products[0], level: undefined }, { ...theme.products[1], level: undefined, needs: { skills: { join: 1 }, staff: { helper: 1 } } }],
    skills: [{ ...theme.skills[0], effects: {} }],
    staff: [{ id: 'helper', name: ['Hilfe', 'Helper'], cost: 100, minutes: 10, wage: 50, max: 2, effects: { auto: 0.25 } },
      { id: 'pro', name: ['Profi', 'Pro'], from: 'helper', cost: 200, minutes: 20, wage: 80, max: 1, effects: {} },
      { id: 'trainee', name: ['Lehrling', 'Trainee'], cost: 400, minutes: 10, wage: 100, max: 1, needs: { skills: { join: 1 } }, grant: { minutes: 30, share: 0.25 }, grows: { into: 'master', batches: 2 }, effects: { hands: 1 } },
      { id: 'master', name: ['Meister:in', 'Master'], cost: 9999, minutes: 10, wage: 200, max: 1, effects: { hands: 2 } }],
    extras: [{ id: 'branch', name: ['Filiale', 'Branch'], cost: 100, stage: 0, rep: 5, group: 'site', needs: { staff: { master: 1 } }, effects: { rooms: 1, reach: 0.5 } }],
    goals: [],
  };
  function open(state = null) {
    const clock = { now: state ? state.seen : new Date(2026, 5, 10, 8).getTime() };
    const g = T.create(shop, { seed: 1, state, now: () => clock.now });
    return { g, s: g.state, wait: min => { clock.now += min * MIN; g.sync(); } };
  }

  test('staff with the effect size: bigger batches need more material; a running batch keeps its number', () => {
    const big = { ...shop, staff: shop.staff.map(x => (x.id === 'helper' ? { ...x, effects: { size: 0.1 } } : x)) };
    const now = new Date(2026, 5, 10, 8).getTime(), g = T.create(big, { seed: 1, now: () => now }), s = g.state;
    s.materials.box = 100; s.materials.wood = 100; s.stage = 1;
    expect(g.size()).toBe(20);
    expect(g.needs(GOOD).box).toBe(20);
    expect(g.startBatch('chair', GOOD).ok).toBe(true);
    s.staff.helper = 2;
    expect([g.size(), g.size(big.stages[0]), g.needs(GOOD).box]).toEqual([24, 12, 24]);
    expect(s.batches[0].n).toBe(20);
    s.batches.length = 0;
    expect(g.startBatch('chair', GOOD).ok).toBe(true);
    expect([s.batches[0].n, s.materials.box]).toEqual([24, 100 - 20 - 24]);
  });

  test('hiring takes time, one at a time; training changes a member over; wages come off each unit', () => {
    const { g, s, wait } = open();
    s.money = 1000;
    expect(g.hire('helper').ok).toBe(true);
    expect(s.money).toBe(900);
    expect(g.hire('helper')).toMatchObject({ ok: false, why: 'busy' });
    expect(g.hire('pro')).toMatchObject({ ok: false, why: 'needs' });
    wait(10);
    expect(s.staff.helper).toBe(1);
    expect(g.wage()).toBe(50);
    s.lots.push({ id: 90, p: 'chair', v: GOOD, n: 1, q: 100, adj: 0 });
    expect(g.quote(s.lots[0], 1)).toBe(Math.round(1000 * 1.2 * g.demand('chair') - 50));
    g.hire('pro'); wait(20);
    expect(plain(s.staff)).toEqual({ helper: 0, pro: 1, trainee: 0, master: 0 });
    // wages never take more than three quarters
    s.lots[0].q = 0;
    const low = 1000 * 0.3 * g.demand('chair');
    s.staff.master = 1;
    expect(g.wage()).toBe(280);
    expect(g.quote(s.lots[0], 1)).toBe(Math.round(Math.max(low * 0.25, low - 280)));
  });

  test('funding: licence first, a free place, then a quarter of cost and wage; the trainee becomes a master', () => {
    const { g, s, wait } = open();
    expect(g.applyGrant('trainee')).toMatchObject({ ok: false, why: 'needs', needs: [{ kind: 'skills', id: 'join', n: 1 }] });
    s.skills.join = 1;
    expect(g.applyGrant('trainee')).toMatchObject({ ok: false, why: 'crowded' });   // one place, filled by the player
    s.stage = 1; s.money = 100;
    expect(g.slots()).toBe(1); expect(g.rooms()).toBe(2);
    expect(g.applyGrant('trainee').ok).toBe(true);
    expect(g.applyGrant('trainee')).toMatchObject({ ok: false, why: 'busy' });
    wait(30);
    expect(g.applyGrant('trainee')).toMatchObject({ ok: false, why: 'max' });   // already approved
    expect(g.hire('trainee').ok).toBe(true);
    expect(s.money).toBe(0);
    wait(10);
    expect(g.wage()).toBe(25);
    expect(g.slots()).toBe(2);
    for (let i = 0; i < 2; i++) {
      Object.assign(s.materials, { box: 20, wood: 100 });
      const { id } = g.startBatch('chair', GOOD);
      expect(s.materials.box).toBe(0);
      wait(100);
      expect(g.collect(id).ok).toBe(true);
      expect(plain(open(plain(s)).s)).toEqual(plain(s));   // funding and experience survive a reload
    }
    expect(plain(s.staff)).toEqual({ helper: 0, pro: 0, trainee: 0, master: 1 });
    expect(g.wage()).toBe(200);
    // the master can head a branch: one more place, bigger market
    s.money = 100;
    s.rep = 4;
    expect(g.buyExtra('branch')).toMatchObject({ ok: false, why: 'rep', missing: 1 });
    s.rep = 5;
    expect(g.buyExtra('branch').ok).toBe(true);
    expect(g.slots()).toBe(3);
    expect(g.market()).toBe(75);
    expect(plain(open(plain(s)).s)).toEqual(plain(s));   // all of it survives a reload
  });

  test('automation: arrives by itself up to two rounds, nothing without it, and cannot be bought', () => {
    const { g, s, wait } = open();
    s.materials.box = 0;
    wait(600);
    expect(s.materials.box).toBe(0);
    s.staff.helper = 2;   // 50 % of one round of 10 an hour
    wait(60);
    expect(s.materials.box).toBe(5);
    for (let i = 0; i < 12; i++) wait(1);   // small steps add up: 12 min × 5 / 60 = 1
    expect(s.materials.box).toBe(6);
    wait(6000);
    expect(s.materials.box).toBe(20);
    expect(g.buy('box', 1).ok).toBe(false);
    s.materials.box = 3;
    expect(plain(g.missing(GOOD))).toMatchObject({ short: { box: 7 }, cost: 0 });
  });

  test('needs unlock a product when the last one is met', () => {
    const { g, s, wait } = open();
    s.money = 5000;
    g.startTraining('join'); wait(10);
    expect(plain(g.lacking(shop.products[1].needs))).toEqual([{ kind: 'staff', id: 'helper', n: 1 }]);
    expect(g.startBatch('table', GOOD)).toMatchObject({ ok: false, why: 'needs' });
    g.takeNews();
    g.hire('helper'); wait(10);
    expect(g.takeNews().map(e => e.k)).toEqual(['hired', 'unlocked']);
  });
});

// Staff that works by itself (does), online and while the app is closed
test.describe('staff that works by itself', () => {
  const crew = {
    ...theme,
    staff: [['packer', 'collect'], ['maker', 'start'], ['buyer', 'buy'], ['seller', 'sell']].map(([id, task]) => ({ id, name: [id, id], cost: 0, minutes: 1, wage: 0, max: 1, does: [task], effects: {} })),
    goals: [],
  };
  function open(staff, change = {}, state = null) {
    const clock = { now: state ? state.seen : new Date(2026, 5, 10, 8).getTime() };
    const g = T.create(crew, { seed: 1, state, now: () => clock.now }), s = g.state;
    Object.assign(s, change);
    for (const id of staff) s.staff[id] = 1;
    g.takeNews();
    return { g, s, clock, wait: min => { clock.now += min * MIN; g.sync(); } };
  }
  const best = { chair: { v: GOOD, q: 100 } };
  const contestsOff = s => { for (const c of s.contests) c.done = { place: 1, money: 0, table: [{ me: true, id: null, score: 1 }] }; };

  test('nobody works without staff, a best recipe or a head who is not on a break', () => {
    const a = open([], { best, materials: { wood: 500, box: 500 } });
    a.wait(600);
    expect(a.s.batches).toHaveLength(0);
    const b = open(['maker'], { materials: { wood: 500, box: 500 } });
    b.wait(600);
    expect(b.s.batches).toHaveLength(0);
    const c = open(['maker'], { best, materials: { wood: 500, box: 500 } });
    expect(c.g.pause('maker')).toMatchObject({ ok: true, paused: true });
    c.wait(600);
    expect(c.s.batches).toHaveLength(0);
    c.g.pause('maker'); c.wait(1);
    expect(c.s.batches).toHaveLength(1);
    expect(c.s.batches[0].v).toEqual(GOOD);
    expect(c.g.pause('packer')).toMatchObject({ ok: false });   // not hired
  });

  test('away: batch after batch, each on time, until the stock is full or the material is gone', () => {
    const { g, s, wait } = open(['packer', 'maker'], { best, materials: { wood: 60, box: 500 }, extras: ['dog'] });
    wait(0);   // first batch starts at 0
    wait(250);
    // 100 minutes each: collected at 100 and 200, the third runs since 200; market 10, so 2 × 10 in stock are the limit
    expect(s.stats.batches).toBe(2);
    expect(s.materials.wood).toBe(60 - 2 * 20);
    expect(s.batches).toHaveLength(0);
    expect(g.stockFull()).toBe(true);
    expect(g.takeNews().map(e => [e.k, e.v.started, e.v.made])).toEqual([['worked', 1, 20]]);
    expect(g.takeWorked()).toBe(true);
    expect(g.takeWorked()).toBe(false);
    // stock sold by hand: goes on at once, with the last material
    s.lots.length = 0; wait(1);
    expect(s.batches).toHaveLength(1);
    s.lots.length = 0; wait(100); s.lots.length = 0; wait(100);
    expect(s.materials.wood).toBe(0);
    expect(s.batches).toHaveLength(0);
  });

  test('works 48 hours at a stretch, then waits for the player', () => {
    const { s, wait } = open(['packer', 'maker'], { best, materials: { wood: 9000, box: 9000 }, stage: 1 });
    s.sat = {};
    const { g } = open([]);
    expect(g.canDo('start')).toBe(false);
    wait(0);
    s.batches.forEach(b => { b.end = b.at + 49 * 60 * MIN; });   // ready only after the staff has stopped
    wait(72 * 60);
    expect(s.stats.batches).toBe(0);
    wait(0);
    expect(s.stats.batches).toBe(2);   // … and is collected as soon as somebody looks in
  });

  test('buys only what the next batch needs and never touches the reserve', () => {
    // 20 kg wood a batch = 2 lots
    const { g, s, wait } = open(['buyer'], { best, money: 5000, materials: { wood: 0, box: 0 } });
    const cost = 2 * g.materialPrice('wood');
    g.setPlan({ reserve: 5000 - cost + 1 });
    wait(1);
    expect(s.money).toBe(5000);
    g.setPlan({ reserve: 5000 - cost });
    wait(1);
    expect(s.money).toBe(5000 - cost);
    expect(s.materials.wood).toBe(20);
    wait(60);
    expect(s.materials.wood).toBe(20);   // no hoarding
    // boxes only when a finished batch waits for them, and somebody packs
    g.setPlan({ reserve: 0 });
    s.staff.packer = 1;
    g.startBatch('chair', GOOD); wait(100);
    expect(s.stats.batches).toBe(1);
    expect(s.materials.box).toBe(0);
  });

  test('sells the best first for 90 %, up to half the market, and keeps units for contests', () => {
    const { g, s, wait } = open(['seller'], { stage: 1 });
    contestsOff(s);
    s.lots.push({ id: 90, p: 'chair', v: GOOD, n: 15, q: 60, adj: 0 }, { id: 91, p: 'chair', v: GOOD, n: 15, q: 100, adj: 0 });
    s.money = 0; s.sat = {};
    const full = g.quote(s.lots[1], 15);
    s.sat = { chair: 15 };
    const rest = g.quote(s.lots[0], 10);
    s.sat = {};
    wait(0);
    expect(s.lots.map(l => [l.id, l.n])).toEqual([[90, 5]]);
    expect(s.money).toBe(Math.round(full * 0.9) + Math.round(rest * 0.9));
    expect(s.stats.sold).toBe(25);   // market 50
    // a contest today wants chairs: two of the best lot stay
    const b = open(['seller'], { stage: 1 });
    contestsOff(b.s);
    Object.assign(b.s.contests[0], { p: 'chair', done: null });
    b.s.lots.push({ id: 90, p: 'chair', v: GOOD, n: 8, q: 60, adj: 0 }, { id: 91, p: 'chair', v: GOOD, n: 8, q: 100, adj: 0 });
    b.wait(0);
    expect(b.s.lots.map(l => [l.id, l.n])).toEqual([[91, 2]]);
  });

  test('makes the planned product, otherwise what pays best; the player’s last try stays readable', () => {
    const both = { chair: { v: GOOD, q: 100 }, table: { v: { sand: 30, wax: 20 }, q: 100 } };
    const { g, s, wait } = open(['maker', 'packer'], { best: both, stage: 1, materials: { wood: 900, box: 900 } });
    s.skills.join = 1;
    s.last = { chair: { v: { sand: 1, wax: 1 }, q: 5 } };
    expect(g.planned().id).toBe('table');   // 3000 against 1000 each
    g.setPlan({ product: 'chair' });
    expect(g.setPlan({ product: 'sofa' })).toMatchObject({ ok: false });
    wait(1);
    expect(s.batches.map(b => b.p)).toEqual(['chair', 'chair']);
    wait(100);
    expect(s.stats.batches).toBe(2);
    expect(s.last.chair.q).toBe(5);
    expect(s.best.chair.v).toEqual(GOOD);
    // all of it survives a reload
    g.pause('maker');
    expect(plain(open([], {}, plain(s)).s)).toEqual(plain(s));
  });

  test('news: one line an hour, no matter how much is done', () => {
    const { g, s, wait } = open(['packer', 'maker', 'seller', 'buyer'], { best, money: 100000, stage: 1 });
    const before = s.log.length;
    for (let i = 0; i < 55; i++) wait(1);
    expect(s.log.filter(e => e.k === 'worked')).toHaveLength(1);
    expect(s.log.length).toBeLessThanOrEqual(before + 1);
    expect(g.takeNews()).toHaveLength(0);   // nothing to announce while the player watches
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
