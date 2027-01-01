// Hausarztpraxis: the theme fits the rules (ids, words, every surgery can be perfect and is reachable), and the page:
// first surgery to first bill, a course and a machine unlocking codes, funding and hiring a doctor in training,
// automation bringing patients, a branch. The rules themselves: tycoon.spec.mjs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, switchLang } from './helpers.mjs';

const ctx = { Math, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['assets/shared/tycoon.js', 'assets/shared/tycoon-ui.js', 'gp-practice/theme.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const { Tycoon, TycoonUI, PracticeTheme: theme } = ctx;
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('gp-practice.game.v1')));

test('theme: ids exist, every ideal can be set, needs can be met, words in both languages', () => {
  const has = (list, id) => expect(theme[list].map(x => x.id), id).toContain(id);
  for (const x of [...theme.products, ...theme.staff, ...theme.extras]) for (const kind in x.needs || {}) for (const id of Array.isArray(x.needs[kind]) ? x.needs[kind] : Object.keys(x.needs[kind])) has(kind, id);
  for (const x of theme.staff) { if (x.from) has('staff', x.from); if (x.grows) has('staff', x.grows.into); }
  for (const x of theme.extras) { has('groups', x.group); expect(theme.stages[x.stage]).toBeTruthy(); }
  for (const g of theme.goals) { const [kind, id] = g.stat.split(':'); if (id) has(kind === 'hired' ? 'staff' : 'groups', id); }
  for (const x of theme.tours) for (const id in x.finds) has('materials', id);
  for (const p of theme.products) {
    expect(Object.values(p.ideal).reduce((a, x) => a + x[2], 0)).toBeLessThanOrEqual(90);
    const ideal = Object.fromEntries(Object.entries(p.ideal).map(([id, x]) => [id, x[0]]));
    expect({ ...Tycoon.create(theme).cleanValues(ideal) }).toEqual(ideal);
    expect(Tycoon.taste(theme, p.id, ideal)).toBe(100);
  }
  // everything automated together makes 100 %
  expect([...theme.staff, ...theme.extras].reduce((a, x) => a + (x.effects.auto || 0), 0)).toBeCloseTo(1, 6);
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

test('balance: every surgery earns at least half as much per hour as a walk-in clinic; staff fits more patients in', () => {
  const perHour = p => p.price * 60 / p.minutes, acute = perHour(theme.products.find(p => p.id === 'acute'));
  for (const p of theme.products) expect(perHour(p), p.id).toBeGreaterThanOrEqual(acute / 2);
  const g = Tycoon.create(theme);
  expect(g.size()).toBe(20);
  g.state.staff.mfa = 4; g.state.staff.verah = 2;
  expect(g.size()).toBe(32);
});

// tests/fixtures/tycoon/gp-practice.json was saved by the game as first published, before staff worked by itself
test('a game saved before staff worked by itself goes on: the assistant now finishes surgeries', () => {
  const old = JSON.parse(readFileSync('tests/fixtures/tycoon/gp-practice.json', 'utf8')), clock = { now: old.seen };
  const g = Tycoon.create(theme, { state: old, now: () => clock.now });
  const now = JSON.parse(JSON.stringify(g.state));
  for (const k in old) if (k !== 'staff') expect(now[k], k).toEqual(old[k]);
  expect(now.staff).toEqual({ ...old.staff, billing: 0, manager: 0, optimizer: 0 });
  clock.now += 10 * 60000; g.sync();
  expect(g.state.stats.batches).toBe(old.stats.batches + 1);
  expect(theme.goals.slice(13, 16).map(x => x.stat)).toEqual(['stage', 'group:site', 'hired:billing']);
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
test('a game saved before there were orders and duels loses nothing', () => keepsOld(Tycoon, theme, JSON.parse(readFileSync('tests/fixtures/tycoon/gp-practice.json', 'utf8')), expect));

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 5, 10, 8) });
    await page.addInitScript(() => { Math.random = () => 0.5; });   // same prices and luck in every run
  });
  async function withGame(page, change) {
    await page.goto('/gp-practice/');
    await page.evaluate(src => {
      const s = JSON.parse(localStorage.getItem('gp-practice.game.v1'));
      localStorage.setItem('gp-practice.game.v1', JSON.stringify(Object.assign(s, src)));
    }, change);
    await page.reload();
  }

  test('new services are available under expansion and show automatic billing progress', async ({ page }) => {
    await withGame(page, { stage: 1, money: 1000000, staff: { mfa: 1 } });
    await page.click('[data-open="grow"]');
    for (const id of ['kim', 'hzv', 'referral']) await page.click(`[data-do="extra:${id}"]`);
    await page.click('[data-tab="market"]');
    await expect(page.locator('#ty-stock')).toContainText('Hausarztvertrag (HZV) · Gesamt: 0');
    await expect(page.locator('#ty-stock')).toContainText('KIM · eArztbriefe');
    await expect(page.locator('#ty-stock')).toContainText('Hausarztvermittlung');
  });

  test('first surgery: treat, read the reviews, bill; then patients are missing and cannot be bought', async ({ page }) => {
    await page.goto('/gp-practice/');
    await page.click('[data-open="make"]');
    await page.click('[data-do="batch"]');
    await page.clock.fastForward('10:01');
    await page.click('#ty-kettles [data-do^="collect:"]');
    await expect(page.locator('#ty-sliders .notice')).toContainText('das Wartezimmer läuft über (deutlich)');   // 14 min, ideal 8
    await expect(page.locator('#ty-start')).toContainText('Es fehlt: 11 Patienten');
    await page.click('[data-tab="market"]');
    await expect(page.locator('[data-do^="buy:patient"]')).toHaveCount(0);
    await page.click('#ty-stock [data-do^="sell:"]:last-child');
    await expect(page.locator('#toast')).toContainText('abgerechnet');
    expect((await saved(page)).stats.sold).toBeGreaterThanOrEqual(17);   // 20, or 17 if the card reader failed
  });

  test('course and machine together unlock ultrasound', async ({ page }) => {
    await withGame(page, { money: 5000000, stage: 1 });
    await page.click('[data-open="make"]');
    await expect(page.locator('[data-do="kind:sono"]')).toContainText('Braucht: Ultraschall-Kurs Abdomen, Ultraschallgerät');
    await page.click('[data-tab="grow"]');
    await page.click('[data-do="learn:sono"]');
    await page.click('[data-do="extra:ultrasound"]');
    await page.clock.fastForward('01:30:01');
    await page.click('[data-tab="make"]');
    await page.click('[data-do="kind:sono"]');
    await expect(page.locator('#ty-sliders')).toContainText('Ziffer 33042');
  });

  test('funding: licence, application, then a doctor in training for a quarter fills a third room', async ({ page }) => {
    await withGame(page, { money: 2000000, stage: 1 });
    await page.click('[data-open="team"]');
    await expect(page.locator('#ty-staff')).toContainText('Braucht: Weiterbildungsbefugnis');
    await page.click('[data-tab="grow"]');
    await page.click('[data-do="learn:teach"]');
    await page.clock.fastForward('01:00:01');
    await page.click('[data-tab="team"]');
    await expect(page.locator('[data-do="hire:trainee"]')).toContainText('6.000 €');
    await page.click('[data-do="grant:trainee"]');
    await page.clock.fastForward('45:01');
    await expect(page.locator('#ty-staff')).toContainText('Förderung bewilligt: Kosten und Lohn sinken auf 25 %.');
    await expect(page.locator('[data-do="hire:trainee"]')).toContainText('1.500 €');
    await page.click('[data-do="hire:trainee"]');
    await page.clock.fastForward('30:01');
    await expect(page.locator('#ty-staff')).toContainText('Erfahrung: 0 von 25, dann Angestellte Fachärzt:in');
    await page.click('[data-tab="make"]');
    await expect(page.locator('#ty-kettles')).toContainText('Zimmer: 3, besetzbar mit deinem Team: 3');
  });

  test('more assistants: more patients in every surgery, shown in the rooms and in the recipe', async ({ page }) => {
    await withGame(page, { stage: 1, staff: { mfa: 2 }, materials: { patient: 100, supplies: 50 } });
    await page.click('[data-open="make"]');
    await expect(page.locator('#ty-kettles')).toContainText('je 30 Patienten');
    await page.click('[data-do="batch"]');
    expect((await saved(page)).batches[0].n).toBe(30);
    await page.click('[data-tab="grow"]');
    await expect(page.locator('#ty-stage')).toContainText('Zimmer: 5, je 42 Patienten');   // the next place, with the same team
  });

  test('automation brings patients while the app is closed; branches need employed GPs; English', async ({ page }) => {
    await withGame(page, { money: 90000000, stage: 2, rep: 400, materials: { patient: 0, supplies: 50 } });
    await page.click('[data-open="grow"]');
    await expect(page.locator('[data-do="extra:village"]')).toHaveCount(0);
    await page.click('[data-do="extra:booking"]');
    await page.click('[data-do="extra:aiphone"]');
    await page.clock.fastForward('01:00:00');
    // 37.5% base plus 60% of the remainder: 75% of 2 rooms × 35 patients × 6 rounds
    await expect.poll(async () => page.evaluate(() => Tools.mcp.tools().find(x => x.name === 'gp_practice_get_state').execute({}).then(r => r.materials.patient))).toBe(315);
    await page.click('[data-tab="gather"]');
    await expect(page.locator('#ty-tours')).toContainText('Automatisierung: 60 %');
    await expect(page.locator('#ty-tours')).toContainText('Zulauf pro Stunde: 315 Patienten');
    await expect(page.locator('#ty-tours')).toContainText('Akut-Sprechstunde): 420');
    const s = await saved(page);
    await withGame(page, { ...s, staff: { ...s.staff, doctor: 1 } });
    await page.click('[data-tab="grow"]');
    await page.click('[data-do="extra:village"]');
    await expect(page.locator('#ty-stage')).toContainText('Zimmer: 6');
    await switchLang(page, 'en');
    await expect(page.locator('#ty-extras')).toContainText('AI phone agent');
  });
});

