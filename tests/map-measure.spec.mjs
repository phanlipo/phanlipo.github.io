// Karte vermessen: geometry on the WGS84 ellipsoid against independent calculations, measuring by tapping,
// moving, inserting and removing points, undo, keeping measurements, GPS points, search (coordinates and
// a routed Nominatim), GeoJSON, map tiles only after switching on (then offline from the cache), the measure and
// map-type choices next to zoom, earlier satellite images (routed Esri Wayback) with compare, English.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang, clipboardText, mockLaunchQueue } from './helpers.mjs';

const URL_ = '/map-measure/';
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F);
const RAD = Math.PI / 180;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// Simpson's rule
function integrate(f, a, b, n = 2000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return s * h / 3;
}
// Meridian arc between two latitudes (M = a(1-e²)/(1-e² sin²φ)^1.5)
const meridian = (p1, p2) => integrate(p => A * (1 - E2) / (1 - E2 * Math.sin(p) ** 2) ** 1.5, p1 * RAD, p2 * RAD);
// Area of the cell between two parallels and two meridians on the ellipsoid (dA = M·N·cosφ dφ dλ)
const cell = (p1, p2, dLon) => dLon * RAD * integrate(p => A * A * (1 - E2) * Math.cos(p) / (1 - E2 * Math.sin(p) ** 2) ** 2, p1 * RAD, p2 * RAD);

// Start with the map off (grid) at a known view, without the first-start question
async function start(page, { view = { lat: 50.7, lon: 7.1, z: 18 }, current, saved, map = false } = {}) {
  await page.addInitScript(([v, c, s, m]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('map-measure.view.v1', JSON.stringify(v));
    localStorage.setItem('map-measure.settings.v1', JSON.stringify({ map: m, labels: true }));
    if (c) localStorage.setItem('map-measure.current.v1', JSON.stringify(c));
    if (s) localStorage.setItem('map-measure.saved.v1', JSON.stringify(s));
  }, [view, current || null, saved || null, map]);
  await page.goto(URL_);
}
// Screen position (page coordinates) of a point, and the point under an offset from the map centre
async function screenOf(page, p) {
  const box = await page.locator('#map').boundingBox();
  const view = await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')));
  return page.evaluate(([p, box, view]) => {
    const c = MeasureMap.project(view.lat, view.lon, view.z), q = MeasureMap.project(p.lat, p.lon, view.z);
    return { x: box.x + box.width / 2 + q.x - c.x, y: box.y + box.height / 2 + q.y - c.y };
  }, [p, box, view]);
}
async function tapAt(page, dx, dy) {
  const box = await page.locator('#map').boundingBox();
  await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
}
const current = page => page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.current.v1')));
// The small choices next to the map buttons: what to measure, kind of map
async function chooseMeasure(page, name) {
  await page.locator('#btnMeasure').click();
  await page.locator('#measurePop').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('#measurePop')).toBeHidden();
}
async function chooseLayer(page, name) {
  await page.locator('#btnLayer').click();
  await page.locator('#layerPop').getByRole('button', { name, exact: true }).click();
}
const settingsOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.settings.v1')));

test.describe('geometry', () => {
  test.beforeEach(async ({ page }) => { await page.goto(URL_); });

  test('distances on the ellipsoid match independent values', async ({ page }) => {
    const r = await page.evaluate(() => ({
      eq: Geo.distance({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }),
      mer: Geo.distance({ lat: 50, lon: 7 }, { lat: 51, lon: 7 }),
      mer0: Geo.distance({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }),
      same: Geo.distance({ lat: 50, lon: 7 }, { lat: 50, lon: 7 }),
      across: Geo.distance({ lat: 10, lon: 179.9 }, { lat: 10, lon: -179.9 }),
      across2: Geo.distance({ lat: 10, lon: -0.1 }, { lat: 10, lon: 0.1 }),
      far: Geo.distance({ lat: 52.5163, lon: 13.3777 }, { lat: 48.1374, lon: 11.5755 }),
      farH: Geo.haversine({ lat: 52.5163, lon: 13.3777 }, { lat: 48.1374, lon: 11.5755 }),
      anti: Geo.distance({ lat: 0, lon: 0 }, { lat: 0.5, lon: 179.7 }),
      path: Geo.pathLength([{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }, { lat: 0, lon: 2 }]),
      ring: Geo.pathLength([{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }, { lat: 1, lon: 1 }], true),
    }));
    // On the equator the geodesic is the equator itself: a·Δλ
    expect(r.eq).toBeCloseTo(A * RAD, 3);
    // Along a meridian: the meridian arc (numerically integrated here)
    expect(r.mer).toBeCloseTo(meridian(50, 51), 3);
    expect(r.mer0).toBeCloseTo(110574.389, 2);
    expect(r.same).toBe(0);
    // Across the 180° meridian the same as across 0°
    expect(r.across).toBeCloseTo(r.across2, 6);
    // Berlin – Munich: within the sphere's error of the mean-radius great circle (< 0.5 %)
    expect(Math.abs(r.far - r.farH) / r.far).toBeLessThan(0.005);
    expect(r.far).toBeGreaterThan(500000); expect(r.far).toBeLessThan(510000);
    // Nearly antipodal (Vincenty does not converge) still gives a sensible value: half the circumference ± 1 %
    expect(Math.abs(r.anti - Math.PI * 6371008.8) / r.anti).toBeLessThan(0.01);
    expect(r.path).toBeCloseTo(2 * A * RAD, 2);
    // closed: back along the diagonal (0,0)–(1,1), 156 899.568 m by GeographicLib
    expect(Math.abs(r.ring - r.eq - meridian(0, 1) - 156899.568)).toBeLessThan(0.01);
  });

  test('areas on the ellipsoid match the integrated surface element', async ({ page }) => {
    const r = await page.evaluate(() => {
      const rect = (la1, la2, lo1, lo2) => [{ lat: la1, lon: lo1 }, { lat: la1, lon: lo2 }, { lat: la2, lon: lo2 }, { lat: la2, lon: lo1 }];
      return {
        eq: Geo.area(rect(0, 1, 0, 1)),
        eqRev: Geo.area(rect(0, 1, 0, 1).reverse()),
        mid: Geo.area(rect(50, 50.001, 7, 7.002)),
        across: Geo.area(rect(-30, -29, 179.5, -179.5)),
        tri: Geo.area([{ lat: 0, lon: 0 }, { lat: 0, lon: 0.001 }, { lat: 0.001, lon: 0 }]),
        two: Geo.area([{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }]),
      };
    });
    expect(r.eq / 1e6).toBeCloseTo(cell(0, 1, 1) / 1e6, 4); // ≈ 12 308.46 km²
    expect(r.eqRev).toBeCloseTo(r.eq, 3); // direction does not matter
    expect(r.mid).toBeCloseTo(cell(50, 50.001, 0.002), 3); // a plot of about 111 × 143 m
    expect(r.across / 1e6).toBeCloseTo(cell(-30, -29, 1) / 1e6, 4);
    // A small right triangle on the equator: half the rectangle (flat at this size, 1e-6 relative)
    expect(Math.abs(r.tri - cell(0, 0.001, 0.001) / 2) / r.tri).toBeLessThan(1e-4);
    expect(r.two).toBe(0);
  });

  test('crossing edges and coordinate input', async ({ page }) => {
    const r = await page.evaluate(() => ({
      bow: Geo.selfIntersects([{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }, { lat: 0, lon: 1 }, { lat: 1, lon: 0 }]),
      square: Geo.selfIntersects([{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }, { lat: 1, lon: 1 }, { lat: 1, lon: 0 }]),
      concave: Geo.selfIntersects([{ lat: 0, lon: 0 }, { lat: 0, lon: 2 }, { lat: 2, lon: 2 }, { lat: 1, lon: 1 }, { lat: 2, lon: 0 }]),
      parse: ['52.52, 13.40', '52,52 13,40', '52,52; 13,40', '52.52,13.4', '-33.9 18.4', '52°31\'12"N 13°24\'E',
        '33°52\'S 151°12\'E', '52.5 N, 13.4 O', 'Bonn', '91, 0', '10, 181', '', '52°61\'N 13°E'].map(s => Geo.parseLatLon(s)),
    }));
    expect(r.bow).toBe(true);
    expect(r.square).toBe(false);
    expect(r.concave).toBe(false);
    const near = (p, lat, lon) => { expect(p.lat).toBeCloseTo(lat, 6); expect(p.lon).toBeCloseTo(lon, 6); };
    near(r.parse[0], 52.52, 13.4); near(r.parse[1], 52.52, 13.4); near(r.parse[2], 52.52, 13.4); near(r.parse[3], 52.52, 13.4);
    near(r.parse[4], -33.9, 18.4); near(r.parse[5], 52 + 31 / 60 + 12 / 3600, 13.4);
    near(r.parse[6], -(33 + 52 / 60), 151.2); near(r.parse[7], 52.5, 13.4);
    expect(r.parse.slice(8)).toEqual([null, null, null, null, null]);
  });
});

