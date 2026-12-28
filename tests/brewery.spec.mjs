// Hobbybrauerei: the theme fits the rules (ids, icons, words in both languages, every beer can be perfect), and the
// page: a first evening from empties to sold beer, buying what is missing, bottling early, training and moving,
// a contest, the game after a reload, starting again, two tabs. The rules themselves: tycoon.spec.mjs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const ctx = { Math, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['assets/shared/tycoon.js', 'assets/shared/tycoon-ui.js', 'brewery/theme.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const { Tycoon, TycoonUI, BreweryTheme: theme } = ctx;
const NOW = new Date(2026, 5, 10, 8);
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('brewery.game.v1')));

test.describe('theme', () => {
  test('ids exist, weights add up to at most 90, every ideal can be set on the sliders', () => {
    const has = (list, id) => expect(list.map(x => x.id), id).toContain(id);
    for (const x of theme.tours) for (const id in x.finds) has(theme.materials, id);
    for (const p of theme.params) if (p.material) has(theme.materials, p.material);
    has(theme.materials, theme.pack); has(theme.skills, theme.craft);
    const max = theme.skills.find(x => x.id === theme.craft).max;
    for (const p of theme.products) {
      expect(p.level).toBeLessThanOrEqual(max);
      expect(Object.values(p.ideal).reduce((a, x) => a + x[2], 0)).toBeLessThanOrEqual(90);
      const ideal = Object.fromEntries(Object.entries(p.ideal).map(([id, x]) => [id, x[0]]));
      expect({ ...Tycoon.create(theme).cleanValues(ideal) }).toEqual(ideal);
      expect(Tycoon.taste(theme, p.id, ideal)).toBe(100);
    }
    for (const x of theme.extras) expect(theme.stages[x.stage]).toBeTruthy();

    // events, orders, regulars, duels: ids exist, every product is asked for, something fits a beginner
    const ids = theme.products.map(p => p.id), first = theme.products.filter(p => !p.level && !p.needs).map(p => p.id);
    for (const e of theme.events) { for (const id in e.demand || {}) expect(ids).toContain(id); for (const id in e.price || {}) expect(theme.materials.map(m => m.id)).toContain(id); }
    for (const x of [...theme.jobs, ...theme.regulars]) for (const id of x.products || []) expect(ids).toContain(id);
    for (const id of ids) for (const list of [theme.jobs, theme.regulars]) if (list === theme.jobs || theme.pack) expect(list.some(x => !x.products || x.products.includes(id)), id).toBe(true);
    expect(theme.jobs.filter(c => !c.products || c.products.some(id => first.includes(id))).length).toBeGreaterThanOrEqual(3);
    expect(theme.regulars.some(r => r.stage === 0 && r.products.some(id => first.includes(id)))).toBe(true);
    for (const r of theme.regulars) { expect(theme.params.map(p => p.id)).toContain(r.wish.param); expect(theme.stages[r.stage]).toBeTruthy(); }
    for (const r of theme.rivals) expect(r.takeover.text).toHaveLength(2);
  });
  test('all words in both languages, the jury has a sentence for every value', () => {
    for (const dict of [TycoonUI.TEXT, theme.text]) expect(Object.keys(dict.de).sort()).toEqual(Object.keys(dict.en).sort());
    for (const p of theme.params) for (const k of ['High', 'Low']) expect(theme.text.de[`ty.wish${k}.${p.id}`]).toBeTruthy();
    for (const l of ['materials', 'tours', 'params', 'products', 'skills', 'extras', 'stages', 'rivals', 'ranks', 'events', 'jobs', 'regulars']) for (const x of theme[l]) expect(x.name.filter(Boolean)).toHaveLength(2);
  });
  test('the start material is enough for the first batch, and one short round for its bottles', () => {
    const g = Tycoon.create(theme);
    expect(g.missing({}).cost).toBe(0);
    expect(theme.start.materials.bottle + theme.tours[0].finds.bottle[0] + 3).toBeGreaterThanOrEqual(theme.stages[0].size);
  });
});

