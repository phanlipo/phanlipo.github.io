// Zahlenreihen: finding rules (expected numbers worked out by hand), tasks per level (range, only one solution),
// reading a sequence, practising (keys, keyboard, wrong answers, hints, two gaps, statistics), own sequence, reload, English.
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const LS = 'number-sequences.state.v1';
const ctx = {};
vm.runInNewContext(readFileSync(new URL('../number-sequences/engine.js', import.meta.url), 'utf8'), ctx);
const S = ctx.Sequences;
const plain = x => JSON.parse(JSON.stringify(x));

const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
const nums = (page, id = 'seq') => page.locator(`#${id} .num`);
const type = async (page, n) => { for (const d of String(n)) await page.click(`#keys [data-key="${d}"]`); };
const task = (level, rule, gaps, extra = {}) => ({ level, rule, gaps, entries: gaps.map(() => ''), hint: 0, tries: 0, wrong: [], status: 'open', ...extra });
// Starts the page with a known task (only once, so that a reload keeps what the page saved)
async function start(page, state) {
  await page.addInitScript(([k, s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } }, [LS, state]);
  await page.goto('/number-sequences/');
}
const PLUS3 = task(1, { kind: 'add', a: 2, d: 3 }, [4]);          // 2 5 8 11 14
const HALF = task(3, { kind: 'div', a: 320, q: 2 }, [4, 5]);      // 320 160 80 40 20 10

test.describe('rules', () => {
  const CASES = [
    ['2, 4, 6', 'add', [8, 10, 12]], ['20 17 14', 'add', [11, 8, 5]], ['5 5 5', 'add', [5, 5, 5]],
    ['3, 6, 12, 24', 'mul', [48, 96, 192]], ['1 -2 4 -8', 'mul', [16, -32, 64]], ['1 4 9 16', 'square', [25, 36, 49]],
    ['1 8 27', 'cube', [64, 125, 216]], ['1 3 6 10', 'tri', [15, 21, 28]], ['2 3 5 7 11', 'prime', [13, 17, 19]],
    ['1 1 2 3 5 8', 'fib', [13, 21, 34]], ['5 8 6 9 7', 'alt', [10, 8, 11]], ['1 2 4 7 11', 'grow', [16, 22, 29]],
    ['1 3 7 15', 'affine', [31, 63, 127]], ['2 4 5 10 11', 'mix', [22, 23, 46]], ['1 10 2 20 3 30', 'weave', [4, 40, 5]],
  ];
  for (const [text, kind, next] of CASES) test(`${text} → ${kind}`, () => {
    const { values } = S.parse(text);
    const [rule] = S.solve(values);
    expect(rule.kind).toBe(kind);
    expect(plain(S.extend(rule, values.length, 3))).toEqual({ terms: plain(values), next });
  });

  test('gaps are filled, halving stops at whole numbers, no rule for nonsense', () => {
    const first = text => { const { values } = S.parse(text); return plain(S.extend(S.solve(values)[0], values.length, 3)); };
    expect(first('3 ? 9 12').terms).toEqual([3, 6, 9, 12]);
    expect(first('? 4 9 ? 25').terms).toEqual([1, 4, 9, 16, 25]);
    expect(first('16 8 4')).toEqual({ terms: [16, 8, 4], next: [2, 1] });
    expect(plain(S.solve([3, 100, 4, 77, 1, 9]))).toEqual([]);
  });

  test('parse(): separators, minus signs, gaps and what is wrong', () => {
    expect(plain(S.parse('1, 2;3  −4 ? …'))).toEqual({ values: [1, 2, 3, -4, null] });
    const err = s => S.parse(s).error;
    expect([err(' '), err('1 2 ?'), err('1 2 x'), err('1.5 2 3'), err('1 2 9999999999'), err('1 '.repeat(21))])
      .toEqual(['empty', 'few', 'number', 'number', 'big', 'long']);
  });

  test('wording and formulas', () => {
    expect(S.describe({ kind: 'add', a: 1, d: -3 }, 'de')).toBe('Immer minus 3.');
    expect(S.describe({ kind: 'grow', a: 1, d: 1, e: 1 }, 'de')).toBe('Der Schritt wird immer um 1 größer: +1, +2, +3 …');
    expect(S.describe({ kind: 'mix', a: 1, m: 2, c: 3, add: true }, 'en')).toBe('In turn plus 3 and times 2.');
    expect(S.formula({ kind: 'add', a: 20, d: -3 }, 'de')).toBe('aₙ = 20 − (n − 1) · 3');
    expect(S.formula({ kind: 'square', k: 3 }, 'de')).toBe('aₙ = (n + 2)²');
    expect(S.formula({ kind: 'div', a: 64, q: 2 }, 'en')).toBe('aₙ = 64 ÷ 2ⁿ⁻¹');
  });

  test('tasks stay in their range and have only one solution', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const max = { 1: 20, 2: 100, 3: 1000, 4: 2000 }, gaps = { 1: 1, 2: 1, 3: 2, 4: 2 };
    const kinds = {};
    for (const level of [1, 2, 3, 4]) {
      kinds[level] = new Set();
      for (let i = 0; i < 300; i++) {
        const k = S.make(level, random);
        kinds[level].add(k.rule.kind);
        expect(k.gaps).toHaveLength(gaps[level]);
        expect(k.terms.every(v => Number.isInteger(v) && v >= 0 && v <= max[level])).toBe(true);
        const visible = k.terms.map((v, j) => k.gaps.includes(j) ? null : v);
        for (const r of S.solve(visible)) expect(plain(S.build(r, k.terms.length))).toEqual(plain(k.terms));
      }
    }
    expect([...kinds[1]]).toEqual(['add']);
    expect([...kinds[2]].sort()).toEqual(['add', 'alt', 'mul']);
    expect([...kinds[3]].sort()).toEqual(['add', 'alt', 'div', 'grow', 'mul']);
    expect([...kinds[4]].sort()).toEqual(['affine', 'cube', 'fib', 'grow', 'mix', 'prime', 'square', 'tri', 'weave']);
  });
});

