// IQ-Test: generated tasks (every answer checked again here with own rules), evaluation, a whole test, time limit,
// solutions, children's mode, history, reload, English.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang, clipboardText } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import AxeBuilder from '@axe-core/playwright';

const RUN = 'iq-test.run.v1', RES = 'iq-test.results.v1', SEEDS = 60;
const ctx = vm.createContext({});
for (const f of ['words', 'engine']) vm.runInContext(readFileSync(new URL(`../iq-test/${f}.js`, import.meta.url), 'utf8'), ctx);
const { IQ, IQWords } = ctx;
const plain = x => JSON.parse(JSON.stringify(x));
const all = (mode, type) => Array.from({ length: SEEDS }, (_, s) => plain(IQ.create(mode, s))).flat().filter(q => !type || q.type === type);
const MODES = ['standard', 'mensa', 'kids', 'kids2'];

test.describe('tasks', () => {
  test('same seed, same test; options differ; number of tasks and areas', () => {
    expect(MODES.map(m => IQ.create(m, 1).length)).toEqual([24, 36, 10, 12]);
    for (const m of MODES) {
      expect(plain(IQ.create(m, 5))).toEqual(plain(IQ.create(m, 5)));
      expect(plain(IQ.create(m, 5))).not.toEqual(plain(IQ.create(m, 6)));
      for (const q of all(m)) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        for (const l of ['de', 'en']) { expect(q.q[l]).toBeTruthy(); expect(q.why[l]).toBeTruthy(); }
        if (q.type !== 'odd') expect(new Set(q.options.map(o => JSON.stringify(o))).size).toBe(q.options.length);
      }
    }
    expect([...new Set(all('mensa').map(q => q.area))].sort()).toEqual(['figure', 'logic', 'number', 'space', 'word']);
    const b = plain(IQ.create('mensa', 1)).map(q => q.b);
    expect(b).toEqual([...b].sort((x, y) => x - y));
  });

  test('turning: only the right figure is a rotation of the shown one', () => {
    const at0 = l => { const x = Math.min(...l.map(p => p[0])), y = Math.min(...l.map(p => p[1])); return l.map(p => `${p[0] - x},${p[1] - y}`).sort().join(' '); };
    const spins = l => { const out = []; for (let i = 0; i < 4; i++) { out.push(at0(l)); l = l.map(([x, y]) => [y, -x]); } return out; };
    const list = [...all('mensa', 'space'), ...all('kids2', 'space')];
    expect(list.length).toBeGreaterThan(100);
    for (const q of list) expect(q.options.map(o => spins(q.stem.fig.c).includes(at0(o.c)))).toEqual(q.options.map((_, i) => i === q.answer));
  });

  test('orders: the answer follows from the hints as written, "cannot be determined" only when it is open', () => {
    const perms = l => l.length < 2 ? [l] : l.flatMap((x, i) => perms(l.filter((_, j) => j !== i)).map(p => [x, ...p]));
    const PLACE = [/am ältesten|Erster/, /zweitältesten|Zweites/, /drittältesten|Drittes/, /viertältesten|Viertes/];
    let open = 0;
    for (const q of [...all('mensa', 'order').slice(0, 120), ...all('kids2', 'order')]) {
      const hints = q.stem.text.de.map(s => { const [, a, how, b] = s.match(/^(\S+) (ist älter als|ist jünger als|kam vor|kam nach) (\S+?)(?: ins Ziel)?\.$/); return /älter|vor/.test(how) ? [a, b] : [b, a]; });
      const people = q.options.map(o => o.text.de).filter(x => x !== 'Lässt sich nicht sagen'), place = PLACE.findIndex(x => x.test(q.q.de));
      const can = [...new Set(perms(people).filter(p => hints.every(([a, b]) => p.indexOf(a) < p.indexOf(b))).map(p => p[place]))];
      if (can.length > 1) open++;
      expect(q.options[q.answer].text.de).toBe(can.length > 1 ? 'Lässt sich nicht sagen' : can[0]);
    }
    expect(open).toBeGreaterThan(5);
  });

  test('matrices: missing picture follows from rows and columns', () => {
    const OP = { alles: (a, b) => a || b, 'in beiden': (a, b) => a && b, 'ohne die Teile': (a, b) => a && !b, 'nur in einem': (a, b) => a !== b };
    let sets = 0, turns = 0, attrs = 0;
    for (const q of all('mensa', 'matrix')) {
      const g = q.stem.grid, right = q.options[q.answer];
      g[8] = right;
      if (right.p) {
        turns++;
        // the step from the second to the third picture is the same in every row
        const step = (a, b) => a.p.map((x, i) => (b.p[i] - x + 8) % 8);
        for (const y of [0, 3, 6]) { expect(step(g[y], g[y + 1])).toEqual(step(g[0], g[1])); expect(step(g[y + 1], g[y + 2])).toEqual(step(g[0], g[1])); }
      } else if (right.e) {
        sets++;
        const op = OP[Object.keys(OP).find(k => q.why.de.includes(k))];
        for (const y of [0, 3, 6]) expect(g[y + 2].e).toEqual(['v', 'h', 'a', 'b', 'r', 'q'].filter(e => op(g[y].e.includes(e), g[y + 1].e.includes(e))));
        if (right.o) expect(new Set([g[6].o, g[7].o, right.o])).toEqual(new Set(g.slice(0, 3).map(c => c.o)));
      } else {
        attrs++;
        // every property: all the same, or the same per row or column, or all three in every row and column
        for (const k of ['s', 'n', 'f', 'z']) {
          const v = g.map(c => c[k]), rows = [0, 3, 6].map(y => new Set(v.slice(y, y + 3)).size), cols = [0, 1, 2].map(x => new Set([v[x], v[x + 3], v[x + 6]]).size);
          expect(['1,1,1', '3,3,3']).toContain(rows.join());
          expect(['1,1,1', '3,3,3']).toContain(cols.join());
        }
      }
    }
    expect(Math.min(sets, turns, attrs)).toBeGreaterThan(50);
  });

  test('number sequences: constant steps, factors and sums worked out again', () => {
    let seen = 0;
    for (const q of [...all('standard', 'number'), ...all('mensa', 'number'), ...all('kids2', 'number')]) {
      const l = [...q.stem.nums.slice(0, -1), q.options[q.answer]], why = q.why.de, n = l.length;
      const val = s => Number(s.replace('−', '-').replace('+', '')), m = re => why.match(re);
      let ok;
      if (m(/^Immer ([+−]\d+)\.$/)) ok = l.every((x, i) => !i || x - l[i - 1] === val(m(/([+−]\d+)/)[1]));
      else if (m(/^Immer mal (\d)\.$/)) ok = l.every((x, i) => !i || x === l[i - 1] * val(m(/mal (\d)/)[1]));
      else if (m(/^Immer mal 2, dann/)) ok = l.every((x, i) => !i || x === 2 * l[i - 1] + val(m(/dann (.\d)/)[1]));
      else if (m(/^Jede Zahl ist die Summe/)) ok = l.every((x, i) => i < 2 || x === l[i - 1] + l[i - 2]);
      else if (m(/^Summe der beiden/)) ok = l.every((x, i) => i < 2 || x === l[i - 1] + l[i - 2] + val(m(/dann (.\d)/)[1]));
      else if (m(/^Quadratzahlen/)) ok = Number.isInteger(Math.sqrt(l[n - 1] - val(m(/jeweils (.\d)/)[1])));
      else if (m(/^Der Schritt verdoppelt/)) ok = l.every((x, i) => i < 2 || x - l[i - 1] === 2 * (l[i - 1] - l[i - 2]));
      else if (m(/^Der Schritt wächst/)) ok = l.every((x, i) => i < 2 || x - 2 * l[i - 1] + l[i - 2] === val(m(/um (\d)/)[1]));
      else continue;
      seen++;
      expect(ok, `${l} ${why}`).toBe(true);
    }
    expect(seen).toBeGreaterThan(300);
  });

  test('words: complete in both languages, every one with five different answers', () => {
    for (const x of plain(IQWords)) {
      for (const l of ['de', 'en']) { expect(x[l], x.de[0]).toHaveLength(8); expect(new Set(x[l].slice(2)).size, x[l].join()).toBe(6); expect(x.why[l]).toBeTruthy(); }
    }
  });
});

