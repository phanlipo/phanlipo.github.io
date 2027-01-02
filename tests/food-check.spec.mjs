// Lebensmittel-Check: matching without DOM (word lists, exclusions, traces, Open Food Facts fields, barcodes worked out
// by hand), first start with the profile only, lookup only after consent and with nothing but the barcode in the
// request, the four statuses, errors of the service (not found, 429, 500, offline, broken answer), typed ingredients,
// history with offline copy, camera with a drawn EAN-13, profile editing, product texts never as HTML, English.
// Open Food Facts is a stand-in (Playwright routes); the answers have the shape of the real API v2 (checked against
// it in December 2026: product → 200 { code, product, status: 1 }, unknown code → 404 { status: 0 }).
import { test, expect, axe, openMenuAt, closeMenu, onDialog, switchLang, expectNoHorizontalScroll } from './helpers.mjs';
import bwipjs from 'bwip-js';

const URL_ = '/food-check/';
const API = 'https://world.openfoodfacts.org/api/v2/product/';
test.use({ allowedProblems: /world\.openfoodfacts\.org/ });

// Real answer for Nutella (fields as the app asks for them, shortened tag lists): milk only as a trace in the
// allergen data although skimmed milk powder is an ingredient – the ingredient list has to catch it.
const NUTELLA = {
  code: '3017624010701', status: 1, status_verbose: 'product found',
  product: {
    allergens_tags: ['en:nuts'], brands: 'Ferrero', code: '3017624010701',
    ingredients_analysis_tags: ['en:palm-oil-content-unknown', 'en:vegan-status-unknown', 'en:vegetarian-status-unknown'],
    ingredients_tags: ['de:sugar', 'de:palm oil', 'de:hazelnuts', 'de:skimmed milk powder', 'de:fat reduced cocoa', 'de:emulsifier', 'en:vanillin'],
    ingredients_text: 'sugar, palm oil, hazelnuts, skimmed milk powder, fat reduced cocoa, emulsifier, vanillin',
    ingredients_text_de: 'sugar, palm oil, hazelnuts, skimmed milk powder, fat reduced cocoa, emulsifier, vanillin',
    ingredients_text_en: 'sugar, palm oil, hazelnuts (13%), skimmed milk powder (8.7%), fat reduced cocoa (7.4%), emulsifier: lecithins (soya), vanillin',
    labels_tags: ['en:no-gluten'], last_modified_t: 1790963552, product_name: 'Nutella', product_name_de: 'Nutella', product_name_en: 'Nutella',
    states_tags: ['en:to-be-completed', 'en:ingredients-completed'], traces_tags: ['en:milk', 'en:nuts', 'en:soybeans'],
  },
};
const KEKS = {
  code: '4006381333931', status: 1,
  product: {
    product_name: 'Butterkeks', brands: 'Testmühle, Handel', allergens_tags: ['en:gluten', 'en:milk'], traces_tags: ['en:eggs', 'en:sesame-seeds'],
    ingredients_text_de: '_Weizenmehl_, Zucker, _Butter_ (4%), Glukosesirup, Salz, Säuerungsmittel E 330. Kann Spuren von Ei und Sesam enthalten.',
    ingredients_tags: ['en:wheat-flour', 'en:sugar', 'en:butter'], ingredients_analysis_tags: ['en:palm-oil-free', 'en:non-vegan', 'en:vegetarian'],
    states_tags: ['en:ingredients-completed'], last_modified_t: 1767225600,
  },
};
const EMPTY = { code: '40063812', status: 1, product: { product_name: 'Ohne Zutaten', states_tags: ['en:ingredients-to-be-completed'] } };

