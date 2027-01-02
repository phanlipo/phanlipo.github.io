// Wetter & Radar: RADOLAN projection against PROJ, radar decoding, nowcast "rain in N minutes" from a moving rain band,
// radar drawn at the right place on the map, first start with only the form (no requests), places (coordinates,
// search, location, rename, remove with undo), forecast, warnings, offline copy, map only after consent, English.
// Bright Sky and Nominatim are stand-ins (weather-mock.mjs).
import { test, expect, openMenuAt, onDialog, switchLang, axe, diagText } from './helpers.mjs';
import { mockWeather, band, grid, WEATHER_PROBLEMS, NOW, PLACE } from './weather-mock.mjs';

const URL_ = '/weather/';
test.use({ allowedProblems: WEATHER_PROBLEMS, timezoneId: 'Europe/Berlin' });

async function seed(page, { places = [{ id: 'bs', name: 'Braunschweig', ...PLACE }], settings = { current: 'bs', map: false, auto: true }, view } = {}) {
  await page.addInitScript(([p, s, v]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('weather.places.v1', JSON.stringify(p));
    localStorage.setItem('weather.settings.v1', JSON.stringify(s));
    if (v) localStorage.setItem('weather.view.v1', JSON.stringify(v));
  }, [places, settings, view || null]);
}
async function start(page, opts = {}) {
  await page.clock.setFixedTime(NOW);
  const seen = await mockWeather(page, opts.mock || {});
  await seed(page, opts);
  await page.goto(URL_);
  return seen;
}

test.describe('projection and decoding', () => {
  test.beforeEach(async ({ page }) => { await page.goto(URL_); });

  test('grid positions match PROJ (DE1200, polar stereographic on WGS84)', async ({ page }) => {
    const r = await page.evaluate(() => ({
      berlin: Radar.toGrid(52.52, 13.4), nw: Radar.toGrid(55.86209, 1.4633), se: Radar.toGrid(45.68461, 16.58087),
      back: Radar.toLatLon(400, 700), box: Radar.bboxAround([{ lat: 52.52, lon: 13.4 }], 100), out: Radar.bboxAround([{ lat: 30, lon: -40 }], 10),
    }));
    // reference values: pyproj with +proj=stere +lat_0=90 +lat_ts=60 +lon_0=10 +a=6378137 +b=6356752.3142451802 +x_0=543196.835 +y_0=3622588.862
    expect(r.berlin.x).toBeCloseTo(783.1499, 3); expect(r.berlin.y).toBeCloseTo(416.2807, 3);
    // corners of the grid as Bright Sky gives them: the outer edges of the pixels
    expect(r.nw.x).toBeCloseTo(-0.5, 2); expect(r.nw.y).toBeCloseTo(-0.5, 2);
    expect(r.se.x).toBeCloseTo(1099.5, 2); expect(r.se.y).toBeCloseTo(1199.5, 2);
    // independent forward formula (weather-mock.mjs) on the inverse
    const g = grid(r.back.lat, r.back.lon);
    expect(g.x).toBeCloseTo(400, 6); expect(g.y).toBeCloseTo(700, 6);
    // same box as Bright Sky's answer for lat 52.52, lon 13.4, distance 100 km: [316, 683, 516, 883]
    expect(r.box).toEqual([316, 683, 517, 884]);
    expect(r.out).toBeNull();
  });

  test('decodes zlib uint16 frames into colour levels, keeps the strongest cell when coarsened, rain at the place', async ({ page }) => {
    const { radarAnswer } = await import('./weather-mock.mjs');
    const p = grid(PLACE.lat, PLACE.lon), col = Math.round(p.x), row = Math.round(p.y);
    const bbox = [row - 3, col - 3, row + 3, col + 3];
    // 0.6 mm/h at the place, 30 mm/h one cell east of it; second frame dry
    const json = radarAnswer(bbox, NOW - 5 * 60000, NOW, NOW - 5 * 60000, (c, r, t) => t < NOW && r === row ? (c === col ? 0.6 : c === col + 1 ? 30 : 0) : 0);
    const r = await page.evaluate(async ([json, bbox, place]) => {
      const fr = await Radar.frames(json, bbox, 1, place), co = await Radar.frames(json, bbox, 2, place);
      return { n: fr.length, at: fr.map(f => f.at), measured: fr.map(f => f.measured), lv: Array.from(fr[0].levels.slice(21, 28)), w: co[0].w, co: Array.from(co[0].levels) };
    }, [json, bbox, PLACE]);
    expect(r.n).toBe(2);
    expect(r.measured).toEqual([true, false]);
    // 0.6 mm/h → 5 (0.05 mm in 5 min) → 0.6 mm/h back; dry afterwards
    expect(r.at).toEqual([0.6, 0]);
    // row 3 of the box: levels 0.5–1 → 2, 20–50 → 7
    expect(r.lv).toEqual([0, 0, 0, 2, 7, 0, 0]);
    // 7×7 with step 2 → 4×4: column 3 falls into block 1, column 4 into block 2 (row 3 → block row 1)
    expect(r.w).toBe(4);
    expect(r.co[1 * 4 + 1]).toBe(2);
    expect(r.co[1 * 4 + 2]).toBe(7);
    expect(r.co.filter(v => v).length).toBe(2);
    // strongest of a block: a box starting one column later puts both cells into block 1
    const bbox2 = [row - 3, col - 2, row + 3, col + 4];
    const json2 = radarAnswer(bbox2, NOW, NOW, NOW, (c, r) => r === row ? (c === col ? 0.6 : c === col + 1 ? 30 : 0) : 0);
    const r2 = await page.evaluate(async ([json, bbox, place]) => Array.from((await Radar.frames(json, bbox, 2, place))[0].levels), [json2, bbox2, PLACE]);
    expect(r2.filter(v => v)).toEqual([7]);
    expect(r2[1 * 4 + 1]).toBe(7);
  });
});

