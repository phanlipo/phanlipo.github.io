// DWG ansehen: drawing from tests/fixtures/cad/plan.dxf (made by make.py with ezdxf, read by LibreDWG like a
// DWG), layers, measuring with snapping, picture, keeping the file, errors, offline after the first use, and the
// pure geometry functions (geometry.mjs) with independently worked-out values.
// DWG files themselves: no freely licensed sample is in the repository; the DWG path differs from DXF only in
// LibreDWG's decoder (tested upstream) – the damaged-DWG test covers the app's side of it.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, switchLang, switchTheme, axe, animationsDone } from './helpers.mjs';
import { mtextPlain, special, canvasDash, extents, fixUtf8, dxfLayers, aciColor, FG } from '../dwg-viewer/geometry.mjs';

const FIX = 'tests/fixtures/cad/';
const open = (page, name) => page.setInputFiles('#fileIn', FIX + name);
const opened = page => expect(page.locator('#board')).toBeVisible({ timeout: 30000 });

/** Pixels of the canvas matching a colour test: count and bounding box in CSS pixels */
function pixels(page, kind) {
  return page.evaluate(kind => {
    const cv = document.getElementById('cv');
    const k = cv.width / cv.clientWidth;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const is = {
      red: (r, g, b) => r > 200 && g < 90 && b < 90,
      blue: (r, g, b) => b > 150 && r < 90 && g < 90,
      green: (r, g, b) => g > 120 && r < 90 && b < 90,
      ink: (r, g, b) => r + g + b < 600, // anything not (near) white
    }[kind];
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < d.length; i += 4) {
      if (!is(d[i], d[i + 1], d[i + 2])) continue;
      n++;
      const p = i / 4, x = p % cv.width, y = Math.floor(p / cv.width);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { n, box: n ? [x0 / k, y0 / k, (x1 + 1) / k, (y1 + 1) / k] : null };
  }, kind);
}
// Closing the drawing from the menu goes back over the menu's history entry – wait for it before reloading
async function closeDrawing(page) {
  await openMenuAt(page, '#mClose');
  await page.click('#mClose');
  await expect(page.locator('#start')).toBeVisible();
  await expect.poll(() => page.evaluate(() => !(history.state && history.state.toolsMenu))).toBe(true);
}
// Same picture within 2 px (antialiased edges of a redrawn view)
const near = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= 2);
const layerBox = (page, name) => page.locator('#layerList label.check', { hasText: name }).locator('input');

test.beforeEach(async ({ page }) => { await page.goto('/dwg-viewer/'); });

test('a DXF plan: drawn with layer colours, hidden layers start off, info about the drawing', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  await expect(page.locator('#start')).toBeHidden();
  // Walls red (ACI 1), furniture green (ACI 3), the pipe blue (ACI 5)
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  expect((await pixels(page, 'green')).n).toBeGreaterThan(50);
  expect((await pixels(page, 'blue')).n).toBeGreaterThan(50);
  // The stray line 900 m away does not shrink the view: the room (5 m) fills most of the 375 px width
  const red = (await pixels(page, 'red')).box;
  expect(red[2] - red[0]).toBeGreaterThan(300);

  await page.click('#tbLayers');
  await expect(page.locator('#layersPage')).toBeVisible();
  await expect(page.locator('#layerSum')).toHaveText('5 von 6 Ebenen sichtbar');
  await expect(page.locator('#layerList .lname')).toHaveText(['Beschriftung', 'Haustechnik', 'Hilfslinien', 'Möbel', 'Schraffur', 'Wände']);
  await expect(layerBox(page, 'Hilfslinien')).not.toBeChecked();
  await expect(layerBox(page, 'Wände')).toBeChecked();
  await expect(page.locator('#layerList label.check', { hasText: 'Möbel' }).locator('.lcount')).toHaveText('6');

  await page.locator('#appMenu summary', { hasText: 'Ebenen' }).click(); // back to the menu list
  await page.locator('#appMenu summary', { hasText: 'Über die Zeichnung' }).click();
  const info = page.locator('#infoList');
  await expect(info).toContainText('plan.dxf');
  await expect(info).toContainText('DXF');
  await expect(info).toContainText('Millimeter');
  await expect(info).toContainText('16'); // objects in model space
  // room 5 × 4 m plus the dimension 600 mm below it, its ticks (120 mm) reach 60 mm beyond on each side
  await expect(info).toContainText('Ausdehnung5,120 m × 4,660 m');
});