/** Routes Open Food Facts; answers: code → JSON body, or { http, body } / 'abort'. Returns the URLs asked for. */
async function mockOff(page, answers = {}) {
  const seen = [];
  await page.route('https://world.openfoodfacts.org/**', async route => {
    const req = route.request();
    seen.push({ url: req.url(), headers: await req.allHeaders() });
    const code = new URL(req.url()).pathname.match(/product\/(\d+)\.json$/)?.[1];
    const a = answers[code];
    if (a === 'abort') return route.abort('internetdisconnected');
    const cors = { 'access-control-allow-origin': '*' };
    if (a && a.http) return route.fulfill({ status: a.http, contentType: 'application/json', headers: cors, body: typeof a.body === 'string' ? a.body : JSON.stringify(a.body || {}) });
    if (a) return route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', headers: cors, body: JSON.stringify(a) });
    return route.fulfill({ status: 404, contentType: 'application/json', headers: cors, body: JSON.stringify({ code, status: 0, status_verbose: 'product not found' }) });
  });
  return seen;
}
/** A set-up profile (skips the first start); online: true = consent already given */
async function seed(page, { on = ['gluten', 'milk', 'nuts', 'eggs', 'sesame'], custom = [{ id: 'c1', term: 'Vanillin', on: true }], settings = {}, history } = {}) {
  await page.addInitScript(([on, custom, settings, history]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('food-check.profile.v1', JSON.stringify({ on, custom, done: true }));
    localStorage.setItem('food-check.settings.v1', JSON.stringify({ online: true, mode: 'number', ...settings }));
    if (history) localStorage.setItem('food-check.history.v1', JSON.stringify(history));
  }, [on, custom, settings, history]);
}
async function lookup(page, code) {
  await page.locator('#modeSeg button[data-mode="number"]').click();
  await page.locator('#code').fill(code);
  await page.locator('#btnLookup').click();
}
// Result as { group heading: [entry names] }
const groups = page => page.locator('#groups .grp').evaluateAll(gs => Object.fromEntries(gs.map(g => [
  g.querySelector('h3').textContent.trim(), [...g.querySelectorAll('li > b')].map(b => b.textContent)])));
const entry = (page, id) => page.locator(`#groups li[data-item="${id}"]`);

