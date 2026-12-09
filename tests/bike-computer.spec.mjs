// Fahrradcomputer (bike-computer): GPS ride, pause/resume, reload, end with undo, history, GPX, settings
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, switchLang } from './helpers.mjs';

const field = (page, i) => page.locator(`#fields .field:nth-child(${i + 1})`);
const rides = page => page.evaluate(() => JSON.parse(localStorage.getItem('bike-computer.rides.v1') || '[]'));
// 0.01° latitude = 1111.95 m (R = 6371008.8 m)
const STEP = 1111.95;

test.describe('GPS', () => {
  test.use({ geolocation: { latitude: 50.7, longitude: 7.1, accuracy: 5 }, permissions: ['geolocation'] });

  test('records a ride, pauses without counting the gap, survives a reload and saves it with undo', async ({ page, context }) => {
    await page.goto('/bike-computer/');
    await expect(page.locator('#statusText')).toHaveText('Bereit');
    await expect(field(page, 0).locator('.f-label')).toHaveText('Strecke');
    await expect(field(page, 0).locator('b')).toHaveText('0,00');
    await page.click('#btnStart');
    await expect(page.locator('#statusText')).toHaveText(/^GPS ± 5 m/);
    await expect(page.locator('#btnStart')).toBeHidden();
    await context.setGeolocation({ latitude: 50.71, longitude: 7.1, accuracy: 5 });
    await expect(field(page, 0).locator('b')).toHaveText('1,11');
    // jitter within the accuracy adds nothing
    await context.setGeolocation({ latitude: 50.71002, longitude: 7.1, accuracy: 5 });
    await context.setGeolocation({ latitude: 50.71, longitude: 7.1, accuracy: 5 });
    await expect(field(page, 0).locator('b')).toHaveText('1,11');
    // a weak fix is ignored and shown
    await context.setGeolocation({ latitude: 50.9, longitude: 7.1, accuracy: 200 });
    await expect(page.locator('#statusText')).toHaveText('GPS ungenau (± 200 m)');
    await expect(field(page, 0).locator('b')).toHaveText('1,11');

    await page.click('#btnPause');
    await expect(page.locator('#statusText')).toHaveText('Pausiert');
    await expect(page.locator('#btnResume')).toBeVisible();
    await page.reload();
    await expect(page.locator('#statusText')).toHaveText('Pausiert');
    await expect(field(page, 0).locator('b')).toHaveText('1,11');
    // moved elsewhere during the pause: the gap does not count
    await context.setGeolocation({ latitude: 50.75, longitude: 7.1, accuracy: 5 });
    await page.click('#btnResume');
    await expect(page.locator('#statusText')).toHaveText(/^GPS ± 5 m/);
    await context.setGeolocation({ latitude: 50.76, longitude: 7.1, accuracy: 5 });
    await expect(field(page, 0).locator('b')).toHaveText('2,22');
    // a reload keeps recording
    await page.reload();
    await expect(page.locator('#btnPause')).toBeVisible();
    await context.setGeolocation({ latitude: 50.77, longitude: 7.1, accuracy: 5 });
    await expect(field(page, 0).locator('b')).toHaveText('3,34');

    await page.click('#btnEnd');
    await expect(page.locator('#statusText')).toHaveText('Fahrt beendet');
    await expect(page.locator('#btnStart')).toBeVisible();
    let saved = await rides(page);
    expect(saved).toHaveLength(1);
    expect(saved[0].dist).toBe(Math.round(3 * STEP));
    // track: two segments (start, after the pause)
    expect(saved[0].track.map(p => [p[0], p[4] || 0])).toEqual([[50.7, 1], [50.71, 0], [50.75, 1], [50.76, 0], [50.77, 0]]);
    // undo puts the ride back to "paused"
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#statusText')).toHaveText('Pausiert');
    expect(await rides(page)).toHaveLength(0);
    await page.click('#btnEnd');
    await expect.poll(() => rides(page).then(r => r.length)).toBe(1);
    // the history in the menu
    await openMenuAt(page, '#histList');
    await expect(page.locator('#totRides')).toHaveText('1');
    await expect(page.locator('#histList .km')).toHaveText(['3,34 km']);
  });

  test('a ride under 50 m is not saved', async ({ page }) => {
    await page.goto('/bike-computer/');
    await page.click('#btnStart');
    await expect(page.locator('#statusText')).toHaveText(/^GPS ± 5 m/);
    await page.click('#btnEnd');
    await expect(page.locator('.toast').filter({ hasText: 'Unter 50 m – nicht gespeichert' })).toBeVisible();
    await expect(page.locator('#statusText')).toHaveText('Bereit');
    expect(await rides(page)).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('bike-computer.ride.v1'))).toBeNull();
  });

  test('the app shortcut starts a ride', async ({ page }) => {
    await page.goto('/bike-computer/?shortcut=start');
    await expect(page.locator('#btnPause')).toBeVisible();
    await expect(page.locator('#statusText')).toHaveText(/^GPS ± 5 m/);
  });
});