test.describe('first start', () => {
  test('only the form, nothing loads; coordinates add the place and load weather, warnings and radar', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    const seen = await mockWeather(page, { rain: band({ arrive: 25 * 60000 }) });
    await page.goto(URL_);
    await expect(page.getByRole('heading', { name: 'Für welchen Ort?' })).toBeVisible();
    await expect(page.locator('#nowCard')).toBeHidden();
    await expect(page.locator('#radarCard')).toBeHidden();
    await expect(page.locator('#btnRefresh')).toBeHidden();
    expect(seen).toEqual([]);
    await page.getByLabel('Ort, Adresse oder Koordinaten').fill('52,27 10,52');
    await page.getByRole('button', { name: 'Suchen' }).click();
    await expect(page.locator('#setupCard')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Koordinaten 52,27, 10,52' })).toHaveAttribute('aria-pressed', 'true');
    // Nominatim not asked for coordinates
    expect(seen.some(u => u.includes('nominatim'))).toBe(false);
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    await expect(page.locator('#nowCond')).toHaveText('Bewölkt');
    await expect(page.locator('#nowGrid')).toContainText('14 km/h W');
    await expect(page.locator('#nowGrid')).toContainText('1.018 hPa');
    await expect(page.locator('#station')).toHaveText('Messstation Braunschweig (6 km entfernt) · 12:50');
    await expect(page.locator('.alert b')).toHaveText('Amtliche WARNUNG vor FROST');
    await expect(page.locator('.alert small')).toHaveText('bis Morgen 10:00');
    // band front 25 minutes away: rain from 13:25 local time
    await expect(page.locator('#rainNotice')).toHaveText('Regen ab etwa 13:25 Uhr (in 25 Min.).');
    // requests: rounded coordinates only, radar for a box, forecast for 11 days
    expect(seen).toContain('/current_weather?lat=52.27&lon=10.52');
    expect(seen).toContain('/alerts?lat=52.27&lon=10.52');
    expect(seen).toContain('/weather?lat=52.27&lon=10.52&date=2026-12-05T23:00:00Z&last_date=2026-12-16T23:00:00Z');
    expect(seen.find(u => u.startsWith('/radar?'))).toMatch(/^\/radar\?bbox=\d+,\d+,\d+,\d+&date=2026-12-06T10:55:00Z&last_date=2026-12-06T14:05:00Z$/);
    // stored for the next start
    const places = await page.evaluate(() => JSON.parse(localStorage.getItem('weather.places.v1')));
    expect(places).toEqual([expect.objectContaining({ lat: 52.27, lon: 10.52 })]);
  });

  test('search through Nominatim and pick a result', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    const seen = await mockWeather(page, { places: [{ lat: '52.2646577', lon: '10.5236066', name: 'Braunschweig', display_name: 'Braunschweig, Niedersachsen, Deutschland' }] });
    await page.goto(URL_);
    await page.getByLabel('Ort, Adresse oder Koordinaten').fill('Braunschweig');
    await page.getByRole('button', { name: 'Suchen' }).click();
    await page.getByRole('button', { name: /Braunschweig, Niedersachsen/ }).click();
    await expect(page.getByRole('button', { name: 'Braunschweig', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(seen.find(u => u.includes('nominatim'))).toContain('q=Braunschweig');
    // stored rounded to 3 decimals
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('weather.places.v1'))[0])).toMatchObject({ name: 'Braunschweig', lat: 52.265, lon: 10.524 });
    await expect(page.locator('#nowTemp')).toHaveText('3°');
  });

  test('my location: rounded to about 1 km; denied gives a hint', async ({ page, context }) => {
    await page.clock.setFixedTime(NOW);
    const seen = await mockWeather(page);
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 52.26789, longitude: 10.52345 });
    await page.goto(URL_);
    await page.getByRole('button', { name: 'Mein Standort' }).click();
    await expect(page.getByRole('button', { name: 'Mein Standort' })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('weather.places.v1'))[0])).toMatchObject({ lat: 52.27, lon: 10.52 });
    expect(seen).toContain('/current_weather?lat=52.27&lon=10.52');
    // the position never appears in the diagnostics
    expect(await diagText(page)).not.toContain('52.26');
  });
});