test.describe('matching (no DOM)', () => {
  test('Open Food Facts answer, word lists, exclusions, traces and barcodes worked out by hand', async ({ page }) => {
    await page.goto(URL_);
    const r = await page.evaluate(([nutella]) => {
      const F = window.FoodMatch, all = F.ITEMS.map(i => i.id);
      const p = F.fromOff(nutella, '3017624010701');
      const short = res => Object.fromEntries(res.results.map(x => [x.id, x.status + (x.reason ? '/' + x.reason : '') +
        (x.sources.length ? ' ' + x.sources.map(s => s.words ? s.words.join('+') : s.field).join(',') : '')]));
      const typed = { source: 'manual', texts: { any: 'Zutaten: Weizenmehl, Buchweizen, Vollmilchpulver, Kokosmilch, Muskatnuss, _Ei_, Schweinegelatine, ' +
        'Fermente, Flammkuchen-Gewürz, Säuerungsmittel E 330, Konservierungsstoff E 220, Milchsäure. Kann Spuren von Erdnüssen, Sesam und anderen ' +
        'Schalenfrüchten enthalten. Hergestellt in einem Betrieb, der auch Senf verarbeitet.' } };
      const t = F.check(typed, [...all, { id: 'c1', term: 'Flammkuchen' }], 'de');
      return {
        product: { name: p.name, brand: p.brand, updated: p.updated, de: p.texts.de.slice(0, 20), traces: p.traces },
        nutella: short(F.check(p, all, 'de')), shownEn: F.check(p, ['soy'], 'en').shown.slice(0, 26),
        typed: short(t), marks: t.marks.map(m => t.shown.slice(m.start, m.end) + ':' + m.status),
        notFound: F.fromOff({ code: '1', status: 0 }), junk: [F.fromOff('x'), F.fromOff({ status: 1, product: [] })],
        none: short(F.check({ source: 'off', texts: {}, analysis: ['en:vegan-status-unknown'] }, ['milk', 'vegan'], 'de')),
        incomplete: short(F.check({ source: 'off', texts: { de: 'Zucker' }, states: ['en:ingredients-to-be-completed'] }, ['milk'], 'de')),
        gtin: ['4006381333931', '4006381333932', '40063812', '40063813', '012345678905', '0012345678905', '400 6381 33393 1', '12345', 'abc']
          .map(c => F.gtin(c)),
        upcE: F.gtin('01234565', 'UPC-E'),
      };
    }, [NUTELLA]);
    expect(r.product).toEqual({ name: 'Nutella', brand: 'Ferrero', updated: 1790963552000, de: 'sugar, palm oil, haz', traces: ['en:milk', 'en:nuts', 'en:soybeans'] });
    // Milk: only a trace tag, but "skimmed milk powder" is in the list → contains; nuts from the allergen data and the list
    expect(r.nutella).toMatchObject({
      milk: 'contains milk', nuts: 'contains allergens,hazelnuts', soy: 'contains soya', lactose: 'contains milk', vegan: 'contains milk',
      palmoil: 'contains palm oil', vegetarian: 'unclear/unknown', gluten: 'absent', eggs: 'absent', peanuts: 'absent', alcohol: 'absent',
    });
    expect(r.shownEn).toBe('sugar, palm oil, hazelnuts');
    expect(r.typed).toMatchObject({
      gluten: 'contains Weizenmehl',               // not Buchweizen
      milk: 'contains Vollmilchpulver',            // not Kokosmilch, not Milchsäure
      eggs: 'contains Ei', sulphites: 'contains E 220', vegetarian: 'contains Schweinegelatine',
      peanuts: 'traces Erdnüssen', nuts: 'traces Schalenfrüchten',   // Erdnüssen is no tree nut, Muskatnuss neither
      sesame: 'traces Sesam', mustard: 'traces Senf',                 // "Betrieb, der auch … verarbeitet"
      c1: 'contains Flammkuchen-Gewürz', lupin: 'absent', fish: 'absent', alcohol: 'absent',
    });
    expect(r.typed.vegan).toBe('contains Vollmilchpulver+Ei+Schweinegelatine');
    // Whole words highlighted ("Ei" without the underscores of Open Food Facts)
    expect(r.marks).toEqual(['Weizenmehl:contains', 'Vollmilchpulver:contains', 'Ei:contains', 'Schweinegelatine:contains', 'Flammkuchen-Gewürz:contains',
      'E 220:contains', 'Erdnüssen:traces', 'Sesam:traces', 'Schalenfrüchten:traces', 'Senf:traces']);
    expect(r.notFound).toEqual({ error: 'notFound' });
    expect(r.junk).toEqual([{ error: 'invalid' }, { error: 'invalid' }]);
    // No ingredients → unclear, never "absent"; incomplete list → unclear
    expect(r.none).toEqual({ milk: 'unclear/noData', vegan: 'unclear/noData' });
    expect(r.incomplete).toEqual({ milk: 'unclear/incomplete' });
    // Check digits: 4006381333931 (sum 3·(0+6+8+3+3+3)+(4+0+3+1+3+9)… = 59 → 1), EAN-8 4006381·2, UPC-A 01234567890·5 → as EAN-13
    expect(r.gtin).toEqual([{ code: '4006381333931' }, { error: 'check' }, { code: '40063812' }, { error: 'check' }, { code: '0012345678905' },
      { code: '0012345678905' }, { code: '4006381333931' }, { error: 'format' }, { error: 'format' }]);
    // UPC-E 0 123456 5 → UPC-A 0 12345 00006 5 (last digit 6: 5 digits, four zeros, 6)
    expect(r.upcE).toEqual({ code: '0012345000065' });
  });
});

