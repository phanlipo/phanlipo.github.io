// Fünf Buchstaben: marking worked out by hand (double letters!), day numbers across summer time, streaks, word lists.
// In the page: keys and keyboard, the word of the day at midnight, practice, sharing without letters, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, closeMenu, menuClosed, switchLang, clipboardText } from './helpers.mjs';

const E = (() => { const c = {}; for (const f of ['words', 'engine']) vm.runInNewContext(readFileSync(`daily-word/${f}.js`, 'utf8'), { self: c, Math, Date }); return Object.assign(c.DailyEngine, { words: c.DailyWords }); })();
const M = (g, s) => E.mark(g, s).map(m => m[0]).join('');

test.describe('engine', () => {
  test('marks: a letter is never marked more often than the word has it', () => {
    expect(M('TIGER', 'TIGER')).toBe('hhhhh');
    expect(M('NEBEL', 'ENGEL')).toBe('nnmhh');   // N and first E elsewhere, B missing
    expect(M('ESSEN', 'BESEN')).toBe('nmhhh');   // the first S is one too many: the word's S is already placed
    expect(M('KANNE', 'NADEL')).toBe('mhnmn');   // one N in the word: only the first one counts
    expect(E.letters(['NEBEL', 'ESSEN'], 'ENGEL')).toEqual({ N: 'near', E: 'hit', B: 'miss', L: 'hit', S: 'miss' });
  });

  test('day numbers follow the calendar, also over the change to summer time', () => {
    expect(E.dayNumber(new Date(2026, 11, 1, 0, 0))).toBe(1);
    expect(E.dayNumber(new Date(2026, 11, 31, 23, 59))).toBe(31);
    expect(E.dayNumber(new Date(2027, 2, 28, 12))).toBe(31 + 31 + 28 + 28);
    expect(E.dayNumber(new Date(2027, 2, 29, 0, 1))).toBe(31 + 31 + 28 + 29);
  });

  for (const lang of ['de', 'en']) test(`words (${lang}): enough solutions, none twice, all allowed, a new one every day`, () => {
    const n = E.solutionCount(lang), all = Array.from({ length: n }, (_, i) => E.solutionAt(lang, i));
    expect(n).toBeGreaterThan(365);
    expect(new Set(all).size).toBe(n);
    expect(all.filter(w => !E.allowed(lang, w))).toEqual([]);
    expect(Array.from({ length: n }, (_, d) => E.wordOfDay(lang, d + 1))).toEqual(all);
    expect(E.wordOfDay(lang, n + 1)).toBe(all[0]);
    expect(E.wordOfDay(lang, 0)).toBe(all[n - 1]);   // a clock that is wrong does not break anything
    for (const no of ['XXXXX', 'TIGE', '', 'ABCDEF']) expect(E.allowed(lang, no)).toBe(false);
  });

  test('statistics: streak over days, broken by a loss or a missed day, a day counts once', () => {
    let s = E.emptyStats();
    s = E.record(s, 10, true, 3); s = E.record(s, 11, true, 4);
    expect(s).toEqual({ played: 2, won: 2, streak: 2, best: 2, last: 11, dist: [0, 0, 1, 1, 0, 0] });
    expect(E.record(s, 11, true, 1)).toBe(s);
    expect(E.streakOn(s, 12)).toBe(2);
    expect(E.streakOn(s, 13)).toBe(0);
    expect(E.record(s, 13, true, 2)).toMatchObject({ streak: 1, best: 2, won: 3 });
    expect(E.record(s, 12, false, 6)).toMatchObject({ played: 3, won: 2, streak: 0, best: 2 });
  });
});

