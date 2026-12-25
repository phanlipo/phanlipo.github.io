// Atomuhr: time synchronised from the Date header of the own server (HEAD requests, faked here with a
// known offset), time zones, next clock change (checked against the known EU/US rules), world clocks.
import { test, expect, openMenuAt, closeMenu, switchLang, pickEntry } from './helpers.mjs';

const SYNC = '**/atomic-clock/manifest.webmanifest?sync=*';
const LS = 'atomic-clock.settings.v1';
// The server pretends its clock is offsetMs ahead of this machine; the Date header has whole seconds like a real one
const fakeServer = (page, offsetMs) => page.route(SYNC, route => route.fulfill({
  status: 200, headers: { Date: new Date(Date.now() + offsetMs).toUTCString(), 'Cache-Control': 'no-store' }, body: '',
}));
test.use({ timezoneId: 'Europe/Berlin' });
// Stops the page clock at a known instant (timers run only when the test advances it)
const stopClock = async (page, iso) => {
  const t = new Date(iso).getTime();
  await page.clock.install({ time: t - 1000 });
  await page.clock.pauseAt(t);
};

test.describe('synchronisation', () => {
  test('device clock 5 s slow: narrows the server second down and shows the deviation', async ({ page }) => {
    const hits = [];
    page.on('request', r => { if (r.url().includes('?sync=')) hits.push(r.method()); });
    await fakeServer(page, 5000);
    await page.goto('/atomic-clock/');
    // The button is locked while the requests run; the estimate is shown after each answer
    await expect(page.locator('#btnSync')).toBeDisabled();
    await expect(page.locator('#btnSync')).toBeEnabled({ timeout: 15000 });
    await expect(page.locator('#syncText')).toHaveText(/^Abgeglichen · ± 0,\d+ s$/);
    await expect(page.locator('#deviation')).toHaveText(/^Deine Geräteuhr geht (4,9|5,0|5,1) s nach\.$/);
    // Several requests timed around the change of the second, all HEAD (the service worker only answers GET)
    expect(hits.length).toBeGreaterThan(2);
    expect(new Set(hits)).toEqual(new Set(['HEAD']));
    const acc = Number((await page.locator('#syncText').textContent()).match(/± ([\d,]+)/)[1].replace(',', '.'));
    expect(acc).toBeLessThanOrEqual(0.1);
    // The big clock shows the server time (5 s ahead of the machine), not the device time
    const shown = await page.locator('#time').textContent();
    const fmt = ms => new Date(ms).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' });
    const t = Date.now();
    expect([fmt(t + 4000), fmt(t + 5000), fmt(t + 6000)]).toContain(shown);
  });

  test('device clock 2 min fast', async ({ page }) => {
    await fakeServer(page, -120000);
    await page.goto('/atomic-clock/');
    await expect(page.locator('#deviation')).toHaveText('Deine Geräteuhr geht 2 min 0 s vor.', { timeout: 15000 });
  });

  test('exact device clock', async ({ page }) => {
    await fakeServer(page, 0);
    await page.goto('/atomic-clock/');
    await expect(page.locator('#deviation')).toHaveText('Deine Geräteuhr geht genau.', { timeout: 15000 });
  });

  test('"Sync again" asks the server once more', async ({ page }) => {
    await fakeServer(page, 0);
    await page.goto('/atomic-clock/');
    await expect(page.locator('#btnSync')).toBeDisabled();
    await expect(page.locator('#btnSync')).toBeEnabled({ timeout: 15000 });
    await page.unroute(SYNC);
    await fakeServer(page, 30000);
    await page.click('#btnSync');
    await expect(page.locator('#deviation')).toHaveText(/geht (29,9|30,0|30,1) s nach/, { timeout: 15000 });
  });
});