test.describe('first start', () => {
  test('shows only the profile; Done needs an entry; profile stays after a reload', async ({ page }) => {
    const seen = await mockOff(page);
    await page.goto(URL_);
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#checkCard')).toBeHidden();
    await expect(page.locator('#btnSetupDone')).toBeDisabled();
    await expect(page.locator('#setupNote')).toHaveText('Wähle mindestens einen Eintrag.');
    await page.locator('#setupProf').getByLabel('Milch', { exact: true }).check();
    await page.locator('#sp-term').fill('Zimt');
    await page.locator('#sp-term').press('Enter');
    await expect(page.locator('#setupProf .terms li')).toHaveText('Zimt');
    await page.locator('#setupProf').getByLabel('Zimt – aktiv').uncheck();
    await expect(page.locator('#btnSetupDone')).toBeEnabled();
    await page.locator('#btnSetupDone').click();
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#checkCard')).toBeVisible();
    await page.reload();
    await expect(page.locator('#checkCard')).toBeVisible();
    const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('food-check.profile.v1')));
    expect(prof).toMatchObject({ on: ['milk'], done: true, custom: [{ term: 'Zimt', on: false }] });
    await openMenuAt(page, '#profileSec');
    await expect(page.locator('#menuProf').getByLabel('Milch', { exact: true })).toBeChecked();
    await expect(page.locator('#menuProf').getByLabel('Zimt – aktiv')).not.toBeChecked();
    expect(seen).toEqual([]);
  });
});

