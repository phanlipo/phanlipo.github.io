// DICOM ansehen: the reader (dicom.mjs, jpeg-lossless.mjs) against synthetic files with known values
// (tests/fixtures/dicom/make.py; JPEG Lossless checked there against libjpeg), and the page: window, aspect,
// measuring in mm, series order, movies, MONOCHROME1, colour, tags, errors, the two sample files, kept files,
// offline, English. WebMCP in webmcp.spec.mjs.
import { readFileSync } from 'node:fs';
import { test, expect, openMenu, closeMenu, menuClosed, openSettings, switchLang, switchTheme, axe, mockLaunchQueue } from './helpers.mjs';
import * as D from '../dicom-viewer/dicom.mjs';

const FIX = 'tests/fixtures/dicom/';
const read = name => D.parse(readFileSync(FIX + name));
const open = (page, ...names) => page.setInputFiles('#fileIn', names.map(n => FIX + n));
const opened = page => expect(page.locator('#board')).toBeVisible({ timeout: 20000 });

/** Canvas pixel [r, g, b] at CSS position x, y of the board (fractions of width/height when ≤ 1) */
function pixel(page, x, y) {
  return page.evaluate(([x, y]) => {
    const cv = document.getElementById('cv'), k = cv.width / cv.clientWidth;
    const px = x <= 1 ? x * cv.clientWidth : x, py = y <= 1 ? y * cv.clientHeight : y;
    return [...cv.getContext('2d').getImageData(Math.floor(px * k), Math.floor(py * k), 1, 1).data.slice(0, 3)];
  }, [x, y]);
}
/** Bounding box (CSS px) and count of canvas pixels brighter than a limit (or coloured: r, g, b differ) */
function bright(page, limit = 200, colour = false) {
  return page.evaluate(([limit, colour]) => {
    const cv = document.getElementById('cv'), k = cv.width / cv.clientWidth;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < d.length; i += 4) {
      const hit = colour ? Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60 : d[i] > limit;
      if (!hit) continue;
      n++;
      const p = i / 4, x = p % cv.width, y = Math.floor(p / cv.width);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { n, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
  }, [limit, colour]);
}
/** Screen position of the centre of image pixel (col, row) for a fitted, unrotated image */
async function at(page, cols, rows, aspect, col, row) {
  const r = await page.locator('#cv').boundingBox();
  const s = Math.min(r.width / cols, r.height / (rows * aspect));
  return { x: r.x + r.width / 2 + (col + 0.5 - cols / 2) * s, y: r.y + r.height / 2 + (row + 0.5 - rows / 2) * s * aspect };
}
/** Clicks a tool: in the bar, or behind "Mehr" when the bar has no room for it */
async function tool(page, name) {
  const inBar = page.locator(`#bar [data-tool="${name}"]`);
  if (await inBar.isVisible()) return inBar.click();
  await page.click('#btnMore');
  await page.click(`#moreTools [data-tool="${name}"]`);
}
const near = (a, b, tol = 3) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
// DICOM linear VOI (PS3.3 C.11.2.1.2), written out independently of dicom.mjs
const voi = (x, c, w) => x <= c - 0.5 - (w - 1) / 2 ? 0 : x > c - 0.5 + (w - 1) / 2 ? 255 : ((x - (c - 0.5)) / (w - 1) + 0.5) * 255;

/* ---------- Reader (no browser) ---------- */
test.describe('reader', () => {
  test('the CT in five encodings gives the same Hounsfield units, window and pixel size', async () => {
    for (const name of ['ct.dcm', 'ct-implicit.dcm', 'ct-bigendian.dcm', 'ct-deflate.dcm', 'ct-nometa.dcm']) {
      const f = await read(name), info = D.imageInfo(f);
      expect(info, name).toMatchObject({ rows: 48, cols: 64, frames: 1, signed: true, slope: 1, intercept: -1024, modality: 'CT',
        windows: [{ c: 40, w: 400, name: '' }], spacing: { x: 0.25, y: 0.5, src: 'pixel' } });
      const fr = await D.readFrame(f, info, 0);
      // square of +1000 HU at columns 8–23, rows 6–17, background −1000 HU
      expect([D.valueAt(info, fr, 8, 6), D.valueAt(info, fr, 23, 17), D.valueAt(info, fr, 24, 17), D.valueAt(info, fr, 0, 0)], name).toEqual([1000, 1000, -1000, -1000]);
      expect(f.ds.string(D.T.PatientName), name).toBe('Testperson^Erika');
    }
    expect((await read('ct-nometa.dcm')).meta).toBeNull();
    expect((await read('ct-bigendian.dcm')).ts.name).toBe('Explicit VR Big Endian');
  });

  test('JPEG Lossless: 12 bit with restart markers and RGB with predictor 7, sample for sample', async () => {
    let f = await read('lossless.dcm'), info = D.imageInfo(f);
    expect(info.codec).toBe('jpeg-lossless');
    const fr = await D.readFrame(f, info, 0);
    const raw = readFileSync(FIX + 'lossless.raw'), ref = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    expect(Array.from(fr.data)).toEqual(Array.from(ref));
    expect([fr.min, fr.max]).toEqual([0, 4095]);
    f = await read('lossless-rgb.dcm'); info = D.imageInfo(f);
    const rgb = await D.readFrame(f, info, 0);
    let wrong = 0;
    // make.py: channel c at (x, y) = (8x + 60c + 3y) mod 256
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) for (let c = 0; c < 3; c++)
      if (rgb.data[(y * 32 + x) * 4 + c] !== (8 * x + 60 * c + 3 * y) % 256) wrong++;
    expect(wrong).toBe(0);
  });

  test('RLE frames, palette, planar RGB and YBR become the right colours', async () => {
    let f = await read('rle-mono1.dcm'), info = D.imageInfo(f);
    expect(info).toMatchObject({ frames: 3, photometric: 'MONOCHROME1', frameTime: 50, codec: 'rle' });
    for (const [i, v] of [[0, 0], [1, 100], [2, 200]]) {
      const fr = await D.readFrame(f, info, i);
      expect([fr.min, fr.max]).toEqual([v, v]);
    }
    f = await read('palette.dcm'); info = D.imageInfo(f);
    const pal = await D.readFrame(f, info, 0);
    // value v → red v·257 >> 8 = v, green 0, blue (65535 − 257v) >> 8 = 255 − v
    const px = i => Array.from(pal.data.slice(i * 4, i * 4 + 3));
    expect([px(0), px(1), px(5)]).toEqual([[0, 0, 255], [50, 0, 205], [250, 0, 5]]);
    f = await read('rgb-planar.dcm'); info = D.imageInfo(f);
    expect(Array.from((await D.readFrame(f, info, 0)).data)).toEqual([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
    f = await read('ybr.dcm'); info = D.imageInfo(f);
    const ybr = (await D.readFrame(f, info, 0)).data;
    // YCbCr (JPEG/JFIF, full range) → RGB: R = Y + 1.402 (Cr − 128) …
    const conv = (y, cb, cr) => [y + 1.402 * (cr - 128), y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128), y + 1.772 * (cb - 128)].map(v => Math.round(Math.min(255, Math.max(0, v))));
    expect(near(Array.from(ybr.slice(0, 3)), conv(76, 85, 255), 1)).toBe(true);
    expect(near(Array.from(ybr.slice(4, 7)), conv(150, 44, 21), 1)).toBe(true);
  });

  test('series order, VOI window and errors', async () => {
    const files = await Promise.all(['series/a.dcm', 'series/b.dcm', 'series/c.dcm'].map(read));
    // z = 10, 0, 5 → sorted 0, 5, 10 although the instance numbers say otherwise
    expect(files.sort(D.compareFiles).map(f => f.ds.numbers(D.T.ImagePositionPatient)[2])).toEqual([0, 5, 10]);
    for (const [x, c, w] of [[40, 40, 400], [-160, 40, 400], [240, 40, 400], [-1000, -600, 1500], [100, 100, 1]])
      expect(D.voi(x, c, w)).toBeCloseTo(voi(x, c, w), 6);
    await expect(read('not-dicom.dcm')).rejects.toMatchObject({ code: 'notDicom' });
    const j2k = await read('j2k.dcm');
    await expect(D.readFrame(j2k, D.imageInfo(j2k), 0)).rejects.toMatchObject({ code: 'codec', detail: 'JPEG 2000 Lossless' });
    expect(D.imageInfo(await read('report.dcm'))).toBeNull();
    // truncated file: tags are read, the frame is reported as damaged
    const bytes = readFileSync(FIX + 'ct.dcm');
    const cut = await D.parse(bytes.subarray(0, bytes.length - 100));
    await expect(D.readFrame(cut, D.imageInfo(cut), 0)).rejects.toMatchObject({ code: 'corrupt' });
  });

  test('the sample files: echo (RLE, palette, 11 frames) and angio (JPEG, 137 frames)', async () => {
    const echo = await D.parse(readFileSync('dicom-viewer/demo/echo.dcm'));
    expect(D.imageInfo(echo)).toMatchObject({ rows: 430, cols: 600, frames: 11, photometric: 'PALETTECOLOR', codec: 'rle', modality: 'US' });
    const angio = await D.parse(readFileSync('dicom-viewer/demo/angio.dcm'));
    expect(D.imageInfo(angio)).toMatchObject({ rows: 512, cols: 512, frames: 137, codec: 'jpeg', modality: 'XA', frameTime: 40 });
    // the anonymised demo patient, nothing else
    expect([echo.ds.string(D.T.PatientName), angio.ds.string(D.T.PatientName)]).toEqual(['Rubo DEMO', 'Rubo DEMO']);
    const tags = D.listTags(angio.ds);
    expect(tags.find(r => r.name === 'SourceImageSequence').value).toBe('1 item');
    expect(tags.find(r => r.name === 'ReferencedSOPInstanceUID')).toMatchObject({ depth: 2 });
  });
});

/* ---------- Page ---------- */
test.beforeEach(async ({ page }) => { await page.goto('/dicom-viewer/'); });

test('a CT: file window, aspect from the pixel size, window presets and typed values', async ({ page }) => {
  await open(page, 'ct.dcm');
  await opened(page);
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#framesBar')).toBeHidden();
  // window 40/400: +1000 HU white, −1000 HU black
  await expect.poll(() => pixel(page, 0.5, 0.5)).toEqual([0, 0, 0]);
  const box = await bright(page);
  expect(box.n).toBeGreaterThan(500);
  // square 16 × 12 pixels of 0.25 × 0.5 mm = 4 × 6 mm → 1.5 times as high as wide
  expect(box.h / box.w).toBeGreaterThan(1.4);
  expect(box.h / box.w).toBeLessThan(1.6);
  await expect(page.locator('#ovTL')).toContainText('Testperson, Erika');
  await expect(page.locator('#ovBR')).toContainText('F: 40 / 400');
  await expect(page.locator('#ovTR')).toContainText('15.3.2024');

  await page.click('#bar [data-tool="presets"]');
  const chips = page.locator('#presetList button');
  await expect(chips).toHaveText(['Aus der Datei', 'Automatisch', 'Ganzer Bereich', 'Weichteile', 'Lunge', 'Knochen', 'Gehirn']);
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
  await chips.filter({ hasText: 'Lunge' }).click();
  await expect(page.locator('#winDlg')).not.toBeVisible();
  const lung = Math.round(voi(-1000, -600, 1500));
  await expect.poll(async () => near(await pixel(page, 0.5, 0.5), [lung, lung, lung], 2)).toBe(true);
  await expect(page.locator('#ovBR')).toContainText('F: -600 / 1.500');

  // typed in (German decimal comma); the field shows 1500 without thousands separator
  await page.click('#bar [data-tool="presets"]');
  await expect(page.locator('#winW')).toHaveValue('1500');
  await page.fill('#winC', '0');
  await page.fill('#winW', '0');
  await page.click('#winApply');
  await expect(page.locator('#winErr')).toHaveText('Bitte Zahlen eingeben, Breite größer als 0.');
  await page.fill('#winW', '4000,0');
  await page.click('#winApply');
  const bg = Math.round(voi(-1000, 0, 4000)), sq = Math.round(voi(1000, 0, 4000));
  await expect.poll(async () => near(await pixel(page, 0.5, 0.5), [bg, bg, bg], 2)).toBe(true);
  const p = await at(page, 64, 48, 2, 15, 11);
  expect(near(await pixel(page, p.x - (await page.locator('#cv').boundingBox()).x, p.y - (await page.locator('#cv').boundingBox()).y), [sq, sq, sq], 2)).toBe(true);

  // dragging with the contrast tool: up = brighter, left = less contrast
  const before = await pixel(page, 0.5, 0.5);
  const r = await page.locator('#cv').boundingBox();
  await page.mouse.move(r.x + 200, r.y + 300);
  await page.mouse.down();
  await page.mouse.move(r.x + 200, r.y + 150, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await pixel(page, 0.5, 0.5))[0]).toBeGreaterThan(before[0] + 3);

  // reset: the file's window again
  await tool(page, 'reset');
  await expect(page.locator('#ovBR')).toContainText('F: 40 / 400');
  await expect.poll(() => pixel(page, 0.5, 0.5)).toEqual([0, 0, 0]);
});