test.describe('weather', () => {
  test('48 hours and 10 days from the forecast, values recomputed', async ({ page }) => {
    await start(page);
    // first hour shown: the hour of "now" (13:00 local) and onward
    await expect(page.locator('#hours .h-time').first()).toHaveText('13:00');
    await expect(page.locator('#hours li:not(.day)')).toHaveCount(48);
    // day separators "Morgen" and the weekday after it
    await expect(page.locator('#hours li.day')).toHaveText(['Morgen', 'Di']);
    // rain on day 2 from 10 to 15 h, 0.8 mm each hour → 4.8 mm, 80 %
    const days = page.locator('#days li');
    await expect(days).toHaveCount(10);
    await expect(days.nth(1).locator('.d-name > span')).toHaveText('Morgen');
    await expect(days.nth(1).locator('.d-rain')).toHaveText('80 %4,8 mm');
    await expect(days.nth(1).locator('.sr-only')).toHaveText('Regen');
    // temperature 2 + 0.5·day + 4·sin((h − 9)/24·2π) by local hour h: today (from 12 h local) at most 2 + 4 = 6° (15 h);
    // tomorrow at least 2.5 − 4 = −1.5° (3 h), shown rounded as −2°
    await expect(days.nth(0).locator('.d-temp > b:last-child')).toHaveText('6°');
    await expect(days.nth(1).locator('.d-temp .lo')).toHaveText('−2°');
    await expect(page.locator('#status')).toContainText('Stand 13:00');
  });

  test.describe(() => {
  // A phone widens its layout viewport to everything that sticks out: the hidden texts in the hour strip
  // (.sr-only, position absolute) must stay inside the strip instead of making the page 3000 px wide
  test.use({ viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true });
  test('with data loaded the page fits a phone: no sideways scrolling, no empty space below', async ({ page }) => {
    await start(page, { mock: { rain: band() } });
    await expect(page.locator('#hours li:not(.day)')).toHaveCount(48);
    await expect(page.locator('#days li')).toHaveCount(10);
    const m = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, iw: innerWidth,
      h: document.documentElement.scrollHeight, body: Math.ceil(document.body.getBoundingClientRect().bottom + scrollY) }));
    expect(m.w).toBeLessThanOrEqual(375);
    expect(m.iw).toBe(375);
    expect(m.h).toBeLessThanOrEqual(Math.max(800, m.body));
  });
  });

  test.describe(() => {
  // Bright Sky answers 404 when no station is near; the browser logs that
  test.use({ allowedProblems: new RegExp(WEATHER_PROBLEMS.source + '|status of 404') });
  test('no station nearby: forecast only, with a note', async ({ page }) => {
    await start(page, { mock: { current: null } });
    await expect(page.locator('#station')).toContainText('keine Messstation in der Nähe');
    await expect(page.locator('#station')).toContainText('Vorhersage für BRAUNSCHWEIG');
    await expect(page.locator('#nowTemp')).toHaveText('6°');
    await expect(page.locator('#status')).not.toContainText('fehlgeschlagen');
  });
  });

  test('offline after a visit: the last forecast with its time, no requests', async ({ page, context }) => {
    await start(page);
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    await expect(page.locator('#days li')).toHaveCount(10);
    await expect(page.locator('#status')).toContainText('Offline – Stand 13:00');
  });

  test('automatic refresh off: nothing loads until "Refresh"', async ({ page }) => {
    const seen = await start(page, { settings: { current: 'bs', map: false, auto: false } });
    await expect(page.locator('#status')).toContainText('Noch keine Daten');
    expect(seen).toEqual([]);
    await page.getByRole('button', { name: 'Aktualisieren' }).click();
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    // the place: observation, forecast, warnings, radar – plus the map layers (all warnings, cities in view)
    await expect.poll(() => seen.filter(u => u === '/alerts').length).toBe(1);
    expect(seen.filter(u => u.includes('lat=52.27&lon=10.52') || u.startsWith('/radar?')).length).toBe(4);
    expect(seen.filter(u => !u.includes('lat=52.27&lon=10.52') && !u.startsWith('/radar?') && u !== '/alerts').every(u => u.startsWith('/current_weather?'))).toBe(true);
  });
});

test.describe('radar', () => {
  test('raining now: until when; slider and play show measured and forecast times', async ({ page }) => {
    // band over the place for the next 20 minutes (front passed 10 min ago, 30 km wide, moving 1 km/min)
    await start(page, { mock: { rain: band({ arrive: -10 * 60000, width: 30 }) } });
    await expect(page.locator('#rainNotice')).toHaveText('Es regnet – voraussichtlich bis etwa 13:20 Uhr.');
    // default: latest measurement 12:55
    await expect(page.locator('#mapTime')).toHaveText('12:55 gemessen · vor 5 Min.');
    await expect(page.locator('#frame')).toHaveAttribute('max', '38');
    await page.locator('#frame').fill('20');
    await expect(page.locator('#mapTime')).toHaveText('13:35 Vorhersage · in 35 Min.');
    await expect(page.locator('#mapTime')).toHaveClass(/fc/);
    await page.getByRole('button', { name: 'Abspielen' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.locator('#mapTime')).not.toHaveText(/13:35/);
    await page.getByRole('button', { name: 'Pause' }).click();
    // nowcast bars from the latest measurement (11:55 UTC) to the last frame asked for (14:05 UTC): 27 steps of 5 min
    await expect(page.locator('#bars span')).toHaveCount(27);
  });

  test('no rain at all and a place outside the radar', async ({ page }) => {
    await start(page, { places: [{ id: 'bs', name: 'Braunschweig', ...PLACE }, { id: 'rome', name: 'Rom', lat: 41.9, lon: 12.5 }] });
    await expect(page.locator('#rainNotice')).toHaveText('Kein Regen in den nächsten 2 Stunden.');
    await page.getByRole('button', { name: 'Rom' }).click();
    await expect(page.locator('#rainNotice')).toHaveText('Kein Radar für diesen Ort (nur Deutschland und Grenzgebiete).');
  });

  test('rain is drawn where it falls (map off)', async ({ page }) => {
    // rain only in the 10 × 10 km cell block south-east of the place, measured now
    const p = grid(PLACE.lat, PLACE.lon), c0 = Math.round(p.x) + 20, r0 = Math.round(p.y) + 20;
    await start(page, { view: { lat: PLACE.lat, lon: PLACE.lon, z: 8 },
      mock: { rain: (c, r) => c >= c0 && c < c0 + 10 && r >= r0 && r < r0 + 10 ? 30 : 0 } });
    await expect(page.locator('#mapTime')).toContainText('12:55');
    const at = async (col, row) => {
      const box = await page.locator('#map').boundingBox();
      return page.evaluate(([col, row, box, pl]) => {
        const ll = Radar.toLatLon(col, row), c = RadarMap.project(pl.lat, pl.lon, 8), q = RadarMap.project(ll.lat, ll.lon, 8);
        const x = box.width / 2 + q.x - c.x, y = box.height / 2 + q.y - c.y, cv = document.getElementById('map'), k = cv.width / box.width;
        return Array.from(cv.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data);
      }, [col, row, box, PLACE]);
    };
    // 30 mm/h = level 7 (#d92626), drawn over the background
    const inside = await at(c0 + 5, r0 + 5), outside = await at(c0 - 5, r0 + 5), below = await at(c0 + 5, r0 + 15);
    expect(inside[0]).toBeGreaterThan(180); expect(inside[1]).toBeLessThan(110);
    for (const px of [outside, below]) expect(Math.abs(px[0] - px[1])).toBeLessThan(20);
  });

  test('map tiles only after switching the map on; attribution shown', async ({ page }) => {
    const tiles = [];
    await page.context().route(/^https:\/\/tile\.openstreetmap\.org\//, route => {
      tiles.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' },
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
    });
    await start(page, { settings: { current: 'bs', map: null, auto: true } });
    await expect(page.getByRole('heading', { name: 'Karte dazu laden?' })).toBeVisible();
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    expect(tiles).toEqual([]);
    await page.getByRole('button', { name: 'Karte einschalten' }).click();
    await expect(page.locator('#mapOff')).toBeHidden();
    await expect.poll(() => tiles.length).toBeGreaterThan(0);
    await expect(page.locator('#attr')).toContainText('OpenStreetMap');
  });

  test('full screen inside the page, Escape leaves it', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Vollbild' }).click();
    await expect(page.locator('body')).toHaveClass(/radar-full/);
    const box = await page.locator('#map').boundingBox();
    expect(box.height).toBeGreaterThan(500);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/radar-full/);
  });
});