test.describe('lookup', () => {
  test('asks once, sends only the barcode, shows the four statuses with their source', async ({ page }) => {
    await seed(page, { settings: { online: null } });
    const seen = await mockOff(page, { 3017624010701: NUTELLA, 4006381333931: KEKS });
    const asked = [];
    await onDialog(page, d => { asked.push(d.message()); d.accept(); });
    await page.goto(URL_);
    await lookup(page, '3017624010701');
    await expect(page.locator('#resTitle')).toHaveText('Nutella');
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('world.openfoodfacts.org');
    expect(asked[0]).toContain('dein Profil bleibt auf dem Gerät');
    expect(seen).toHaveLength(1);
    const u = new URL(seen[0].url);
    expect(u.origin + u.pathname).toBe(API + '3017624010701.json');
    expect([...u.searchParams.keys()]).toEqual(['fields']);
    // Only the fixed field list goes along – nothing from the profile (own term "Vanillin")
    expect(u.searchParams.get('fields').split(',')).toEqual(['code', 'product_name', 'product_name_de', 'product_name_en', 'brands', 'ingredients_text',
      'ingredients_text_de', 'ingredients_text_en', 'ingredients_tags', 'allergens_tags', 'traces_tags', 'ingredients_analysis_tags', 'states_tags',
      'labels_tags', 'last_modified_t']);
    expect(seen[0].url).not.toMatch(/vanillin/i);
    expect(seen[0].headers.cookie).toBeUndefined();
    await expect(page.locator('#resMeta')).toContainText('Ferrero · 3017624010701 · Daten: Open Food Facts (ODbL)');
    expect(await groups(page)).toEqual({
      'Enthalten (3)': ['Milch', 'Schalenfrüchte (Nüsse)', 'Vanillin'],
      'In den Angaben nicht gefunden (3)': ['Gluten (Getreide)', 'Eier', 'Sesam'],
    });
    await expect(entry(page, 'milk')).toContainText('Zutatenliste: milk');
    await expect(entry(page, 'milk')).toContainText('Außerdem als Spur angegeben');
    await expect(entry(page, 'nuts')).toContainText('Allergenangabe von Open Food Facts');
    await expect(page.locator('#verdict')).toHaveText('Enthält 3 von 6 Einträgen deines Profils.');
    await expect(page.locator('#disclaimer')).toBeVisible();
    await expect(page.locator('#groups .grp-absent .grp-note')).toHaveText('Nicht gefunden heißt nicht, dass es sicher fehlt.');
    await expect(page.locator('#ingrText mark.m-contains')).toHaveText(['hazelnuts', 'milk', 'vanillin']);
    await expect(page.locator('#lnkOff')).toHaveAttribute('href', 'https://world.openfoodfacts.org/product/3017624010701');

    // Second product: no new question; traces from the data and from "Kann Spuren von …"
    await lookup(page, '4006381333931');
    await expect(page.locator('#resTitle')).toHaveText('Butterkeks');
    expect(asked).toHaveLength(1);
    expect(await groups(page)).toEqual({
      'Enthalten (2)': ['Gluten (Getreide)', 'Milch'],
      'Kann Spuren enthalten (2)': ['Eier', 'Sesam'],
      'In den Angaben nicht gefunden (2)': ['Schalenfrüchte (Nüsse)', 'Vanillin'],
    });
    await expect(entry(page, 'eggs')).toContainText('Spurenhinweis von Open Food Facts');
    await expect(entry(page, 'eggs')).toContainText('Zutatenliste: Ei');
    await expect(page.locator('#resMeta')).toContainText('Testmühle · 4006381333931');
    await expect(page.locator('#ingrText mark.m-traces')).toHaveText(['Ei', 'Sesam']);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('food-check.settings.v1')).online)).toBe(true);
  });

  test('declined consent sends nothing; switched off in the settings neither', async ({ page }) => {
    await seed(page, { settings: { online: null } });
    const seen = await mockOff(page, { 3017624010701: NUTELLA });
    await page.goto(URL_);
    await lookup(page, '3017624010701');   // no dialog handler → dismissed
    await expect(page.locator('#problemText')).toHaveText('Nicht nachgeschlagen. Zutaten von der Packung eingeben oder das Nachschlagen in den Einstellungen einschalten.');
    await page.locator('#btnToText').click();
    await expect(page.locator('#ingr')).toBeFocused();
    await openMenuAt(page, '#optOnline');
    await expect(page.locator('#optOnline')).not.toBeChecked();
    await closeMenu(page);
    expect(seen).toEqual([]);
  });

  test('wrong check digit is caught before any request', async ({ page }) => {
    await seed(page);
    const seen = await mockOff(page);
    await page.goto(URL_);
    await lookup(page, '4006381333932');
    await expect(page.locator('#codeErr')).toHaveText('Die Prüfziffer passt nicht – Nummer bitte nochmal vergleichen.');
    await lookup(page, '12a');
    await expect(page.locator('#codeErr')).toHaveText('Bitte 8, 12 oder 13 Ziffern eingeben.');
    expect(seen).toEqual([]);
  });

  test.describe('errors of the service', () => {
  // The browser logs every failed request on the console – here they are the point of the test
  test.use({ allowedProblems: /world\.openfoodfacts\.org|Failed to load resource/ });
  test('not found, too many requests, server error, offline and a broken answer', async ({ page }) => {
    await seed(page);
    await mockOff(page, { 4006381333931: { http: 429, body: { status: 'failure' } }, 40063812: { http: 503, body: '<html>' },
      '0012345678905': 'abort', 4000000000006: { http: 200, body: '{"status":1,"product":' } });
    await page.goto(URL_);
    await lookup(page, '4000000000013');
    await expect(page.locator('#problemText')).toHaveText('Das Produkt 4000000000013 gibt es bei Open Food Facts nicht. Zutaten von der Packung eingeben – oder das Produkt dort selbst anlegen.');
    await expect(page.locator('#btnRetry')).toBeHidden();
    await expect(page.locator('#result')).toBeHidden();
    await lookup(page, '4006381333931');
    await expect(page.locator('#problemText')).toHaveText('Open Food Facts nimmt gerade keine Anfragen mehr an (zu viele). In einer Minute nochmal versuchen.');
    await expect(page.locator('#btnRetry')).toBeVisible();
    await lookup(page, '40063812');
    await expect(page.locator('#problemText')).toHaveText('Open Food Facts antwortet gerade nicht (Fehler 503). Später nochmal versuchen.');
    await lookup(page, '012345678905');
    await expect(page.locator('#problemText')).toHaveText('Keine Verbindung. Zutaten von der Packung eingeben oder später nochmal versuchen.');
    await lookup(page, '4000000000006');
    await expect(page.locator('#problemText')).toHaveText('Unerwartete Antwort von Open Food Facts.');
    // Manual check from there: the code stays with the typed list
    await page.locator('#btnToText').click();
    await page.locator('#ingr').fill('Hafer, Wasser');
    await page.locator('#btnCheckText').click();
    await expect(page.locator('#resTitle')).toHaveText('Eigene Zutatenliste für 4000000000006');
    expect(await groups(page)).toMatchObject({ 'Enthalten (1)': ['Gluten (Getreide)'] });
    await expect(page.locator('#btnRefresh')).toBeHidden();
  });
  });

  test('no ingredients and an incomplete list are unclear, never "not found"', async ({ page }) => {
    await seed(page, { on: ['milk', 'vegan'], custom: [] });
    await mockOff(page, { 40063812: EMPTY });
    await page.goto(URL_);
    await lookup(page, '40063812');
    await expect(page.locator('#resTitle')).toHaveText('Ohne Zutaten');
    expect(await groups(page)).toEqual({ 'Unklar (2)': ['Milch', 'Tierische Zutaten (vegan)'] });
    await expect(entry(page, 'milk')).toContainText('Keine Zutatenliste vorhanden');
    await expect(page.locator('#verdict')).toHaveText('Die Daten reichen für 2 Einträge nicht aus.');
    await expect(page.locator('#ingrText')).toBeVisible();
    await expect(page.locator('#ingrText')).toHaveText('Keine Zutatenliste vorhanden.');
  });

  test('product texts are shown as text, never as HTML', async ({ page }) => {
    await seed(page);
    await mockOff(page, { 4006381333931: { code: '4006381333931', status: 1, product: {
      product_name: '<img src=x id=evil>', brands: '<b id=bold>B</b>', ingredients_text: '<script id=s>1</script> Milch' } } });
    await page.goto(URL_);
    await lookup(page, '4006381333931');
    await expect(page.locator('#resTitle')).toHaveText('<img src=x id=evil>');
    await expect(page.locator('#ingrText')).toContainText('<script id=s>1</script> Milch');
    await expect(page.locator('#evil, #bold, #s')).toHaveCount(0);
  });
});

