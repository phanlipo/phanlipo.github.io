// Fahrtenbuch (trip-log): GPS trips, trips by hand, odometer, periods, vehicles, CSV
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang } from './helpers.mjs';

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const trips = page => page.evaluate(() => JSON.parse(localStorage.getItem('trip-log.trips.v1') || '[]'));

/** Fills the trip dialog by hand (only the given fields) and saves */
async function fillTrip(page, f) {
  const dlg = page.locator('#tripDlg');
  await expect(dlg).toBeVisible();
  if (f.date) await page.fill('#fDate', f.date);
  if (f.start) await page.fill('#fStart', f.start);
  if (f.end) await page.fill('#fEnd', f.end);
  if (f.odoStart != null) await page.fill('#fOdoStart', f.odoStart);
  if (f.odoEnd != null) await page.fill('#fOdoEnd', f.odoEnd);
  if (f.km != null) await page.fill('#fKm', f.km);
  if (f.from != null) await page.fill('#fFrom', f.from);
  if (f.to != null) await page.fill('#fTo', f.to);
  if (f.purpose) await page.locator(`#fPurpose [data-p="${f.purpose}"]`).click();
  if (f.reason != null) await page.fill('#fReason', f.reason);
}

test.describe('GPS', () => {
  test.use({ geolocation: { latitude: 50.7, longitude: 7.1, accuracy: 5 }, permissions: ['geolocation'] });

  test('records a trip, prefills the form, learns the places and survives a reload', async ({ page, context }) => {
    await page.goto('/trip-log/');
    await page.click('#btnGps');
    await expect(page.locator('#recBox')).toBeVisible();
    await expect(page.locator('#recStatusText')).toHaveText('GPS ± 5 m · App geöffnet lassen');
    expect(await page.evaluate(() => Tools.wakeLock.reasons())).toContain('recording');
    // inaccurate fixes and small jitter add nothing
    await context.setGeolocation({ latitude: 50.75, longitude: 7.1, accuracy: 300 });
    await expect(page.locator('#recStatusText')).toContainText('GPS ungenau (± 300 m)');
    await context.setGeolocation({ latitude: 50.70005, longitude: 7.1, accuracy: 5 });
    await expect(page.locator('#recStatusText')).toHaveText('GPS ± 5 m · App geöffnet lassen');
    await expect(page.locator('#recKm')).toHaveText('0,0');
    await context.setGeolocation({ latitude: 50.71, longitude: 7.1, accuracy: 5 });
    await expect(page.locator('#recKm')).toHaveText('1,1');
    // a reload keeps the trip and goes on recording
    await page.reload();
    await expect(page.locator('#recBox')).toBeVisible();
    await expect(page.locator('#recKm')).toHaveText('1,1');
    await context.setGeolocation({ latitude: 50.72, longitude: 7.1, accuracy: 5 });
    await expect(page.locator('#recKm')).toHaveText('2,2');

    await page.click('#btnStop');
    await expect(page.locator('#tripDlg')).toBeVisible();
    await expect(page.locator('#tripH')).toHaveText('Fahrt eintragen');
    await expect(page.locator('#fKm')).toHaveValue('2,2');
    await expect(page.locator('#fDate')).toHaveValue(ymd(new Date()));
    await expect(page.locator('#fStart')).toHaveValue(/^\d\d:\d\d$/);
    await expect(page.locator('#fGpsHint')).toHaveText('GPS hat 2,2 km gemessen.');
    // odometer start → end follows the GPS distance; a real end reading sets the km
    await page.fill('#fOdoStart', '10000');
    await expect(page.locator('#fOdoEnd')).toHaveValue('10002,2');
    await page.fill('#fOdoEnd', '10003');
    await expect(page.locator('#fKm')).toHaveValue('3');
    await fillTrip(page, { from: 'Büro', to: 'Kunde Meier', reason: 'Wartung' });
    await page.click('#btnSave');
    await expect(page.locator('#tripDlg')).toBeHidden();
    await expect(page.locator('#idleBox')).toBeVisible();
    await expect(page.locator('#list li .name')).toHaveText(['Büro → Kunde Meier']);
    await expect(page.locator('#list li .km')).toHaveText(['3,0 km']);
    await expect(page.locator('#list li .meta')).toContainText(['Dienstlich · GPS']);
    await expect(page.locator('#sumBusiness')).toHaveText('3,0');
    expect(await page.evaluate(() => localStorage.getItem('trip-log.recording.v1'))).toBeNull();
    const [tr] = await trips(page);
    expect(tr).toMatchObject({ km: 3, odoStart: 10000, odoEnd: 10003, from: 'Büro', to: 'Kunde Meier', purpose: 'business', gps: true, gpsKm: 2.2, edited: null });
    const places = await page.evaluate(() => JSON.parse(localStorage.getItem('trip-log.places.v1')));
    expect(places).toEqual([{ name: 'Büro', lat: 50.7, lon: 7.1 }, { name: 'Kunde Meier', lat: 50.72, lon: 7.1 }]);

    // next trip from near the customer: names come back, odometer goes on from the last trip
    await context.setGeolocation({ latitude: 50.7201, longitude: 7.1, accuracy: 5 });
    await page.click('#btnGps');
    await expect(page.locator('#recStatusText')).toHaveText('GPS ± 5 m · App geöffnet lassen');
    await context.setGeolocation({ latitude: 50.70005, longitude: 7.1, accuracy: 5 });
    await expect(page.locator('#recKm')).toHaveText('2,2');
    await page.click('#btnStop');
    await expect(page.locator('#fFrom')).toHaveValue('Kunde Meier');
    await expect(page.locator('#fTo')).toHaveValue('Büro');
    await expect(page.locator('#fOdoStart')).toHaveValue('10003');
    await expect(page.locator('#fOdoEnd')).toHaveValue('10005,2');
    // cancelling keeps the finished trip; it can be added later or discarded
    await page.locator('#tripDlg .dialog-actions [data-close]').click();
    await expect(page.locator('#btnEnter')).toBeVisible();
    await expect(page.locator('#recStatusText')).toHaveText('Fahrt beendet – noch nicht eingetragen.');
    await page.reload();
    await expect(page.locator('#btnEnter')).toBeVisible();
    await expect(page.locator('#recKm')).toHaveText('2,2');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnDiscard');
    await expect(page.locator('#idleBox')).toBeVisible();
    expect(await trips(page)).toHaveLength(1);
  });

  test('the shortcut starts a GPS trip', async ({ page }) => {
    await page.goto('/trip-log/?shortcut=gps');
    await expect(page.locator('#recBox')).toBeVisible();
    await expect(page.locator('#recStatusText')).toHaveText('GPS ± 5 m · App geöffnet lassen');
  });
});