// tests/fixtures/tycoon/brewery.json was saved by the game as first published, before there was staff
const OLD = JSON.parse(readFileSync('tests/fixtures/tycoon/brewery.json', 'utf8'));
test('a game saved before there was staff goes on unchanged', () => {
  const ctx = { Math, Date }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['assets/shared/tycoon.js', 'brewery/theme.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
  const g = ctx.Tycoon.create(ctx.BreweryTheme, { state: OLD, now: () => OLD.seen });
  const now = JSON.parse(JSON.stringify(g.state));
  for (const k in OLD) expect(now[k], k).toEqual(OLD[k]);
  expect(Object.values(now.staff).every(n => n === 0)).toBe(true);
  expect(g.slots()).toBe(2);
  expect(g.wage()).toBe(0);
  // goals are counted by position: the ones of the old game must stay where they were
  expect(ctx.BreweryTheme.goals.slice(0, 13).map(x => `${x.stat} ${x.n}`)).toEqual(['tours 1', 'batches 1', 'sold 20', 'skills 1', 'quality 80', 'contests 1', 'stage 1', 'extras 2', 'wins 1', 'sold 1000', 'stage 2', 'quality 95', 'stage 3']);
});

// The same games: nothing the player has is lost by events, orders, regulars and duels, and they start at once
function keepsOld(Tycoon, theme, old, expect) {
  const g = Tycoon.create(theme, { state: old, now: () => old.seen }), now = JSON.parse(JSON.stringify(g.state));
  expect(now).toMatchObject({ duels: {}, owned: [], jobs: { taken: null, done: 0 } });
  expect(now.jobs.open).toHaveLength(3);
  expect(now.duel).toMatchObject({ done: null, stake: 0 });
  for (const r of theme.regulars) expect(now.regulars[r.id]).toEqual({ points: 0, day: 0, best: {} });
  expect(g.takeNews()).toHaveLength(0);
}
test('a game saved before there were orders and duels loses nothing', () => keepsOld(Tycoon, theme, OLD, expect));

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOW });
    await page.addInitScript(() => { Math.random = () => 0.5; });   // same prices and luck in every run
  });
  // Change the saved game, then load the page with it
  async function withGame(page, change) {
    await page.goto('/brewery/');
    await page.evaluate(src => {
      const s = JSON.parse(localStorage.getItem('brewery.game.v1'));
      Object.assign(s, src);
      localStorage.setItem('brewery.game.v1', JSON.stringify(s));
    }, change);
    await page.reload();
  }

  test('first evening: collect empties, brew, bottle, read the tasting, sell; it survives a reload', async ({ page }) => {
    await page.goto('/brewery/');
    await expect(page.locator('#ty-money')).toHaveText('8,00 €');
    await page.click('[data-open="make"]');
    await page.click('[data-do="batch"]');
    await expect(page.locator('#ty-kettles')).toContainText('gärt noch');
    await expect(page.locator('#ty-start')).toContainText('Es fehlen');   // the material is used up, 8 € are not enough
    await page.click('[data-tab="gather"]');
    await page.click('[data-do="tour:street"]');
    await page.clock.fastForward('30:01');
    await expect(page.locator('#toast')).toContainText('Leerflaschen mitgebracht');
    await page.reload();
    await page.click('[data-tab="make"]');
    await page.click('#ty-kettles [data-do^="collect:"]');
    // 4 g/l hops and 16 °C for a wheat beer (ideal 1.5 and 21): both clearly off
    await expect(page.locator('#ty-sliders .notice')).toContainText('zu bitter (deutlich)');
    await expect(page.locator('#ty-sliders .notice')).toContainText('zu kalt vergoren, unfertig (deutlich)');
    await page.click('[data-tab="market"]');
    const before = (await saved(page)).money;
    await page.click('#ty-stock [data-do^="sell:"]:last-child');
    await expect(page.locator('#ty-stock')).toContainText('Noch kein Bier im Lager');
    expect((await saved(page)).money).toBeGreaterThan(before);
  });

  test('an old game hires a team: it brews, bottles and sells while the app is closed; orders and breaks', async ({ page }) => {
    await withGame(page, { ...OLD, money: 5000000, stage: 2, rep: 100, seen: Date.now() });
    await page.click('[data-open="team"]');
    await expect(page.locator('#ty-orders')).toBeEmpty();
    for (const id of ['cellar', 'buyer', 'seller', 'optimizer', 'brewer']) {
      await page.click(`[data-do="hire:${id}"]`);
      await page.clock.fastForward('01:00:01');
    }
    await page.fill('#ty-reserve', '1.000,50');
    await page.locator('#ty-reserve').press('Tab');
    await page.selectOption('#ty-plan', 'lager');
    const before = await saved(page);
    expect(before.plan).toEqual({ product: 'lager', reserve: 100000 });
    await page.goto('about:blank');
    await page.clock.fastForward('10:00:00');
    await page.goto('/brewery/');
    await expect(page.locator('#message')).toContainText('Dein Team hat gearbeitet');
    await expect(page.locator('#message')).toContainText('angesetzt');
    await page.locator('#message').getByRole('button', { name: 'Neuigkeiten ansehen' }).click();
    await expect(page.locator('#ty-news')).toBeInViewport();
    await expect(page.locator('#message')).toHaveCount(0);
    await page.click('[data-open="team"]');
    const after = await saved(page);
    expect(after.stats.batches).toBeGreaterThan(before.stats.batches + 3);
    await expect(page.locator('#ty-staff')).toContainText('Basisqualität');
    expect(after.tuning.lager.count).toBeGreaterThan(0);
    expect(after.stats.sold).toBeGreaterThan(before.stats.sold + 100);
    expect(after.batches.filter(b => b.staff).every(b => b.p === 'lager')).toBe(true);
    await expect(page.locator('#ty-reserve')).toHaveValue('1.000');
    await page.click('[data-overview]');
    await expect(page.locator('#ty-news')).toContainText('Dein Team: Sude angesetzt:');
    await page.click('[data-open="team"]');
    await page.click('[data-do="pause:brewer"]');
    await expect(page.locator('#ty-staff')).toContainText('macht Pause');
    await expect(page.locator('[data-do="pause:brewer"]')).toHaveAccessibleName('Braumeister:in: Weiterarbeiten');
    await switchLang(page, 'en');
    await expect(page.locator('#ty-orders')).toContainText('Next batch');
  });

  test('recipe: sliders by keyboard, buying what is missing, then brewing with exactly that', async ({ page }) => {
    await withGame(page, { money: 5000, materials: { bottle: 40, malt: 0, hops: 0, yeast: 0 } });
    await page.click('[data-open="make"]');
    await page.locator('#ty-p-temp').focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('#ty-o-temp')).toHaveText('21 °C');
    await page.clock.runFor(3000);   // the clock redraws, the slider keeps focus and value
    await expect(page.locator('#ty-p-temp')).toBeFocused();
    await expect(page.locator('#ty-start')).toContainText('Malz: 2,2 kg (da: 0,0 kg)');
    await page.click('[data-do="missing"]');
    await page.click('[data-do="batch"]');
    expect((await saved(page)).batches[0]).toMatchObject({ p: 'wheat', v: { temp: 21, malt: 220 }, n: 20 });
    // 6 of 10 minutes: bottling early is offered with a warning and costs half of the bottles
    await page.clock.fastForward('06:01');
    await expect(page.locator('#ty-kettles')).toContainText('Zu früh: etwa 10 Flaschen platzen');
    await page.click('#ty-kettles [data-do^="collect:"]');
    await expect(page.locator('#toast')).toContainText('geplatzt');
  });

  test('training unlocks the next beer, moving into the garage gives a second kettle', async ({ page }) => {
    await withGame(page, { money: 30000, rep: 12 });
    await page.click('[data-open="make"]');
    await expect(page.locator('[data-do="kind:lager"]')).toBeDisabled();
    await page.click('[data-tab="grow"]');
    await page.click('[data-do="learn:craft"]');
    await page.click('[data-do="upgrade"]');
    await expect(page.locator('#ty-stage')).toContainText('Kessel: 2, je 40 Flaschen');
    await page.click('[data-do="extra:cat"]');
    await expect(page.locator('#ty-extras')).toContainText('vorhanden');
    await page.clock.fastForward('15:01');
    await page.click('[data-tab="make"]');
    await page.click('[data-do="kind:lager"]');
    await expect(page.locator('[data-do="kind:lager"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#ty-sliders')).toContainText('Mild und malzig');
  });

  test('contest: today’s beer can be entered once and shows the table', async ({ page }) => {
    await withGame(page, { lots: [{ id: 50, p: 'wheat', v: { malt: 200, hops: 1.5, yeast: 1.2, temp: 21 }, n: 8, q: 100, adj: 0 }] });
    await expect(page.locator('#ty-tag-contest')).toHaveText('heute');
    await page.click('[data-open="contest"]');
    await page.click('[data-do="enter:50"]');
    await expect(page.locator('#ty-today .ty-rank li')).toHaveCount(5);
    await expect(page.locator('#ty-today h3')).toContainText('Ergebnis: Platz');
    expect((await saved(page)).lots[0].n).toBe(2);
    await expect(page.locator('[data-do^="enter:"]')).toHaveCount(0);
  });

  test('order, regulars and duel: accept, deliver, serve, bet and win; the rival is taken over; it survives a reload', async ({ page }) => {
    const v = { malt: 200, hops: 1.5, yeast: 1.2, temp: 21 }, day = Math.round(Date.UTC(2026, 5, 10) / 864e5);
    await withGame(page, { ...OLD, stage: 1, rep: 100, money: 9000000, seen: NOW.getTime(), satAt: NOW.getTime(), sat: {}, batches: [], tour: null, training: null, contests: [],
      lots: [{ id: 50, p: 'wheat', v, n: 200, q: 95, adj: 0 }],
      jobs: { day, next: 9, skips: 2, open: [{ id: 7, from: 'fire', p: 'wheat', n: 30, q: 80 }], taken: null, done: 0 },
      duel: { day, rival: 'uwe', kind: 'race', p: 'wheat', n: 10, at: null, end: null, sold: 0, stake: 0, done: null }, duels: { uwe: 2 } });
    await expect(page.locator('#ty-event li')).toHaveCount(2);
    await page.click('[data-open="market"]');
    await page.getByRole('button', { name: 'Annehmen: Freiwillige Feuerwehr' }).click();
    await expect(page.locator('#ty-jobs')).toContainText('Passend im Lager: 30 von 30');
    await page.click('[data-tab="contest"]');
    await expect(page.locator('#ty-duel')).toContainText('Ohne Einsatz kannst du kein Geld verlieren.');
    await expect(page.locator('[data-do="stake:0"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-do="stake:1"]');
    await expect(page.locator('#ty-duel')).toContainText('Verlierst du, ist er weg.');
    const before = (await saved(page)).money;
    await page.click('[data-do="race"]');
    expect((await saved(page)).money).toBe(before - 4000);   // prize 10 € × 4 in the garage
    await page.reload();
    await expect(page.locator('#ty-duel')).toContainText('Verkauft: 0 von 10');
    await page.click('[data-tab="market"]');
    await page.click('[data-do="jobdone"]');   // 30 bottles for the fire brigade win the bet as well
    await page.click('[data-do="serve:beergarden:50"]');
    await expect(page.locator('#ty-regulars')).toContainText('Für heute versorgt');
    await page.click('[data-tab="contest"]');
    await expect(page.locator('#ty-duel')).toContainText('Gewonnen!');
    await page.click('[data-do="takeover:uwe"]');
    await expect(page.locator('#ty-board')).toContainText('gehört zu dir');
    await page.click('[data-tab="make"]');
    await expect(page.locator('#ty-kettles')).toContainText('Kessel: 3');
    await page.click('[data-do="kind:wheat"]');
    await expect(page.locator('[data-do="groupbest:beergarden:wheat"]')).toContainText('Biergarten');
    const s = await saved(page);
    expect(s).toMatchObject({ owned: ['uwe'], duels: { uwe: 3 }, jobs: { done: 1, taken: null } });
    await page.reload();
    await switchLang(page, 'en');
    await page.click('[data-tab="market"]');
    await expect(page.locator('#ty-regulars')).toContainText('Served for today');
  });

  test('starting again asks first; English', async ({ page }) => {
    await withGame(page, { money: 7777 });
    await onDialog(page, d => d.dismiss(), { once: true });
    await openMenuAt(page, '#btnReset');
    await page.click('#btnReset');
    await expect(page.locator('#ty-money')).toHaveText('77,77 €');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnReset');
    await expect(page.locator('#ty-money')).toHaveText('8,00 €');
    await switchLang(page, 'en');
    await expect(page.locator('#ty-goal')).toContainText('Collect empty bottles on a round.');
    await expect(page.locator('[data-open="make"]')).toContainText('Brew');
  });

  test('a second tab takes over the game instead of overwriting it', async ({ page, context }) => {
    await page.goto('/brewery/');
    const other = await context.newPage();
    await other.goto('/brewery/');
    await other.click('[data-open="market"]');
    await other.click('[data-do="buy:bottle:1"]');
    await expect(page.locator('#ty-money')).not.toHaveText('8,00 €');
    expect((await saved(page)).materials.bottle).toBe(18);
  });
});