test.describe('measuring', () => {
  test('first start asks before loading the map; without map a grid', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.getByRole('heading', { name: 'Karte laden?' })).toBeVisible();
    await page.getByRole('button', { name: 'Ohne Karte messen (Raster)' }).click();
    await expect(page.locator('#mapOff')).toBeHidden();
    await expect(page.locator('#attr')).toBeHidden();
    await expect(page.locator('#hint')).toBeVisible();
    await page.reload();
    await expect(page.locator('#mapOff')).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.settings.v1')).map)).toBe(false);
  });

  test('tapping sets points; distance and area as computed on the ellipsoid; survives a reload', async ({ page }) => {
    await start(page);
    await expect(page.locator('#result')).toHaveText('Noch keine Punkte');
    await tapAt(page, -100, -80);
    await expect(page.locator('#result')).toContainText('1 Punkt');
    await tapAt(page, 100, -80);
    await tapAt(page, 100, 80);
    await tapAt(page, -100, 80);
    const cur = await current(page);
    expect(cur.mode).toBe('distance');
    expect(cur.points).toHaveLength(4);
    // the tapped points: at zoom 18 about 0.38 m per pixel → 200 px wide = about 76 m
    const len = await page.evaluate(p => Geo.pathLength(p), cur.points);
    const w = await page.evaluate(p => Geo.distance(p[0], p[1]), cur.points);
    expect(w).toBeGreaterThan(70); expect(w).toBeLessThan(80);
    await expect(page.locator('#result .big')).toHaveText(len.toLocaleString('de-DE', { maximumFractionDigits: 0, minimumFractionDigits: 0 }) + ' m');
    await expect(page.locator('#result')).toContainText('4 Punkte');
    await expect(page.locator('#btnMeasure')).toHaveAttribute('aria-label', 'Werkzeug: Strecke messen');
    await chooseMeasure(page, 'Fläche messen');
    await expect(page.locator('#btnMeasure')).toHaveAttribute('aria-label', 'Werkzeug: Fläche messen');
    const area = await page.evaluate(p => Geo.area(p), cur.points);
    const per = await page.evaluate(p => Geo.pathLength(p, true), cur.points);
    expect(area).toBeGreaterThan(4000); expect(area).toBeLessThan(5500);
    const de = (v, d) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
    await expect(page.locator('#result .big')).toHaveText(`${de(area, 0)} m²`);
    await expect(page.locator('#result')).toContainText(`Umfang ${de(per, 0)} m · 4 Punkte`);
    // copy
    await page.getByRole('button', { name: 'Ergebnis kopieren' }).click();
    expect(await clipboardText(page)).toBe(`Fläche: ${de(area, 0)} m² · Umfang: ${de(per, 0)} m (4 Punkte)`);
    await page.reload();
    await expect(page.locator('#result .big')).toHaveText(`${de(area, 0)} m²`);
    await expect(page.locator('#btnMeasure')).toHaveAttribute('aria-label', 'Werkzeug: Fläche messen');
  });

  test('tool button: a small choice next to zoom; "just look" hides points and tools, a tap only looks', async ({ page }) => {
    await start(page, { current: { mode: 'distance', points: [{ lat: 50.7, lon: 7.1 }, { lat: 50.7003, lon: 7.1 }] } });
    const btn = page.locator('#btnMeasure');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    const pop = page.locator('#measurePop');
    await expect(pop.getByRole('button', { name: 'Strecke messen', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(pop.getByRole('button', { name: 'Strecke messen', exact: true })).toBeFocused();
    // Escape closes it, focus back on the button
    await page.keyboard.press('Escape');
    await expect(pop).toBeHidden();
    await expect(btn).toBeFocused();
    // a tap outside closes it without setting a point
    await btn.click();
    await tapAt(page, -120, 100);
    await expect(pop).toBeHidden();
    await chooseMeasure(page, 'Nur ansehen');
    await expect(btn).toHaveAttribute('aria-label', 'Werkzeug: Nur ansehen');
    await expect(page.locator('#result')).toBeHidden();
    await expect(page.locator('#tools')).toBeHidden();
    await expect(page.locator('#btnFit')).toBeHidden();
    await tapAt(page, -100, -80);
    await page.keyboard.press('Enter');
    expect((await current(page)).points).toHaveLength(2);
    expect(await settingsOf(page)).toMatchObject({ tool: 'view' });
    // stays after a reload; back on: the points are still there
    await page.reload();
    await expect(page.locator('#result')).toBeHidden();
    await chooseMeasure(page, 'Strecke messen');
    await expect(page.locator('#result')).toContainText('2 Punkte');
    await expect(page.locator('#tools')).toBeVisible();
    await tapAt(page, -100, -80);
    await expect(page.locator('#result')).toContainText('3 Punkte');
  });

  test('large areas in hectares and square kilometres; crossing edges are reported', async ({ page }) => {
    await start(page, { current: { mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.02 }, { lat: 50.02, lon: 7.02 }, { lat: 50.02, lon: 7 }] } });
    const a = await page.evaluate(() => Geo.area(JSON.parse(localStorage.getItem('map-measure.current.v1')).points));
    const de = (v, d) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
    await expect(page.locator('#result .big')).toHaveText(`${de(a / 1e6, 3)} km² · ${de(a / 1e4, 0)} ha`);
    await page.evaluate(() => localStorage.setItem('map-measure.current.v1', JSON.stringify({ mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.002 }, { lat: 50.002, lon: 7.002 }, { lat: 50.002, lon: 7 }] })));
    await page.reload();
    const b = await page.evaluate(() => Geo.area(JSON.parse(localStorage.getItem('map-measure.current.v1')).points));
    await expect(page.locator('#result .big')).toHaveText(`${de(b, 0)} m² · ${de(b / 1e4, 2)} ha`);
    // below a hectare only m²
    await page.evaluate(() => localStorage.setItem('map-measure.current.v1', JSON.stringify({ mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.0005 }, { lat: 50.0005, lon: 7.0005 }] })));
    await page.reload();
    await expect(page.locator('#result .big')).toHaveText(/^[\d.]+ m²$/);
    await page.evaluate(() => localStorage.setItem('map-measure.current.v1', JSON.stringify({ mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50.001, lon: 7.001 }, { lat: 50, lon: 7.001 }, { lat: 50.001, lon: 7 }] })));
    await page.reload();
    await expect(page.locator('#result')).toContainText('Kanten kreuzen sich – Fläche ungültig');
  });

  test('drag a point, insert one in the middle of an edge, select and remove it, undo and redo', async ({ page }) => {
    const pts = [{ lat: 50.7, lon: 7.0995 }, { lat: 50.7, lon: 7.1005 }];
    await start(page, { current: { mode: 'distance', points: pts } });
    // drag the second point 60 px down
    const b = await screenOf(page, pts[1]);
    await page.mouse.move(b.x, b.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y + 30, { steps: 3 }); await page.mouse.move(b.x, b.y + 60, { steps: 3 });
    await page.mouse.up();
    let cur = await current(page);
    expect(cur.points).toHaveLength(2);
    expect(cur.points[0]).toEqual(pts[0]);
    expect(cur.points[1].lat).toBeLessThan(pts[1].lat);
    expect(cur.points[1].lon).toBeCloseTo(pts[1].lon, 6);
    // tap the handle in the middle of the edge: a third point between them, selected
    const a = await screenOf(page, cur.points[0]), c = await screenOf(page, cur.points[1]);
    await page.mouse.click((a.x + c.x) / 2, (a.y + c.y) / 2);
    cur = await current(page);
    expect(cur.points).toHaveLength(3);
    expect(cur.points[1].lon).toBeCloseTo((pts[0].lon + pts[1].lon) / 2, 5);
    await expect(page.getByRole('button', { name: 'Punkt entfernen' })).toBeVisible();
    await page.getByRole('button', { name: 'Punkt entfernen' }).click();
    expect((await current(page)).points).toHaveLength(2);
    await expect(page.locator('#toast')).toContainText('Punkt entfernt');
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    expect((await current(page)).points).toHaveLength(3);
    // undo three times: insert, drag → back to the start; redo
    await page.locator('#btnUndo').click();
    await page.locator('#btnUndo').click();
    expect((await current(page)).points).toEqual(pts);
    await expect(page.locator('#btnUndo')).toBeDisabled();
    await page.keyboard.press('Control+Shift+Z');
    expect((await current(page)).points).toHaveLength(2);
    expect((await current(page)).points[1].lat).toBeLessThan(pts[1].lat);
    // clear with undo
    await page.getByRole('button', { name: 'Leeren: alle Punkte entfernen' }).click();
    await expect(page.locator('#result')).toHaveText('Noch keine Punkte');
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    expect((await current(page)).points).toHaveLength(2);
  });

  test('touch: two fingers zoom around their middle without setting a point; one finger pans', async ({ page }) => {
    await start(page, { view: { lat: 50.7, lon: 7.1, z: 16 } });
    const send = (type, id, x, y) => page.evaluate(([type, id, x, y]) => {
      const cv = document.getElementById('map'), r = cv.getBoundingClientRect();
      cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, bubbles: true,
        clientX: r.left + r.width / 2 + x, clientY: r.top + r.height / 2 + y }));
    }, [type, id, x, y]);
    await send('pointerdown', 1, -50, 0); await send('pointerdown', 2, 50, 0);
    for (const d of [60, 80, 100]) { await send('pointermove', 1, -d, 0); await send('pointermove', 2, d, 0); }
    await send('pointerup', 1, -100, 0); await send('pointerup', 2, 100, 0);
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).z).toBeCloseTo(17, 5);
    let v = await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')));
    expect(v.lat).toBeCloseTo(50.7, 5); expect(v.lon).toBeCloseTo(7.1, 5); // the middle stayed in place
    expect(await current(page)).toBeNull();
    // one finger: pan by 100 px to the right → the centre moves west
    await send('pointerdown', 1, 0, 0); await send('pointermove', 1, 50, 0); await send('pointermove', 1, 100, 0); await send('pointerup', 1, 100, 0);
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).lon).toBeLessThan(7.1);
    expect(await current(page)).toBeNull();
    // a short tap sets a point
    await send('pointerdown', 1, 10, 10); await send('pointerup', 1, 10, 10);
    expect((await current(page)).points).toHaveLength(1);
  });

  test('keyboard: Enter sets a point at the centre cross, arrows pan', async ({ page }) => {
    await start(page);
    await page.locator('#map').focus();
    await page.keyboard.press('Enter');
    let cur = await current(page);
    expect(cur.points).toHaveLength(1);
    expect(cur.points[0].lat).toBeCloseTo(50.7, 5); expect(cur.points[0].lon).toBeCloseTo(7.1, 5);
    await page.keyboard.press('ArrowRight');
    await page.getByRole('button', { name: 'Mitte: Punkt am Kreuz setzen' }).click();
    cur = await current(page);
    expect(cur.points[1].lon).toBeGreaterThan(7.1);
    expect(cur.points[1].lat).toBeCloseTo(50.7, 5);
  });

  test('keep a measurement, open it again, remove it with undo', async ({ page }) => {
    await start(page, { current: { mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.001 }, { lat: 50.001, lon: 7.001 }] } });
    await onDialog(page, d => d.accept('Garten'), { once: true });
    await openMenuAt(page, page.getByRole('button', { name: 'Messung merken', includeHidden: true }));
    await page.getByRole('button', { name: 'Messung merken' }).click();
    await expect(page.locator('#toast')).toHaveText('Gemerkt: Garten');
    await page.getByRole('button', { name: 'Leeren: alle Punkte entfernen' }).click();
    await openMenuAt(page, '#savedPage > summary');
    await page.locator('#savedPage > summary').click();
    await page.getByRole('button', { name: /^Öffnen: Garten, .* m²/ }).click();
    expect((await current(page)).points).toHaveLength(3);
    expect((await current(page)).mode).toBe('area');
    await openMenuAt(page, '#savedPage > summary');
    await page.locator('#savedPage > summary').click();
    await page.getByRole('button', { name: 'Entfernen: Garten' }).click();
    await expect(page.locator('#savedEmpty')).toBeVisible();
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.getByRole('button', { name: /^Öffnen: Garten/ })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.saved.v1')).map(m => m.name))).toEqual(['Garten']);
    await closeMenu(page);
  });

  test('points list in the menu: coordinates, remove one', async ({ page }) => {
    await start(page, { current: { mode: 'distance', points: [{ lat: 50.1, lon: 7.2 }, { lat: 50.2, lon: 7.3 }] } });
    await openMenuAt(page, '#pointsPage > summary');
    await page.locator('#pointsPage > summary').click();
    await expect(page.locator('#ptList li')).toHaveCount(2);
    await expect(page.locator('#ptList li').first()).toContainText('50.100000, 7.200000');
    await page.getByRole('button', { name: 'Entfernen: Punkt 1' }).click();
    await expect(page.locator('#ptList li')).toHaveCount(1);
    await expect(page.locator('#ptList li').first()).toContainText('50.200000, 7.300000');
    await closeMenu(page);
  });

  test('GeoJSON of an area: closed polygon, lon/lat, area as computed', async ({ page }) => {
    const pts = [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.001 }, { lat: 50.001, lon: 7.001 }];
    await start(page, { current: { mode: 'area', points: pts } });
    await openMenuAt(page, page.getByRole('button', { name: 'Als GeoJSON speichern', includeHidden: true }));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als GeoJSON speichern' }).click()]);
    expect(dl.suggestedFilename()).toBe('area.geojson');
    const fs = await import('node:fs');
    const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    const f = json.features[0];
    expect(json.type).toBe('FeatureCollection');
    expect(f.geometry).toEqual({ type: 'Polygon', coordinates: [[[7, 50], [7.001, 50], [7.001, 50.001], [7, 50]]] });
    const a = await page.evaluate(p => Geo.area(p), pts);
    expect(f.properties.area_m2).toBeCloseTo(a, 1);
  });

  test.describe('location', () => {
    test.use({ geolocation: { latitude: 50.71, longitude: 7.11, accuracy: 5 }, permissions: ['geolocation'] });
    test('a point at the own position; my location centres the map', async ({ page }) => {
      await start(page);
      await page.getByRole('button', { name: 'Standort: Punkt hier setzen' }).click();
      await expect(page.locator('#toast')).toHaveText('Punkt gesetzt (Genauigkeit ± 5 m)');
      expect((await current(page)).points).toEqual([{ lat: 50.71, lon: 7.11 }]);
      await page.getByRole('button', { name: 'Mein Standort' }).click();
      await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).lat).toBeCloseTo(50.71, 4);
      expect(await page.evaluate(() => Tools.diag.text())).not.toContain('50.71');
    });
  });
  test.describe('location denied', () => {
    test.use({ permissions: [] });
    test('says how to allow it', async ({ page, context }) => {
      await context.clearPermissions();
      await start(page);
      await page.getByRole('button', { name: 'Standort: Punkt hier setzen' }).click();
      await expect(page.locator('#toast')).toContainText('Standort nicht erlaubt');
      expect(await current(page)).toBeNull();
    });
  });
});

