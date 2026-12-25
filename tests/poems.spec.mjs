// Gedichte (poems/): list and filters, favourites, reading aloud line by line (speech synthesis mocked),
// phone back gesture, data checks of the poem collection.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenu, openMenuAt, closeMenu, switchLang, clipboardText, onDialog, mockSpeech, spoken } from './helpers.mjs';

const URL_ = '/poems/';

// The collection as the page sees it
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../poems/poems.js', import.meta.url), 'utf8'), sandbox);
const POEMS = sandbox.window.POEMS;
const CATS = ['kinder', 'weihnachten', 'winter', 'fruehling', 'ostern', 'sommer', 'herbst', 'abend', 'natur', 'tiere', 'lustig', 'ballade'];

test('the collection: unique ids, known categories, public domain authors, no empty lines at the ends', () => {
  expect(POEMS.length).toBeGreaterThanOrEqual(30);
  expect(new Set(POEMS.map(p => p.id)).size).toBe(POEMS.length);
  for (const p of POEMS) {
    expect(p.id, p.id).toMatch(/^[a-z0-9-]+$/);
    expect(['de', 'en', 'ru'], p.id).toContain(p.lang);
    if (p.lang === 'ru') {
      expect(p.tr.de && p.tr.en && p.authorEn && p.authorOrig, p.id).toBeTruthy();
      expect(p.title + p.authorOrig + p.text, p.id).not.toMatch(/[a-z]/i);   // no Latin look-alikes
    }
    // Russian poems are found by the filter "Russisch" even without an occasion
    if (p.lang !== 'ru') expect(p.cats.length, p.id).toBeGreaterThan(0);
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
  await page.fill('#q', 'strasse markt');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Weihnachten');
  // apostrophes neither: "grauset's" (Erlkönig) – the search is the one of the picker
  await page.click('#cats [data-cat="all"]');
  for (const q of ['grausets', 'grauset’s', "grauset's"]) {
    await page.fill('#q', q);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Erlkönig');
  }
  await page.click('#cats [data-cat="weihnachten"]');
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

test('the list shows the length of every poem in lines', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  // Advent, Advent: five verses, one stanza
  await expect(page.locator('#list .open[data-id="advent-advent"] .meta')).toHaveText('Volksgut · 5 Zeilen');
  for (const p of POEMS) {
    const verses = p.text.split('\n').filter(l => l.trim() !== '').length;
    await expect(page.locator(`#list .open[data-id="${p.id}"] .len`), p.id).toHaveText(` · ${verses.toLocaleString('de-DE')} Zeile${verses === 1 ? '' : 'n'}`);
  }
  await switchLang(page, 'en');
  await expect(page.locator('#list .open[data-id="advent-advent"] .meta')).toHaveText('Traditional · 5 lines');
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
  // Focus back on the row of the poem, never on the search field (it would open the keyboard on a phone)
  await expect(page.locator('#list .open[data-id="er-ists"]')).toBeFocused();
  await page.click('#list .open[data-id="ameisen"]');
  await page.click('#btnBack');
  await expect(page.locator('#listCard')).toBeVisible();
  await expect(page.locator('#list .open[data-id="ameisen"]')).toBeFocused();
  await expect(page.locator('#q')).not.toBeFocused();
  await expect(page).toHaveURL(/\/poems\/$/);
});

test('phone: the author’s name lists all of their poems', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await page.click('#cats [data-cat="weihnachten"]');
  await page.click('#list .open[data-id="morgen-kommt-der-weihnachtsmann"]');
  const link = page.locator('#pAuthor #btnAuthor');
  await expect(link).toHaveText('Hoffmann von Fallersleben');
  await expect(link).toHaveAccessibleName('Alle Gedichte von Hoffmann von Fallersleben');
  await expect(page.locator('#pAuthor')).toHaveText('Hoffmann von Fallersleben (1798–1874)');
  await link.click();
  await expect(page.locator('#listCard')).toBeVisible();
  await expect(page.locator('#poemCard')).toBeHidden();
  await expect(page.locator('#q')).toHaveValue('Hoffmann von Fallersleben');
  await expect(page.locator('#cats [data-cat="all"]')).toHaveAttribute('aria-pressed', 'true');
  // all six of them, beyond the Christmas category – and not Heinrich Hoffmann’s Struwwelpeter
  const ids = POEMS.filter(p => p.author === 'Hoffmann von Fallersleben').map(p => p.id);
  expect(ids.length).toBe(6);
  await expect(page.locator('#list .open')).toHaveCount(ids.length);
  expect(await page.locator('#list .open').evaluateAll(b => b.map(x => x.dataset.id))).toEqual(ids);
  await expect(page.locator('#list .open[data-id="morgen-kommt-der-weihnachtsmann"]')).toBeFocused();
  await expect(page).toHaveURL(/\/poems\/$/);
  // the back gesture does not lead into the poem again
  await expect.poll(() => page.evaluate(() => history.state && history.state.poem)).toBeFalsy();
  // traditional rhymes have no name to tap
  await page.fill('#q', '');
  await page.click('#list .open[data-id="advent-advent"]');
  await expect(page.locator('#pAuthor')).toHaveText('Volksgut');
  await expect(page.locator('#btnAuthor')).toHaveCount(0);
});

test('wide screen: the author’s name filters the list next to the poem', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(URL_);
  await page.click('#list .open[data-id="buergschaft"]');
  await page.click('#btnAuthor');
  await expect(page.locator('#poemCard')).toBeVisible();
  await expect(page.locator('#pTitle')).toHaveText('Die Bürgschaft');
  await expect(page.locator('#list .open')).toHaveCount(POEMS.filter(p => p.author === 'Friedrich Schiller').length);
  await expect(page.locator('#list .current .open')).toHaveAttribute('data-id', 'buergschaft');
});

