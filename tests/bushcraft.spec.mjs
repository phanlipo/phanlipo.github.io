import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect } from './helpers.mjs';

const ctx = { Math, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['assets/shared/tycoon.js', 'assets/shared/tycoon-ui.js', 'bushcraft/theme.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const { Tycoon, TycoonUI, BushcraftTheme: theme } = ctx;

test('theme: ids exist, every ideal can be set, needs can be met, words in both languages', () => {
  const has = (list, id) => expect(theme[list].map(x => x.id), id).toContain(id);
  for (const x of [...theme.products, ...theme.staff, ...theme.extras]) for (const kind in x.needs || {}) for (const id of Array.isArray(x.needs[kind]) ? x.needs[kind] : Object.keys(x.needs[kind])) has(kind, id);
  for (const x of theme.staff) { if (x.from) has('staff', x.from); if (x.grows) has('staff', x.grows.into); }
  for (const x of theme.extras) { expect(theme.stages[x.stage]).toBeTruthy(); }
  for (const g of theme.goals) { const [kind, id] = g.stat.split(':'); if (id) has(kind === 'hired' ? 'staff' : 'groups', id); }
  for (const x of theme.tours) for (const id in x.finds) has('materials', id);
  for (const p of theme.products) {
    expect(Object.values(p.ideal).reduce((a, x) => a + x[2], 0)).toBeLessThanOrEqual(90);
    const ideal = Object.fromEntries(Object.entries(p.ideal).map(([id, x]) => [id, x[0]]));
    expect({ ...Tycoon.create(theme).cleanValues(ideal) }).toEqual(ideal);
    expect(Tycoon.taste(theme, p.id, ideal)).toBe(100);
  }
  expect(Object.keys(theme.text.de).sort()).toEqual(Object.keys(theme.text.en).sort());
  for (const k of Object.keys(theme.text.de)) if (!k.startsWith('ty.wish')) expect(TycoonUI.TEXT.de, k).toHaveProperty([k]);
  for (const p of theme.params) for (const k of ['High', 'Low']) expect(theme.text.de[`ty.wish${k}.${p.id}`]).toBeTruthy();
  // events, orders, regulars, duels: ids exist, every product is asked for, something fits a beginner
  const ids = theme.products.map(p => p.id), first = theme.products.filter(p => !p.level && !p.needs).map(p => p.id);
  for (const e of theme.events) { for (const id in e.demand || {}) expect(ids).toContain(id); for (const id in e.price || {}) expect(theme.materials.map(m => m.id)).toContain(id); }
  for (const x of [...theme.jobs, ...theme.regulars]) for (const id of x.products || []) expect(ids).toContain(id);
  for (const id of ids) for (const list of [theme.jobs, theme.regulars]) if (list === theme.jobs || theme.pack) expect(list.some(x => !x.products || x.products.includes(id)), id).toBe(true);
  expect(theme.jobs.filter(c => !c.products || c.products.some(id => first.includes(id))).length).toBeGreaterThanOrEqual(3);
  expect(theme.regulars.some(r => r.stage === 0 && r.products.some(id => first.includes(id)))).toBe(true);
  for (const r of theme.regulars) { expect(theme.params.map(p => p.id)).toContain(r.wish.param); expect(theme.stages[r.stage]).toBeTruthy(); }
  for (const r of theme.rivals) expect(r.takeover.text).toHaveLength(2);
  expect(Tycoon.create(theme).missing({})).toMatchObject({ cost: 0, short: {} });
});

test('market separates rentals from courses and pays two offline renewals exactly once', () => {
  let time = new Date(2026, 5, 10, 12).getTime();
  const now = () => time, g = Tycoon.create(theme, { now }), s = g.state;
  s.stage = 2; s.money = 3000000; s.skills.craft = 2;
  expect(g.buyExtra('courses').ok).toBe(false);
  s.staff.guide = 1;
  const lot = { id: 77, p: 'drill', q: 80, n: 25, v: g.cleanValues({}), adj: 0 };
  s.lots.push(lot);
  const base = g.quote(lot, 20);
  for (const id of ['courses', 'rental']) expect(g.buyExtra(id).ok).toBe(true);
  expect(g.quote(lot, 25)).toBe(base + 1800);
  g.sell(77, 4); g.sell(77, 21);
  expect(s.services.courses.total).toBe(2);
  expect(s.services.rental.total).toBe(5);
  time += 3 * 86400000;
  const reload = state => Tycoon.create(theme, { now, state: JSON.parse(JSON.stringify(state)) }).state;
  const next = reload(s);
  expect(next.money).toBe(s.money + 1000);
  expect(reload(next).money).toBe(next.money);
});

test('outdoor club accepts waxed gear once per day', () => {
  let time = new Date(2026, 5, 10, 12).getTime();
  const g = Tycoon.create(theme, { now: () => time }), s = g.state;
  s.lots.push({ id: 1, p: 'tinder', q: 95, n: 100, v: { wood: 200, cord: 1.5, wax: 1.6, drying: 21 }, adj: 0 });
  expect(g.serve('club', 1).why).toBe('stage');
  s.stage = 1;
  expect(g.serve('club', 1).ok).toBe(true);
  expect(g.serve('club', 1).why).toBe('done');
  time += 86400000;
  expect(g.serve('club', 1).ok).toBe(true);
});

test('expedition orders unlock at the cabin and pay extra fame', () => {
  const g = Tycoon.create(theme, { seed: 42 }), s = g.state;
  s.stage = 2; s.skills.craft = 2;
  for (let i = 0; i < 30 && !s.jobs.open.some(j => j.from === 'expedition'); i++) {
    s.jobs.day = -1; g.sync();
  }
  const j = s.jobs.open.find(x => x.from === 'expedition');
  expect(j).toBeTruthy();
  expect(j.n).toBeGreaterThanOrEqual(100);
  expect(g.takeJob(j.id).ok).toBe(true);
  s.lots.push({ id: 1, p: j.p, q: 100, n: j.n, v: g.cleanValues({}), adj: 0 });
  const before = s.rep;
  expect(g.deliverJob().ok).toBe(true);
  expect(s.rep - before).toBeCloseTo(15 + j.n * j.q / 1000);
});

test('school requires both staff and courses, shows bookings after upgrade', async ({ page }) => {
  await page.goto('/bushcraft/');
  await page.evaluate(() => {
    const key = 'bushcraft.game.v1', s = JSON.parse(localStorage.getItem(key));
    Object.assign(s, { stage: 3, money: 3000000, rep: 1000, staff: { guide: 1, lead: 1 }, skills: { craft: 2 } });
    localStorage.setItem(key, JSON.stringify(s));
  });
  await page.reload();
  await page.click('[data-open="grow"]');
  const upgrade = page.locator('[data-do="upgrade"]');
  await expect(upgrade).toBeDisabled();
  await page.click('[data-do="extra:courses"]');
  await page.click('[data-do="extra:rental"]');
  await upgrade.click();
  await expect(page.locator('#ty-stage')).toContainText('Wildnisschule');
  await page.click('[data-tab="market"]');
  await expect(page.locator('#ty-stock')).toContainText('Survival-Kurse');
  await expect(page.locator('#ty-stock')).toContainText('Ausrüstungsverleih');
});