test('quality manager keeps the record, pauses and resumes after reload, then improves automatic starts', () => {
  let time = Date.now();
  const now = () => time;
  let g = Tycoon.create(theme, { now });
  const v = { time: 9, exam: 4, talk: 3, docs: 4 };
  g.state.best.acute = { v, q: 100 };
  g.state.staff.optimizer = 1;
  for (const m of theme.materials) g.state.materials[m.id] = 10000;
  function finish() {
    const batch = g.startBatch('acute', v);
    expect(batch.ok).toBe(true);
    time = batch.end;
    expect(g.collect(batch.id).ok).toBe(true);
  }
  finish();
  finish();
  g.pause('optimizer');
  finish();
  g = Tycoon.create(theme, { now, state: JSON.parse(JSON.stringify(g.state)) });
  expect(g.state.tuning.acute).toEqual({ v, progress: 2, count: 0 });
  g.pause('optimizer');
  finish();
  const ideal = { ...v, time: 8 };
  expect(g.state.tuning.acute).toEqual({ v: ideal, progress: 0, count: 1 });
  expect(g.state.best.acute).toEqual({ v, q: 100 });
  expect(g.state.last.acute.v).toEqual(v);
  g.setPlan({ product: 'acute' });
  g.state.staff.doctor = 1;
  g.sync();
  expect(g.state.batches[0]).toMatchObject({ staff: true, v: ideal });
});