test('layers can be hidden, filtered, all switched off and on again', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  await page.click('#tbLayers');
  await layerBox(page, 'Wände').uncheck();
  await expect(page.locator('#layerSum')).toHaveText('4 von 6 Ebenen sichtbar');
  // drawn in the next animation frame: every pixel check waits for it
  await expect.poll(async () => (await pixels(page, 'red')).n).toBe(0);
  await layerBox(page, 'Wände').check();
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);

  await page.fill('#layerFilter', 'möb');
  await expect(page.locator('#layerList .lname')).toHaveText(['Möbel']);
  await page.fill('#layerFilter', 'mobel'); // umlauts do not matter (Tools.search)
  await expect(page.locator('#layerList .lname')).toHaveText(['Möbel']);
  await page.click('#layersNone'); // only the filtered layers
  await expect.poll(async () => (await pixels(page, 'green')).n).toBe(0);
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  await page.fill('#layerFilter', 'nichts davon');
  await expect(page.locator('#layerList')).toHaveText('Keine Ebene passt.');
  await page.fill('#layerFilter', '');
  await page.click('#layersNone');
  await expect(page.locator('#layerSum')).toHaveText('0 von 6 Ebenen sichtbar');
  await expect.poll(async () => (await pixels(page, 'ink')).n).toBe(0);
  await page.click('#layersAll');
  await expect(page.locator('#layerSum')).toHaveText('6 von 6 Ebenen sichtbar');
  await expect.poll(async () => (await pixels(page, 'green')).n).toBeGreaterThan(50);
});

test('measuring snaps to corners and shows metres; zoom, fit and black-and-white', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  const cv = await page.locator('#cv').boundingBox();
  const [x0, , x1, y1] = (await pixels(page, 'red')).box; // outer wall: (0,0)…(5000,4000) mm
  await page.click('#tbMeasure');
  await expect(page.locator('#tbMeasure')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#measureInfo')).toHaveText('Ersten Punkt antippen');
  // a few pixels off: snapping finds the exact corners
  await page.mouse.click(cv.x + x0 + 4, cv.y + y1 - 5);
  await expect(page.locator('#measureInfo')).toHaveText('Zweiten Punkt antippen');
  await page.mouse.click(cv.x + x1 - 3, cv.y + y1 - 4);
  await expect(page.locator('#measureInfo')).toHaveText('Abstand: 5,000 m');
  // a third tap starts again; Escape ends measuring
  await page.mouse.click(cv.x + x0 + 2, cv.y + y1 - 2);
  await expect(page.locator('#measureInfo')).toHaveText('Zweiten Punkt antippen');
  await page.locator('#cv').press('Escape');
  await expect(page.locator('#measureInfo')).toBeHidden();
  await expect(page.locator('#tbMeasure')).toHaveAttribute('aria-pressed', 'false');

  // Mouse wheel zooms in around the pointer, the fit button shows everything again
  const before = await pixels(page, 'red');
  await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2);
  await page.mouse.wheel(0, -300);
  // zoomed in around the middle: the walls are pushed out of the picture, only the door swing stays red
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeLessThan(before.n / 2);
  await expect(page.locator('#btnFit')).toBeVisible();
  await page.click('#btnFit');
  await expect.poll(async () => near((await pixels(page, 'red')).box, before.box)).toBe(true);
  // Keyboard: + zooms, 0 fits
  await page.locator('#cv').press('+');
  await expect.poll(async () => near((await pixels(page, 'red')).box, before.box)).toBe(false);
  await page.locator('#cv').press('0');
  await expect.poll(async () => near((await pixels(page, 'red')).box, before.box)).toBe(true);

  // Black and white: no colours left, the choice is kept
  await page.click('#tbMono');
  await expect(page.locator('#tbMono')).toHaveAttribute('aria-pressed', 'true');
  // the drawing is redrawn in the next frame: wait for it
  await expect.poll(async () => (await pixels(page, 'red')).n).toBe(0);
  await expect.poll(async () => (await pixels(page, 'ink')).n).toBeGreaterThan(500);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dwg-viewer.settings.v1')).mono)).toBe(true);
});

test('the visible part is saved as a PNG picture named after the file', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#tbSave')]);
  expect(dl.suggestedFilename()).toBe('plan.png');
  const buf = readFileSync(await dl.path());
  expect([...buf.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const cv = await page.locator('#cv').boundingBox();
  // at least twice the screen size (sharp when zoomed in on the phone)
  expect(buf.readUInt32BE(16)).toBe(Math.round(cv.width * 2));
  expect(buf.readUInt32BE(20)).toBe(Math.round(cv.height * 2));
});

test('the open drawing survives a reload (app update); closing removes it', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:dwg-viewer')).keys()).length)).toBe(1);
  await page.reload();
  await opened(page);
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  await closeDrawing(page);
  await expect(page.locator('#board')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:dwg-viewer')).keys()).length)).toBe(0);
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
});

test('a damaged kept file is dropped instead of failing at every start', async ({ page }) => {
  await page.evaluate(async () => {
    const c = await caches.open('file:dwg-viewer');
    await c.put('kept-file', new Response(new Blob(['AC1032 kaputt']), { headers: { 'X-File-Name': 'x.dwg' } }));
  });
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:dwg-viewer')).keys()).length)).toBe(0);
  await expect(page.locator('#openErr')).toBeHidden();
});

test('other files and damaged drawings show a clear error; the language switch translates it', async ({ page }) => {
  await open(page, 'not-cad.dxf');
  await expect(page.locator('#openErr')).toHaveText('Das ist keine DWG- oder DXF-Datei.');
  await open(page, 'broken.dwg');
  await expect(page.locator('#openErr')).toContainText('beschädigt', { timeout: 30000 });
  await switchLang(page, 'en');
  await expect(page.locator('#openErr')).toContainText('damaged');
  // a good file afterwards still opens (the worker starts again after a failure)
  await open(page, 'plan.dxf');
  await opened(page);
  await expect(page.locator('#openErr')).toBeHidden();
});

test('works offline: the reader is cached on its first use', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await open(page, 'plan.dxf');
  await opened(page);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).some(k => k.startsWith('vendor:libredwg@')))).toBe(true);
  await closeDrawing(page);
  await context.setOffline(true);
  await page.reload();
  await open(page, 'plan.dxf');
  await opened(page);
  await expect.poll(async () => (await pixels(page, 'red')).n).toBeGreaterThan(200);
  await context.setOffline(false);
});