test('measuring: distance in mm from the pixel size and the value in HU', async ({ page }) => {
  await open(page, 'ct.dcm');
  await opened(page);
  await page.click('#bar [data-tool="measure"]');
  await expect(page.locator('#measureInfo')).toHaveText('Ersten Punkt antippen');
  // (10, 8) → (10, 16): 8 rows × 0.5 mm = 4 mm; (16, 8) → (24, 14): √((8·0.25)² + (6·0.5)²) = √13 mm
  let a = await at(page, 64, 48, 2, 10, 8), b = await at(page, 64, 48, 2, 10, 16);
  await page.mouse.click(a.x, a.y);
  await expect(page.locator('#measureInfo')).toHaveText('Zweiten Punkt antippen · Wert: 1.000 HU');
  await page.mouse.click(b.x, b.y);
  await expect(page.locator('#measureInfo')).toHaveText('Abstand: 4,00 mm · Wert: 1.000 HU');
  a = await at(page, 64, 48, 2, 16, 8); b = await at(page, 64, 48, 2, 24, 14);
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await expect(page.locator('#measureInfo')).toHaveText(`Abstand: ${Math.sqrt(13).toFixed(2).replace('.', ',')} mm · Wert: -1.000 HU`);
  // the corner details make room for the result, and come back after measuring
  await expect(page.locator('#ovTL')).toBeHidden();
  await page.click('#bar [data-tool="pan"]');
  await expect(page.locator('#measureInfo')).toBeHidden();
  await expect(page.locator('#ovTL')).toBeVisible();
});

