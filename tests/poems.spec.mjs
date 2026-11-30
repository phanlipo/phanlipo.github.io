// Gedichte (poems/): list and filters, favourites, reading aloud line by line (speech synthesis mocked),
// phone back gesture, data checks of the poem collection.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenu, closeMenu, switchLang, clipboardText } from './helpers.mjs';

const URL_ = '/poems/';

// The collection as the page sees it
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../poems/poems.js', import.meta.url), 'utf8'), sandbox);
const POEMS = sandbox.window.POEMS;
const CATS = ['kinder', 'weihnachten', 'winter', 'fruehling', 'ostern', 'sommer', 'herbst', 'abend', 'natur', 'tiere', 'lustig', 'ballade'];

// Speech synthesis that records what is spoken; the test ends each line itself with __endLine()
async function mockSpeech(page) {
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__utter = null;
    const voices = [
      { name: 'Anna', lang: 'de-DE', voiceURI: 'anna', localService: true, default: true },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true, default: false },
    ];
    const synth = {
      paused: false,
      getVoices: () => voices,
      addEventListener: () => {},
      speak: u => { window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice && u.voice.name }); window.__utter = u; },
      cancel: () => { window.__cancelled = (window.__cancelled || 0) + 1; },
      resume: () => {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = ''; } };
    window.__endLine = () => { const u = window.__utter; window.__utter = null; u.onend(); };
  });
}
const spoken = page => page.evaluate(() => window.__spoken.map(s => s.text));

test('the collection: unique ids, known categories, public domain authors, no empty lines at the ends', () => {
  expect(POEMS.length).toBeGreaterThanOrEqual(30);
  expect(new Set(POEMS.map(p => p.id)).size).toBe(POEMS.length);
  for (const p of POEMS) {
    expect(p.id, p.id).toMatch(/^[a-z0-9-]+$/);
    expect(['de', 'en'], p.id).toContain(p.lang);
    expect(p.cats.length, p.id).toBeGreaterThan(0);
    for (const c of p.cats) expect(CATS, `${p.id}: ${c}`).toContain(c);
    expect(p.text, p.id).toBe(p.text.trim());
    expect(p.text, p.id).not.toMatch(/\n\s*\n\s*\n|[ \t]\n/);
    // Public domain: the author died more than 70 years before the end of this year (or traditional)
    if (p.author) {
      const died = +p.life.split('–')[1];
      expect(died, p.id).toBeLessThan(new Date().getFullYear() - 70);
    } else expect(p.life, p.id).toBe('');
  }
  for (const c of CATS) expect(POEMS.some(p => p.cats.includes(c)), c).toBe(true);
});

test('categories, search and random', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  const rows = page.locator('#list .open');
  await expect(rows).toHaveCount(POEMS.length);
  await page.click('#cats [data-cat="weihnachten"]');
  await expect(rows).toHaveCount(POEMS.filter(p => p.cats.includes('weihnachten')).length);
  await expect(page.locator('#list')).toContainText('Knecht Ruprecht');
  await expect(page.locator('#list')).not.toContainText('Erlkönig');
  // search inside the category, without accents and ß
  await page.fill('#q', 'tannenspitzen');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Theodor Storm');
  await page.fill('#q', 'strasse');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Weihnachten');
  await page.fill('#q', 'xyz');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#empty')).toContainText('Kein Gedicht passt zur Suche.');
  // the category is kept
  await page.reload();
  await expect(page.locator('#cats [data-cat="weihnachten"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnRandom');
  await expect(page.locator('#poem')).toBeVisible();
  const title = await page.locator('#pTitle').textContent();
  expect(POEMS.filter(p => p.cats.includes('weihnachten')).map(p => p.title)).toContain(title);
});

test('favourites: star in the list and on the poem, filter, kept after a reload', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await page.click('#cats [data-cat="fav"]');
  await expect(page.locator('#empty')).toContainText('Noch keine Favoriten');
  await page.click('#cats [data-cat="all"]');
  await page.click('#list [data-fav="erlkoenig"]');
  await expect(page.locator('#list [data-fav="erlkoenig"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#list .open[data-id="mondnacht"]');
  await expect(page.locator('#pTitle')).toHaveText('Mondnacht');
  await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#btnFav');
  await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poems.favorites.v1')))).toEqual(['erlkoenig', 'mondnacht']);
  await page.reload();
  await page.click('#cats [data-cat="fav"]');
  await expect(page.locator('#list .open .name')).toHaveText(['Mondnacht', 'Erlkönig']);
  // removing it in the favourites view drops it from the list
  await page.click('#list [data-fav="erlkoenig"]');
  await expect(page.locator('#list .open .name')).toHaveText(['Mondnacht']);
});

test('phone: a poem replaces the list, back returns to it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await expect(page.locator('#poemCard')).toBeHidden();
  await page.click('#list .open[data-id="er-ists"]');
  await expect(page.locator('#listCard')).toBeHidden();
  await expect(page.locator('#pTitle')).toHaveText('Er ist’s');
  await expect(page.locator('#pAuthor')).toHaveText('Eduard Mörike (1804–1875)');
  await expect(page.locator('#pText .line')).toHaveCount(9);
  await page.goBack();
  await expect(page.locator('#listCard')).toBeVisible();
  await expect(page.locator('#poemCard')).toBeHidden();
  await page.click('#list .open[data-id="ameisen"]');
  await page.click('#btnBack');
  await expect(page.locator('#listCard')).toBeVisible();
  await expect(page).toHaveURL(/\/poems\/$/);
});