test('full automation fills six rounds of staffed rooms at the accelerated pace and preserves extra patients', () => {
  let time = Date.now();
  const g = Tycoon.create(theme, { now: () => time });
  expect(g.streamRates()).toEqual({ rate: 30, limit: 120 });
  g.state.stage = 2;
  g.state.staff.phone = 1;
  g.state.staff.mfa = 1;
  g.state.extras = ['booking', 'checkin', 'aiphone', 'workflow'];
  g.state.materials.patient = 0;
  const full = g.slots() * g.size();
  expect(g.slots()).toBe(2);
  expect(g.automation()).toBeCloseTo(1);
  const duration = g.duration(theme.products.find(p => p.id === 'acute'));
  expect(duration).toBe(8 * 60000);
  time += duration;
  g.sync();
  expect(g.state.materials.patient).toBe(full);
  time += duration * 8;
  g.sync();
  expect(g.state.materials.patient).toBe(full * 6);
  g.state.materials.patient += 15;
  time += duration;
  g.sync();
  expect(g.state.materials.patient).toBe(full * 6 + 15);
});

test('services split regular and contract cases, pay once per day and survive offline reloads', () => {
  let time = new Date(2026, 5, 10, 12).getTime();
  const now = () => time, g = Tycoon.create(theme, { now });
  const s = g.state;
  s.stage = 1; s.money = 1000000;
  expect(g.buyExtra('referral').ok).toBe(false);
  s.staff.mfa = 1;
  const lot = { id: 77, p: 'acute', q: 80, n: 25, v: g.cleanValues({}), adj: 0 };
  s.lots.push(lot);
  const regular = g.quote(lot, 20);
  for (const id of ['kim', 'referral', 'hzv']) expect(g.buyExtra(id).ok).toBe(true);
  const expected = regular + 5 * 1000 + 4 * 200 + 2 * 1500;
  expect(g.quote(lot, 25)).toBe(expected);
  expect(s.services.hzv.total).toBe(0);
  const paid = g.sell(77, 4).money + g.sell(77, 21).money;
  expect(Math.abs(paid - expected)).toBeLessThanOrEqual(1);
  expect(s.sat.acute).toBe(20);
  expect(s.services.hzv.total).toBe(5);
  expect(s.services.referral.total).toBe(2);
  expect(s.services.kim.total).toBe(4);
  expect(g.sell(77, 1).ok).toBe(false);
  const reload = state => Tycoon.create(theme, { now, state: JSON.parse(JSON.stringify(state)) });
  time += 3 * 86400000;
  const next = reload(s);
  expect(next.state.money).toBe(s.money + 5000);
  expect(next.state.services.hzv.due).toEqual({});
  expect(reload(next.state).state.money).toBe(next.state.money);
});