test.describe('map layers', () => {
  // all warnings in Germany as Bright Sky lists them: municipality cells (8 + AGS), Berlin districts (7 + …)
  const ALL = { alerts: [
    { id: 1, severity: 'severe', onset: '2026-12-06T10:00:00+00:00', expires: '2026-12-06T18:00:00+00:00', headline_de: 'Amtliche UNWETTERWARNUNG vor GLATTEIS',
      headline_en: 'Official SEVERE WEATHER WARNING of BLACK ICE', warn_cell_ids: [803151001, 803151005, 103151000] },
    { id: 2, severity: 'minor', onset: '2026-12-06T15:00:00+00:00', expires: '2026-12-07T06:00:00+00:00', headline_de: 'Amtliche WARNUNG vor FROST',
      headline_en: 'Official WARNING of FROST', warn_cell_ids: [711000101, 711000204, 803151001] },
    { id: 3, severity: 'minor', onset: '2026-12-06T10:00:00+00:00', expires: '2026-12-06T18:00:00+00:00', headline_de: 'See', warn_cell_ids: [501000000] },
  ] };

  test('warning cells become districts; district at a point', async ({ page }) => {
    await page.goto(URL_);
    const r = await page.evaluate(all => {
      const list = Forecast.districtAlerts(all);
      return { list: list.map(a => [a.id, a.level, a.districts]), now: Forecast.districtLevels(list, Date.parse('2026-12-06T12:00:00Z')),
        later: Forecast.districtLevels(list, Date.parse('2026-12-06T16:00:00Z')), after: Forecast.districtLevels(list, Date.parse('2026-12-07T07:00:00Z')),
        bs: RadarMap.districtAt(52.264, 10.524), b: RadarMap.districtAt(52.52, 13.405), m: RadarMap.districtAt(48.137, 11.575),
        gf: RadarMap.districtAt(52.6, 10.6), rome: RadarMap.districtAt(41.9, 12.5) };
    }, ALL);
    // county cells (1…) and lakes/coast (5…) have no municipality AGS; the alert without districts drops out
    expect(r.list).toEqual([['1', 3, ['03151']], ['2', 1, ['03151', '11000']]]);
    expect(r.now).toEqual({ '03151': 3 });
    expect(r.later).toEqual({ '03151': 3, '11000': 1 });
    expect(r.after).toEqual({});
    expect(r.bs).toEqual({ ags: '03101', name: 'Braunschweig', kind: 'Kreisfreie Stadt' });
    expect(r.b.ags).toBe('11000');
    expect(r.m.ags).toBe('09162');
    expect(r.gf).toEqual({ ags: '03151', name: 'Gifhorn', kind: 'Landkreis' });
    expect(r.rome).toBeNull();
  });

  test('warnings: districts coloured by level, list with districts, tap on a district', async ({ page }) => {
    const seen = await start(page, { mock: { alertsAll: ALL }, view: { lat: PLACE.lat, lon: PLACE.lon, z: 8 },
      settings: { current: 'bs', map: false, auto: true, temps: false, warn: true } });
    await expect(page.locator('#warnAllH')).toHaveText('Warnungen in Deutschland: 2');
    expect(seen).toContain('/alerts');
    await page.locator('#warnAll summary').click();
    await expect(page.locator('#warnAllList li')).toHaveCount(2);
    await expect(page.locator('#warnAllList li').first()).toContainText('Amtliche UNWETTERWARNUNG vor GLATTEIS');
    await expect(page.locator('#warnAllList li').first()).toContainText('Unwetter · bis 19:00');
    await expect(page.locator('#warnAllList li').first()).toContainText('In Gifhorn');
    await expect(page.locator('#warnAllList li').nth(1)).toContainText('Wetterwarnung · ab 16:00');
    await expect(page.locator('#warnAllList li').nth(1)).toContainText('In 2 Kreisen: Berlin, Gifhorn');
    // pixel at a point in Gifhorn (warned, level 3 = red) and in Wolfsburg (not warned)
    await page.locator('#map').scrollIntoViewIfNeeded();
    const box = await page.locator('#map').boundingBox();
    const xy = (lat, lon) => page.evaluate(([lat, lon, box, pl]) => {
      const c = RadarMap.project(pl.lat, pl.lon, 8), q = RadarMap.project(lat, lon, 8);
      return { x: box.width / 2 + q.x - c.x, y: box.height / 2 + q.y - c.y };
    }, [lat, lon, box, PLACE]);
    const px = async (lat, lon) => {
      const p = await xy(lat, lon);
      return page.evaluate(([x, y, w]) => { const cv = document.getElementById('map'), k = cv.width / w;
        return Array.from(cv.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data); }, [p.x, p.y, box.width]);
    };
    await expect.poll(async () => (await px(52.6, 10.6))[0] - (await px(52.6, 10.6))[1]).toBeGreaterThan(60);
    const wob = await px(52.42, 10.78);
    expect(Math.abs(wob[0] - wob[1])).toBeLessThan(20);
    // tap: the district and its warnings
    const g = await xy(52.6, 10.6);
    await page.mouse.click(box.x + g.x, box.y + g.y);
    await expect(page.locator('#mapInfo')).toBeVisible();
    await expect(page.locator('#mapInfo b')).toHaveText('Landkreis Gifhorn');
    await expect(page.locator('#mapInfo li')).toHaveCount(2);
    await expect(page.locator('#mapInfo li').first()).toContainText('GLATTEIS');
    await page.getByRole('button', { name: 'Schließen' }).first().click();
    await expect(page.locator('#mapInfo')).toBeHidden();
    // a district without warning
    const w = await xy(52.42, 10.78);
    await page.mouse.click(box.x + w.x, box.y + w.y);
    await expect(page.locator('#mapInfo')).toHaveText(/Kreisfreie Stadt Wolfsburg\s*Keine Warnung/);
    // switching the layer off (layers menu next to the zoom buttons): nothing drawn, no list, remembered
    await page.getByRole('button', { name: 'Ebenen der Karte' }).click();
    await expect(page.locator('#layerPop')).toBeVisible();
    await page.getByRole('button', { name: 'Warnungen' }).click();
    await expect(page.getByRole('button', { name: 'Warnungen' })).toHaveAttribute('aria-pressed', 'false');
    // the menu stays open for more switches; Escape closes it and returns to its button
    await expect(page.locator('#layerPop')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#layerPop')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ebenen der Karte' })).toBeFocused();
    await expect(page.locator('body')).not.toHaveClass(/radar-full/);
    await expect(page.locator('#warnAll')).toBeHidden();
    const off = await px(52.6, 10.6);
    expect(Math.abs(off[0] - off[1])).toBeLessThan(20);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('weather.settings.v1')).warn)).toBe(false);
  });

  test('temperatures: only places in view, snow marked, tap shows the observation; switch off', async ({ page }) => {
    // München: −3 °C with snow; everywhere else 4 °C
    const current = url => {
      const lat = +url.searchParams.get('lat'), munich = lat === 48.137;
      return { weather: { source_id: 1, timestamp: '2026-12-06T11:50:00+00:00', temperature: munich ? -3.2 : 4.1, condition: munich ? 'snow' : 'dry',
        icon: munich ? 'snow' : 'cloudy' }, sources: [{ id: 1, station_name: munich ? 'München-Stadt' : 'Irgendwo', distance: 2000 }] };
    };
    const seen = await start(page, { mock: { current }, view: { lat: 48.137, lon: 11.575, z: 7 } });
    await expect.poll(() => seen.filter(u => u === '/current_weather?lat=48.137&lon=11.575').length).toBe(1);
    // the north is far out of view at zoom 7: Kiel, Hamburg and Rostock are not asked for
    expect(seen.some(u => /lat=(54\.323|53\.551|54\.092)&/.test(u))).toBe(false);
    // tap on the label in the middle of the map
    const box = await page.locator('#map').boundingBox();
    await expect(async () => {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator('#mapInfo b')).toHaveText('München: −3°', { timeout: 1000 });
    }).toPass();
    await expect(page.locator('#mapInfo')).toContainText('Schnee');
    await expect(page.locator('#mapInfo')).toContainText('Messstation München-Stadt · 12:50');
    // the label is drawn in the frost colour (#2563eb for −5 … 0 °C)
    const c = await page.evaluate(([x, y, w]) => { const cv = document.getElementById('map'), k = cv.width / w;
      return Array.from(cv.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data); }, [box.width / 2 + 14, box.height / 2 - 8, box.width]);
    expect(c[2]).toBeGreaterThan(200); expect(c[0]).toBeLessThan(80);
    // keyboard: Enter on the map = tap in the middle
    await page.getByRole('button', { name: 'Schließen' }).first().click();
    await page.locator('#map').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#mapInfo b')).toHaveText('München: −3°');
    // off: label and info gone, no new requests when the view moves; a tap on the map only closes the menu
    await page.getByRole('button', { name: 'Ebenen der Karte' }).click();
    await page.getByRole('button', { name: 'Temperaturen' }).click();
    await page.mouse.click(box.x + 40, box.y + box.height - 60);
    await expect(page.locator('#layerPop')).toBeHidden();
    await expect(page.locator('#btnTemps')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#tempLegend')).toBeHidden();
    const n = seen.length;
    await page.locator('#map').press('ArrowUp');
    await page.locator('#map').press('Enter');
    await expect(page.locator('#mapInfo b')).not.toHaveText(/°/);
    await page.waitForTimeout(900);
    expect(seen.slice(n).filter(u => u.startsWith('/current_weather?'))).toEqual([]);
  });
});