test.describe('typed ingredients', () => {
  test('checked on the device, with traces and highlighting; no request', async ({ page }) => {
    await seed(page, { settings: { mode: 'text' } });
    const seen = await mockOff(page);
    await page.goto(URL_);
    await page.locator('#btnCheckText').click();
    await expect(page.locator('#ingrErr')).toHaveText('Bitte die Zutatenliste eingeben.');
    await page.locator('#ingr').fill('Dinkelmehl, Kokosmilch, Haselnüsse, Bourbon-Vanillin.\nKann Spuren von Milch enthalten.');
    await page.locator('#btnCheckText').click();
    await expect(page.locator('#resTitle')).toHaveText('Eigene Zutatenliste');
    expect(await groups(page)).toEqual({
      'Enthalten (3)': ['Gluten (Getreide)', 'Schalenfrüchte (Nüsse)', 'Vanillin'],
      'Kann Spuren enthalten (1)': ['Milch'],
      'In den Angaben nicht gefunden (2)': ['Eier', 'Sesam'],
    });
    await expect(entry(page, 'gluten')).toContainText('Zutatenliste: Dinkelmehl');
    await expect(page.locator('#ingrText mark.m-traces')).toHaveText(['Milch']);
    await expect(page.locator('#resMeta')).toBeHidden();
    await expect(page.locator('#lnkOff')).toBeHidden();
    expect(seen).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('food-check.history.v1'))).toBeNull();
  });
});