test('without location permission the recording ends with a hint', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.watchPosition = (_ok, err) => { setTimeout(() => err({ code: 1, message: 'denied' }), 10); return 1; };
  });
  await page.goto('/trip-log/');
  await page.click('#btnGps');
  await expect(page.locator('#message')).toHaveText('Standort nicht erlaubt. In den Browser-Einstellungen für diese Seite erlauben.');
  await expect(page.locator('#idleBox')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('trip-log.recording.v1'))).toBeNull();
});

test('trips by hand: odometer suggestion, checks, change mark, delete with undo', async ({ page }) => {
  await page.goto('/trip-log/');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#listTools')).toBeHidden();
  const today = ymd(new Date());
  await page.click('#btnManual');
  await expect(page.locator('#fDate')).toHaveValue(today);
  await expect(page.locator('#fOdoStart')).toHaveValue('');
  // nothing given → error
  await page.click('#btnSave');
  await expect(page.locator('#fErr')).toHaveText('Bitte die gefahrenen km (mehr als 0, höchstens 5000) oder beide km-Stände eintragen.');
  await fillTrip(page, { odoStart: '52000', odoEnd: '51990' });
  await page.click('#btnSave');
  await expect(page.locator('#fErr')).toHaveText('Der km-Stand am Ende ist kleiner als zu Beginn.');
  await fillTrip(page, { odoEnd: '52012,5', start: '07:30', end: '07:55', from: 'Zuhause', to: 'Werk', purpose: 'commute' });
  await expect(page.locator('#fKm')).toHaveValue('12,5');
  await page.click('#btnSave');
  await expect(page.locator('#list li .name')).toHaveText(['Zuhause → Werk']);
  await expect(page.locator('#list li .meta')).toContainText([/07:30–07:55 · Arbeitsweg$/]);

  // the next trip starts where the last one ended
  await page.click('#btnManual');
  await expect(page.locator('#fOdoStart')).toHaveValue('52012,5');
  await expect(page.locator('#fFrom')).toHaveValue('Werk');
  await expect(page.locator('#fPurpose [data-p="commute"]')).toHaveAttribute('aria-pressed', 'true');
  await fillTrip(page, { km: '40', to: 'Baumarkt', purpose: 'private', start: '17:00' });
  await expect(page.locator('#fOdoEnd')).toHaveValue('52052,5');
  await page.click('#btnSave');
  await expect(page.locator('#list li .name')).toHaveText(['Werk → Baumarkt', 'Zuhause → Werk']);
  await expect(page.locator('#sumAll')).toHaveText('52,5');
  await expect(page.locator('#sumPrivate')).toHaveText('40,0');
  await expect(page.locator('#sumCommute')).toHaveText('12,5');
  await expect(page.locator('#sumInfo')).toHaveText('2 Fahrten');

  // open, save unchanged → no mark; change → "geändert"
  await page.locator('#list li .open').nth(1).click();
  await expect(page.locator('#tripH')).toHaveText('Fahrt ändern');
  await page.click('#btnSave');
  expect((await trips(page)).every(x => x.edited === null)).toBe(true);
  await page.locator('#list li .open').nth(1).click();
  await fillTrip(page, { reason: 'Frühschicht' });
  await page.click('#btnSave');
  await expect(page.locator('#list li .meta').nth(1)).toHaveText(/Arbeitsweg · geändert$/);

  // delete one at once, undo brings it back
  await page.locator('#list li .open').first().click();
  await page.click('#btnDel');
  await expect(page.locator('#list li')).toHaveCount(1);
  await page.locator('#toast .toast-action').click();
  await expect(page.locator('#list li')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('#list li')).toHaveCount(2);
  expect((await trips(page)).map(x => x.km).sort()).toEqual([12.5, 40]);
});