test('billing clerk settles contracts and supplements once, including across midnight', () => {
  let time = new Date(2026, 5, 10, 23, 55).getTime();
  const now = () => time;
  const g = Tycoon.create(theme, { now, seed: 7 }), s = g.state;
  s.stage = 1; s.money = 1000000; s.staff.mfa = 1; s.staff.billing = 1;
  const lot = { id: 77, p: 'acute', q: 80, n: 45, v: g.cleanValues({}), adj: 0 };
  const regular = g.quote(lot, 20);
  for (const id of ['kim', 'referral', 'hzv']) expect(g.buyExtra(id).ok).toBe(true);
  s.contests = [];
  s.lots.push(lot);
  const before = s.money;
  g.sync();
  expect(s.money - before).toBe(Math.round(regular * 0.9) + 8800);
  expect(s.lots).toMatchObject([{ id: 77, n: 20 }]);  // reserved for the contest and regulars
  const after = s.money;
  time += 10 * 60000;
  const reload = () => Tycoon.create(theme, { now, state: JSON.parse(JSON.stringify(s)) });
  const next = reload();
  expect(next.state.money).toBe(after + 2500);
  expect(next.state.services.hzv.due).toEqual({ [next.day() + 1]: 5 });
  next.sync();
  expect(next.state.money).toBe(after + 2500);
});
