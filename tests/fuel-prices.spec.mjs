// Spritpreise: first start only with the form (no request before key and place), key check, list.php with the right
// parameters, sorting by price (open → closed → no price) and distance with values worked out by hand, cheapest
// highlighted, fuel and sorting without a new request, "open only", the Tankerkönig rules (cache 5 minutes, Refresh
// at most once a minute), errors of the server, station details (opening hours, directions), my location, place
// search, offline copy, English. Tankerkönig and Nominatim are stand-ins (fuel-mock.mjs).
import { test, expect, openMenuAt, closeMenu, switchLang, axe } from './helpers.mjs';
import { mockFuel, FUEL_PROBLEMS, KEY, PLACE, STATIONS } from './fuel-mock.mjs';

const URL_ = '/fuel-prices/';
test.use({ allowedProblems: FUEL_PROBLEMS });

async function seed(page, settings = {}, places = [{ id: 'ks', name: 'Kassel', ...PLACE }]) {
  await page.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('fuel-prices.settings.v1', JSON.stringify(s));
    localStorage.setItem('fuel-prices.places.v1', JSON.stringify(p));
  }, [{ key: KEY, current: 'ks', ...settings }, places]);
}
const names = page => page.locator('#list .st-name > span:last-child').allTextContents();
const lists = seen => seen.filter(u => u.includes('/list.php'));
const tiles = seen => seen.filter(u => new URL(u).host === 'tile.openstreetmap.org');

test.describe('stations (no DOM)', () => {
  test('shape, sorting and sums worked out by hand', async ({ page }) => {
    await page.goto(URL_);
    const r = await page.evaluate(s => {
      const { stations } = Stations.fromList({ ok: true, stations: s });
      const ids = (f, by) => Stations.sort(stations, f, by).map(x => x.id);
      return {
        first: stations[0], diesel: stations[3],
        e5: ids('e5', 'price'), dieselOrder: ids('diesel', 'price'), dist: ids('e10', 'dist'),
        stE5: Stations.stats(stations, 'e5'), stDiesel: Stations.stats(stations, 'diesel'),
        split: Stations.split(1.759), bad: Stations.fromList({ ok: false, message: 'Key existiert nicht' }), junk: Stations.fromList('x'),
      };
    }, STATIONS);
    expect(r.first).toEqual({ id: 'a-near', name: 'Aral Tankstelle', brand: 'Aral', street: 'Teststraße 6', place: '34117 Kassel',
      lat: 51.314, lng: 9.49, dist: 0.4, open: true, e5: 1.799, e10: 1.739, diesel: 1.659 });
    expect(r.diesel).toMatchObject({ e5: null, e10: null, diesel: 1.589 });
    // E5: open by price (same price → nearer first), then the closed one, then the one without E5
    expect(r.e5).toEqual(['b-cheap', 'e-same', 'a-near', 'c-closed', 'd-diesel']);
    expect(r.dieselOrder).toEqual(['d-diesel', 'b-cheap', 'e-same', 'a-near', 'c-closed']);
    expect(r.dist).toEqual(['a-near', 'b-cheap', 'c-closed', 'd-diesel', 'e-same']);
    // (1.749 + 1.749 + 1.799) / 3 = 1.76567
    expect(r.stE5).toEqual({ count: 5, priced: 3, min: 1.749, max: 1.799, avg: 1.766, cheapest: ['b-cheap', 'e-same'] });
    // open diesel: 1.659, 1.609, 1.589, 1.629 → avg 1.6215
    expect(r.stDiesel).toMatchObject({ priced: 4, min: 1.589, cheapest: ['d-diesel'] });
    expect(r.stDiesel.avg).toBeCloseTo(1.622, 3);
    expect(r.split).toEqual(['1.75', '9']);
    expect(r.bad).toEqual({ error: 'Key existiert nicht' });
    expect(r.junk).toEqual({ error: 'bad answer' });
  });
});