test('phone: a verse that wraps continues indented, a new verse starts at the margin', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  await page.click('#list .open[data-id="knecht-ruprecht"]');
  const lefts = await page.locator('#pText .line').evaluateAll(lines => lines.map(l => {
    const r = document.createRange(); r.selectNodeContents(l);
    const rects = [...r.getClientRects()];
    return rects.map(x => Math.round(x.left));
  }));
  const wrapped = lefts.filter(l => l.length > 1);
  expect(wrapped.length).toBeGreaterThan(0);
  const start = lefts[0][0];
  // (± 1 px for rounding in other browsers)
  for (const l of lefts) expect(Math.abs(l[0] - start)).toBeLessThanOrEqual(1);
  // 1.5em at 18 px = 27 px (at most 28 px with large text, so it does not cost too much width)
  for (const l of wrapped) for (const x of l.slice(1)) expect(Math.abs(x - start - 27)).toBeLessThanOrEqual(1);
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
  expect(s).toEqual({ text: 'Die Ameisen', lang: 'de-DE', rate: 1, voice: 'Anna' });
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

test('English poems use the English voice; speed and voice come from the shared speech settings', async ({ page }) => {
  await mockSpeech(page);
  // the choice from before the shared setting is taken over once (voices only: the shared speed starts at 100 %)
  await page.addInitScript(() => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('poems.settings.v1', JSON.stringify({ rate: 85, voiceDe: 'anna' })); } });
  await page.goto(URL_);
  await openMenuAt(page, '#speechSet select[data-lang="de"]');
  const voiceDe = page.locator('#speechSet select[data-lang="de"]'), voiceEn = page.locator('#speechSet select[data-lang="en"]');
  await expect(voiceDe).toHaveValue('anna');
  await expect(page.locator('#speechSet output')).toHaveText('100 %');
  await page.locator('#speechSet input[type=range]').fill('0.7');
  await expect(page.locator('#speechSet output')).toHaveText('70 %');
  // automatic, then the device voices, then the AI voices of the language (shared list, assets/shared/speech.js)
  await expect(voiceEn.locator('option').nth(1)).toHaveText('Daniel (en-GB)');
  await expect(voiceEn.locator('option').first()).toHaveText('Automatisch (beste Stimme)');
  await expect(voiceEn.locator('optgroup')).toHaveCount(3);
  await expect(voiceEn.locator('option[value="piper:en/en_GB/alba/medium/en_GB-alba-medium"]')).toHaveText('Alba (GB) · mittel · 63 MB');
  await expect(voiceDe.locator('option[value="kokoro:de:kerstin"]')).toHaveCount(1);
  await expect(voiceEn.locator('option[value^="kokoro:"]')).toHaveCount(0);   // English Kokoro needs its own worker
  await voiceEn.selectOption('daniel');
  await closeMenu(page);
  await page.click('#list .open[data-id="who-has-seen-the-wind"]');
  await page.click('#btnRead');
  await page.evaluate(() => window.__endLine());
  await expect.poll(() => page.evaluate(() => window.__spoken.slice(0, 2))).toEqual([
    { text: 'Who Has Seen the Wind?', lang: 'en-GB', rate: 0.7, voice: 'Daniel' },
    { text: 'by Christina Rossetti', lang: 'en-GB', rate: 0.7, voice: 'Daniel' },
  ]);
  // one setting for every app that reads aloud
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tools.speech.v1')))).toEqual({ de: 'anna', en: 'daniel', rate: 0.7 });
});