test('periods, a trip in another year, rate and CSV', async ({ page }) => {
  await page.goto('/trip-log/');
  const y = new Date().getFullYear();
  await page.click('#btnManual');
  await fillTrip(page, { date: `${y - 1}-03-04`, km: '120,4', from: 'A', to: 'B;C', reason: 'Messe "Auto"' });
  await page.click('#btnSave');
  // saved outside this month: the list switches to a period that shows it
  await expect(page.locator('#period [data-p="lastYear"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#list li')).toHaveCount(1);
  await page.locator('#period [data-p="month"]').click();
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#period [data-p="all"]').click();
  await expect(page.locator('#list li')).toHaveCount(1);

  await openMenuAt(page, '#appMenu summary');
  await page.locator('#appMenu summary', { hasText: 'Fahrzeuge & Einstellungen' }).click();
  await page.fill('#rate', '0,30');
  await page.locator('#rate').blur();
  await closeMenu(page);
  await expect(page.locator('#sumInfo')).toHaveText('1 Fahrt · dienstlich 36,12 € bei 0,30 € je km');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
  expect(dl.suggestedFilename()).toBe('fahrtenbuch-alle.csv');
  const csv = readFileSync(await dl.path(), 'utf8');
  expect(csv).toBe('\ufeffDatum;Abfahrt;Ankunft;Fahrzeug;km-Stand Beginn;km-Stand Ende;km;Von;Nach;Zweck;Anlass;Notiz;Erfasst;Geändert\r\n' +
    `${y - 1}-03-04;;;;;;120,4;A;"B;C";Dienstlich;"Messe ""Auto""";;von Hand;\r\n`);

  // the printout holds the table of the period
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('#printOut tr')).toHaveCount(2);
  await expect(page.locator('#printOut td').nth(4)).toHaveText('120,4');
  await expect(page.locator('main')).toBeHidden();
});

