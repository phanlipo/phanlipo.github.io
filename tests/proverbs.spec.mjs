// Sprichwörter (proverbs/): data checks of the collection, topics, search, favourites, saying of the day,
// leafing, phone back gesture, copy, English view.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, switchLang, clipboardText } from './helpers.mjs';

const URL_ = '/proverbs/';
const PHONE = { width: 375, height: 740 };
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../proverbs/proverbs.js', import.meta.url), 'utf8'), sandbox);
const PROVERBS = sandbox.window.PROVERBS;
const IDIOMS = PROVERBS.filter(p => p.cats.includes('redewendung'));
const SAYINGS = PROVERBS.filter(p => p.cats.includes('spruch'));
const QUOTES = PROVERBS.filter(p => p.cats.includes('zitat'));
const TOPICS = ['redewendung', 'spruch', 'zitat', 'reden', 'wahrheit', 'arbeit', 'lernen', 'geduld', 'miteinander', 'liebe', 'geld', 'mut', 'vorsicht', 'essen', 'tiere', 'natur'];

test('the collection: unique, complete in both languages, known topics', () => {
  const only = QUOTES.filter(p => p.cats[0] === 'zitat');   // quotes that are neither proverb nor saying
  expect(PROVERBS.length - IDIOMS.length - SAYINGS.length - only.length).toBeGreaterThanOrEqual(180);   // the description says 180 proverbs and 80 idioms
  expect(IDIOMS.length).toBeGreaterThanOrEqual(80);
  expect(IDIOMS.filter(p => SAYINGS.includes(p))).toEqual([]);   // an entry is one or the other
  expect(new Set(PROVERBS.map(p => p.id)).size).toBe(PROVERBS.length);
  expect(new Set(PROVERBS.map(p => p.text)).size).toBe(PROVERBS.length);
  for (const p of PROVERBS) {
    expect(p.id, p.id).toMatch(/^[a-z0-9-]+$/);
    expect(p.text, p.id).toMatch(/[.!?…]$/);
    for (const k of ['text', 'de', 'en', 'lit']) {
      expect(p[k], `${p.id}.${k}`).toBeTruthy();
      expect(p[k], `${p.id}.${k}`).toBe(p[k].trim());
      expect(p[k], `${p.id}.${k}`).not.toMatch(/['"]| {2}/);   // typographic quotes only
    }
    expect(p.de.length, p.id).toBeGreaterThan(30);
    expect(Boolean(p.by), `${p.id}: a quote names who said it`).toBe(p.cats.includes('zitat'));
    if (p.by) expect(p.by.de && p.by.en && p.from, p.id).toBeTruthy();
    if (p.from) expect(p.from.de && p.from.en, p.id).toBeTruthy();
    expect(p.cats.length, p.id).toBeGreaterThan(0);
    for (const c of p.cats) expect(TOPICS, p.id).toContain(c);
  }
  for (const c of TOPICS) expect(PROVERBS.filter(p => p.cats.includes(c)).length, c).toBeGreaterThanOrEqual(5);
});

test('topics and search, also in the explanation', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(URL_);
  const rows = page.locator('#list .open');
  await expect(rows).toHaveCount(PROVERBS.length);
  await page.fill('#q', 'reden silber');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Reden ist Silber, Schweigen ist Gold.');
  await expect(rows).toContainText('im richtigen Moment zu schweigen');
  // "Vergeltung" is only in the explanation, "petard" only in the English counterpart
  await page.fill('#q', 'vergeltung');
  await expect(rows.locator('.name')).toHaveText(['Wie du mir, so ich dir.']);
  await page.fill('#q', 'petard');
  await expect(rows.locator('.name')).toHaveText(['Wer andern eine Grube gräbt, fällt selbst hinein.']);
  await page.click('#cats [data-cat="tiere"]');
  await expect(page.locator('#empty')).toContainText('Kein Eintrag passt zur Suche.');
  await page.fill('#q', '');
  await expect(rows).toHaveCount(PROVERBS.filter(p => p.cats.includes('tiere')).length);
  await page.reload();
  await expect(page.locator('#cats [data-cat="tiere"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnRandom');
  const text = await page.locator('#iText').textContent();
  expect(PROVERBS.find(p => p.text === text).cats).toContain('tiere');
});

test('idioms and modern sayings: found by search and as topics of their own', async ({ page }) => {
  await page.goto(URL_);
  const names = page.locator('#list .name');
  await page.fill('#q', 'ass im ärmel');
  await expect(names).toHaveText(['Ein Ass im Ärmel haben.']);
  await page.fill('#q', '');
  await page.click('#cats [data-cat="redewendung"]');
  await expect(names).toHaveCount(IDIOMS.length);
  await page.click('#cats [data-cat="spruch"]');
  await expect(names).toHaveCount(SAYINGS.length);
  await expect(names.filter({ hasText: 'Machen ist wie wollen, nur krasser.' })).toHaveCount(1);
});

test('quotes: a topic of their own, found by author, author shown in the list, the entry and the copy', async ({ page }) => {
  await page.goto(URL_);
  const names = page.locator('#list .name');
  await page.click('#cats [data-cat="zitat"]');
  await expect(names).toHaveCount(QUOTES.length);
  await expect(page.locator('#list .by')).toHaveCount(QUOTES.length);
  await page.fill('#q', 'shakespeare');
  await expect(names).toHaveText(['Etwas ist faul im Staate Dänemarks.', 'Sein oder Nichtsein, das ist hier die Frage.']);
  await page.click('#list .open[data-id="sein-nichtsein"]');
  await expect(page.locator('#iBy')).toHaveText('William Shakespeare, „Hamlet“');
  await page.click('#btnCopy');
  await expect.poll(() => clipboardText(page)).toContain('Frage.\n(William Shakespeare, „Hamlet“)\n\nHamlet fragt sich');
  await switchLang(page, 'en');
  await expect(page.locator('#iBy')).toHaveText('William Shakespeare, “Hamlet”');
  // a proverb has no author line
  await page.click('#cats [data-cat="all"]');
  await page.fill('#q', 'reden silber');
  await page.click('#list .open[data-id="reden-ist-silber"]');
  await expect(page.locator('#iBy')).toBeHidden();
  await expect(page.locator('#list .by')).toHaveCount(0);
});

test('phone: open the explanation, back gesture and button, reload keeps it', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(URL_);
  await expect(page.locator('#itemCard')).toBeHidden();
  await page.click('#list .open[data-id="zuerst-kommt"]');
  await expect(page.locator('#listCard')).toBeHidden();
  await expect(page.locator('#iText')).toHaveText('Wer zuerst kommt, mahlt zuerst.');
  await expect(page.locator('#iFrom')).toContainText('Sachsenspiegel');
  await expect(page.locator('#iEq')).toHaveText('First come, first served.');
  await expect(page.locator('#boxLit')).toBeHidden();
  await page.reload();
  await expect(page.locator('#iText')).toHaveText('Wer zuerst kommt, mahlt zuerst.');
  await page.goBack();
  await expect(page.locator('#itemCard')).toBeHidden();
  await expect(page.locator('#listCard')).toBeVisible();
  // neither origin nor counterpart: the headings disappear too
  await page.click('#list .open[data-id="abends-faule"]');
  await expect(page.locator('#boxFrom')).toBeHidden();
  await expect(page.locator('#boxEq')).toBeHidden();
  await page.click('#btnBack');
  await expect(page.locator('#list .open[data-id="abends-faule"]')).toBeFocused();
  await expect(page.locator('#list .open[data-id="abends-faule"]')).toBeInViewport();
});

test('back and next leaf through the selection, round and round', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(URL_);
  await page.click('#cats [data-cat="reden"]');
  const names = await page.locator('#list .name').allTextContents();
  await page.locator('#list .open').first().click();
  for (const n of [...names.slice(1), names[0]]) {
    await page.click('#btnNext');
    await expect(page.locator('#iText')).toHaveText(n);
  }
  await page.click('#btnPrev');
  await expect(page.locator('#iText')).toHaveText(names.at(-1));
  // however far you leafed, one step back returns to the list
  await page.goBack();
  await expect(page.locator('#listCard')).toBeVisible();
});