test.describe('places', () => {
  test('switch, rename, remove with undo; removing the last one returns to the form', async ({ page }) => {
    const seen = await start(page, { places: [{ id: 'bs', name: 'Braunschweig', ...PLACE }, { id: 'b', name: 'Berlin', lat: 52.52, lon: 13.4 }] });
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    await page.getByRole('button', { name: 'Berlin' }).click();
    // exactly the place (the temperature layer asks for the city Berlin at 52.52, 13.405 as well)
    await expect.poll(() => seen.filter(u => u === '/current_weather?lat=52.52&lon=13.4').length).toBe(1);
    await openMenuAt(page, '#placesPage summary');
    await page.locator('#placesPage summary').click();
    onDialog(page, d => d.accept('Hauptstadt'), { once: true });
    await page.getByRole('button', { name: 'Umbenennen: Berlin' }).click();
    await expect(page.locator('#placeList .name')).toHaveText(['Braunschweig', 'Hauptstadt']);
    await page.getByRole('button', { name: 'Entfernen: Hauptstadt' }).click();
    await expect(page.locator('#placeList .name')).toHaveText(['Braunschweig']);
    await page.locator('#toast').getByRole('button').click();
    await expect(page.locator('#placeList .name')).toHaveText(['Braunschweig', 'Hauptstadt']);
    await page.getByRole('button', { name: 'Entfernen: Braunschweig' }).click();
    await page.getByRole('button', { name: 'Entfernen: Hauptstadt' }).click();
    await expect(page.getByRole('heading', { name: 'Für welchen Ort?' })).toBeVisible();
    await expect(page.locator('#placeForm')).toBeVisible();
  });
});