test('Russian poems: filter, translated title, search in both scripts, Russian device voice', async ({ page }) => {
  await mockSpeech(page);
  await page.addInitScript(() => { const v = speechSynthesis.getVoices(); v.push({ name: 'Milena', lang: 'ru-RU', voiceURI: 'milena', localService: true, default: false }); });
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto(URL_);
  const rows = page.locator('#list .open');
  await page.click('#cats [data-cat="russisch"]');
  await expect(rows).toHaveCount(POEMS.filter(p => p.lang === 'ru').length);
  await expect(page.locator('#list .open[data-id="parus"]')).toContainText('Das Segel · Michail Lermontow');
  await expect(page.locator('#list .open[data-id="parus"] .lang')).toHaveText('RU');
  for (const q of ['das segel', 'lermontov sail', 'парус одинокий']) {
    await page.fill('#q', q);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveAttribute('data-id', 'parus');
  }
  await rows.first().click();
  await expect(page.locator('#pTr')).toHaveText('Das Segel');
  await expect(page.locator('#pText')).toHaveAttribute('lang', 'ru');
  await page.click('#btnRead');
  await page.evaluate(() => window.__endLine());
  await expect.poll(() => page.evaluate(() => window.__spoken.map(s => [s.text, s.lang, s.voice]))).toEqual([['Парус', 'ru-RU', 'Milena'], ['Михаил Лермонтов', 'ru-RU', 'Milena']]);
  // English: names in English spelling
  await page.click('#btnRead');
  await switchLang(page, 'en');
  await expect(page.locator('#pTr')).toHaveText('The Sail');
  await expect(page.locator('#btnAuthor')).toHaveText('Mikhail Lermontov');
});