test.describe('search', () => {
  test('coordinates go there without a request', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Ort suchen' }).click();
    await page.getByLabel('Adresse, Ort oder Koordinaten').fill('48,137 11,575');
    await page.getByRole('button', { name: 'Suchen', exact: true }).click();
    await expect(page.locator('#searchDlg')).toBeHidden();
    await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).lat).toBeCloseTo(48.137, 4);
  });

  test.describe('addresses', () => {
    test.use({ allowedProblems: /nominatim\.openstreetmap\.org/ });
    test('Nominatim on tap only, results as text, choosing one moves the map', async ({ page, context }) => {
      const asked = [];
      await context.route('https://nominatim.openstreetmap.org/**', route => {
        asked.push(route.request());
        route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify([{ lat: '50.7374', lon: '7.0982', display_name: 'Bonn <img src=x>, Nordrhein-Westfalen', boundingbox: ['50.63', '50.77', '7.02', '7.21'] }]) });
      });
      await start(page);
      await page.getByRole('button', { name: 'Ort suchen' }).click();
      await page.getByLabel('Adresse, Ort oder Koordinaten').fill('Bonn');
      await page.waitForTimeout(300);
      expect(asked).toHaveLength(0);
      await page.getByRole('button', { name: 'Suchen', exact: true }).click();
      await expect(page.locator('#searchList li')).toHaveCount(1);
      await expect(page.locator('#searchList img')).toHaveCount(0);
      const u = new URL(asked[0].url());
      expect(u.searchParams.get('q')).toBe('Bonn');
      expect(u.searchParams.get('format')).toBe('jsonv2');
      expect(asked[0].headers().cookie).toBeUndefined();
      await page.locator('#searchList .open').click();
      await expect(page.locator('#searchDlg')).toBeHidden();
      await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).lat).toBeCloseTo(50.7, 1);
      const diag = await page.evaluate(() => Tools.diag.text());
      expect(diag).toContain('search done');
      expect(diag).not.toContain('Bonn');
    });
  });
});