test('a series of three files is sorted by position; the window stays while scrolling', async ({ page }) => {
  await open(page, 'series/a.dcm', 'series/b.dcm', 'series/c.dcm');
  await opened(page);
  await expect(page.locator('#frameOut')).toHaveText('1 / 3');
  await page.click('#bar [data-tool="measure"]');
  const values = [];
  for (let i = 0; i < 3; i++) {
    const p = await at(page, 8, 8, 1, 4, 4);
    await page.mouse.click(p.x, p.y);
    values.push((await page.locator('#measureInfo b').last().textContent()).trim());
    await page.locator('#cv').press('ArrowRight');
  }
  expect(values).toEqual(['100', '200', '300']);
  await expect(page.locator('#frameOut')).toHaveText('3 / 3');
  await expect(page.locator('#ovBL')).toContainText('Bild 3 / 3');
  // auto window from the first slice (0 … 100), kept for the others
  await expect(page.locator('#ovBR')).toContainText('F: 50 / 100');
  await page.fill('#frameRange', '2');
  await expect(page.locator('#frameOut')).toHaveText('2 / 3');
});

test('a movie: RLE frames play at the file speed, loop and pause; MONOCHROME1 is shown inverted', async ({ page }) => {
  await open(page, 'rle-mono1.dcm');
  await opened(page);
  await expect(page.locator('#framesBar')).toBeVisible();
  // starts playing (frame time 50 ms) and loops through the three frames
  await expect(page.locator('#btnPlay')).toHaveAttribute('aria-label', 'Anhalten');
  const seen = new Set();
  await expect.poll(async () => { seen.add(await page.locator('#frameOut').textContent()); return seen.size; }).toBe(3);
  await page.click('#btnPlay');
  await expect(page.locator('#btnPlay')).toHaveAttribute('aria-label', 'Abspielen');
  await page.fill('#frameRange', '1');
  // window 100/200: value 0 → 0 → white in MONOCHROME1, value 200 → 255 → black
  await page.click('#bar [data-tool="presets"]');
  await page.fill('#winC', '100');
  await page.fill('#winW', '200');
  await page.click('#winApply');
  await expect.poll(() => pixel(page, 0.5, 0.5)).toEqual([255, 255, 255]);
  await page.fill('#frameRange', '3');
  await expect.poll(() => pixel(page, 0.5, 0.5)).toEqual([0, 0, 0]);
  // invert (key I) shows it the other way round
  await page.locator('#cv').press('i');
  await expect.poll(() => pixel(page, 0.5, 0.5)).toEqual([255, 255, 255]);
  await expect(page.locator('[data-tool="invert"]')).toHaveAttribute('aria-pressed', 'true');
});