test.describe('first start', () => {
  test('only the form, no request; key is checked; then a place by coordinates loads the prices', async ({ page }) => {
    const seen = await mockFuel(page);
    await page.goto(URL_);
    await expect(page.locator('#setupCard')).toBeVisible();
    for (const id of ['#placeBar', '#viewCard', '#listCard', '#btnRefresh']) await expect(page.locator(id)).toBeHidden();
    await page.locator('#btnHere').click();
    await expect(page.locator('#keyErr')).toHaveText('Bitte zuerst den API-Schlüssel eintragen.');
    await page.locator('#apiKey').fill('kein-schluessel');
    await page.locator('#placeQ').fill('51,315; 9,494');
    await page.locator('#btnSearch').click();
    await expect(page.locator('#keyErr')).toContainText('sieht nicht wie ein Tankerkönig-Schlüssel aus');
    expect(seen).toEqual([]);
    await page.locator('#apiKey').fill(KEY.toUpperCase());
    await page.locator('#btnSearch').click();
    await expect(page.locator('#setupCard')).toBeHidden();
    await expect(page.locator('#list > li')).toHaveCount(5);
    expect(lists(seen)).toHaveLength(1);
    const q = new URL(seen[0]).searchParams;
    expect(Object.fromEntries(q)).toEqual({ lat: '51.315', lng: '9.494', rad: '5', sort: 'dist', type: 'all', apikey: KEY });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fuel-prices.settings.v1')));
    expect(saved.key).toBe(KEY);
    await expect(page.locator('#placeBar button[aria-pressed="true"]')).toHaveText('Punkt 51,315, 9,494');
    expect((await axe(page).analyze()).violations.map(v => v.id)).toEqual([]);
  });
});