test.describe('tomorrow in the evening', () => {
  test('from 17 h: tomorrow\'s weather and how much warmer than today; not at midday', async ({ page }) => {
    await start(page);
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    await expect(page.locator('#tmr')).toBeHidden();
  });
  test('at 19 h, with today\'s high from the morning hours', async ({ page }) => {
    await page.clock.setFixedTime(NOW + 6 * 36e5);
    await mockWeather(page);
    await seed(page);
    await page.goto(URL_);
    // highs: today 2 + 4 = 6° (15 h, loaded from midnight), tomorrow 2.5 + 4 = 6.5° → shown 7°: 1° warmer;
    // tomorrow low 2.5 − 4 = −1.5° → −2°, rain 80 %
    await expect(page.locator('#tmr .tmr-h')).toHaveText('Morgen: Regen');
    await expect(page.locator('#tmr .tmr-cmp')).toHaveText('1° wärmer als heute');
    await expect(page.locator('#tmr .tmr-sub')).toHaveText('−2° / 7° · Regen 80 %');
  });
  test.describe(() => {
    test.use({ locale: 'en-US' });
    test('colder, in English', async ({ page }) => {
      const { weatherAnswer } = await import('./weather-mock.mjs');
      const from = Date.parse('2026-12-05T23:00:00Z'), w = weatherAnswer(from);
      // tomorrow 3.5 degrees colder: high 6.5 − 3.5 = 3° against 6° today
      for (const h of w.weather) if (Date.parse(h.timestamp) >= from + 864e5) h.temperature -= 3.5;
      await page.clock.setFixedTime(NOW + 6 * 36e5);
      await mockWeather(page, { weather: w });
      await seed(page);
      await page.goto(URL_);
      await expect(page.locator('#tmr .tmr-cmp')).toHaveText('3° colder than today');
    });
  });
});