test('wide screen: list and poem side by side, the last poem comes back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(URL_);
  await expect(page.locator('#noPoem')).toBeVisible();
  await expect(page.locator('#btnBack')).toBeHidden();
  await page.click('#list .open[data-id="panther"]');
  await expect(page.locator('#listCard')).toBeVisible();
  await expect(page.locator('#list .open[data-id="panther"]')).toHaveAttribute('aria-current', 'true');
  await page.reload();
  await expect(page.locator('#pTitle')).toHaveText('Der Panther');
});

test('reads title, author and every line with a highlight; stop ends it', async ({ page }) => {
  await mockSpeech(page);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await page.click('#list .open[data-id="ameisen"]');
  const read = page.locator('#btnRead');
  await expect(read).toHaveText('Vorlesen');
  await read.click();
  await expect(read).toHaveText('Stopp');
  await expect(page.locator('#pTitle')).toHaveClass(/cur/);
  let s = await page.evaluate(() => window.__spoken[0]);
  expect(s).toEqual({ text: 'Die Ameisen', lang: 'de-DE', rate: 0.85, voice: 'Anna' });
  await page.evaluate(() => window.__endLine());
  await expect.poll(() => spoken(page)).toEqual(['Die Ameisen', 'von Joachim Ringelnatz']);
  await expect(page.locator('#pAuthor')).toHaveClass(/cur/);
  const lines = POEMS.find(p => p.id === 'ameisen').text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    await page.evaluate(() => window.__endLine());
    await expect.poll(() => spoken(page).then(a => a.length)).toBe(3 + i);
    await expect(page.locator('#pText .line').nth(i)).toHaveClass(/cur/);
    await expect(page.locator('#speechStatus')).toHaveText(`Liest vor … Zeile ${i + 3} von ${lines.length + 2}`);
  }
  expect((await spoken(page)).slice(2)).toEqual(lines);
  await page.evaluate(() => window.__endLine());
  await expect(page.locator('#speechStatus')).toHaveText('Fertig vorgelesen.');
  await expect(read).toHaveText('Vorlesen');
  await expect(page.locator('#poem .cur')).toHaveCount(0);
  // stop in the middle
  await read.click();
  await read.click();
  await expect(read).toHaveText('Vorlesen');
  expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(0);
  await expect(page.locator('#poem .cur')).toHaveCount(0);
});

test('English poems use the English voice; speed and voice come from the settings', async ({ page }) => {
  await mockSpeech(page);
  await page.goto(URL_);
  await openMenu(page);
  await page.locator('#rate').fill('70');
  await expect(page.locator('#rateOut')).toHaveText('70 %');
  await expect(page.locator('#voiceEn option')).toHaveText(['Automatisch', 'Daniel (en-GB)']);
  await page.selectOption('#voiceEn', 'daniel');
  await closeMenu(page);
  await page.click('#list .open[data-id="who-has-seen-the-wind"]');
  await page.click('#btnRead');
  await page.evaluate(() => window.__endLine());
  await expect.poll(() => page.evaluate(() => window.__spoken.slice(0, 2))).toEqual([
    { text: 'Who Has Seen the Wind?', lang: 'en-GB', rate: 0.7, voice: 'Daniel' },
    { text: 'by Christina Rossetti', lang: 'en-GB', rate: 0.7, voice: 'Daniel' },
  ]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poems.settings.v1')))).toMatchObject({ rate: 70, voiceEn: 'daniel' });
});

test('without speech synthesis the button is off and says why', async ({ page }) => {
  await page.addInitScript(() => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; });
  await page.goto(URL_);
  await page.click('#list .open[data-id="ameisen"]');
  await expect(page.locator('#btnRead')).toBeDisabled();
  await expect(page.locator('#speechStatus')).toHaveText('Dieser Browser kann nicht vorlesen.');
});

test('text size from the menu, copy the poem', async ({ page }) => {
  await page.goto(URL_);
  await page.click('#list .open[data-id="lattenzaun"]');
  await openMenu(page);
  await page.click('#sizes [data-size="xl"]');
  await closeMenu(page);
  await expect(page.locator('#pText')).toHaveClass(/size-xl/);
  await page.click('#btnCopy');
  const text = await clipboardText(page);
  expect(text.startsWith('Der Lattenzaun\nChristian Morgenstern\n\nEs war einmal ein Lattenzaun,')).toBe(true);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('categories, labels and the byline follow the language', async ({ page }) => {
    await mockSpeech(page);
    await page.goto(URL_);
    await expect(page.locator('#cats [data-cat="weihnachten"]')).toHaveText('Christmas');
    await page.click('#list .open[data-id="advent-advent"]');
    await expect(page.locator('#pAuthor')).toHaveText('Traditional');
    await expect(page.locator('#pCats li')).toHaveText(['Christmas', 'For kids']);
    await expect(page.locator('#btnRead')).toHaveText('Read aloud');
    await page.click('#btnRead');
    // German poem: German words for the spoken byline, no byline for traditional rhymes
    await page.evaluate(() => window.__endLine());
    await expect.poll(() => spoken(page)).toEqual(['Advent, Advent', 'Advent, Advent,']);
    await switchLang(page, 'de');
    await expect(page.locator('#btnRead')).toHaveText('Stopp');
    await expect(page.locator('#pAuthor')).toHaveText('Volksgut');
  });
});

test('phone: opening and closing the menu while reading keeps the poem and the voice', async ({ page }) => {
  await mockSpeech(page);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await page.click('#list .open[data-id="ameisen"]');
  await page.click('#btnRead');
  await openMenu(page);
  await closeMenu(page);
  await expect(page.locator('#poemCard')).toBeVisible();
  await expect(page.locator('#btnRead')).toHaveText('Stopp');
});