test.describe('history', () => {
  test('stored, shown again after a reload and offline, single delete with undo, clear asks first', async ({ page, context }) => {
    await seed(page);
    await mockOff(page, { 3017624010701: NUTELLA, 4006381333931: KEKS });
    await page.goto(URL_);
    await lookup(page, '3017624010701');
    await expect(page.locator('#resTitle')).toHaveText('Nutella');
    await lookup(page, '4006381333931');
    await expect(page.locator('#resTitle')).toHaveText('Butterkeks');
    await page.reload();
    await expect(page.locator('#resTitle')).toHaveText('Butterkeks');
    // Offline: the saved copy with a note
    await context.setOffline(true);
    await lookup(page, '3017624010701');
    await expect(page.locator('#resTitle')).toHaveText('Nutella');
    await expect(page.locator('#resMeta')).toContainText('Keine Verbindung – gespeicherte Daten vom');
    await context.setOffline(false);
    // Profile changes re-check the shown product
    await openMenuAt(page, '#profileSec');
    await page.locator('#menuProf').getByLabel('Palmöl').check();
    await closeMenu(page);
    await expect(entry(page, 'palmoil')).toContainText('Zutatenliste: palm oil');

    await openMenuAt(page, '#histSec');
    await expect(page.locator('#histList .name')).toHaveText(['Butterkeks', 'Nutella']);
    await page.getByRole('button', { name: 'Butterkeks aus dem Verlauf löschen' }).click();
    await expect(page.locator('#histList .name')).toHaveText(['Nutella']);
    await page.locator('.toast button', { hasText: 'Rückgängig' }).click();
    await expect(page.locator('#histList .name')).toHaveText(['Butterkeks', 'Nutella']);
    await page.getByRole('button', { name: 'Nutella anzeigen' }).click();
    await expect(page.locator('#resTitle')).toHaveText('Nutella');
    await openMenuAt(page, '#histSec');
    const asked = [];
    await onDialog(page, d => { asked.push(d.message()); d.accept(); }, { once: true });
    await page.locator('#btnHistClear').click();
    await expect(page.locator('#histEmpty')).toBeVisible();
    expect(asked).toEqual(['Alle 2 Produkte aus dem Verlauf löschen?']);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('food-check.history.v1')))).toEqual([]);
  });
});

test.describe('camera', () => {
  test('reads an EAN-13 from the camera picture, stops the camera and looks it up', async ({ page }) => {
    await seed(page, { settings: { mode: 'scan' } });
    const seen = await mockOff(page, { 4006381333931: KEKS });
    const png = (await bwipjs.toBuffer({ bcid: 'ean13', text: '4006381333931', scale: 3, height: 16, includetext: true, padding: 20, backgroundcolor: 'FFFFFF' })).toString('base64');
    await page.addInitScript(png => {
      window.__tracks = [];
      navigator.mediaDevices.getUserMedia = async () => {
        const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
        const c = document.createElement('canvas'); c.width = 640; c.height = 480;
        const g = c.getContext('2d');
        const paint = () => { g.fillStyle = '#888'; g.fillRect(0, 0, 640, 480); g.drawImage(img, (640 - img.width) / 2, (480 - img.height) / 2); };
        paint(); setInterval(paint, 40);
        const s = c.captureStream(25); window.__tracks.push(...s.getTracks()); return s;
      };
    }, png);
    await page.goto(URL_);
    await expect(page.locator('#btnCam')).toHaveText('Barcode scannen');
    await page.locator('#btnCam').click();
    await expect(page.locator('#resTitle')).toHaveText('Butterkeks');
    expect(seen.map(s => new URL(s.url).pathname)).toEqual(['/api/v2/product/4006381333931.json']);
    expect(await page.evaluate(() => window.__tracks.every(t => t.readyState === 'ended'))).toBe(true);
    await expect(page.locator('#btnCam')).toHaveText('Nochmal scannen');
  });

  test('denied camera says so', async ({ page }) => {
    await seed(page, { settings: { mode: 'scan' } });
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
    await page.goto(URL_);
    await page.locator('#btnCam').click();
    await expect(page.locator('#status')).toHaveText('Kein Zugriff auf die Kamera. In den Website-Einstellungen des Browsers erlauben und nochmal versuchen. Du kannst auch die Nummer oder die Zutaten eingeben.');
    await expect(page.locator('#btnCam')).toHaveText('Barcode scannen');
  });
});