test('JPEG baseline and lossless are decoded; colour images have no window tool', async ({ page }) => {
  await open(page, 'jpeg.dcm');
  await opened(page);
  // left half 50, right half 200 (auto window: left dark, right light)
  await expect.poll(async () => (await pixel(page, 0.3, 0.5))[0]).toBeLessThan(40);
  expect((await pixel(page, 0.7, 0.5))[0]).toBeGreaterThan(215);
  await open(page, 'lossless-rgb.dcm');
  await expect.poll(async () => (await bright(page, 0, true)).n).toBeGreaterThan(1000);
  await expect(page.locator('#bar [data-tool="window"]')).toBeHidden();
  await expect(page.locator('#bar [data-tool="presets"]')).toBeHidden();
  await expect(page.locator('#bar [data-tool="pan"]')).toHaveAttribute('aria-pressed', 'true');
  // palette: the 8 pixels in their colours (without smoothing, so the big pixels are not blended)
  await openSettings(page);
  await page.locator('#optSmooth').uncheck();
  await closeMenu(page);
  await open(page, 'palette.dcm');
  // value 150 at column 3, row 0 → red 150, blue 105
  const r = await page.locator('#cv').boundingBox(), c = await at(page, 4, 2, 1, 3, 0);
  await expect.poll(() => pixel(page, c.x - r.x, c.y - r.y)).toEqual([150, 0, 105]);
});