test('denied location discards the empty ride and says why', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.watchPosition = (_ok, err) => { setTimeout(() => err({ code: 1, message: 'denied' }), 10); return 1; };
    navigator.geolocation.clearWatch = () => {};
  });
  await page.goto('/bike-computer/');
  await page.click('#btnStart');
  await expect(page.locator('#statusText')).toHaveText('Standort nicht erlaubt – in den Browser-Einstellungen freigeben');
  await expect(page.locator('#btnStart')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bike-computer.ride.v1'))).toBeNull();
});

test.describe('history', () => {
  const T0 = Date.UTC(2026, 5, 14, 8, 0, 0);
  const RIDE = { id: 'r1', t0: T0, t1: T0 + 7200000, dist: 42195, moveMs: 5400000, max: 12.5, up: 312, down: 298,
    track: [[50.7, 7.1, 60, 0, 1], [50.71, 7.1, 70, 120], [50.72, 7.1, null, 240, 1]] };
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(r => { if (!localStorage.getItem('bike-computer.rides.v1')) localStorage.setItem('bike-computer.rides.v1', JSON.stringify(r)); },
      [RIDE, { id: 'r0', t0: T0 - 86400000, t1: T0 - 86400000 + 600000, dist: 3000, moveMs: 600000, max: 6, up: 0, down: 0, track: null }]);
    await page.goto('/bike-computer/');
  });

  test('totals, details, GPX and delete with undo', async ({ page }) => {
    await openMenuAt(page, '#histList');
    await expect(page.locator('#totRides')).toHaveText('2');
    await expect(page.locator('#totDist')).toHaveText('45');
    await expect(page.locator('#totTime')).toHaveText('1:40 h');
    await expect(page.locator('#histList .km')).toHaveText(['42,20 km', '3,00 km']);
    // 42.195 km in 1.5 h = 28.13 km/h
    await expect(page.locator('#histList .meta').first()).toHaveText('1:30 h · Ø 28,1 km/h · ↑ 312 m');
    await page.locator('#histList button.open').first().click();
    const dlg = page.locator('#rideDlg');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.stat-box b')).toHaveText(['42,20 km', '1:30:00', '28,1 km/h', '45,0 km/h', '312 m', '298 m', '2:00:00']);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnGpx')]);
    expect(dl.suggestedFilename()).toMatch(/^fahrt-2026-06-14-\d{4}\.gpx$/);
    const xml = readFileSync(await dl.path(), 'utf8');
    expect(xml).toContain('<gpx version="1.1" creator="phanlipo.github.io bike-computer" xmlns="http://www.topografix.com/GPX/1/1">');
    expect(xml.match(/<trkseg>/g)).toHaveLength(2);
    expect(xml).toContain('<trkpt lat="50.71" lon="7.1"><ele>70</ele><time>2026-06-14T08:02:00.000Z</time></trkpt>');
    expect(xml).toContain('<trkpt lat="50.72" lon="7.1"><time>2026-06-14T08:04:00.000Z</time></trkpt>');

    await page.click('#btnRideDel');
    await expect(dlg).toBeHidden();
    await expect(page.locator('#histList li')).toHaveCount(1);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#histList li')).toHaveCount(2);
    expect((await rides(page)).map(r => r.id)).toEqual(['r1', 'r0']);

    // a ride without track: no GPX, but a note
    await page.locator('#histList button.open').nth(1).click();
    await expect(page.locator('#btnGpx')).toBeHidden();
    await expect(page.locator('#rideNoTrack')).toBeVisible();
  });

  test('units, fields and auto-pause are saved; English labels', async ({ page }) => {
    await openMenuAt(page, '#units');
    await page.locator('#units [data-u="imperial"]').click();
    await page.selectOption('#fSel5', 'odo');
    await page.uncheck('#optAuto');
    await closeMenu(page);
    await page.reload();
    await expect(page.locator('#speedUnit')).toHaveText('mph');
    await expect(field(page, 0).locator('.f-val>span')).toHaveText('mi');
    // 45.195 km = 28.1 mi
    await expect(field(page, 5).locator('.f-label')).toHaveText('Gesamt-mi');
    await expect(field(page, 5).locator('b')).toHaveText('28,1');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bike-computer.settings.v1'))))
      .toEqual({ units: 'imperial', autoPause: false, fields: ['dist', 'time', 'avg', 'max', 'ascent', 'odo'] });
    await switchLang(page, 'en');
    await expect(field(page, 0).locator('.f-label')).toHaveText('Distance');
    await expect(field(page, 5).locator('.f-label')).toHaveText('Odometer');
    await expect(page.locator('#statusText')).toHaveText('Ready');
    await expect(page.locator('#btnStart')).toHaveText('Start ride');
  });
});