test.describe('profile', () => {
  test('own terms: duplicate, rename, switch off, delete with undo; delete the whole profile', async ({ page }) => {
    await seed(page, { settings: { mode: 'text' } });
    await page.goto(URL_);
    await page.locator('#ingr').fill('Zucker, Zimt, Vanillin');
    await page.locator('#btnCheckText').click();
    await expect(entry(page, 'c1')).toContainText('Vanillin');
    await openMenuAt(page, '#profileSec');
    await page.locator('#mp-term').fill('vanillin');
    await page.locator('#mp-add').click();
    await expect(page.locator('#mp-err')).toHaveText('„vanillin“ steht schon in der Liste.');
    await page.locator('#mp-term').fill('Z');
    await page.locator('#mp-add').click();
    await expect(page.locator('#mp-err')).toHaveText('Mindestens 2 Zeichen.');
    await onDialog(page, d => d.accept('Zimt'), { once: true });
    await page.getByRole('button', { name: '„Vanillin“ umbenennen' }).click();
    await expect(page.locator('#menuProf .terms li')).toHaveText('Zimt');
    await page.locator('#menuProf').getByLabel('Zimt – aktiv').uncheck();
    await closeMenu(page);
    await expect(entry(page, 'c1')).toHaveCount(0);
    await openMenuAt(page, '#profileSec');
    await page.locator('#menuProf').getByLabel('Zimt – aktiv').check();
    await page.getByRole('button', { name: '„Zimt“ löschen' }).click();
    await expect(page.locator('#menuProf .terms li')).toHaveText('Noch keine eigenen Begriffe.');
    await page.locator('.toast button', { hasText: 'Rückgängig' }).click();
    await expect(page.locator('#menuProf .terms li')).toHaveText('Zimt');
    await closeMenu(page);
    await expect(entry(page, 'c1')).toContainText('Zimt');

    await openMenuAt(page, '#profileSec');
    await onDialog(page, d => d.accept(), { once: true });
    await page.locator('#btnProfClear').click();
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#result')).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('food-check.profile.v1')))).toEqual({ on: [], custom: [], done: false });
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('result in English, no overflow at 375 px, accessible (light and with a result)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await seed(page);
    await mockOff(page, { 3017624010701: NUTELLA });
    await page.goto(URL_);
    await expect(page.locator('#h-check')).toHaveText('Check a product');
    await lookup(page, '3017624010701');
    await expect(page.locator('#resTitle')).toHaveText('Nutella');
    expect(await groups(page)).toEqual({
      'Contains (3)': ['Milk', 'Tree nuts', 'Vanillin'],
      'Not found in the data (3)': ['Gluten (cereals)', 'Eggs', 'Sesame'],
    });
    // English ingredient text shown in English
    await expect(page.locator('#ingrText')).toContainText('hazelnuts (13%)');
    await expect(entry(page, 'milk')).toContainText('Ingredient list: milk');
    await expectNoHorizontalScroll(page);
    expect((await axe(page).analyze()).violations).toEqual([]);
    await switchLang(page, 'de');
    await expect(page.locator('#groups h3').first()).toHaveText('Enthalten (3)');
    await expect(page.locator('#ingrText')).toContainText('hazelnuts, skimmed');
  });

  test('first start is accessible in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(URL_);
    await expect(page.locator('#setup')).toBeVisible();
    expect((await axe(page).analyze()).violations).toEqual([]);
  });
});