test('tags and details; files the app cannot show still show their tags', async ({ page }) => {
  await open(page, 'ct.dcm');
  await opened(page);
  await tool(page, 'tags');
  await expect(page.locator('#tagsPage')).toBeVisible();
  const info = page.locator('#infoList');
  await expect(info).toContainText('Testperson, Erika · T-001');
  await expect(info).toContainText('CT');
  await expect(info).toContainText('64 × 48 px · 16 bit · MONOCHROME2');
  await expect(info).toContainText('0,25 × 0,5 mm');
  await expect(info).toContainText('Explicit VR Little Endian');
  await page.fill('#tagFilter', 'pixelspacing');
  await expect(page.locator('#tagList li')).toHaveCount(1);
  await expect(page.locator('#tagList li')).toHaveText(/\(0028,0030\) PixelSpacing · DS\s*0.5\\0.25/);
  await page.fill('#tagFilter', '00100010');
  await expect(page.locator('#tagList li')).toContainText('Testperson^Erika');
  await page.fill('#tagFilter', 'gibt es nicht');
  await expect(page.locator('#tagSum')).toHaveText('Kein Tag passt.');
  await closeMenu(page);

  // JPEG 2000: message on the board, tags readable
  await open(page, 'j2k.dcm');
  await expect(page.locator('#boardMsg')).toContainText('JPEG 2000 Lossless');
  await tool(page, 'tags');
  await expect(page.locator('#infoList')).toContainText('Hand links');
  await closeMenu(page);
  // a report without image
  await open(page, 'report.dcm');
  await expect(page.locator('#boardMsg')).toContainText('enthält kein Bild');
  // not DICOM: error on the start card, after closing
  await openMenu(page);
  await page.click('#mClose');
  await menuClosed(page);
  await expect(page.locator('#start')).toBeVisible();
  await open(page, 'not-dicom.dcm');
  await expect(page.locator('#openErr')).toHaveText('Das ist keine DICOM-Datei.');
  // with a good file among bad ones the good one opens and the rest is counted
  await open(page, 'not-dicom.dcm', 'ct.dcm');
  await opened(page);
  await expect(page.locator('.toast').last()).toContainText('Übersprungen (kein DICOM oder beschädigt): 1');
});