test.describe('evaluation', () => {
  test('percentiles of the normal distribution', () => {
    for (const [iq, p] of [[100, .5], [115, .8413], [130, .9772], [85, .1587], [145, .99865]]) expect(IQ.percentile(iq)).toBeCloseTo(p, 4);
  });

  test('more right answers, higher estimate; the Mensa threshold is within reach but needs nearly everything hard', () => {
    const q = IQ.create('mensa', 3), est = n => IQ.estimate(q, q.map((t, i) => i < n ? t.answer : (t.answer + 1) % t.options.length));
    let last = 0;
    for (let n = 0; n <= 36; n += 6) { const e = est(n); expect(e.iq).toBeGreaterThan(last); expect(e.lo).toBeLessThan(e.iq); expect(e.hi).toBeGreaterThan(e.iq); last = e.iq; }
    expect(est(18).iq).toBeLessThan(IQ.MENSA);
    expect(est(36).lo).toBeGreaterThanOrEqual(IQ.MENSA);
  });

  test('children get stars and no IQ, too few answers give no estimate', () => {
    const k = IQ.create('kids', 1), res = n => IQ.evaluate('kids', k, k.map((t, i) => i < n ? t.answer : -1));
    expect([4, 5, 7, 8].map(n => res(n).stars)).toEqual([1, 2, 2, 3]);
    expect(res(10)).not.toHaveProperty('iq');
    const s = IQ.create('standard', 1);
    expect(IQ.evaluate('standard', s, s.map((t, i) => i < 11 ? t.answer : -1)).iq).toBeNull();
    expect(IQ.evaluate('standard', s, s.map((t, i) => i < 12 ? t.answer : -1)).iq).toBeGreaterThan(80);
  });
});