test('an open drawing is accessible in light and dark mode (axe)', async ({ page }) => {
  await open(page, 'plan.dxf');
  await opened(page);
  for (const theme of ['light', 'dark']) {
    await switchTheme(page, theme);
    const { violations } = await axe(page).analyze();
    expect(violations.map(v => `${theme}: ${v.id} ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
    await page.click('#tbLayers');
    await expect(page.locator('#layersPage')).toBeVisible();
    await animationsDone(page.locator('#appMenu'));
    const menu = await axe(page).include('#appMenu').analyze();
    expect(menu.violations.map(v => `${theme} layers: ${v.id} ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
    await closeMenu(page);
  }
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('labels, measuring and layer summary in English', async ({ page }) => {
    await expect(page.locator('#h-start')).toHaveText('Open drawing');
    await open(page, 'plan.dxf');
    await opened(page);
    await expect(page.locator('#tbMono')).toHaveAttribute('aria-label', 'B/W (black and white)');
    await page.click('#tbMeasure');
    await expect(page.locator('#measureInfo')).toHaveText('Tap the first point');
    await page.click('#tbLayers');
    await expect(page.locator('#layerSum')).toHaveText('5 of 6 layers visible');
  });
});

/* ---------- geometry.mjs: pure functions ---------- */
test.describe('geometry', () => {
  test('MTEXT codes become plain text', () => {
    expect(mtextPlain('\\A1;\\pxt2;Holz{\\H1.2x;%%P 0.00}\\PZeile\\S1^2;')).toBe('Holz± 0.00\nZeile1/2');
    expect(mtextPlain('{\\fArial|b1|i0|c0|p34;Fett} \\Lunter\\l a\\~b \\\\ \\{x\\}')).toBe('Fett unter a b \\ {x}');
    expect(mtextPlain('m\\U+00B2')).toBe('m²');
    expect(special('%%c100 %%d %%p5 %%u%%137')).toBe('Ø100 ° ±5 \u0089');
  });
  test('dash patterns for the canvas', () => {
    expect(canvasDash([6.35, -3.175], 2)).toEqual([12.7, 6.35]);
    // dash-dot: the dot gets 4 % of the period (3.556 × 0.04)
    expect(canvasDash([2.54, -0.508, 0, -0.508], 1)).toEqual([2.54, 0.508, 0.1422, 0.508]);
    expect(canvasDash([-1, 2], 1)).toEqual([0, 1, 2, 0]); // starts with a gap
    expect(canvasDash([5], 1)).toBe(null);
    expect(canvasDash([1, -1], 0)).toBe(null);
  });
  test('fit extents leave out stray objects, full extents keep them', () => {
    const c = [];
    for (let i = 0; i < 100; i++) c.push([i * 10 + 5, 50, i * 10, 0, i * 10 + 10, 100, 0]);
    c.push([1e6, 1e6, 1e6 - 1, 1e6 - 1, 1e6 + 1, 1e6 + 1, 0]);
    c.push([500, 50, 0, 0, 1, 1, 1]); // on layer 1
    const { fit, full } = extents(c, L => L === 0);
    expect(fit).toEqual({ minX: 0, minY: 0, maxX: 1000, maxY: 100 });
    expect(full).toEqual({ minX: 0, minY: 0, maxX: 1e6 + 1, maxY: 1e6 + 1 });
  });
  test('DXF helpers: UTF-8 repair and the layer table', () => {
    expect(fixUtf8('WÃ¤nde')).toBe('Wände');
    expect(fixUtf8('Wände')).toBe('Wände');
    expect(fixUtf8('Ã')).toBe('Ã');
    const dxf = '  0\nSECTION\n  2\nTABLES\n  0\nTABLE\n  2\nLAYER\n  0\nLAYER\n  2\nAus\n 70\n0\n 62\n-4\n  0\nLAYER\n  2\nEis\n 70\n1\n 62\n3\n  0\nENDTAB\n';
    expect([...dxfLayers(dxf)]).toEqual([['Aus', { name: 'Aus', color: -4, flags: 0 }], ['Eis', { name: 'Eis', color: 3, flags: 1 }]]);
  });
  test('colours: ACI 7, white and black follow the background', () => {
    expect(aciColor(1)).toBe(0xff0000);
    expect(aciColor(7)).toBe(FG);
    expect(aciColor(250)).toBe(0x333333);
  });
});