test.describe('prices', () => {
  test('sorted by price with the cheapest highlighted; fuel, sorting and "open only" without a new request', async ({ page }) => {
    const seen = await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#list > li')).toHaveCount(5);
    expect(await names(page)).toEqual(['Freie Tankstelle Nord', 'Jet Kassel', 'Aral Tankstelle', 'Shell Kassel Süd', 'Autohof Diesel']);
    await expect(page.locator('#list .st.best')).toHaveCount(2);
    await expect(page.locator('#list .st').first()).toHaveAccessibleName('Super E5 1,749 €, Freie Tankstelle Nord , günstigste , geöffnet , 1,2 km , Teststraße 7');
    await expect(page.locator('#list .st').nth(2)).toContainText('+5 ct');
    await expect(page.locator('#list .st').nth(3)).toContainText('geschlossen');
    await expect(page.locator('#list .st').nth(4)).toContainText('kein Preis');
    await expect(page.locator('#sMin')).toHaveText('1,749 €');
    await expect(page.locator('#sAvg')).toHaveText('1,766 €');
    await expect(page.locator('#sCount')).toHaveText('3 / 5');
    await expect(page.locator('#status')).toHaveText(/^Stand /);
    await expect(page.locator('.attr a', { hasText: 'Tankerkönig' })).toHaveAttribute('href', 'https://www.tankerkoenig.de');

    await page.locator('#fuel button', { hasText: 'Diesel' }).click();
    expect(await names(page)).toEqual(['Autohof Diesel', 'Freie Tankstelle Nord', 'Jet Kassel', 'Aral Tankstelle', 'Shell Kassel Süd']);
    await expect(page.locator('#sMin')).toHaveText('1,589 €');
    await page.locator('#sort button', { hasText: 'Entfernung' }).click();
    expect(await names(page)).toEqual(['Aral Tankstelle', 'Freie Tankstelle Nord', 'Shell Kassel Süd', 'Autohof Diesel', 'Jet Kassel']);
    await openMenuAt(page, page.getByLabel('Nur geöffnete Tankstellen zeigen'));
    await page.getByLabel('Nur geöffnete Tankstellen zeigen').check();
    await closeMenu(page);
    expect(await names(page)).toEqual(['Aral Tankstelle', 'Freie Tankstelle Nord', 'Autohof Diesel', 'Jet Kassel']);
    expect(lists(seen)).toHaveLength(1);
    // the view is remembered
    await page.reload();
    await expect(page.locator('#fuel button[aria-pressed="true"]')).toHaveText('Diesel');
    await expect(page.locator('#sort button[aria-pressed="true"]')).toHaveText('Entfernung');
    await expect(page.locator('#list > li')).toHaveCount(4);
  });

  test('Tankerkönig rules: reopening within 5 minutes and Refresh within a minute send nothing; a new radius loads', async ({ page }) => {
    await page.clock.install({ time: Date.parse('2026-12-08T10:00:00Z') });
    const seen = await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#list > li')).toHaveCount(5);
    await page.reload();
    await expect(page.locator('#list > li')).toHaveCount(5);
    await page.locator('#btnRefresh').click();
    await expect(page.locator('.toast')).toContainText('Neue Preise erst wieder in');
    expect(lists(seen)).toHaveLength(1);
    await page.clock.fastForward(61000);
    await page.locator('#btnRefresh').click();
    await expect.poll(() => lists(seen).length).toBe(2);
    await page.locator('#radius').selectOption('10');
    await expect.poll(() => lists(seen).length).toBe(3);
    expect(new URL(lists(seen)[2]).searchParams.get('rad')).toBe('10');
    // loading on opening can be switched off
    await openMenuAt(page, page.getByLabel('Beim Öffnen der App laden'));
    await page.getByLabel('Beim Öffnen der App laden').uncheck();
    await page.clock.fastForward(6 * 60000);
    await page.reload();
    await expect(page.locator('#list > li')).toHaveCount(5);
    expect(lists(seen)).toHaveLength(3);
  });

  test('a rejected key shows the message of the server and points to the settings; a new key loads', async ({ page }) => {
    let bad = true;
    const seen = await mockFuel(page, { list: () => bad ? { status: 'error', ok: false, message: 'Key existiert nicht oder ist deaktiviert' } : { ok: true, stations: STATIONS } });
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#errBox')).toContainText('Tankerkönig lehnt den Schlüssel ab');
    await expect(page.locator('#errBox')).toContainText('Key existiert nicht oder ist deaktiviert');
    await expect(page.locator('#list > li')).toHaveCount(0);
    bad = false;
    await openMenuAt(page, '#apiKey');
    await page.locator('#apiKey').fill('abcdefab-abcd-abcd-abcd-abcdefabcdef');
    await page.locator('#btnKeySave').click();
    await expect(page.locator('#list > li')).toHaveCount(5);
    await expect(page.locator('#errBox')).toBeHidden();
    expect(new URL(lists(seen).at(-1)).searchParams.get('apikey')).toBe('abcdefab-abcd-abcd-abcd-abcdefabcdef');
    // the diagnostics never contain the key
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).not.toContain('abcdefab');
    expect(diag).not.toContain(KEY);
  });

  test('station details: all prices, opening hours, notice and directions', async ({ page }) => {
    const seen = await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await page.locator('#list .st', { hasText: 'Aral Tankstelle' }).click();
    const dlg = page.locator('#stDlg');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#dName')).toHaveText('Aral Tankstelle');
    await expect(dlg.locator('#dAddr')).toHaveText('Teststraße 6, 34117 Kassel · 0,4 km');
    await expect(dlg.locator('#dPrices .stat-box b')).toHaveText(['1,799 €', '1,739 €', '1,659 €']);
    await expect(dlg.locator('#dTimes dd')).toHaveText(['06:00 – 22:00', '07:00 – 21:30']);
    await expect(dlg.locator('#dOver')).toContainText('Wegen Umbau');
    await expect(dlg.locator('#dRoute')).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=51.314000,9.490000');
    expect(seen.filter(u => u.includes('/detail.php'))).toHaveLength(1);
    expect(new URL(seen.find(u => u.includes('/detail.php'))).searchParams.get('id')).toBe('a-near');
    expect((await axe(page).analyze()).violations.map(v => v.id)).toEqual([]);
    await dlg.locator('[data-close]').click();
    // a second look needs no second request
    await page.locator('#list .st', { hasText: 'Aral Tankstelle' }).click();
    await expect(dlg.locator('#dTimes dd')).toHaveCount(2);
    expect(seen.filter(u => u.includes('/detail.php'))).toHaveLength(1);
  });

  test('offline: the prices loaded last with their time', async ({ page, context }) => {
    await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#list > li')).toHaveCount(5);
    await context.setOffline(true);
    await page.locator('#btnRefresh').click();
    await expect(page.locator('#status')).toHaveText(/^Kein Netz – Stand /);
    await expect(page.locator('#list > li')).toHaveCount(5);
    await context.setOffline(false);
  });
});

