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
