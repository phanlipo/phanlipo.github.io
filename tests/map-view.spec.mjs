// assets/shared/map-view.js (MapView) on its own: projection, view, gestures, layers, label helpers.
// MapControls: map-controls.spec.mjs. The apps' maps are tested in weather, fuel-prices, map-measure and
// treasure-hunt. Harness: the template page gets a canvas and the scripts (no tiles: nothing is loaded).
import { test, expect } from './helpers.mjs';
import { mapPage, ev } from './map-harness.mjs';

test.describe('MapView', () => {
  test('projection and screen coordinates, also turned and across the date line', async ({ page }) => {
    await mapPage(page);
    const r = await page.evaluate(() => {
      const { project, unproject, metersPerPixel } = MapView;
      const back = (lat, lon, z) => { const q = project(lat, lon, z); return unproject(q.x, q.y, z); };
      const out = { b1: back(48.137, 11.575, 12), b2: back(-33.9, 151.2, 5) };
      out.zero = project(0, 0, 0);                       // centre of the world at zoom 0
      out.mpp = metersPerPixel(0, 0);                    // equator, zoom 0
      out.centre = view.toScreen(view.center);
      out.round = view.toLatLon(view.toScreen({ lat: 50.3, lon: 7.6 }).x, view.toScreen({ lat: 50.3, lon: 7.6 }).y);
      view.rotation = 90;                                // east is up: a point east of the centre is above it
      const e = view.toScreen({ lat: 50, lon: 8.1 });
      out.east = { dx: e.x - 200, dy: e.y - 150 };
      out.roundTurned = view.toLatLon(e.x, e.y);
      view.rotation = 0;
      view.setView({ lat: 0, lon: 179.9 }, 10);          // 0.2° east of the centre lies beyond the date line
      out.dateLine = view.toScreen({ lat: 0, lon: -179.9 }).x - 200;
      out.lonWrapped = view.toLatLon(400, 150).lon;
      return out;
    });
    expect(r.b1.lat).toBeCloseTo(48.137, 6); expect(r.b1.lon).toBeCloseTo(11.575, 6);
    expect(r.b2.lat).toBeCloseTo(-33.9, 6); expect(r.b2.lon).toBeCloseTo(151.2, 6);
    expect(r.zero).toEqual({ x: 128, y: 128 });
    expect(r.mpp).toBeCloseTo(156543.03, 1);
    expect(r.centre).toEqual({ x: 200, y: 150 });
    expect(r.round.lat).toBeCloseTo(50.3, 6); expect(r.round.lon).toBeCloseTo(7.6, 6);
    // 0.1° of longitude at zoom 10: 256 * 1024 / 3600 ≈ 72.8 px
    expect(Math.abs(r.east.dx)).toBeLessThan(0.01); expect(r.east.dy).toBeCloseTo(-72.82, 1);
    expect(r.roundTurned.lat).toBeCloseTo(50, 6); expect(r.roundTurned.lon).toBeCloseTo(8.1, 6);
    expect(r.dateLine).toBeCloseTo(145.64, 1);
    expect(r.lonWrapped).toBeLessThan(-179);
  });

  test('zoom limits, fit to points, sees and the scale bar', async ({ page }) => {
    await mapPage(page);
    const r = await page.evaluate(() => {
      const out = {};
      view.setView(null, 30); out.max = view.z;
      view.setView(null, 0); out.min = view.z;
      out.none = view.fit([]);
      const pts = [{ lat: 52.52, lon: 13.405 }, { lat: 48.137, lon: 11.575 }];
      view.fit(pts, { margin: 20 }); out.frac = view.z;
      out.inside = pts.map(p => view.toScreen(p)).every(s => s.x >= 19.9 && s.x <= 380.1 && s.y >= 19.9 && s.y <= 280.1);
      view.fit(pts, { margin: 20, whole: true }); out.whole = view.z;
      view.fit([pts[0]], { maxZ: 12 }); out.one = { z: view.z, c: view.center };
      out.seesBerlin = view.sees([52.4, 13.3, 52.6, 13.5]);
      out.seesMunich = view.sees([48.0, 11.4, 48.2, 11.7]);
      out.scale = MapView.scale(30, 70);
      out.scaleKm = MapView.scale(400, 70);
      return out;
    });
    expect(r.max).toBe(16); expect(r.min).toBe(3); expect(r.none).toBe(false);
    expect(r.inside).toBe(true);
    expect(r.frac % 1).not.toBe(0);                     // fractional zoom …
    expect(r.whole).toBe(Math.floor(r.frac));            // … or the whole level below it
    expect(r.one.z).toBe(12); expect(r.one.c.lat).toBeCloseTo(52.52, 6); expect(r.one.c.lon).toBeCloseTo(13.405, 6);
    expect(r.seesBerlin).toBe(true); expect(r.seesMunich).toBe(false);
    expect(r.scale).toEqual({ m: 5000, px: 5000 / 30, label: '5 km' });  // 2000 m would be only 66.7 px
    expect(r.scaleKm.label).toBe('50 km');
  });

  test('gestures: drag pans, tap, wheel keeps the point, app drags, keys', async ({ page }) => {
    await mapPage(page);
    const box = await page.locator('#cv').boundingBox();
    const at = (x, y) => [box.x + x, box.y + y];

    // a tap (no movement) → onTap with the point under the pointer, no view change
    await page.mouse.click(...at(100, 50));
    let e = await ev(page);
    expect(e.tap).toHaveLength(1); expect(e.view).toEqual([]);
    const tapped = await page.evaluate(() => view.toScreen(window.__ev.tap[0]));
    expect(tapped.x).toBeCloseTo(100, 3); expect(tapped.y).toBeCloseTo(50, 3);

    // a small wobble (3 px with a mouse) is still a tap; a drag moves the map with the pointer
    await page.mouse.move(...at(200, 150)); await page.mouse.down(); await page.mouse.move(...at(202, 151)); await page.mouse.up();
    const before = await page.evaluate(() => view.toLatLon(200, 150));
    await page.mouse.move(...at(200, 150)); await page.mouse.down();
    await page.mouse.move(...at(250, 170), { steps: 5 }); await page.mouse.up();
    e = await ev(page);
    expect(e.tap).toHaveLength(2); expect(e.view).toEqual([true]);
    const moved = await page.evaluate(p => view.toScreen(p), before);
    expect(moved.x).toBeCloseTo(250, 3); expect(moved.y).toBeCloseTo(170, 3);

    // wheel: zooms around the pointer, the point under it stays there
    const under = await page.evaluate(() => view.toLatLon(80, 60));
    const z0 = await page.evaluate(() => view.z);
    await page.mouse.move(...at(80, 60)); await page.mouse.wheel(0, -200);
    await expect.poll(() => page.evaluate(() => view.z)).toBeCloseTo(z0 + 1, 6);
    const still = await page.evaluate(p => view.toScreen(p), under);
    expect(still.x).toBeCloseTo(80, 3); expect(still.y).toBeCloseTo(60, 3);

    // the app takes a drag where grab() returns a handler: the map does not move
    await page.evaluate(() => { window.__grabbable = true; });
    const c0 = await page.evaluate(() => ({ ...view.center }));
    await page.mouse.move(...at(350, 250)); await page.mouse.down();
    await page.mouse.move(...at(320, 230), { steps: 4 }); await page.mouse.up();
    e = await ev(page);
    expect(e.grab.filter(g => g === 'move').length).toBeGreaterThan(0);
    expect(e.grab.at(-1)).toBe('end true');
    expect(await page.evaluate(() => view.center)).toEqual(c0);

    // keyboard on the canvas: + / - zoom by whole levels, arrows pan, extra keys from the app
    await page.locator('#cv').focus();
    await page.keyboard.press('-');
    expect(await page.evaluate(() => view.z)).toBe(Math.round(z0 + 1 - 1));
    const lon0 = await page.evaluate(() => view.center.lon);
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => view.center.lon)).toBeGreaterThan(lon0);
    await page.keyboard.press('Enter');
    expect((await ev(page)).tap.at(-1)).toBe('enter');
  });

  test('layers draw in order, can be switched off, and get the environment', async ({ page }) => {
    await mapPage(page);
    const r = await page.evaluate(() => {
      const log = [];
      let bOn = true;
      view.use({ id: 'a', draw: env => { log.push(['a', env.w, env.h, typeof env.col('--text'), env.dark]); env.ctx.globalAlpha = 0.1; } })
        .use({ id: 'b', on: () => bOn, draw: env => log.push(['b', env.ctx.globalAlpha]) })
        .use({ id: 'c', draw: env => { log.push(['c']); env.ctx.fillStyle = '#ff0000'; env.ctx.fillRect(0, 0, 10, 10); } });
      view.draw();
      bOn = false; view.draw();
      const px = view.ctx.getImageData(5 * devicePixelRatio, 5 * devicePixelRatio, 1, 1).data;
      return { log, found: view.layer('b').id, missing: view.layer('x'), px: [...px.slice(0, 3)], dpr: devicePixelRatio, cw: view.cv.width };
    });
    expect(r.log).toEqual([['a', 400, 300, 'string', false], ['b', 1], ['c'], ['a', 400, 300, 'string', false], ['c']]);
    expect(r.found).toBe('b'); expect(r.missing).toBeNull();
    expect(r.px).toEqual([255, 0, 0]);
    expect(r.cw).toBe(400 * r.dpr);                      // sharp on high-density screens
  });

  test('label helpers: placer avoids overlaps, nearest finds the tapped label', async ({ page }) => {
    await mapPage(page);
    const r = await page.evaluate(() => {
      const pl = MapView.placer(2);
      const a = pl.tryTake({ x0: 0, y0: 0, x1: 50, y1: 20 });
      const overlap = pl.tryTake({ x0: 40, y0: 10, x1: 90, y1: 30 });
      const tooClose = pl.free({ x0: 51, y0: 0, x1: 80, y1: 20 });   // within the 2 px padding
      const apart = pl.tryTake({ x0: 60, y0: 0, x1: 90, y1: 20 });
      const boxes = [{ x0: 0, y0: 0, x1: 10, y1: 10, id: 1 }, { x0: 30, y0: 0, x1: 40, y1: 10, id: 2 }];
      return { a, overlap, tooClose, apart, n: pl.boxes.length,
        inside: MapView.nearest(boxes, 5, 5).id, near: MapView.nearest(boxes, 25, 5, 12).id, far: MapView.nearest(boxes, 20, 40, 12) };
    });
    expect(r).toEqual({ a: true, overlap: false, tooClose: false, apart: true, n: 2, inside: 1, near: 2, far: null });
  });
});
