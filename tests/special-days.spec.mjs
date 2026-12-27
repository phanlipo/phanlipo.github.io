// Tag des … (special-days/): data checks, rules for changing dates, day view, calendar, topics, search, midnight.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, switchLang, clipboardText } from './helpers.mjs';

const S = (() => {
  const c = {};
  for (const f of ['assets/shared/holidays.js', 'special-days/days.js', 'special-days/engine.js']) {
    vm.runInNewContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { self: c, window: c, Date, Map });
  }
  return c.SpecialDays;
})();
const dateOf = (name, year) => S.dateOf(S.ENTRIES.find(e => e.de === name).when, year);
const names = list => list.map(e => e.de);

test('the collection: every day has an entry, texts complete in both languages', () => {
  for (const [year, n] of [[2027, 365], [2028, 366]]) {
    const days = [...S.of(year)];
    expect(days.length).toBe(n);
    // A fixed entry each day, so no other year can have a gap
    expect(days.filter(([, list]) => !list.some(e => /^\d\d-/.test(e.when))).map(([key]) => key)).toEqual([]);
  }
  for (const key of ['de', 'en']) for (const [day, list] of S.of(2028)) expect(new Set(list.map(e => e[key])).size, day).toBe(list.length);
  for (const e of S.ENTRIES) {
    expect(S.TOPICS, e.de).toContain(e.topic);
    expect(['int', 'un', 'eu', 'de', 'us', 'uk'], e.de).toContain(e.origin);
    expect(e.de && e.en, e.when).toBeTruthy();
    expect(!e.noteDe, e.de).toBe(!e.noteEn);
    for (const s of [e.de, e.en, e.noteDe, e.noteEn]) { expect(s).toBe(s.trim()); expect(s).not.toMatch(/['"]| {2}/); }
  }
});

test('changing dates are worked out for every year', () => {
  // Checked against printed calendars
  expect([2025, 2026, 2027].map(y => dateOf('Internationaler Tag des Bieres', y))).toEqual(['2025-08-01', '2026-08-07', '2027-08-06']);
  expect([2025, 2026, 2027].map(y => dateOf('Muttertag', y))).toEqual(['2025-05-11', '2026-05-10', '2027-05-09']);
  expect([2025, 2026, 2027].map(y => dateOf('Vatertag (Christi Himmelfahrt)', y))).toEqual(['2025-05-29', '2026-05-14', '2027-05-06']);
  expect([2025, 2026, 2027].map(y => dateOf('Deutscher Mühlentag', y))).toEqual(['2025-06-09', '2026-05-25', '2027-05-17']);
  expect([2025, 2026, 2027].map(y => dateOf('Volkstrauertag', y))).toEqual(['2025-11-16', '2026-11-15', '2027-11-14']);
  expect([2022, 2023, 2026].map(y => dateOf('Totensonntag', y))).toEqual(['2022-11-20', '2023-11-26', '2026-11-22']);
  expect([2026, 2027].map(y => dateOf('Tag des Deutschen Butterbrotes', y))).toEqual(['2026-09-25', '2027-09-24']);
  expect([2026, 2027, 2028].map(y => dateOf('Weltspartag', y))).toEqual(['2026-10-30', '2027-10-29', '2028-10-30']);
  expect([2027, 2028].map(y => dateOf('Welttag des Klaviers', y))).toEqual(['2027-03-29', '2028-03-28']);
  expect([2027, 2028].map(y => dateOf('Tag der Seltenen Erkrankungen', y))).toEqual(['2027-02-28', '2028-02-29']);
  expect([2027, 2028].map(y => dateOf('Schalttag', y))).toEqual([null, '2028-02-29']);
  // Remembrance leads the day
  expect(names(S.of(2027).get('2027-11-09'))[0]).toBe('Gedenken an die Novemberpogrome 1938');
});

test.describe('on 10 January 2027', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2027, 0, 10, 12));
    await page.goto('/special-days/');
  });
  const entries = page => page.locator('#entries b');

  test('shows today, leafs through the days and copies one', async ({ page }) => {
    await expect(page.locator('#when')).toHaveText('Heute');
    await expect(page.locator('#dayH')).toHaveText('Sonntag, 10. Januar 2027');
    await expect(entries(page)).toHaveText(['Tag der Blockflöte']);
    await expect(page.locator('#btnToday')).toBeDisabled();
    await page.click('#btnNext');
    await expect(page.locator('#when')).toHaveText('Morgen');
    await expect(entries(page)).toHaveText(['Tag des deutschen Apfels']);
    await page.click('#btnCopy');
    await expect(page.locator('#toast')).toHaveText('Tag kopiert');
    expect(await clipboardText(page)).toBe('Montag, 11. Januar 2027\n• Tag des deutschen Apfels');
    await page.click('#btnToday');
    await expect(page.locator('#when')).toHaveText('Heute');
    for (let i = 0; i < 10; i++) await page.click('#btnPrev');
    await expect(page.locator('#dayH')).toHaveText('Donnerstag, 31. Dezember 2026');
    await expect(page.locator('#calH')).toHaveText('Dezember 2026');
  });

  test('the date field jumps to any day; empty or out of range changes nothing', async ({ page }) => {
    const date = page.locator('#date');
    await expect(date).toHaveValue('2027-01-10');
    await date.fill('2028-02-29');
    await expect(page.locator('#dayH')).toHaveText('Dienstag, 29. Februar 2028');
    await expect(page.locator('#calH')).toHaveText('Februar 2028');
    for (const wrong of ['', '1999-12-31', '2101-01-01']) {
      await date.fill(wrong);
      await expect(page.locator('#dayH')).toHaveText('Dienstag, 29. Februar 2028');
      await date.blur();
      await expect(date).toHaveValue('2028-02-29');
    }
    await page.click('#btnNext');
    await expect(date).toHaveValue('2028-03-01');
  });

  test('month and whole year; tapping a day opens it', async ({ page }) => {
    const rows = page.locator('#list .open');
    await expect(rows).toHaveCount(31);
    await expect(page.locator('#list li.today')).toContainText('Tag der Blockflöte');
    await page.click('#btnBack');
    await expect(page.locator('#calH')).toHaveText('Dezember 2026');
    await page.click('#btnFwd');
    await page.click('#btnFwd');
    await expect(rows).toHaveCount(28);
    await page.locator('[data-day="2027-02-02"]').click();
    await expect(entries(page)).toHaveText(['Welttag der Feuchtgebiete', 'Murmeltiertag']);
    await expect(page.locator('#dayH')).toBeFocused();
    await expect(page.locator('#dayH')).toBeInViewport();
    await page.click('#view [data-view="year"]');
    await expect(rows).toHaveCount(365);
    await page.click('#btnFwd');
    await expect(page.locator('#calH')).toHaveText('2028');
    await expect(rows).toHaveCount(366);
    await page.reload();
    await expect(page.locator('#calH')).toHaveText('2027');
    await expect(rows).toHaveCount(365);
  });

  test('search covers the whole year, topics narrow it down', async ({ page }) => {
    const rows = page.locator('#list .open');
    await page.fill('#q', 'apfel');
    await expect(page.locator('#calH')).toHaveText('2027');
    await expect(rows).toHaveCount(5);   // German apple, turnover, dumpling, UK, red apple
    await page.locator('[data-day="2027-10-21"]').click();
    await expect(entries(page)).toHaveText(['Tag des Apfels (Großbritannien)', 'Zurück-in-die-Zukunft-Tag']);
    await page.fill('#q', 'gibt es nicht');
    await expect(page.locator('#empty')).toBeVisible();
    await page.click('#view [data-view="month"]');
    await expect(page.locator('#q')).toHaveValue('');
    await expect(page.locator('#calH')).toHaveText('Oktober 2027');
    await page.click('#topics [data-topic="food"]');
    const food = [...S.of(2027)].filter(([key, list]) => key.startsWith('2027-10') && list.some(e => e.topic === 'food'));
    await expect(rows).toHaveCount(food.length);
    await page.reload();
    await expect(page.locator('#topics [data-topic="food"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('English texts, and the new day after midnight', async ({ page }) => {
    await switchLang(page, 'en');
    await expect(page.locator('#dayH')).toHaveText(/10 January 2027|January 10, 2027/);
    await expect(entries(page)).toHaveText(['Day of the Recorder']);
    await page.clock.setFixedTime(new Date(2027, 0, 11, 0, 1));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(entries(page)).toHaveText(['German Apple Day']);
    await expect(page.locator('#when')).toHaveText('Today');
  });
});