test('favourites are kept and can be filtered', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(URL_);
  await page.click('#cats [data-cat="fav"]');
  await expect(page.locator('#empty')).toContainText('Noch keine Favoriten');
  await page.click('#cats [data-cat="all"]');
  await page.click('#list [data-fav="reden-ist-silber"]');
  await expect(page.locator('#list [data-fav="reden-ist-silber"]')).toBeFocused();
  await page.click('#list .open[data-id="schwalbe"]');
  await page.click('#btnFav');
  await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnBack');
  await page.reload();
  await page.click('#cats [data-cat="fav"]');
  await expect(page.locator('#list .name')).toHaveText(['Eine Schwalbe macht noch keinen Sommer.', 'Reden ist Silber, Schweigen ist Gold.']);
  await page.click('#list [data-fav="schwalbe"]');
  await expect(page.locator('#list .name')).toHaveText(['Reden ist Silber, Schweigen ist Gold.']);
});

test('saying of the day: changes at midnight, every entry (idioms and modern sayings too) comes up once per round', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-01T08:00:00') });
  await page.goto(URL_);
  // wide screens show it right away next to the list
  const first = await page.locator('#dayText').textContent();
  await expect(page.locator('#iText')).toHaveText(first);
  const seen = new Set();
  for (let i = 0; i < PROVERBS.length; i++) {
    await page.clock.setFixedTime(new Date(2027, 2, 1 + i, 23, 59));
    seen.add(await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      return document.getElementById('dayText').textContent;
    }));
  }
  expect([...seen].sort()).toEqual(PROVERBS.map(p => p.text).sort());
});

test('copy takes proverb and explanation; English shows the literal translation', async ({ page }) => {
  await page.goto(URL_);
  await page.click('#list .open[data-id="reden-ist-silber"]');
  await page.click('#btnCopy');
  const p = PROVERBS.find(x => x.id === 'reden-ist-silber');
  await expect.poll(() => clipboardText(page)).toBe(`${p.text}\n\n${p.de}`);
  await switchLang(page, 'en');
  await expect(page.locator('#iText')).toHaveText(p.text);
  await expect(page.locator('#iLit')).toHaveText('Talking is silver, silence is gold.');
  await expect(page.locator('#iMeaning')).toHaveText(p.en);
  await expect(page.locator('#list .open[data-id="reden-ist-silber"] .meta')).toHaveText(p.en);
});