test.describe('without server', () => {
  test.use({ allowedProblems: /Failed to load resource|ERR_FAILED/ });
  test.beforeEach(async ({ page }) => { await page.route(SYNC, r => r.abort()); });

  test('offline: says it shows the device time', async ({ page }) => {
    await page.goto('/atomic-clock/');
    await expect(page.locator('#syncText')).toHaveText('Kein Abgleich möglich – zeigt die Gerätezeit');
    await expect(page.locator('#deviation')).toBeHidden();
    await expect(page.locator('#time')).toHaveText(/^\d\d:\d\d:\d\d$/);
  });

  test('time zone: device zone by default, switching is saved; next clock change of the zone', async ({ page }) => {
    await stopClock(page, '2027-01-15T11:00:00Z');
    await page.goto('/atomic-clock/');
    await expect(page.locator('#zoneName')).toHaveText('Gerät');
    await expect(page.locator('#time')).toHaveText('12:00:00');
    await expect(page.locator('#date')).toHaveText('Freitag, 15. Januar 2027');
    await expect(page.locator('#zoneInfo')).toHaveText('Europe/Berlin · Mitteleuropäische Normalzeit · UTC+1');
    // EU: last Sunday of March 2027 is the 28th, 01:00 UTC
    await expect(page.locator('#dstText')).toHaveText('Nächste Zeitumstellung: So., 28. März, 02:00 → 03:00 Uhr (Uhr wird 1 Std. vorgestellt)');

    await pickEntry(page, '#zoneSel', 'America/New_York');
    await expect(page.locator('#zoneSel .meta')).toHaveText('UTC−5');
    await expect(page.locator('#zoneName')).toHaveText('New York');
    await expect(page.locator('#time')).toHaveText('06:00:00');
    await expect(page.locator('#zoneInfo')).toContainText('UTC−5');
    // US: second Sunday of March 2027 is the 14th
    await expect(page.locator('#dstText')).toHaveText('Nächste Zeitumstellung: So., 14. März, 02:00 → 03:00 Uhr (Uhr wird 1 Std. vorgestellt)');

    // Chrome lists the old name Asia/Calcutta, Firefox Asia/Kolkata – the label is today's name either way
    await page.click('#zoneSel');
    await page.getByRole('dialog').getByRole('searchbox').fill('kolkata');
    await page.getByRole('dialog').getByRole('button', { name: 'Kolkata Indien · UTC+5:30' }).click();
    await expect(page.locator('#time')).toHaveText('16:30:00');
    await expect(page.locator('#zoneInfo')).toContainText('UTC+5:30');
    await expect(page.locator('#dstText')).toHaveText('Keine Zeitumstellung in den nächsten zwölf Monaten.');

    await page.reload();
    await expect(page.locator('#zoneSel')).toHaveAttribute('data-value', /^Asia\/(Kolkata|Calcutta)$/);
    await expect(page.locator('#zoneSel')).toHaveText('KolkataUTC+5:30');
    await expect(page.locator('#zoneName')).toHaveText('Kolkata');
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).zone, LS)).toMatch(/^Asia\/(Kolkata|Calcutta)$/);
  });

  test('zone picker: by city, by country in both languages, by offset, by old name; regions; a zone other browsers know', async ({ page }) => {
    await stopClock(page, '2027-01-15T11:00:00Z');
    // Saved by a browser that lists it – not in this one's list
    await page.addInitScript(k => localStorage.setItem(k, JSON.stringify({ zone: 'Etc/GMT+12' })), LS);
    await page.goto('/atomic-clock/');
    await expect(page.locator('#zoneSel')).toHaveAttribute('data-value', 'Etc/GMT+12');
    await expect(page.locator('#zoneSel .meta')).toHaveText('UTC−12');
    await page.click('#zoneSel');
    const dlg = page.getByRole('dialog'), names = dlg.locator('.picker-list .name');
    // Device and UTC stand before the regions, "Weitere" comes last
    await expect(names.first()).toHaveText('Gerät (Europe/Berlin)');
    await expect(names.nth(1)).toHaveText('UTC');
    await expect(dlg.locator('.chips button').nth(1)).toHaveText('Afrika');
    await expect(dlg.locator('.chips button').last()).toHaveText('Weitere');
    const find = async q => { await dlg.getByRole('searchbox').fill(q); return names.allTextContents(); };
    expect(await find('schweiz')).toEqual(['Zurich']);
    expect(await find('switzerland')).toEqual(['Zurich']);
    expect(await find('österreich')).toEqual(['Vienna']);
    expect(await find('japan')).toEqual(['Tokyo']);
    expect(await find('calcutta india')).toEqual(['Kolkata']);
    expect(await find('new york')).toEqual(['New York']);
    expect(await find('utc+5:45')).toEqual(['Kathmandu']);
    expect(await find('utc-3:30')).toEqual(['St Johns']);
    expect(await find('atlantis')).toEqual([]);
    await expect(dlg.locator('.picker-count')).toHaveText('Keine Zeitzone gefunden.');
  });

  test('every zone of the browser that lies in a country has one in zone-countries.js', async ({ page }) => {
    await page.goto('/atomic-clock/');
    expect(await page.evaluate(() => Intl.supportedValuesOf('timeZone').filter(z => /^(Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//.test(z) && !/^[A-Z]{2}$/.test(ZoneCountries.of(z))))).toEqual([]);
    expect(await page.evaluate(() => ['Europe/Berlin', 'Europe/Kiev', 'Asia/Calcutta', 'America/New_York', 'Etc/UTC'].map(z => ZoneCountries.of(z)))).toEqual(['DE', 'UA', 'IN', 'US', '']);
  });

  test('the offsets in the picker follow a clock change while the app is open', async ({ page }) => {
    await stopClock(page, '2027-03-28T00:59:50Z');
    await page.goto('/atomic-clock/');
    await expect(page.locator('#zoneSel .meta')).toHaveText('UTC+1');
    await page.clock.runFor(15_000);
    await expect(page.locator('#zoneSel .meta')).toHaveText('UTC+2');
  });

  test('clock change in autumn goes back; the clock ticks with the seconds', async ({ page }) => {
    await stopClock(page, '2027-08-01T10:00:00Z');
    await page.goto('/atomic-clock/');
    // EU: last Sunday of October 2027 is the 31st
    await expect(page.locator('#dstText')).toHaveText('Nächste Zeitumstellung: So., 31. Okt., 03:00 → 02:00 Uhr (Uhr wird 1 Std. zurückgestellt)');
    await expect(page.locator('#time')).toHaveText('12:00:00');
    await page.clock.runFor(2100);
    await expect(page.locator('#time')).toHaveText('12:00:02');
  });

  test('world clocks: add, difference to the big clock, tap to show big, remove with undo', async ({ page }) => {
    await stopClock(page, '2027-01-15T11:00:00Z');
    await page.goto('/atomic-clock/');
    await expect(page.locator('#worldEmpty')).toBeVisible();
    await pickEntry(page, '#addSel', 'Asia/Tokyo');
    await page.click('#btnAdd');
    await pickEntry(page, '#addSel', 'America/Los_Angeles');
    await page.click('#btnAdd');
    await pickEntry(page, '#addSel', 'Asia/Tokyo');
    await page.click('#btnAdd');
    await expect(page.locator('#toast')).toHaveText('Tokyo ist schon in der Liste.');
    const rows = page.locator('#worldList li');
    await expect(rows).toHaveCount(2);
    await expect(page.locator('#worldEmpty')).toBeHidden();
    await expect(rows.nth(0).locator('.name')).toHaveText('Tokyo');
    await expect(rows.nth(0).locator('.clock-time')).toHaveText('20:00:00');
    await expect(rows.nth(0).locator('.meta')).toHaveText('Fr., 15. Jan. · UTC+9 · +8 Std.');
    await expect(rows.nth(1).locator('.clock-time')).toHaveText('03:00:00');
    await expect(rows.nth(1).locator('.meta')).toHaveText('Fr., 15. Jan. · UTC−8 · −9 Std.');

    await rows.nth(0).getByRole('button', { name: 'Tokyo als große Uhr zeigen' }).click();
    await expect(page.locator('#zoneName')).toHaveText('Tokyo');
    await expect(rows.nth(1).locator('.meta')).toHaveText('Fr., 15. Jan. · UTC−8 · −17 Std.');

    await rows.nth(0).getByRole('button', { name: 'Tokyo entfernen' }).click();
    await expect(rows).toHaveCount(1);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).locator('.name')).toHaveText('Tokyo');
    await page.reload();
    await expect(rows).toHaveCount(2);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).clocks, LS)).toEqual(['Asia/Tokyo', 'America/Los_Angeles']);
  });

  test('milliseconds and analogue clock: digital, analogue or both, saved', async ({ page }) => {
    await stopClock(page, '2027-08-01T10:00:00Z');
    await page.goto('/atomic-clock/');
    await expect(page.locator('#analog')).toBeHidden();
    await openMenuAt(page, page.getByLabel('Millisekunden anzeigen'));
    await page.getByLabel('Millisekunden anzeigen').click();
    await page.locator('#faceSeg label', { hasText: /^Beides$/ }).click();
    await closeMenu(page);
    await expect(page.locator('#time')).toHaveText('12:00:00,000');
    await page.clock.runFor(1250);
    await expect(page.locator('#time')).toHaveText(/^12:00:01,2\d\d$/);
    // Hands at 12:00:01.25 Berlin: hour ≈ 0°, minute 0.125°, second hand sweeps (7.5°)
    await expect(page.locator('#analog')).toBeVisible();
    await expect(page.locator('#analog')).toHaveAttribute('aria-hidden', 'true');
    const angle = async id => Number((await page.locator(id).getAttribute('transform')).match(/rotate\(([\d.]+)\)/)[1]);
    expect(await angle('#handS')).toBeGreaterThanOrEqual(7.2);
    expect(await angle('#handS')).toBeLessThanOrEqual(8.4);
    expect(await angle('#handM')).toBeLessThan(0.2);
    expect(await angle('#handH')).toBeLessThan(0.1);
    // Analogue only: the digital time is hidden, the dial carries the time as its name
    await openMenuAt(page, '#faceSeg label');
    await page.locator('#faceSeg label', { hasText: /^Analog$/ }).click();
    await closeMenu(page);
    await expect(page.locator('#time')).toBeHidden();
    await expect(page.locator('#analog')).toHaveAttribute('role', 'img');
    await expect(page.locator('#analog')).toHaveAttribute('aria-label', /^Analoge Uhr: 12:00:0\d$/);
    expect(await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return [s.face, s.ms]; }, LS)).toEqual(['analog', true]);
    await page.reload();
    await expect(page.locator('#time')).toBeHidden();
    await expect(page.locator('#analog')).toBeVisible();
  });

  test('analogue hands without milliseconds jump with the seconds', async ({ page }) => {
    await page.addInitScript(k => localStorage.setItem(k, JSON.stringify({ face: 'both' })), LS);
    await stopClock(page, '2027-08-01T13:20:30Z');
    await page.goto('/atomic-clock/');
    await expect(page.locator('#time')).toHaveText('15:20:30');
    // 15:20:30 → hour (3 + 20.5/60) · 30 = 100.25°, minute 20.5 · 6 = 123°, second 180°
    await expect(page.locator('#handH')).toHaveAttribute('transform', 'rotate(100.25)');
    await expect(page.locator('#handM')).toHaveAttribute('transform', 'rotate(123.00)');
    await expect(page.locator('#handS')).toHaveAttribute('transform', 'rotate(180.00)');
  });

  test('keep screen on is a setting in the menu', async ({ page }) => {
    await page.goto('/atomic-clock/');
    await openMenuAt(page, page.getByText('Bildschirm anlassen'));
    await page.getByText('Bildschirm anlassen').click();
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).awake, LS)).toBe(true);
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US', allowedProblems: /Failed to load resource|ERR_FAILED/ });
  test('texts, date formats and region names follow the language', async ({ page }) => {
    await page.route(SYNC, r => r.abort());
    await stopClock(page, '2027-01-15T21:05:09Z');
    await page.goto('/atomic-clock/');
    await switchLang(page, 'en');
    await expect(page.locator('#syncText')).toHaveText('Synchronising …');
    await page.clock.runFor(1000); // the first sync starts shortly after loading
    await expect(page.locator('#zoneName')).toHaveText('Device');
    await expect(page.locator('#syncText')).toHaveText('Cannot synchronise – showing the device time');
    await expect(page.locator('#time')).toHaveText('22:05:10');
    await expect(page.locator('#date')).toHaveText('Friday, 15 January 2027');
    await expect(page.locator('#dstText')).toHaveText('Next clock change: Sun 28 Mar, 02:00 → 03:00 (clocks go forward 1 h)');
    await expect(page.locator('#zoneSel .name')).toHaveText('Device (Europe/Berlin)');
    await page.click('#zoneSel');
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Europe' })).toBeVisible();
    await page.keyboard.press('Escape');
  });
});