test('wrong answer, corrected, then the next task; counted without "no help"', async ({ page }) => {
  await start(page, { level: 1, task: PLUS3 });
  await expect(nums(page)).toHaveText(['2', '5', '8', '11', '?']);
  await expect(page.locator('#btnCheck')).toBeDisabled();
  await type(page, 13);
  await page.click('#btnCheck');
  await expect(page.locator('#status')).toContainText('Noch nicht richtig');
  await expect(page.locator('.gap')).toHaveClass(/wrong/);
  await type(page, 14); // replaces the wrong number
  await expect(page.locator('.gap')).toHaveText('14');
  await page.click('#btnCheck');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ok');
  await expect(page.locator('#hintRule')).toHaveText('Immer plus 3.');
  await page.click('#taskMore summary');
  await expect(page.locator('#taskFormula')).toHaveText('aₙ = 2 + (n − 1) · 3');
  await expect(page.locator('#taskSum')).toHaveText('2 + 5 + 8 + 11 + 14 = 40');
  await expect(page.locator('#taskTrick')).toContainText('(2 + 14) · 5 : 2 = 40');
  expect(await stored(page)).toMatchObject({ streak: 0, stats: { 1: { solved: 1, clean: 0 } } });
  await page.click('#btnNext');
  await expect(page.locator('.gap')).toHaveText('?');
  await expect(page.locator('#keys')).toBeVisible();
});

test('keyboard: digits, Backspace, Enter; streak and a tip for the next level', async ({ page }) => {
  await start(page, { level: 1, streak: 4, best: 4, task: PLUS3 });
  await page.keyboard.type('15');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('4');
  await page.keyboard.press('Enter');
  await expect(page.locator('#status')).toHaveText('5 in Folge – probier mal „bis 100“!');
  await expect(page.locator('#streak')).toHaveText('5 in Folge');
  expect(await stored(page)).toMatchObject({ streak: 5, best: 5, stats: { 1: { solved: 1, clean: 1 } } });
  await page.keyboard.press('Enter'); // "Nächste Aufgabe" has the focus
  await expect(page.locator('.gap')).toHaveText('?');
});

test('two gaps: tap to switch, one right number is said', async ({ page }) => {
  await start(page, { level: 3, task: HALF });
  await expect(page.locator('#h-task')).toHaveText('Welche Zahlen fehlen?');
  await type(page, 20);
  await expect(page.locator('#btnCheck')).toBeDisabled();
  await page.click('[data-gap="1"]');
  await type(page, 5);
  await page.click('#btnCheck');
  await expect(page.locator('#status')).toContainText('Eine Zahl stimmt schon');
  await type(page, 10);
  await page.click('#btnCheck');
  await expect(page.locator('#hintRule')).toHaveText('Immer die Hälfte (geteilt durch 2).');
});