test.describe('page', () => {
  // 27 December 2026 = number 27
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date(2026, 11, 27, 23, 50) }); });
  const solution = E.wordOfDay('de', 27), others = ['TIGER', 'ABEND', 'LAMPE', 'WOLKE', 'STUHL', 'KATZE', 'BIRNE'].filter(w => w !== solution);
  const type = async (page, w) => { await page.keyboard.type(w); await page.keyboard.press('Enter'); };

  test('keys and keyboard, unknown words cost nothing, solving counts and shares shapes only', async ({ page }) => {
    await page.goto('/daily-word/');
    await expect(page.locator('#which')).toHaveText('Nr. 27');
    await page.keyboard.type('xqjyx');
    await page.keyboard.press('Enter');
    await expect(page.locator('#msg')).toHaveText('„XQJYX“ steht nicht in der Wortliste.');
    for (let i = 0; i < 5; i++) await page.click('[data-key="Backspace"]');
    await page.click('[data-key="Enter"]');
    await expect(page.locator('#msg')).toHaveText('Es fehlen noch Buchstaben.');
    for (const l of others[0]) await page.click(`#keys [data-key="${l}"]`);
    await page.click('[data-key="Enter"]');
    await expect(page.locator('#msg')).toHaveText('Noch 5 Versuche');
    const marks = E.mark(others[0], solution);
    for (let i = 0; i < 5; i++) await expect(page.locator('.gr').first().locator('span').nth(i)).toHaveAttribute('data-m', marks[i]);
    await page.reload();   // a started word is kept
    await expect(page.locator('.gr').first()).toHaveText(others[0]);
    await type(page, others[0]);
    await expect(page.locator('#msg')).toHaveText(`„${others[0]}“ hattest du schon.`);
    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    await type(page, solution);
    await expect(page.locator('#msg')).toHaveText('Großartig!');
    await expect(page.locator('#keys')).toBeHidden();
    await expect(page.locator('#next')).toHaveText('Neues Wort in 10 Min.');
    await page.click('#btnCopy');
    const text = await clipboardText(page);
    expect(text.split('\n')[0]).toBe('Fünf Buchstaben Nr. 27 · 2/6');
    expect(text.split('\n')[2]).toBe('■ ■ ■ ■ ■');
    expect(text).not.toContain(solution);
    await openMenuAt(page, '#sPlayed');
    await expect(page.locator('#sPlayed')).toHaveText('1');
    await expect(page.locator('#sStreak')).toHaveText('1');
  });

  test('at midnight the next word comes by itself', async ({ page }) => {
    await page.goto('/daily-word/');
    await type(page, others[0]);
    await page.clock.runFor(11 * 60000);
    await expect(page.locator('#which')).toHaveText('Nr. 28');
    await expect(page.locator('.gr').first()).toHaveText('');
  });

  test('six wrong guesses show the word', async ({ page }) => {
    await page.goto('/daily-word/');
    for (const w of others.slice(0, 6)) await type(page, w);
    await expect(page.locator('#msg')).toHaveText(`Das Wort war ${solution}.`);
    await page.keyboard.type('A');
    await expect(page.locator('.gr')).toHaveCount(6);
  });

  test('practice: give up, new word, no statistics; deleting the statistics does not reopen the day', async ({ page }) => {
    await page.goto('/daily-word/');
    await type(page, solution);
    await page.click('[data-mode="practice"]');
    await expect(page.locator('#which')).toHaveText('Freies Wort');
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnGiveUp');
    await page.click('#btnGiveUp');
    await expect(page.locator('#msg')).toContainText('Das Wort war');
    await page.click('#btnNext');
    await expect(page.locator('#keys')).toBeVisible();
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnClearStats');
    await page.click('#btnClearStats');
    await menuClosed(page);   // the app closes it itself
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('daily-word.state.v1')).stats.de);
    expect(st).toMatchObject({ played: 0, won: 0, last: 27 });
  });

  test('English has its own word, keys and game', async ({ page }) => {
    await page.goto('/daily-word/');
    await type(page, others[0]);
    await switchLang(page, 'en');
    await closeMenu(page);
    await expect(page.locator('[data-key="Ä"]')).toHaveCount(0);
    await expect(page.locator('.kr').first()).toHaveText('QWERTYUIOP');
    await type(page, E.wordOfDay('en', 27));
    await expect(page.locator('#msg')).toHaveText('First try!');
  });
});