test('the samples: heart ultrasound in colour, cardiac catheter movie (JPEG in the browser)', async ({ page }) => {
  await page.click('[data-example="echo"]');
  await opened(page);
  await expect(page.locator('#frameOut')).toHaveText(/ \/ 11$/);
  await expect.poll(async () => (await bright(page, 0, true)).n).toBeGreaterThan(2000);
  await expect(page.locator('#ovTR')).toContainText('Echocardiogram');
  await openMenu(page);
  await page.click('#mClose');
  await menuClosed(page);
  await page.click('[data-example="angio"]');
  await opened(page);
  await expect(page.locator('#frameOut')).toHaveText(/ \/ 137$/);
  await page.click('#btnPlay');
  await page.fill('#frameRange', '60');
  await expect(page.locator('#frameOut')).toHaveText('60 / 137');
  await expect.poll(async () => (await bright(page, 100)).n).toBeGreaterThan(5000);
  await expect(page.locator('#ovBR')).toContainText('F: 128 / 256');
});

test('opened files survive a reload; closing removes them; the sample is kept by name', async ({ page }) => {
  await open(page, 'series/a.dcm', 'series/b.dcm', 'series/c.dcm');
  await opened(page);
  await expect.poll(() => page.evaluate(async () => (await caches.open('file:dicom-viewer')).keys().then(k => k.length))).toBe(4);
  await page.reload();
  await opened(page);
  await expect(page.locator('#frameOut')).toHaveText('1 / 3');
  await openMenu(page);
  await page.click('#mClose');
  await menuClosed(page);
  await expect(page.locator('#start')).toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await caches.open('file:dicom-viewer')).keys().then(k => k.length))).toBe(0);
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
  await page.click('[data-example="echo"]');
  await opened(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dicom-viewer.settings.v1')).lastExample)).toBe('echo');
  await page.reload();
  await opened(page);
  await expect(page.locator('#ovTR')).toContainText('Echocardiogram');
});

test('picture of the view, rotation and the open-with launch', async ({ page }) => {
  await mockLaunchQueue(page, [{ name: 'ct.dcm', mimeType: 'application/dicom', buffer: readFileSync(FIX + 'ct.dcm') }]);
  await page.goto('/dicom-viewer/?opened=1');
  await opened(page);
  await expect.poll(async () => (await bright(page)).n).toBeGreaterThan(500);
  // rotated by 90°: the square is wider than high
  await tool(page, 'rotate');
  await expect.poll(async () => { const b = await bright(page); return b.w / b.h; }).toBeGreaterThan(1.4);
  const [dl] = await Promise.all([page.waitForEvent('download'), tool(page, 'save')]);
  expect(dl.suggestedFilename()).toBe('ct.png');
  expect(readFileSync(await dl.path()).subarray(1, 4).toString()).toBe('PNG');
});

test('works offline: the samples are part of the app', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.click('[data-example="angio"]');
  await opened(page);
  await expect.poll(async () => (await bright(page, 100)).n).toBeGreaterThan(5000);
  await context.setOffline(false);
});

test('accessible in light and dark mode with an image open (axe)', async ({ page }) => {
  await open(page, 'ct.dcm');
  await opened(page);
  for (const theme of ['light', 'dark']) {
    await switchTheme(page, theme);
    const { violations } = await axe(page).analyze();
    expect(violations.map(v => `${theme}: ${v.id} ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  }
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, numbers and errors in English', async ({ page }) => {
    await switchLang(page, 'en');
    await expect(page.locator('#h-start')).toHaveText('Open DICOM images');
    await open(page, 'ct.dcm');
    await opened(page);
    await expect(page.locator('#ovBR')).toContainText('W: 40 / 400');
    await page.click('#bar [data-tool="measure"]');
    const a = await at(page, 64, 48, 2, 10, 8), b = await at(page, 64, 48, 2, 10, 16);
    await page.mouse.click(a.x, a.y);
    await page.mouse.click(b.x, b.y);
    await expect(page.locator('#measureInfo')).toHaveText('Distance: 4.00 mm · Value: 1,000 HU');
    await open(page, 'j2k.dcm');
    await expect(page.locator('#boardMsg')).toContainText('the app cannot show that yet');
  });
});