test.describe('kids mode', () => {
  test('what to wear: rules for cold, rain, snow, sun and heat; wind chill', async ({ page }) => {
    await page.goto(URL_);
    const r = await page.evaluate(() => {
      const pick = rows => Outfit.pick(Outfit.summarize(rows));
      return {
        chill: Outfit.feels(-10, 20), calm: Outfit.feels(-10, 3), warm: Outfit.feels(15, 40),
        hot: pick([{ temp: 30, wind: 5, sun: 60, icon: 'clear-day' }]),
        mild: pick([{ temp: 16, wind: 10, sun: 0, icon: 'cloudy' }]),
        wet: pick([{ temp: 11, wind: 10, rain: 1, icon: 'rain' }]),
        snow: pick([{ temp: -1, wind: 10, icon: 'snow' }]),
        storm: pick([{ temp: 22, wind: 30, gust: 70, icon: 'thunderstorm', rain: 3 }]),
        day: pick([{ temp: 8, wind: 3, sun: 0, icon: 'cloudy' }, { temp: 20, wind: 3, sun: 50, icon: 'clear-day' }]),
        night: Outfit.summarize([{ temp: 20, sun: 0, icon: 'clear-night' }]),
        nowcast: Outfit.summarize([{ temp: 12, icon: 'cloudy' }], { nowcast: { known: true, raining: false, start: 1 } }).rain,
        none: Outfit.summarize([{ temp: null }]),
      };
    });
    // Environment Canada wind chill table: −10 °C at 20 km/h ≈ −18 °C; no chill when calm or above 10 °C
    expect(r.chill).toBeCloseTo(-17.86, 1);
    expect(r.calm).toBe(-10); expect(r.warm).toBe(15);
    expect(r.hot).toEqual({ band: 'hot', precip: null, items: ['sunhat', 'sunglasses', 'tshirt', 'shorts', 'sandals', 'sunscreen'], hints: ['drink'] });
    expect(r.mild.items).toEqual(['sweater', 'trousers', 'sneakers']);
    // 11 °C, 10 km/h is felt about 10 °C: rain coat instead of jacket, rain trousers, wellies
    expect(r.wet).toMatchObject({ band: 'cool', precip: 'rain', items: ['raincoat', 'sweater', 'raintrousers', 'trousers', 'rainboots'] });
    expect(r.snow).toMatchObject({ band: 'freezing', precip: 'snow', items: ['beanie', 'scarf', 'snowsuit', 'sweater', 'gloves', 'winterboots'] });
    expect(r.storm.hints).toEqual(['storm', 'wind']);
    expect(r.storm.items).toContain('raincoat');
    // dressed for the cold morning (8 °C), warmer later: take something off
    expect(r.day).toMatchObject({ band: 'cool', hints: ['layers'] });
    expect(r.day.items).toEqual(['cap', 'jacket', 'sweater', 'trousers', 'sneakers', 'sunscreen']);
    expect(r.night).toMatchObject({ night: true, sunny: false });
    expect(r.nowcast).toBe(true);
    expect(r.none).toBeNull();
  });

  test('switch on: figure and list instead of the numbers, now/today/tomorrow, stays on after a reload', async ({ page }) => {
    await start(page);
    await expect(page.locator('#nowTemp')).toHaveText('3°');
    const btn = page.getByRole('button', { name: 'Kindermodus' });
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#kidsCard')).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    for (const id of ['#nowCard', '#radarCard', '#hourCard', '#dayCard']) await expect(page.locator(id)).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Was ziehe ich an?' })).toBeVisible();
    // now: 3.4 °C with 14.4 km/h wind is felt −0.1 °C; 0.2 mm in the last hour
    await expect(page.locator('#kidsTemp')).toHaveText('3°');
    await expect(page.locator('#kidsSay')).toHaveText('Eiskalt!mit Regen · gefühlt 0°');
    // no list: the figure shows it, its name lists the clothes
    await expect(page.getByRole('img', { name: 'Die Figur trägt: Mütze, Schal, Winterjacke, Pulli, Matschhose, Lange Hose, Handschuhe, Winterstiefel' })).toBeVisible();
    await expect(page.locator('#kidsFig svg.kid-figure')).toBeVisible();
    // tomorrow 7–19 h: 0.5 … 6.5 °C, rain at 10–15 h; rain near 0 °C counts as snow
    await page.getByRole('button', { name: 'Morgen' }).click();
    await expect(page.getByRole('button', { name: 'Morgen' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#kidsTemp')).toHaveText('1° / 7°');
    await expect(page.locator('#kidsSay')).toHaveText('Eiskalt!mit Schnee · gefühlt −3°');
    await expect(page.locator('#kidsFig')).toHaveAttribute('aria-label', 'Die Figur trägt: Mütze, Schal, Schneeanzug, Pulli, Handschuhe, Winterstiefel');
    await expect(page.locator('#kidsHints')).toHaveText('Vorsicht, es kann glatt sein!');
    await page.reload();
    await expect(page.locator('#kidsCard')).toBeVisible();
    await expect(page.locator('#radarCard')).toBeHidden();
    await page.getByRole('button', { name: 'Kindermodus' }).click();
    await expect(page.locator('#nowCard')).toBeVisible();
    await expect(page.locator('#kidsCard')).toBeHidden();
  });

  test('read aloud: no cancel before speaking; a failing device voice is tried once more with the system voice', async ({ page }) => {
    // Android: a listed voice without its data fails at once with "synthesis-failed"
    await page.addInitScript(() => {
      window.__log = [];
      const voices = [{ name: 'Deutsch Deutschland', lang: 'de-DE', voiceURI: 'de', localService: true, default: true }];
      const synth = {
        paused: false, speaking: false, pending: false, getVoices: () => voices, addEventListener: () => {}, resume: () => {},
        cancel: () => window.__log.push('cancel'),
        speak: u => {
          window.__log.push((u.voice ? 'voice ' : 'system ') + u.lang + ': ' + u.text);
          setTimeout(() => (u.voice ? u.onerror({ error: 'synthesis-failed' }) : u.onend()), 10);
        },
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    });
    await start(page, { settings: { current: 'bs', map: false, auto: true, kids: true } });
    await expect(page.locator('#kidsFig')).toHaveAttribute('aria-label', /Winterstiefel$/);
    await page.getByRole('button', { name: 'Vorlesen' }).click();
    await expect.poll(() => page.evaluate(() => window.__log.length)).toBe(4);
    await expect(page.getByRole('button', { name: 'Vorlesen' })).toBeVisible();
    const log = await page.evaluate(() => window.__log);
    expect(log[0]).toBe('voice de-DE: Eiskalt! mit Regen');
    expect(log.slice(1)).toEqual(['cancel', 'system de-DE: Eiskalt! mit Regen',
      'system de-DE: Das ziehst du an: Mütze, Schal, Winterjacke, Pulli, Matschhose, Lange Hose, Handschuhe, Winterstiefel.']);
    await expect(page.getByText('Vorlesen klappt gerade nicht')).toHaveCount(0);
  });

  test('first start: no kids button before a place exists', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#setupCard')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kindermodus' })).toBeHidden();
    await expect(page.locator('#kidsCard')).toBeHidden();
  });

  test.describe(() => {
    test.use({ viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true });
    test('fits a phone', async ({ page }) => {
      await start(page, { settings: { current: 'bs', map: false, auto: true, kids: true } });
      await expect(page.locator('#kidsFig')).toHaveAttribute('aria-label', /Winterstiefel$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    });
  });

  test.describe(() => {
    test.use({ locale: 'en-US' });
    test('in English', async ({ page }) => {
      await start(page, { settings: { current: 'bs', map: false, auto: true, kids: true } });
      await expect(page.getByRole('heading', { name: 'What should I wear?' })).toBeVisible();
      await expect(page.locator('#kidsFig')).toHaveAttribute('aria-label', 'The figure wears: Woolly hat, Scarf, Winter coat, Jumper, Rain trousers, Long trousers, Gloves, Snow boots');
      await expect(page.getByRole('button', { name: 'Kids mode' })).toHaveAttribute('aria-pressed', 'true');
    });
  });
});

test.describe('accessibility with data', () => {
  for (const scheme of ['light', 'dark']) {
    test(`kids mode (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await start(page, { settings: { current: 'bs', map: false, auto: true, kids: true } });
      await page.getByRole('button', { name: 'Morgen' }).click();
      await expect(page.locator('#kidsHints .notice')).toHaveCount(1);
      const r = await axe(page).analyze();
      expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
  for (const scheme of ['light', 'dark']) {
    test(`loaded view with warning, rain and radar (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await start(page, { mock: { rain: band({ arrive: -10 * 60000 }) } });
      await expect(page.locator('#rainNotice')).toContainText('Es regnet');
      await page.locator('.alert summary').click();
      await page.locator('#frame').fill('20');
      const r = await axe(page).analyze();
      expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, warnings and the rain hint in English', async ({ page }) => {
    await start(page, { mock: { rain: band({ arrive: 40 * 60000 }) } });
    await expect(page.locator('#nowCond')).toHaveText('Cloudy');
    await expect(page.locator('.alert b')).toHaveText('Official WARNING of FROST');
    await expect(page.locator('#rainNotice')).toContainText('(in 40 min).');
    await expect(page.locator('#days li').nth(1).locator('.d-name > span')).toHaveText('Tomorrow');
    await switchLang(page, 'de');
    await expect(page.locator('#nowCond')).toHaveText('Bewölkt');
    await expect(page.locator('.alert b')).toHaveText('Amtliche WARNUNG vor FROST');
  });
});

test.describe('pollen forecast', () => {
  test.use({ allowedProblems: new RegExp(WEATHER_PROBLEMS.source+'|air-quality-api\\.open-meteo\\.com'), viewport: {width:375,height:812} });
  test.describe('service unavailable', () => {
    test.use({ allowedProblems: new RegExp(WEATHER_PROBLEMS.source+'|air-quality-api\\.open-meteo\\.com|^console: Failed to load resource: the server responded with a status of 503') });
    test('rain radar stays available when the pollen service fails', async ({page}) => {
      await page.route('https://air-quality-api.open-meteo.com/**', route=>route.fulfill({status:503}));
      await start(page);
      await page.click('#btnLayers');
      await page.click('#btnPollen');
      await expect(page.locator('#pollenStatus')).toContainText('Keine Pollendaten');
      await expect(page.locator('#pollenTable tbody tr')).toHaveCount(6);
      await expect(page.locator('#frame')).toBeEnabled();
    });
  });
  test('automatic local forecast, optional city layer, hourly values, missing data and return to temperatures', async ({page}) => {
    const calls=[];
    await page.route('https://air-quality-api.open-meteo.com/**', route=>{
      const points=new URL(route.request().url()).searchParams.get('latitude').split(',');
      calls.push(points.length);
      const json=points.map(()=>({hourly:{time:[NOW/1000,NOW/1000+3600],grass_pollen:[2.5,9],birch_pollen:[0,null]}}));
      return route.fulfill({json:json.length===1?json[0]:json});
    });
    await start(page);
    await expect(page.locator('#nowTemp')).toBeVisible();
    const table=page.locator('#pollenTable');
    await expect(table).toContainText('2,5');
    expect(calls).toEqual([1]);
    await page.click('#btnLayers');
    await page.click('#btnPollen');
    await expect.poll(()=>calls.length).toBeGreaterThan(1);
    await expect(table).toBeVisible();
    await expect(table.locator('.selected')).toContainText('2,5');
    await expect(table.locator('.selected td').first()).toHaveAttribute('title','1–<10');
    await expect(table.locator('.selected')).toContainText('9');
    await expect(table.locator('tbody tr').nth(1)).toContainText('0');
    await expect(table.locator('tbody tr').nth(2)).toContainText('–');
    await expect(page.locator('#tempLegend')).toBeHidden();
    if(process.env.POLLEN_SCREENSHOTS)for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme});
      await page.locator('#pollenCard').screenshot({path:'/tmp/table-'+colorScheme+'.png'});
      await page.locator('#radarCard').screenshot({path:'/tmp/pollen-'+colorScheme+'.png'});
    }
    await page.selectOption('#pollen','birch');
    await expect(table.locator('.selected')).toContainText('Birke');
    await page.selectOption('#pollen','');
    await expect(table).toContainText('2,5');
    await expect(page.locator('#tempLegend')).toBeVisible();
  });
});

test.describe('air quality', () => {
  test.use({viewport:{width:375,height:812}});
  test('local forecast, layer selection, no pollen and return to temperatures', async ({page}) => {
    const calls=[];
    await page.route('https://air-quality-api.open-meteo.com/**',route=>{
      const q=new URL(route.request().url()).searchParams;
      calls.push(q);
      const points=q.get('latitude').split(',');
      const json=points.map(()=>({hourly:{
        time:Array.from({length:25},(_,i)=>NOW/1000+i*3600),
        pm2_5:[12.5,null,21,...Array(21).fill(0),100],pm10:[0,40],ozone:[null,50],
        nitrogen_dioxide:[9,10],european_aqi:[42,60],dust:[3.5,8],uv_index:[0,5.2],european_aqi_pm2_5:[20,33,65]
      }}));
      return route.fulfill({json:json.length===1?json[0]:json});
    });
    await start(page);
    const table=page.locator('#airTable');
    await expect(table.locator('tbody tr')).toHaveText(['PM2,512,521','PM10040','Ozon–50','NO₂910','EU-AQI4260','Saharastaub3,58','UV-Index05,2']);
    await expect(page.locator('#pollenStatus')).toContainText('Keine Pollendaten');
    expect(calls).toHaveLength(1);
    expect(calls[0].get('hourly').split(',')).toEqual(expect.arrayContaining(['pm10','pm2_5','ozone','nitrogen_dioxide','european_aqi','dust','uv_index','european_aqi_pm2_5','grass_pollen']));
    await page.click('#btnLayers');
    await page.click('#btnAir');
    await expect.poll(()=>calls.length).toBeGreaterThan(1);
    await expect(table.locator('.selected')).toContainText('PM2,5');
    await expect(page.locator('#pollenLegend')).toContainText('µg/m³');
    await expect(table.locator('.selected td').first()).toHaveAttribute('data-level','gut');
    await expect(table.locator('.selected td').last()).toHaveAttribute('data-level','schlecht');
    await page.selectOption('#air','dust');
    await expect(page.locator('#pollenLegend')).toContainText('Saharastaub · µg/m³');
    await page.selectOption('#air','uv_index');
    await expect(table.locator('.selected')).toContainText('UV-Index');
    await expect(page.locator('#mapScale')).toContainText('11+ extrem');
    await expect(page.locator('#pollenLegend')).not.toContainText('µg/m³');
    await page.selectOption('#air','european_aqi');
    await expect(table.locator('.selected')).toContainText('EU-AQI');
    await expect(page.locator('#pollenLegend')).not.toContainText('µg/m³');
    if(process.env.POLLEN_SCREENSHOTS)for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme});
      await page.locator('#pollenCard').scrollIntoViewIfNeeded();
      await page.locator('#pollenCard').screenshot({path:'/tmp/air-'+colorScheme+'.png'});
      await page.locator('#radarCard').screenshot({path:'/tmp/airmap-'+colorScheme+'.png'});
    }
    await page.click('#btnTemps');
    await expect(page.locator('#btnAir')).toHaveAttribute('aria-pressed','false');
    await expect(table).toContainText('12,5');
    await expect(page.locator('#tempLegend')).toBeVisible();
  });
});