test.describe('map tiles', () => {
  test.use({ allowedProblems: /tile\.openstreetmap\.org/ });
  test('only after switching on, then cached for offline use; delete in the settings', async ({ page, context }) => {
    const asked = [];
    await context.route('https://tile.openstreetmap.org/**', route => {
      asked.push(route.request().url());
      route.fulfill({ status: 200, contentType: 'image/png', body: PNG, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await page.goto(URL_);
    await expect(page.locator('#mapOff')).toBeVisible();
    await page.waitForTimeout(500);
    expect(asked, 'no tiles before the map is switched on').toEqual([]);
    await page.getByRole('button', { name: 'Karte einschalten' }).click();
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    expect(asked.every(u => /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
    await expect(page.getByRole('link', { name: 'OpenStreetMap-Mitwirkende' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    await expect.poll(() => page.evaluate(() => MeasureMap.cachedCount())).toBeGreaterThan(0);
    // Offline: the same view comes from the cache, nothing new is asked
    await page.waitForTimeout(300);
    const before = asked.length;
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#map')).toBeVisible();
    await page.waitForTimeout(800);
    expect(asked.length).toBe(before);
    await context.setOffline(false);
    await openMenuAt(page, page.getByLabel('OpenStreetMap-Karte verwenden'));
    await expect(page.getByLabel('OpenStreetMap-Karte verwenden')).toBeChecked();
    await expect(page.locator('#tileInfo')).toContainText('Kartenbilder für offline gespeichert');
    await page.getByRole('button', { name: 'Gespeicherte Kartenbilder löschen' }).click();
    await expect.poll(() => page.evaluate(() => MeasureMap.cachedCount())).toBe(0);
    await expect(page.locator('#tileInfo')).toHaveText('Keine Kartenbilder gespeichert');
    // switching off: no more requests
    await page.getByLabel('OpenStreetMap-Karte verwenden').uncheck();
    await closeMenu(page);
    const n = asked.length;
    await page.getByRole('button', { name: 'Vergrößern' }).click();
    await page.waitForTimeout(400);
    expect(asked.length).toBe(n);
    await expect(page.locator('#attr')).toBeHidden();
  });

  test('switching on in the settings asks first', async ({ page }) => {
    await start(page);
    await openMenuAt(page, page.getByLabel('OpenStreetMap-Karte verwenden'));
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.getByLabel('OpenStreetMap-Karte verwenden').click();
    await expect(page.getByLabel('OpenStreetMap-Karte verwenden')).not.toBeChecked();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.settings.v1')).map)).toBe(false);
    await closeMenu(page);
  });
});

test.describe('satellite image', () => {
  test.use({ allowedProblems: /server\.arcgisonline\.com|tile\.openstreetmap\.org/ });
  test('asks once, loads Esri tiles (z/y/x) only after that, never into the offline cache; back to the map; withdraw in the settings', async ({ page, context }) => {
    const sat = [], osm = [];
    await context.route('https://server.arcgisonline.com/**', route => {
      sat.push(route.request().url());
      route.fulfill({ status: 200, contentType: 'image/jpeg', body: PNG, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await context.route('https://tile.openstreetmap.org/**', route => {
      osm.push(route.request().url());
      route.fulfill({ status: 200, contentType: 'image/png', body: PNG, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await start(page, { view: { lat: 50.7, lon: 7.1, z: 17 }, map: true });
    await expect.poll(() => osm.length).toBeGreaterThan(0);
    const btn = page.locator('#btnLayer');
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Karte');
    // declined: nothing loaded, still the map
    await onDialog(page, d => d.dismiss(), { once: true });
    await chooseLayer(page, 'Satellitenbild heute');
    await page.waitForTimeout(400);
    expect(sat).toEqual([]);
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Karte');
    // accepted: Esri tiles of the view (zoom 17 around 50.7 / 7.1: x ≈ 68768, y ≈ 44288 – y comes first in the URL)
    await onDialog(page, d => d.accept(), { once: true });
    await chooseLayer(page, 'Satellitenbild heute');
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild heute');
    await expect(page.locator('#timeBar')).toBeHidden();
    await expect.poll(() => sat.length).toBeGreaterThan(0);
    const x = Math.floor((7.1 + 180) / 360 * 2 ** 17);
    const y = Math.floor((1 - Math.log(Math.tan(50.7 * RAD) + 1 / Math.cos(50.7 * RAD)) / Math.PI) / 2 * 2 ** 17);
    const esri = /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/(World_Imagery|Reference\/World_Transportation|Reference\/World_Boundaries_and_Places)\/MapServer\/tile\/17\/\d+\/\d+$/;
    expect(sat.every(u => esri.test(u)), sat.join('\n')).toBe(true);
    // the image and, on top by default, roads and place names – all for the tile in view
    for (const l of ['World_Imagery', 'Reference/World_Transportation', 'Reference/World_Boundaries_and_Places'])
      await expect.poll(() => sat).toContain(`https://server.arcgisonline.com/ArcGIS/rest/services/${l}/MapServer/tile/17/${y}/${x}`);
    await expect(page.getByRole('link', { name: 'Powered by Esri' })).toBeVisible();
    await expect(page.locator('#attr')).toContainText('Straßen: Esri, HERE, Garmin, OpenStreetMap');
    await expect(page.getByRole('link', { name: 'OpenStreetMap-Mitwirkende' })).toBeHidden();
    // roads and names off: only the image is asked for, the attribution says so
    await openMenuAt(page, page.getByLabel('Straßen und Namen über dem Satellitenbild'));
    await expect(page.getByLabel('Straßen und Namen über dem Satellitenbild')).toBeChecked();
    await page.getByLabel('Straßen und Namen über dem Satellitenbild').uncheck();
    await closeMenu(page);
    await expect(page.locator('#attr')).not.toContainText('Straßen');
    const m = sat.length;
    await page.getByRole('button', { name: 'Verkleinern' }).click();
    await expect.poll(() => sat.length).toBeGreaterThan(m);
    await page.waitForTimeout(300);
    expect(sat.slice(m).every(u => u.includes('/World_Imagery/')), sat.slice(m).join('\n')).toBe(true);
    await openMenuAt(page, page.getByLabel('Straßen und Namen über dem Satellitenbild'));
    await page.getByLabel('Straßen und Namen über dem Satellitenbild').check();
    await closeMenu(page);
    const cached = await page.evaluate(async () => (await (await caches.open(MeasureMap.CACHE)).keys()).map(r => r.url));
    expect(cached.some(u => u.includes('arcgisonline'))).toBe(false);
    // stays after a reload without asking again
    await page.reload();
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild heute');
    // back to the map: no more Esri requests
    await chooseLayer(page, 'Karte');
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Karte');
    await expect(page.locator('#attr')).toBeVisible();
    const n = sat.length;
    await page.getByRole('button', { name: 'Verkleinern' }).click();
    await page.waitForTimeout(400);
    expect(sat.length).toBe(n);
    // switching on again needs no question; withdrawing in the settings turns it off
    await chooseLayer(page, 'Satellitenbild heute');
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild heute');
    await openMenuAt(page, page.getByLabel('Satellitenbilder von Esri verwenden', { exact: true }));
    await expect(page.getByLabel('Satellitenbilder von Esri verwenden', { exact: true })).toBeChecked();
    await page.getByLabel('Satellitenbilder von Esri verwenden', { exact: true }).uncheck();
    await closeMenu(page);
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Karte');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.settings.v1')))).toMatchObject({ map: true, sat: false, layer: 'map' });
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).toContain('layer');
  });
});

test.describe('earlier satellite images (Wayback)', () => {
  test.use({ allowedProblems: /arcgis(online)?\.com|tile\.openstreetmap\.org/ });
  test('asks once; versions that differ here, capture date of the shown one, older/newer; compare with today by dragging; never cached; withdraw', async ({ page, context }) => {
    const tiles = [], tilemaps = [], meta = [], sat = [];
    const cors = { 'Access-Control-Allow-Origin': '*' };
    // Esri's list (one broken entry), newest first
    const list = { Service: 'Wayback', Selection: [
      { Name: 'World Imagery (Wayback 2024-01-10)', M: '400', ID: 'WB_2024_R01' },
      { Name: 'World Imagery (Wayback 2022-05-05)', M: '300', ID: 'WB_2022_R05' },
      { Name: 'World Imagery (Wayback 2019-03-01)', M: '200', ID: 'WB_2019_R03' },
      { Name: 'broken', M: 'x', ID: 'nope' },
      { Name: 'World Imagery (Wayback 2014-02-20)', M: '10', ID: 'WB_2014_R01' },
    ] };
    // here 2024 shows the image of 2022, and 2019 the one of 2014: two different images
    const select = { 400: 300, 300: 300, 200: 10, 10: 10 };
    await context.route('https://wayback.maptiles.arcgis.com/**', route => {
      const u = new URL(route.request().url());
      let m;
      if (u.pathname === '/arcgis/rest/services/World_Imagery/MapServer' && u.searchParams.get('f') === 'json')
        return route.fulfill({ json: list, headers: cors });
      if ((m = /\/MapServer\/tilemap\/(\d+)\/(\d+)\/(\d+)\/(\d+)$/.exec(u.pathname))) {
        tilemaps.push(m.slice(1).join('/'));
        return route.fulfill({ json: { data: [1], select: [select[m[1]]], valid: true }, headers: cors });
      }
      if (/\/WMTS\/1\.0\.0\/default028mm\/MapServer\/tile\/\d+\/\d+\/\d+\/\d+$/.test(u.pathname)) {
        tiles.push(u.pathname.split('/tile/')[1]);
        return route.fulfill({ status: 200, contentType: 'image/jpeg', body: PNG, headers: cors });
      }
      return route.fulfill({ status: 404, headers: cors });
    });
    await context.route('https://metadata.maptiles.arcgis.com/**', route => {
      const u = new URL(route.request().url());
      meta.push(u.pathname);
      const old = u.pathname.includes('_2014_r01');
      const attributes = old ? { SRC_DATE2: Date.UTC(2012, 7, 19), SRC_RES: 0.3, NICE_DESC: 'Microsoft' } : { SRC_DATE2: Date.UTC(2021, 5, 1), SRC_RES: 0.5, NICE_DESC: 'Vantor' };
      route.fulfill({ json: { features: [{ attributes }] }, headers: cors });
    });
    await context.route('https://server.arcgisonline.com/**', route => {
      sat.push(route.request().url());
      route.fulfill({ status: 200, contentType: 'image/jpeg', body: PNG, headers: cors });
    });
    await context.route('https://tile.openstreetmap.org/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: PNG, headers: cors }));
    await start(page, { view: { lat: 50.7, lon: 7.1, z: 17 }, map: true });
    const btn = page.locator('#btnLayer');
    // declined: nothing asked from Esri
    await onDialog(page, d => d.dismiss(), { once: true });
    await chooseLayer(page, 'Satellitenbild früher');
    await page.waitForTimeout(400);
    expect([tiles, tilemaps, meta]).toEqual([[], [], []]);
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Karte');
    await expect(page.locator('#timeBar')).toBeHidden();
    // accepted
    await onDialog(page, d => d.accept(), { once: true });
    await chooseLayer(page, 'Satellitenbild früher');
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild früher');
    await expect(page.locator('#timeBar')).toBeVisible();
    const sel = page.getByLabel('Stand des Satellitenbilds');
    // only the two images of this place, oldest first; the oldest is shown first
    await expect(sel.locator('option')).toHaveText(['Stand 20.2.2014', 'Stand 5.5.2022']);
    await expect(sel).toHaveValue('10');
    const x = Math.floor((7.1 + 180) / 360 * 2 ** 17);
    const y = Math.floor((1 - Math.log(Math.tan(50.7 * RAD) + 1 / Math.cos(50.7 * RAD)) / Math.PI) / 2 * 2 ** 17);
    // the chain of tile maps: newest release, then the one before each holder (y before x)
    expect(tilemaps).toEqual([`400/17/${y}/${x}`, `200/17/${y}/${x}`]);
    await expect.poll(() => tiles).toContain(`10/17/${y}/${x}`);
    expect(tiles.every(t => t.startsWith('10/17/')), tiles.join('\n')).toBe(true);
    // the capture date is not the date of the version; metadata layer 6 for zoom 17
    await expect(page.locator('#wbInfo')).toHaveText('Aufnahme 19.8.2012 · 30 cm · Microsoft');
    expect(meta).toEqual(['/arcgis/rest/services/World_Imagery_Metadata_2014_r01/MapServer/6/query']);
    await expect(page.getByRole('button', { name: 'Älterer Stand' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Powered by Esri' })).toBeVisible();
    await expect(page.locator('#attr')).toContainText('Wayback: Esri');
    // newer
    await page.getByRole('button', { name: 'Neuerer Stand' }).click();
    await expect(sel).toHaveValue('300');
    await expect(page.locator('#wbInfo')).toHaveText('Aufnahme 1.6.2021 · 50 cm · Vantor');
    await expect.poll(() => tiles).toContain(`300/17/${y}/${x}`);
    await expect(page.getByRole('button', { name: 'Neuerer Stand' })).toBeDisabled();
    expect((await settingsOf(page)).wbRel).toBe(300);
    await sel.selectOption('10');
    await expect(page.locator('#wbInfo')).toHaveText('Aufnahme 19.8.2012 · 30 cm · Microsoft');
    // a short pan in the same tile needs no new list
    const n = tilemaps.length;
    // (the centre sits 8 px into its tile at zoom 17: 80 px to the east stay inside)
    await page.locator('#map').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1000);
    expect(tilemaps.length).toBe(n);
    // compare with today: asks for today's satellite image first
    await onDialog(page, d => d.accept(), { once: true });
    await page.getByRole('button', { name: 'Mit heute vergleichen' }).click();
    await expect(page.getByRole('button', { name: 'Mit heute vergleichen' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => sat.some(u => u.includes('/World_Imagery/MapServer/tile/17/'))).toBe(true);
    const split = page.getByLabel('Teilung: links früher, rechts heute');
    await expect(split).toHaveValue('50');
    // dragging the divider moves it and sets no point
    const box = await page.locator('#map').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 50, box.y + box.height / 2 + 60, { steps: 4 });
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2 + 60, { steps: 4 });
    await page.mouse.up();
    await expect(split).toHaveValue('30');
    await expect(page.locator('#result')).toHaveText('Noch keine Punkte');
    // nothing of Esri in the offline cache
    const cached = await page.evaluate(async () => (await (await caches.open(MeasureMap.CACHE)).keys()).map(r => r.url));
    expect(cached.some(u => u.includes('arcgis'))).toBe(false);
    // stays after a reload without asking again
    await page.reload();
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild früher');
    await expect(sel).toHaveValue('10');
    await expect(page.getByRole('button', { name: 'Mit heute vergleichen' })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => Tools.diag.text())).toContain('wayback versions here');
    // withdraw in the settings: back to today's image
    await openMenuAt(page, page.getByLabel('Frühere Satellitenbilder von Esri verwenden'));
    await expect(page.getByLabel('Frühere Satellitenbilder von Esri verwenden')).toBeChecked();
    await page.getByLabel('Frühere Satellitenbilder von Esri verwenden').uncheck();
    await closeMenu(page);
    await expect(btn).toHaveAttribute('aria-label', 'Kartenart: Satellitenbild heute');
    await expect(page.locator('#timeBar')).toBeHidden();
    expect(await settingsOf(page)).toMatchObject({ wb: false, sat: true, layer: 'sat' });
  });
});

// Degrees, minutes, seconds as the app writes them (German: decimal comma, O for east)
function dms(v, pos, neg) {
  const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), sec = (a - d - m / 60) * 3600;
  return `${d}° ${m}′ ${sec.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}″ ${v < 0 ? neg : pos}`;
}
const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="50.7372" lon="7.0990"><name>Café &amp; &lt;Treff&gt;</name></wpt>
  <wpt lat="50.7380" lon="7.0950"></wpt>
  <trk><name>Rheinrunde</name><trkseg>
    <trkpt lat="50.7360" lon="7.0960"><ele>60</ele><time>2026-05-01T10:00:00Z</time></trkpt>
    <trkpt lat="50.7365" lon="7.0975"><ele>62</ele><time>2026-05-01T10:02:00Z</time></trkpt>
    <trkpt lat="50.7375" lon="7.0985"><ele>70</ele><time>2026-05-01T10:05:00Z</time></trkpt>
    <trkpt lat="50.7385" lon="7.1000"><ele>66</ele><time>2026-05-01T10:09:00Z</time></trkpt>
  </trkseg></trk>
  <rte><name>Plan</name><rtept lat="50.70" lon="7.10"/><rtept lat="50.71" lon="7.11"/></rte>
</gpx>`;
const placesOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.places.v1') || '[]'));
const tracksOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.tracks.v1') || '[]'));
// Haversine on the mean earth radius (independent of the app's code)
function hav(a, b) {
  const R = 6371008.8, dLat = (b[0] - a[0]) * RAD, dLon = (b[1] - a[1]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

test.describe('places and tracks', () => {
  test('mark a place: card with coordinates, copy, rename, select by tapping the pin, delete with undo; survives a reload', async ({ page }) => {
    await start(page);
    await chooseMeasure(page, 'Ort markieren');
    await expect(page.locator('#btnMeasure')).toHaveAttribute('aria-label', 'Werkzeug: Ort markieren');
    await expect(page.locator('#hint')).toHaveText('Tippe auf die Karte, um einen Ort zu markieren.');
    await expect(page.locator('#result')).toBeHidden();
    await tapAt(page, -60, -40);
    const card = page.locator('#itemCard');
    await expect(card.getByRole('heading')).toHaveText('Ort 1');
    const [pl] = await placesOf(page);
    // the place is where the finger was
    const box = await page.locator('#map').boundingBox(), sp = await screenOf(page, pl);
    expect(Math.abs(sp.x - (box.x + box.width / 2 - 60))).toBeLessThan(1.5);
    expect(Math.abs(sp.y - (box.y + box.height / 2 - 40))).toBeLessThan(1.5);
    await expect(page.locator('#itemMeta')).toHaveText(`${pl.lat.toFixed(5)}, ${pl.lon.toFixed(5)} · ${dms(pl.lat, 'N', 'S')}, ${dms(pl.lon, 'O', 'W')}`);
    await card.getByRole('button', { name: 'Koordinaten kopieren' }).click();
    expect(await clipboardText(page)).toBe(`${pl.lat.toFixed(6)}, ${pl.lon.toFixed(6)}`);
    await onDialog(page, d => d.accept('Brunnen'), { once: true });
    await card.getByRole('button', { name: 'Umbenennen' }).click();
    await expect(card.getByRole('heading')).toHaveText('Brunnen');
    expect((await placesOf(page))[0].name).toBe('Brunnen');
    // a tap beside it closes the card and marks nothing; a tap on the pin selects it
    await tapAt(page, 100, 100);
    await expect(card).toBeHidden();
    expect(await placesOf(page)).toHaveLength(1);
    await page.mouse.click(sp.x, sp.y - 15);
    await expect(card.getByRole('heading')).toHaveText('Brunnen');
    await card.getByRole('button', { name: 'Löschen' }).click();
    await expect(card).toBeHidden();
    expect(await placesOf(page)).toEqual([]);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    expect((await placesOf(page)).map(p => p.name)).toEqual(['Brunnen']);
    await expect(card.getByRole('heading')).toHaveText('Brunnen');
    // after a reload: in the menu under places & tracks, opening it selects it
    await page.reload();
    await expect(card).toBeHidden();
    await openMenuAt(page, '#itemsPage > summary');
    await page.locator('#itemsPage > summary').click();
    await page.locator('#itemsList').getByRole('button', { name: /^Brunnen/ }).click();
    await expect(card.getByRole('heading')).toHaveText('Brunnen');
    // measuring again: a tap sets a measuring point, also on a place
    await chooseMeasure(page, 'Strecke messen');
    await page.mouse.click(sp.x, sp.y);
    await expect(page.locator('#result')).toContainText('1 Punkt');
    expect(await placesOf(page)).toHaveLength(1);
  });

  test('open a GPX file: waypoints and tracks (routes too), names as text, undo; save everything again as GPX', async ({ page }) => {
    await start(page);
    await page.locator('#fileInput').setInputFiles({ name: 'tour.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(GPX) });
    await expect(page.locator('#toast')).toContainText('Geöffnet: 2 Wege und 2 Orte');
    const places = await placesOf(page), tracks = await tracksOf(page);
    expect(places.map(p => [p.name, p.lat, p.lon])).toEqual([['Café & <Treff>', 50.7372, 7.099], ['tour', 50.738, 7.095]]);
    expect(tracks.map(t => t.name)).toEqual(['Rheinrunde', 'Plan']);
    expect(tracks[0].pts).toEqual([[50.736, 7.096, 60, 1777629600], [50.7365, 7.0975, 62, 1777629720], [50.7375, 7.0985, 70, 1777629900], [50.7385, 7.1, 66, 1777630140]]);
    // the map shows all of it: centred between 50.70 (route) and 50.7385 (track end)
    await expect.poll(async () => Math.abs((await page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.view.v1')))).lat - 50.719)).toBeLessThan(0.002);
    // list in the menu: track with length, duration and ascent (60 → 70: 10 m; the 2 m steps are noise)
    await openMenuAt(page, '#itemsPage > summary');
    await page.locator('#itemsPage > summary').click();
    const len = [0, 1, 2].reduce((s, i) => s + hav(tracks[0].pts[i], tracks[0].pts[i + 1]), 0);
    const row = page.locator('#itemsList').getByRole('button', { name: /^Rheinrunde/ });
    await expect(row).toContainText(`Weg · ${Math.round(len).toLocaleString('de-DE')} m · 0:09:00 · Anstieg 10 m`);
    await expect(page.locator('#itemsList').getByRole('button', { name: /^Café & <Treff>/ })).toContainText('Ort · 50.73720, 7.09900');
    // all as one GPX file: same places and tracks, names escaped
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Alle als GPX speichern' }).click()]);
    expect(dl.suggestedFilename()).toBe('Orte & Wege.gpx');
    const fs = await import('node:fs');
    const text = fs.readFileSync(await dl.path(), 'utf8');
    expect(text).toContain('<name>Café &amp; &lt;Treff&gt;</name>');
    expect(text).toContain('<trkpt lat="50.736" lon="7.096"><ele>60</ele><time>2026-05-01T10:00:00Z</time></trkpt>');
    const again = await page.evaluate(t => GeoFiles.parse(t, 'x.gpx'), text);
    expect(again.places.map(p => [p.name, p.lat, p.lon])).toEqual(places.map(p => [p.name, p.lat, p.lon]));
    expect(again.tracks.map(t => [t.name, t.pts])).toEqual(tracks.map(t => [t.name, t.pts]));
    await closeMenu(page);
    // undo removes what came from the file
    await page.locator('#fileInput').setInputFiles({ name: 'zwei.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(GPX) });
    await expect(page.locator('#toast')).toContainText('Geöffnet: 2 Wege und 2 Orte');
    expect(await tracksOf(page)).toHaveLength(4);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    expect(await tracksOf(page)).toHaveLength(2);
    // a file that is not one
    await page.locator('#fileInput').setInputFiles({ name: 'kaputt.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from('<gpx><trk>') });
    await expect(page.locator('#toast')).toHaveText('„kaputt.gpx“ ist keine lesbare GPX-, KML- oder GeoJSON-Datei');
  });

  test('a single track: tap it to see length and actions, save it as GPX, delete', async ({ page }) => {
    await start(page, { view: { lat: 50.7372, lon: 7.098, z: 17 } });
    const one = GPX.replace(/<wpt[\s\S]*?<\/wpt>\s*/g, '').replace(/<rte>[\s\S]*<\/rte>/, '');
    await page.locator('#fileInput').setInputFiles({ name: 'runde.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(one) });
    const card = page.locator('#itemCard');
    await expect(card.getByRole('heading')).toHaveText('Rheinrunde');
    await card.getByRole('button', { name: 'Schließen' }).click();
    await expect(card).toBeHidden();
    // tap on the line between the 2nd and 3rd point (measuring tool: a tap sets points, so look first)
    await chooseMeasure(page, 'Nur ansehen');
    const [, t2, t3] = (await tracksOf(page))[0].pts;
    const a = await screenOf(page, { lat: t2[0], lon: t2[1] }), b = await screenOf(page, { lat: t3[0], lon: t3[1] });
    await page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
    await expect(card.getByRole('heading')).toHaveText('Rheinrunde');
    await expect(page.locator('#itemMeta')).toContainText('0:09:00 · Anstieg 10 m');
    await expect(card.getByRole('button', { name: 'Koordinaten kopieren' })).toBeHidden();
    const [dl] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: 'Als GPX speichern' }).click()]);
    expect(dl.suggestedFilename()).toBe('Rheinrunde.gpx');
    await card.getByRole('button', { name: 'Löschen' }).click();
    expect(await tracksOf(page)).toEqual([]);
  });

  test('KML and GeoJSON are read too; other files are refused', async ({ page }) => {
    await start(page);
    const r = await page.evaluate(() => {
      const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document>
        <Placemark><name>Gipfel</name><Point><coordinates>11.5,47.25,2100</coordinates></Point></Placemark>
        <Placemark><name>Aufstieg</name><LineString><coordinates>11.4,47.2,900 11.45,47.22,1500
          11.5,47.25,2100</coordinates></LineString></Placemark>
        <Placemark><name>Lauf</name><gx:Track><when>2026-01-01T08:00:00Z</when><when>2026-01-01T08:01:00Z</when>
          <gx:coord>7 50 100</gx:coord><gx:coord>7.001 50 101</gx:coord></gx:Track></Placemark></Document></kml>`;
      const geo = JSON.stringify({ type: 'FeatureCollection', features: [
        { type: 'Feature', properties: { name: 'Bank' }, geometry: { type: 'Point', coordinates: [7.1, 50.7] } },
        { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[7, 50], [7.01, 50], [7.01, 50.01], [7, 50]]] } },
        { type: 'Feature', properties: { name: 'kaputt' }, geometry: { type: 'Point', coordinates: [200, 95] } }] });
      const err = s => { try { GeoFiles.parse(s, 'x'); return 'ok'; } catch (e) { return e.message; } };
      return { kml: GeoFiles.parse(kml, 'a.kml'), geo: GeoFiles.parse(geo, 'garten.geojson'),
        errors: [err('hallo'), err('{"type":"FeatureCollection","features":[]}'), err('<svg></svg>'), err('{kaputt')] };
    });
    expect(r.kml.places).toEqual([{ name: 'Gipfel', lat: 47.25, lon: 11.5, ele: 2100, time: null }]);
    expect(r.kml.tracks).toEqual([
      { name: 'Aufstieg', pts: [[47.2, 11.4, 900, null], [47.22, 11.45, 1500, null], [47.25, 11.5, 2100, null]] },
      { name: 'Lauf', pts: [[50, 7, 100, 1767254400], [50, 7.001, 101, 1767254460]] }]);
    expect(r.geo.places).toEqual([{ name: 'Bank', lat: 50.7, lon: 7.1, ele: null, time: null }]);
    expect(r.geo.tracks).toEqual([{ name: 'garten', pts: [[50, 7, null, null], [50, 7.01, null, null], [50.01, 7.01, null, null], [50, 7, null, null]] }]);
    expect(r.errors).toEqual(['format', 'empty', 'format', 'format']);
  });

  test('the XML reader: entities, CDATA, comments, DOCTYPE, namespaces; broken XML is refused', async ({ page }) => {
    await start(page);
    const r = await page.evaluate(() => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <!DOCTYPE gpx [ <!ENTITY x "y"> ]>
        <!-- a comment with <tags> -->
        <g:gpx xmlns:g="http://www.topografix.com/GPX/1/1" version='1.1'>
          <g:wpt lat="50.5" lon='7.25' note="a > b"><g:name>A &amp; B &#x2014; &#252; <![CDATA[<script>x</script>]]></g:name></g:wpt>
          <g:wpt lat="51" lon="8"/>
        </g:gpx>`;
      const parsed = GeoFiles.parse(xml, 'n.gpx');
      const err = s => { try { GeoFiles.readXml(s); return 'ok'; } catch (e) { return e.message; } };
      return { places: parsed.places.map(p => [p.name, p.lat, p.lon]),
        errors: [err('<a><b></a></b>'), err('<a></a><b></b>'), err('text<a/>'), err('<a>'), err('<a x=1></a>'), err('<a><!-- open</a>'), err('<a/>')] };
    });
    expect(r.places).toEqual([['A & B — ü <script>x</script>', 50.5, 7.25], ['n', 51, 8]]);
    expect(r.errors).toEqual(['format', 'format', 'format', 'format', 'format', 'format', 'ok']);
  });

  test('measurement as GPX: a closed area as a track back to the start', async ({ page }) => {
    await start(page, { current: { mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.001 }, { lat: 50.001, lon: 7.001 }] } });
    await openMenuAt(page, page.getByRole('button', { name: 'Messung als GPX speichern', includeHidden: true }));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Messung als GPX speichern' }).click()]);
    expect(dl.suggestedFilename()).toBe('area.gpx');
    const fs = await import('node:fs');
    const r = await page.evaluate(t => GeoFiles.parse(t, 'x.gpx'), fs.readFileSync(await dl.path(), 'utf8'));
    expect(r.tracks).toEqual([{ name: 'Fläche messen', pts: [[50, 7, null, null], [50, 7.001, null, null], [50.001, 7.001, null, null], [50, 7, null, null]] }]);
  });

  test('simplifying keeps the course: points on a straight line go, corners stay, at most max', async ({ page }) => {
    await start(page);
    const r = await page.evaluate(() => {
      const line = Array.from({ length: 101 }, (_, i) => [50, 7 + i * 0.0001, null, null]);  // straight east
      const corner = [...line, ...Array.from({ length: 100 }, (_, i) => [50 + (i + 1) * 0.0001, 7.01, null, null])];
      const zigzag = Array.from({ length: 5000 }, (_, i) => [50 + (i % 2) * 0.001, 7 + i * 0.0001, null, null]);
      return { line: GeoFiles.simplify(line, 1, 3000), corner: GeoFiles.simplify(corner, 1, 3000), zig: GeoFiles.simplify(zigzag, 1, 3000).length };
    });
    expect(r.line).toEqual([[50, 7, null, null], [50, 7.01, null, null]]);
    expect(r.corner).toEqual([[50, 7, null, null], [50, 7.01, null, null], [50.01, 7.01, null, null]]);
    expect(r.zig).toBe(3000);
  });
});

test.describe('recording a track', () => {
  test.use({ geolocation: { latitude: 50.7, longitude: 7.1, accuracy: 6 }, permissions: ['geolocation'] });
  test('records GPS positions (inaccurate and too close ones left out), pauses, survives a reload paused, finishes with a name', async ({ page, context }) => {
    await start(page, { view: { lat: 50.7, lon: 7.1, z: 17 } });
    await page.getByRole('button', { name: 'Weg aufzeichnen' }).click();
    await expect(page.locator('#recBar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Weg aufzeichnen' })).toBeHidden();
    const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem('map-measure.rec.v1')));
    await expect.poll(async () => (await rec()).pts.length).toBe(1);
    // 0.0005° north ≈ 55.6 m each; one fix 2 m away (dropped) and one with 80 m accuracy (dropped)
    const fixes = [[50.7005, 7.1, 6], [50.70052, 7.1, 6], [50.701, 7.1, 80], [50.701, 7.1, 6], [50.7015, 7.1, 6]];
    for (const [latitude, longitude, accuracy] of fixes) {
      await context.setGeolocation({ latitude, longitude, accuracy });
      await page.waitForTimeout(150);
    }
    await page.getByRole('button', { name: 'Pause' }).click();
    const r = await rec();
    expect(r.pts.map(p => [p[0], p[1]])).toEqual([[50.7, 7.1], [50.7005, 7.1], [50.701, 7.1], [50.7015, 7.1]]);
    const len = hav(r.pts[0], r.pts[3]);
    await expect(page.locator('#recText')).toContainText(`Pause · ${Math.round(len).toLocaleString('de-DE')} m · 0:00:`);
    // paused: new positions are not recorded
    await context.setGeolocation({ latitude: 50.702, longitude: 7.1, accuracy: 6 });
    await page.waitForTimeout(300);
    expect((await rec()).pts).toHaveLength(4);
    // a reload keeps the recording, paused
    await page.reload();
    await expect(page.locator('#recBar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fortsetzen' })).toBeVisible();
    await expect(page.locator('#recText')).toContainText(`Pause · ${Math.round(len).toLocaleString('de-DE')} m`);
    await page.getByRole('button', { name: 'Fortsetzen' }).click();
    // the current position (50.702) is the next point
    const len2 = hav(r.pts[0], [50.702, 7.1]);
    await expect(page.locator('#recText')).toContainText(`${Math.round(len2).toLocaleString('de-DE')} m · 0:00:`);
    // finish: asks for a name, keeps the track, shows it
    await onDialog(page, d => d.accept('Abendrunde'), { once: true });
    await page.getByRole('button', { name: 'Beenden' }).click();
    await expect(page.locator('#itemCard').getByRole('heading')).toHaveText('Abendrunde');
    await expect(page.locator('#recBar')).toBeHidden();
    expect(await rec()).toBe(null);
    const [t] = await tracksOf(page);
    expect(t.name).toBe('Abendrunde');
    // a straight line north: simplified to start and end
    expect(t.pts.map(p => [p[0], p[1]])).toEqual([[50.7, 7.1], [50.702, 7.1]]);
    expect(await page.evaluate(() => Tools.wakeLock.reasons())).toEqual([]);
  });

  test('finishing without a distance offers to discard', async ({ page }) => {
    await start(page, { view: { lat: 50.7, lon: 7.1, z: 17 } });
    await page.getByRole('button', { name: 'Weg aufzeichnen' }).click();
    await expect(page.locator('#recBar')).toBeVisible();
    await onDialog(page, d => d.accept(), { once: true });
    await page.getByRole('button', { name: 'Beenden' }).click();
    await expect(page.locator('#recBar')).toBeHidden();
    expect(await tracksOf(page)).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('map-measure.rec.v1'))).toBe(null);
  });
});

test.describe('shared to the app', () => {
  test('a GPX file shared or opened with the app is read at the start', async ({ page }) => {
    await mockLaunchQueue(page, [{ name: 'geteilt.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(GPX) }]);
    await page.addInitScript(() => localStorage.setItem('map-measure.settings.v1', JSON.stringify({ map: false })));
    await page.goto(URL_ + '?opened=1');
    await expect(page.locator('#toast')).toContainText('Geöffnet: 2 Wege und 2 Orte');
    expect((await tracksOf(page)).map(t => t.name)).toEqual(['Rheinrunde', 'Plan']);
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, numbers and copy text in English', async ({ page }) => {
    await start(page, { current: { mode: 'area', points: [{ lat: 50, lon: 7 }, { lat: 50, lon: 7.002 }, { lat: 50.002, lon: 7.002 }, { lat: 50.002, lon: 7 }] } });
    const a = await page.evaluate(() => Geo.area(JSON.parse(localStorage.getItem('map-measure.current.v1')).points));
    const en = (v, d) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
    await expect(page.locator('#btnMeasure')).toHaveAttribute('aria-label', 'Tool: Measure area');
    await expect(page.locator('#result .big')).toHaveText(`${en(a, 0)} m² · ${en(a / 1e4, 2)} ha`);
    await expect(page.locator('#result')).toContainText('Perimeter');
    await page.getByRole('button', { name: 'Copy result' }).click();
    expect(await clipboardText(page)).toMatch(/^Area: .* m² · .* ha · Perimeter: .* m \(4 points\)$/);
    await switchLang(page, 'de');
    await expect(page.locator('#result')).toContainText('Umfang');
  });
});