test('vehicles: own odometer, filter and per-vehicle suggestion', async ({ page }) => {
  await page.goto('/trip-log/');
  await page.click('#btnManual');
  await fillTrip(page, { km: '5' });
  await page.click('#btnSave');
  const answers = ['Golf', '80000', 'Transporter', '15000'];
  await onDialog(page, d => d.accept(answers.shift()));
  await openMenuAt(page, '#appMenu summary');
  await page.locator('#appMenu summary', { hasText: 'Fahrzeuge & Einstellungen' }).click();
  await page.click('#btnAddVeh');
  await expect(page.locator('#vehList li .name')).toHaveText(['Golf']);
  // the trip from before belongs to the first vehicle
  await expect(page.locator('#vehList li .meta')).toHaveText(['1 Fahrt']);
  await page.click('#btnAddVeh');
  await expect(page.locator('#vehList li .name')).toHaveText(['Golf', 'Transporter']);
  await closeMenu(page);
  await expect(page.locator('#vehWrap')).toBeVisible();
  await expect(page.locator('#filterWrap')).toBeVisible();

  await page.selectOption('#vehicle', { label: 'Transporter' });
  await page.click('#btnManual');
  await expect(page.locator('#fVehicle')).toHaveValue(await page.locator('#vehicle').inputValue());
  await expect(page.locator('#fOdoStart')).toHaveValue('15000');
  // Golf: its trip had no odometer, so the reading given when it was added
  await page.selectOption('#fVehicle', { label: 'Golf' });
  await expect(page.locator('#fOdoStart')).toHaveValue('80000');
  await page.selectOption('#fVehicle', { label: 'Transporter' });
  await fillTrip(page, { km: '30' });
  await page.click('#btnSave');
  await expect(page.locator('#list li')).toHaveCount(2);
  await page.selectOption('#filterVeh', { label: 'Transporter' });
  await expect(page.locator('#list li')).toHaveCount(1);
  await expect(page.locator('#sumAll')).toHaveText('30,0');
  await page.reload();
  await expect(page.locator('#filterVeh option:checked')).toHaveText('Transporter');
  await expect(page.locator('#list li .meta')).toContainText([/Transporter$/]);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts and CSV follow the language', async ({ page }) => {
    await page.goto('/trip-log/');
    await expect(page.locator('#btnGps')).toHaveText('Start GPS trip');
    await page.click('#btnManual');
    await expect(page.locator('#tripH')).toHaveText('Add trip');
    await fillTrip(page, { km: '12.5', to: 'Office', purpose: 'private' });
    await page.click('#btnSave');
    await expect(page.locator('#list li .name')).toHaveText(['Office']);
    await expect(page.locator('#list li .km')).toHaveText(['12.5 km']);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
    const csv = readFileSync(await dl.path(), 'utf8').split('\r\n');
    expect(csv[0]).toBe('\ufeffDate,Departure,Arrival,Vehicle,Odometer start,Odometer end,km,From,To,Purpose,Reason,Note,Recorded,Changed');
    expect(csv[1]).toMatch(/^\d{4}-\d\d-\d\d,,,,,,12\.5,,Office,Private,,,by hand,$/);
    await switchLang(page, 'de');
    await expect(page.locator('#list li .km')).toHaveText(['12,5 km']);
    await expect(page.locator('#btnGps')).toHaveText('GPS-Fahrt starten');
  });
});