const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
/** Opens the page with a running test (put there only once, so that a reload keeps what the page saved) */
async function start(page, mode, { answered = 0, seed = 7, end = 0, i = 0 } = {}) {
  const tasks = plain(IQ.create(mode, seed)), run = { v: IQ.VERSION, mode, seed, i, answers: tasks.map((q, j) => j < answered ? q.answer : -1), end, done: false };
  await page.addInitScript(([k, r]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(r)); sessionStorage.setItem('seeded', '1'); } }, [RUN, run]);
  await page.goto('/iq-test/');
  return tasks;
}
const opt = (page, i) => page.locator('#opts .opt').nth(i);

test('standard: start, answer, take back, skip, back; a reload goes on with the same task', async ({ page }) => {
  await page.goto('/iq-test/');
  await expect(page.locator('#facts')).toContainText('24 Aufgaben');
  await page.click('#btnStart');
  await expect(page.locator('#count')).toHaveText('Aufgabe 1 von 24');
  await expect(page.locator('#clock')).toHaveText(/^(20:00|19:5\d)$/);
  await expect(page.locator('#btnNext')).toHaveText('Überspringen');
  await opt(page, 1).click();
  await expect(opt(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#feedback')).toBeHidden();
  await opt(page, 1).click();
  await expect(opt(page, 1)).toHaveAttribute('aria-pressed', 'false');
  await opt(page, 2).click();
  await page.click('#btnNext');
  await page.click('#btnNext');
  await expect(page.locator('#count')).toHaveText('Aufgabe 3 von 24');
  await page.reload();
  await expect(page.locator('#count')).toHaveText('Aufgabe 3 von 24');
  await page.click('#btnBack');
  await page.click('#btnBack');
  await expect(opt(page, 2)).toHaveAttribute('aria-pressed', 'true');
});

test('finishing asks about open tasks; result, copy, solutions and history', async ({ page }) => {
  const tasks = await start(page, 'mensa', { answered: 35, i: 35 }), want = IQ.estimate(tasks, tasks.map((q, i) => i < 35 ? q.answer : -1));
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#btnNext');
  await expect(page.locator('#count')).toHaveText('Aufgabe 36 von 36');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnNext');
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#iq')).toHaveText(want.iq > 145 ? '> 145' : String(want.iq));
  await expect(page.locator('#score')).toContainText('35 von 36 richtig');
  await expect(page.locator('#verdict')).toContainText('ist nach dieser Schätzung erreicht');
  await expect(page.locator('#verdict')).toContainText('nicht geeicht');
  await page.click('#btnCopy');
  expect(await clipboardText(page)).toContain('IQ-Test (Mensa-Art): IQ');
  await page.click('#btnReview');
  await expect(page.locator('#feedback')).toContainText('Richtig!');
  await expect(opt(page, tasks[0].answer)).toHaveClass(/right/);
  await page.click('#btnToResult');
  await page.reload();
  await expect(page.locator('#result')).toBeVisible();
  expect(await stored(page, RES)).toMatchObject([{ mode: 'mensa', right: 35, total: 36, iq: want.iq, untimed: true }]);
  await openMenuAt(page, '#hist');
  await expect(page.locator('#hist .name')).toContainText('35 von 36 richtig');
  await page.locator('#hist .btn.icon').click();
  await expect(page.locator('#hist')).toContainText('Noch keine Ergebnisse');
  await page.locator('#toast button').click();
  await expect(page.locator('#hist .name')).toHaveCount(1);
  await closeMenu(page);
  await page.click('#btnAgain');
  await expect(page.locator('#start')).toBeVisible();
});

test('time runs out: the test ends by itself with the answers so far', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-26T10:00:00Z') });
  await start(page, 'standard', { answered: 3, i: 3, end: Date.parse('2026-12-26T10:00:30Z') });
  await expect(page.locator('#clock')).toHaveText(/0:(30|29)/);
  await page.clock.runFor(31000);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#message')).toContainText('Die Zeit ist um');
  await expect(page.locator('#score')).toHaveText('3 von 24 richtig');
  await expect(page.locator('#verdict')).toContainText('Weniger als die Hälfte');
});

test('without time limit there is no clock; cancelling asks first', async ({ page }) => {
  await page.goto('/iq-test/');
  await page.check('#optUntimed');
  await page.locator('#modes [data-mode="mensa"]').click();
  await page.click('#btnStart');
  await expect(page.locator('#clock')).toBeHidden();
  await onDialog(page, d => d.accept(), { once: true });
  await openMenuAt(page, '#btnQuit');
  await page.click('#btnQuit');
  await expect(page.locator('#start')).toBeVisible();
  expect(await stored(page, RUN)).toBeNull();
  expect(await stored(page, RES)).toBeNull();
});

test('children: feedback after the first answer, no way to change it, stars and no IQ', async ({ page }) => {
  await page.goto('/iq-test/');
  await page.locator('#modes [data-mode="kids"]').click();
  await expect(page.locator('#untimedRow')).toBeHidden();
  await expect(page.locator('#disclaimer')).toContainText('keinen IQ-Wert');
  await page.click('#btnStart');
  await expect(page.locator('#count')).toHaveText('Aufgabe 1 von 10');
  await expect(page.locator('#clock')).toBeHidden();
  await expect(page.locator('#btnSpeak')).toBeVisible();
  await expect(page.locator('#btnNext')).toBeDisabled();
  const run = await stored(page, RUN), tasks = plain(IQ.create('kids', run.seed));
  for (const [i, q] of tasks.entries()) {
    const pick = i < 2 ? (q.answer + 1) % q.options.length : q.answer;
    await opt(page, pick).click();
    await expect(page.locator('#feedback')).toContainText(i < 2 ? 'Nicht ganz.' : 'Richtig!');
    await expect(opt(page, q.answer)).toHaveClass(/right/);
    await expect(opt(page, pick)).toBeDisabled();
    await page.click('#btnNext');
  }
  await expect(page.locator('#score')).toContainText('8 von 10 richtig');
  await expect(page.locator('.stars .on')).toHaveCount(3);
  await expect(page.locator('#result')).not.toContainText('IQ');
  expect((await stored(page, RES))[0]).toMatchObject({ mode: 'kids', right: 8, stars: 3 });
});

test('a running test of another version is dropped', async ({ page }) => {
  await page.addInitScript(k => localStorage.setItem(k, JSON.stringify({ v: 0, mode: 'kids', seed: 1, i: 2, answers: Array(10).fill(-1), end: 0, done: false })), RUN);
  await page.goto('/iq-test/');
  await expect(page.locator('#start')).toBeVisible();
});

test('language switch keeps the task and translates it', async ({ page }) => {
  const tasks = await start(page, 'standard', { i: 2 });
  await expect(page.locator('#stem')).toContainText(tasks[2].stem.words.de[0]);
  await switchLang(page, 'en');
  await expect(page.locator('#count')).toHaveText('Task 3 of 24');
  await expect(page.locator('#stem')).toContainText(tasks[2].stem.words.en[0]);
  await expect(opt(page, tasks[2].answer)).toContainText(tasks[2].options[tasks[2].answer].text.en);
});

for (const scheme of ['light', 'dark']) test(`task, solutions and result have no accessibility violations (${scheme})`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme });
  await start(page, 'kids2', { answered: 11, i: 11 });
  const check = async what => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map(v => `${what}: ${v.id} ${v.nodes[0].html}`)).toEqual([]);
  await check('task');
  await opt(page, 0).click();
  await check('solution');
  await page.click('#btnNext');
  await check('stars');
  await page.click('#btnAgain');
  await page.locator('#modes [data-mode="standard"]').click();
  await page.click('#btnStart');
  await check('timed task');
  await page.evaluate(k => { const r = JSON.parse(localStorage.getItem(k)); r.done = true; r.answers = r.answers.map(() => 1); localStorage.setItem(k, JSON.stringify(r)); }, RUN);
  await page.reload();
  await expect(page.locator('#iq')).toBeVisible();
  await check('result');
});