test.describe('key and map', () => {
  test('the key is hidden like a password; the eye shows and hides it', async ({ page }) => {
    await mockFuel(page);
    await page.goto(URL_);
    const key = page.locator('#apiKey'), eye = page.locator('#btnShowKey');
    await expect(key).toHaveAttribute('type', 'password');
    await key.fill(KEY);
    await expect(eye).toHaveAccessibleName('Schlüssel zeigen');
    await eye.click();
    await expect(key).toHaveAttribute('type', 'text');
    await expect(eye).toHaveAttribute('aria-pressed', 'true');
    await expect(eye).toHaveAccessibleName('Schlüssel verbergen');
    await eye.click();
    await expect(key).toHaveAttribute('type', 'password');
    await expect(key).toHaveValue(KEY);
  });

  test('map: prices as labels, a tap opens the station; map tiles only after consent; view remembered', async ({ page }) => {
    const seen = await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#list > li')).toHaveCount(5);
    await page.locator('#mode button', { hasText: 'Karte' }).click();
    await expect(page.locator('#list')).toBeHidden();
    await expect(page.locator('#mapWrap')).toBeVisible();
    await expect(page.locator('#mapOff')).toBeVisible();
    await page.locator('#btnNoMap').click();
    await expect(page.locator('#mapOff')).toBeHidden();
    // one label per station with a price for E5 (the diesel-only one shows "–"); cheapest drawn last (on top)
    const hits = () => page.evaluate(() => document.getElementById('map').stationMap.hits.map(h => ({ ...h })));
    await expect.poll(async () => (await hits()).length).toBe(5);
    const h = await hits();
    expect(h.slice(-2).map(x => x.id).sort()).toEqual(['b-cheap', 'e-same']);
    expect(tiles(seen)).toEqual([]);
    // tap on the label of the Aral station (the visible part that no cheaper label covers)
    const aral = h.find(x => x.id === 'a-near'), box = await page.locator('#map').boundingBox();
    const covered = (x, y) => h.slice(h.indexOf(aral) + 1).some(r => x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 10);
    let pt = null;
    for (let y = aral.y; y <= aral.y + aral.h && !pt; y += 2) for (let x = aral.x; x <= aral.x + aral.w && !pt; x += 2) if (!covered(x, y)) pt = { x, y };
    expect(pt).not.toBeNull();
    await page.mouse.click(box.x + pt.x, box.y + pt.y);
    await expect(page.locator('#stDlg')).toBeVisible();
    await expect(page.locator('#dName')).toHaveText('Aral Tankstelle');
    await page.locator('#stDlg [data-close]').click();
    expect(lists(seen)).toHaveLength(1);
    // switching the background on in the settings loads tiles and shows the attribution
    await openMenuAt(page, page.getByLabel('Kartenbild von OpenStreetMap in der Karte'));
    await page.getByLabel('Kartenbild von OpenStreetMap in der Karte').check();
    await closeMenu(page);
    await expect.poll(() => tiles(seen).length).toBeGreaterThan(0);
    await expect(page.locator('#mapAttr')).toContainText('OpenStreetMap');
    expect((await axe(page).analyze()).violations.map(v => v.id)).toEqual([]);
    await page.reload();
    await expect(page.locator('#mode button[aria-pressed="true"]')).toHaveText('Karte');
    await expect(page.locator('#mapWrap')).toBeVisible();
    await expect(page.locator('#mapOff')).toBeHidden();
  });
});