test('a Russian poem without a Russian voice: the button is off and says why, German poems still work', async ({ page }) => {
  await mockSpeech(page);
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(URL_);
  await page.click('#list .open[data-id="parus"]');
  await expect(page.locator('#btnRead')).toBeDisabled();
  await expect(page.locator('#speechStatus')).toContainText('fehlt eine russische Stimme');
  await page.click('#list .open[data-id="ameisen"]');
  await expect(page.locator('#btnRead')).toBeEnabled();
  await expect(page.locator('#speechStatus')).toHaveText('');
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
  await openMenuAt(page, '#sizes [data-size="xl"]');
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

// AI voice (engine and model cache shared with Text zu Sprache and Schatzsuche) with the tiny stand-in model
// tests/fixtures/tiny-piper.onnx: every line becomes one audio buffer; a voice downloaded here is ready elsewhere
test.describe('AI voice', () => {
  test.use({ allowedProblems: /huggingface\.co|Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch/ });
  const TINY = readFileSync(new URL('fixtures/tiny-piper.onnx', import.meta.url));
  const CONFIG = JSON.stringify({ audio: { sample_rate: 16000 }, espeak: { voice: 'de' }, inference: { noise_scale: 0.667, length_scale: 1, noise_w: 0.8 }, num_speakers: 1 });
  const KERSTIN = 'piper:de/de_DE/kerstin/low/de_DE-kerstin-low';

  test('asks once, reads every line with the AI voice, the download is shared with Schatzsuche', async ({ page, context }) => {
    test.setTimeout(120000);
    const models = [];
    await context.route(/huggingface\.co/, r => {
      const u = r.request().url();
      models.push(u.split('/').pop());
      if (u.endsWith('.onnx.json')) return r.fulfill({ contentType: 'application/json', body: CONFIG });
      if (u.endsWith('.onnx')) return r.fulfill({ contentType: 'application/octet-stream', body: TINY });
      return r.abort();
    });
    await page.addInitScript(() => {
      window.__audio = 0;
      const copy = AudioBuffer.prototype.copyToChannel;
      AudioBuffer.prototype.copyToChannel = function (...a) { window.__audio++; return copy.apply(this, a); };
      window.__device = 0;
      if (window.speechSynthesis) { const speak = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { window.__device++; return speak(u); }; }
    });
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto(URL_);
    await openMenuAt(page, '#speechSet select[data-lang="de"]');
    await page.selectOption('#speechSet select[data-lang="de"]', KERSTIN);
    await closeMenu(page);
    await page.click('#list .open[data-id="ameisen"]');
    // Declined: nothing is downloaded
    let declined = false;
    await onDialog(page, d => { declined = true; d.dismiss(); }, { once: true });
    await page.click('#btnRead');
    await expect.poll(() => declined).toBe(true);
    await expect(page.locator('#btnRead')).toHaveText('Vorlesen');
    expect(models).toEqual([]);
    let asked = '';
    await onDialog(page, d => { asked = d.message(); d.accept(); }, { once: true });
    await page.click('#btnRead');
    await expect.poll(() => asked).toContain('Die KI-Stimme Kerstin einmalig laden (etwa 63 MB)');
    const lines = POEMS.find(p => p.id === 'ameisen').text.split('\n').length;
    await expect.poll(() => page.evaluate(() => window.__audio), { timeout: 60000 }).toBe(lines + 2);   // title, author, lines
    await expect(page.locator('#speechStatus')).toHaveText('Fertig vorgelesen.', { timeout: 30000 });
    await expect(page.locator('#btnRead')).toHaveText('Vorlesen');
    expect(models).toContain('de_DE-kerstin-low.onnx');
    expect(await page.evaluate(() => window.__device)).toBe(0);
    expect(await page.evaluate(() => Tools.diag.text())).toContain('voiceDe: piper');

    // Schatzsuche has the same voice (shared setting) and finds it in the shared cache: no second question, no second download
    models.length = 0;
    // only the speech setting (tools.speech.v1) and the model cache are shared – not the settings of Gedichte
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'tools.speech.v1') localStorage.removeItem(k); });
    await page.goto('/treasure-hunt/');
    await openMenuAt(page, '.speech-set select[data-lang="de"]');
    await expect(page.locator('.speech-set select[data-lang="de"]')).toHaveValue(KERSTIN);
    let again = false;
    await onDialog(page, d => { again = true; d.dismiss(); });
    await page.click('.speech-set button[data-test="de"]');
    await expect.poll(() => page.evaluate(() => window.__audio), { timeout: 60000 }).toBeGreaterThan(0);
    expect(again).toBe(false);
    expect(models).not.toContain('de_DE-kerstin-low.onnx');
  });

  test('an agent cannot start the download', async ({ page }) => {
    await page.goto(URL_);
    await page.evaluate(v => localStorage.setItem('poems.settings.v1', JSON.stringify({ voiceDe: v })), KERSTIN);
    await page.reload();
    await page.click('#list .open[data-id="ameisen"]');
    const r = await page.evaluate(async () => {
      const tool = Tools.mcp.tools().find(x => x.name === 'poems_read_aloud');
      try { await tool.execute({ action: 'start', id: 'ameisen' }); return 'started'; } catch (e) { return e.message; }
    });
    expect(r).toMatch(/not downloaded/);
    await expect(page.locator('#btnRead')).toHaveText('Vorlesen');
  });
});