test('hints: steps without giving the gap away, rule, solution', async ({ page }) => {
  await start(page, { level: 3, streak: 3, task: HALF });
  await expect(page.locator('#seq .link.on')).toHaveCount(0);
  await page.click('#btnHint');
  await expect(page.locator('#seq .link')).toHaveText([': 2', ': 2', ': 2', '?', '?']);
  await expect(page.locator('#hintRule')).toBeHidden();
  await page.click('#btnHint');
  await expect(page.locator('#hintRule')).toHaveText('Immer die Hälfte (geteilt durch 2).');
  await page.click('#btnHint');
  await expect(nums(page)).toHaveText(['320', '160', '80', '40', '20', '10']);
  await expect(page.locator('#status')).toHaveText('So geht die Reihe.');
  expect(await stored(page)).toMatchObject({ streak: 0, stats: { 3: { solved: 0, clean: 0 } } });
});

test('task and entry survive a reload; a damaged task is replaced', async ({ page }) => {
  await start(page, { level: 3, task: HALF });
  await type(page, 2);
  await page.reload();
  await expect(nums(page)).toHaveText(['320', '160', '80', '40', '2', '?']);
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ level: 2, task: { level: 2, rule: { kind: 'nope' }, gaps: [1], status: 'open' } })), LS);
  await page.reload();
  await expect(nums(page)).toHaveCount(6);
  await expect(page.locator('.gap')).toHaveCount(1);
});

test('changing the level sets a new task', async ({ page }) => {
  await start(page, { level: 1, task: PLUS3 });
  await page.click('#levels [data-level="3"]');
  await expect(page.locator('.gap')).toHaveCount(2);
  await expect(page.locator('#levels [data-level="3"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await stored(page)).task.level).toBe(3);
});

test('own sequence: rule, gap, next numbers, errors, examples, reload', async ({ page }) => {
  await start(page, {});
  await page.click('#mode [data-mode="own"]');
  await page.click('#own button[type="submit"]');
  await expect(page.locator('#ownError')).toHaveText('Schreib zuerst deine Zahlen auf.');
  await page.fill('#ownText', '3, ?, 9, 12');
  await page.keyboard.press('Enter');
  await expect(page.locator('#ownError')).toBeHidden();
  await expect(nums(page, 'ownSeq')).toHaveText(['3', '6', '9', '12', '15', '18', '21']);
  await expect(page.locator('#ownSeq .found')).toHaveCount(4);
  await expect(page.locator('#ownRule')).toHaveText('Immer plus 3.');
  await page.reload();
  await expect(page.locator('#ownRule')).toHaveText('Immer plus 3.');
  await page.fill('#ownText', '3 100 4 77 1 9');
  await page.click('#own button[type="submit"]');
  await expect(page.locator('#ownError')).toContainText('Keine einfache Regel gefunden');
  await expect(page.locator('#ownResult')).toBeHidden();
  await page.click('#examples [data-example="1, 1, 2, 3, 5, 8"]');
  await expect(page.locator('#ownRule')).toHaveText('Jede Zahl ist die Summe der beiden Zahlen davor.');
});

test('statistics in the menu, reset asks first', async ({ page }) => {
  await start(page, { best: 6, stats: { 1: { solved: 12, clean: 9 } } });
  await openMenuAt(page, '#stats');
  await expect(page.locator('#stats .stat-box').first()).toHaveText('12bis 209 ohne Hilfe');
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#btnReset');
  expect((await stored(page)).best).toBe(6);
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnReset');
  await expect(page.locator('#stats .stat-box').first()).toHaveText('0bis 200 ohne Hilfe');
  expect(await stored(page)).toMatchObject({ best: 0, stats: { 1: { solved: 0, clean: 0 } } });
});

test('switching the language keeps the entry and translates the rule', async ({ page }) => {
  await start(page, { level: 3, task: { ...HALF, hint: 2, entries: ['20', ''] } });
  await switchLang(page, 'en');
  await expect(page.locator('#hintRule')).toHaveText('Always half (divided by 2).');
  await expect(page.locator('#seq .link').first()).toHaveText('÷ 2');
  await expect(page.locator('[data-gap="0"]')).toHaveText('20');
});