test.describe('places', () => {
  test('my location: only after a tap, rounded to about 100 m, not stored', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 51.31234, longitude: 9.49876 });
    const seen = await mockFuel(page);
    await page.goto(URL_);
    await page.locator('#apiKey').fill(KEY);
    await page.locator('#btnHere').click();
    await expect(page.locator('#list > li')).toHaveCount(5);
    const q = new URL(lists(seen)[0]).searchParams;
    expect([q.get('lat'), q.get('lng')]).toEqual(['51.312', '9.499']);
    await expect(page.locator('#placeBar button[aria-pressed="true"]')).toHaveText('Standort');
    const stored = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('fuel-prices.')).map(k => localStorage.getItem(k)).join(''));
    expect(stored).not.toContain('51.312');
    expect(stored).not.toContain('9.499');
  });

  test('search a place, switch places, remove with undo', async ({ page }) => {
    const seen = await mockFuel(page, { places: [{ lat: '52.27', lon: '10.52', name: 'Braunschweig', display_name: 'Braunschweig, Niedersachsen, Deutschland' }] });
    await seed(page);
    await page.goto(URL_);
    await expect(page.locator('#list > li')).toHaveCount(5);
    await page.locator('#placeBar button', { hasText: 'Ort hinzufügen' }).click();
    await page.locator('#placeQ').fill('Braunschweig');
    await page.locator('#btnSearch').click();
    await page.locator('#searchList button', { hasText: 'Braunschweig' }).click();
    await expect(page.locator('#placeDlg')).toBeHidden();
    await expect(page.locator('#placeBar button[aria-pressed="true"]')).toHaveText('Braunschweig');
    await expect.poll(() => lists(seen).length).toBe(2);
    expect(new URL(lists(seen)[1]).searchParams.get('lat')).toBe('52.27');
    expect(new URL(seen.find(u => u.includes('nominatim'))).searchParams.get('countrycodes')).toBe('de');
    // back to Kassel: its prices are still fresh, no request
    await page.locator('#placeBar button', { hasText: 'Kassel' }).click();
    await expect(page.locator('#list > li')).toHaveCount(5);
    expect(lists(seen)).toHaveLength(2);
    await openMenuAt(page, '#placesPage summary');
    await page.locator('#placesPage summary').click();
    await page.getByRole('button', { name: 'Entfernen: Kassel' }).click();
    await expect(page.locator('#placeBar button', { hasText: 'Kassel' })).toHaveCount(0);
    await page.locator('.toast button').click();
    await expect(page.locator('#placeBar button', { hasText: 'Kassel' })).toHaveCount(1);
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts and numbers in English', async ({ page }) => {
    await mockFuel(page);
    await seed(page);
    await page.goto(URL_);
    await switchLang(page, 'en');
    await expect(page.locator('h1')).toContainText('Fuel Prices');
    await expect(page.locator('#sMin')).toHaveText('1.749 €');
    await expect(page.locator('#list .st').first()).toHaveAccessibleName('Super E5 1.749 €, Freie Tankstelle Nord , cheapest , open , 1.2 km , Teststraße 7');
    await expect(page.locator('#status')).toHaveText(/^As of /);
    await expect(page.locator('#sort button[aria-pressed="true"]')).toHaveText('Price');
  });
});
