// Baby-Dankeskarte: details saved and shown on the card, weight/length parsing, photo kept over a reload,
// dragging the photo detail, JPG size (300 dpi, with and without bleed), PDF in card size (TrimBox) and two cards
// on A4 with crop marks (read with an own minimal parser), design choices, new card, English texts.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { test, expect, onDialog, openMenuAt, switchLang } from './helpers.mjs';

const URL_ = '/baby-card/';
const card = page => page.evaluate(() => JSON.parse(localStorage.getItem('baby-card.card.v1') || 'null'));
const MM = 72 / 25.4;

/** A photo drawn in the browser: left half red, right half blue (w × h) */
async function photo(page, w = 400, h = 200) {
  const b64 = await page.evaluate(([w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#ff0000'; g.fillRect(0, 0, w / 2, h);
    g.fillStyle = '#0000ff'; g.fillRect(w / 2, 0, w / 2, h);
    return c.toDataURL('image/png').split(',')[1];
  }, [w, h]);
  return { name: 'baby.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
async function addPhoto(page) {
  await page.setInputFiles('#inPick', await photo(page));
  await expect(page.locator('#photoSet')).toBeVisible();
  await expect(page.locator('#btnJpg')).toBeEnabled();
}

async function download(page, button) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: dl.suggestedFilename(), buf: readFileSync(await dl.path()) };
}

/** JPEG size and the colour of pixels (decoded by the browser) */
async function jpg(page, buf, pts = []) {
  return page.evaluate(async ([b64, pts]) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, px: pts.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)]) };
  }, [buf.toString('base64'), pts]);
}
const near = (rgb, want, tol = 40) => rgb.every((v, i) => Math.abs(v - want[i]) <= tol);

/** Minimal reader for a PDF saved without object streams: per page MediaBox, TrimBox, drawn images, lines */
function readPdf(buf) {
  const s = buf.toString('latin1');
  expect(s.startsWith('%PDF-')).toBe(true);
  const objs = {};
  for (const m of s.matchAll(/(\d+) 0 obj\s*([\s\S]*?)endobj/g)) {
    const body = m[2], st = body.indexOf('stream');
    const dict = st >= 0 ? body.slice(0, st) : body;
    let data = null;
    if (st >= 0) {
      const start = m.index + m[0].indexOf(body) + st + body.slice(st).match(/^stream\r?\n/)[0].length;
      data = buf.subarray(start, start + Number(dict.match(/\/Length (\d+)/)[1]));
      if (/FlateDecode/.test(dict) && !/\/Subtype \/Image/.test(dict)) data = inflateSync(data);
    }
    objs[m[1]] = { dict, data };
  }
  const box = (d, name) => { const m = d.match(new RegExp(`/${name} \\[([^\\]]+)\\]`)); return m ? m[1].trim().split(/\s+/).map(Number) : null; };
  return Object.values(objs).filter(o => /\/Type \/Page\b(?!s)/.test(o.dict)).map(o => {
    const refs = o.dict.match(/\/Contents (?:\[([^\]]+)\]|(\d+) 0 R)/);
    const content = (refs[1] || refs[2]).match(/\d+(?= 0 R)|^\d+$/g).map(id => objs[id].data.toString('latin1')).join('\n');
    return { media: box(o.dict, 'MediaBox'), trim: box(o.dict, 'TrimBox'),
      images: (content.match(/ Do\b/g) || []).length, lines: (content.match(/ l\b/g) || []).length };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto(URL_);
});

test('first start: defaults filled in, saving needs a photo', async ({ page }) => {
  await expect(page.locator('#btnPick')).toBeVisible();
  await expect(page.locator('#fHeadline')).toHaveValue('Danke!');
  await expect(page.locator('#fMessage')).toHaveValue(/^Von Herzen danke/);
  await expect(page.locator('#needPhoto')).toBeVisible();
  for (const b of ['#btnJpg', '#btnPdf', '#btnPrint']) await expect(page.locator(b)).toBeDisabled();
  await expect(page.locator('#designs [data-v="classic"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#formatInfo')).toHaveText('148 × 105 mm · Bild 1.748 × 1.240 Pixel (300 dpi)');
});

test('details are saved, checked and written on the card', async ({ page }) => {
  await page.fill('#fName', 'Emma');
  await page.fill('#fDate', '2026-11-03');
  await page.fill('#fTime', '14:32');
  await page.fill('#fWeight', '3,45');   // kilograms
  await page.fill('#fLength', '52,5');
  await page.fill('#fSign', 'Familie Müller');
  await expect.poll(async () => (await card(page))?.sign).toBe('Familie Müller');
  await page.reload();
  await expect(page.locator('#fName')).toHaveValue('Emma');
  await expect(page.locator('#fWeight')).toHaveValue('3,45');
  expect(await card(page)).toMatchObject({ name: 'Emma', date: '2026-11-03', time: '14:32', weight: '3,45', length: '52,5', headline: null, message: null });
  // Invalid values: a hint below the field, the card leaves them out
  await page.fill('#fWeight', '12345');
  await expect(page.locator('#eWeight')).toHaveText('Gewicht in Gramm (z. B. 3450) oder Kilogramm (3,45)');
  await expect(page.locator('#fWeight')).toHaveAttribute('aria-invalid', 'true');
  await page.fill('#fWeight', '3450');
  await expect(page.locator('#eWeight')).toBeHidden();
  await page.fill('#fLength', 'abc');
  await expect(page.locator('#eLength')).toBeVisible();
});

test('a text suggestion replaces the message; the headline can be changed', async ({ page }) => {
  await page.locator('#suggest button', { hasText: 'Vom Baby' }).click();
  await expect(page.locator('#fMessage')).toHaveValue(/^Hallo Welt!/);
  await expect(page.locator('#suggest button', { hasText: 'Vom Baby' })).toHaveAttribute('aria-pressed', 'true');
  await page.fill('#fHeadline', 'Hallo!');
  await expect.poll(async () => (await card(page))?.headline).toBe('Hallo!');
  expect((await card(page)).message).toMatch(/^Hallo Welt!/);
});

test('design, colour, font, format and orientation are chosen and saved', async ({ page }) => {
  await page.click('#designs [data-v="round"]');
  await page.click('#palettes [data-v="mint"]');
  await page.click('#fonts [data-v="sans"]');
  await page.click('#formats [data-v="10x15"]');
  await page.click('#orients [data-v="portrait"]');
  await page.reload();
  for (const [g, v] of [['designs', 'round'], ['palettes', 'mint'], ['fonts', 'sans'], ['formats', '10x15'], ['orients', 'portrait']])
    await expect(page.locator(`#${g} [data-v="${v}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#formatInfo')).toHaveText('102 × 152 mm · Bild 1.205 × 1.795 Pixel (300 dpi)');
  // The preview has the card's proportions
  const b = await page.locator('#preview').boundingBox();
  expect(b.width / b.height).toBeCloseTo(102 / 152, 2);
});

test('the photo is kept over a reload; dragging it moves the detail', async ({ page }) => {
  await addPhoto(page);
  await page.reload();
  await expect(page.locator('#photoSet')).toBeVisible();
  await expect(page.locator('#btnJpg')).toBeEnabled();
  // Classic landscape: the photo fills the left 54 % – its centre shows the red/blue edge
  const b = await page.locator('#preview').boundingBox();
  const x = b.x + b.width * 0.27, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await card(page)).photo.x).toBeLessThan(0.5);
  // Zoom is saved; "Reset detail" goes back to the middle
  await page.locator('#zoom').fill('150');
  await expect.poll(async () => (await card(page)).photo.zoom).toBe(1.5);
  await expect(page.locator('#zoomOut')).toHaveText('150 %');
  await page.click('#btnCenter');
  await expect.poll(async () => (await card(page)).photo).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
});

test('JPG at 300 dpi, with bleed 3 mm larger on every side', async ({ page }) => {
  await addPhoto(page);
  await page.fill('#fName', 'Lina Ö');
  let { name, buf } = await download(page, '#btnJpg');
  expect(name).toBe('dankeskarte-lina-o.jpg');
  // 148 × 105 mm at 300 dpi; photo (red left, blue right) on the left 54 %, text area on the right
  let r = await jpg(page, buf, [[20, 620], [900, 620], [1700, 20]]);
  expect([r.w, r.h]).toEqual([1748, 1240]);
  expect(near(r.px[0], [255, 0, 0])).toBe(true);
  expect(near(r.px[1], [0, 0, 255])).toBe(true);
  expect(near(r.px[2], [0xfb, 0xec, 0xf0], 12)).toBe(true);   // light pink text area
  await expect(page.locator('#status')).toHaveText('Bild gespeichert (1.748 × 1.240 Pixel).');
  await page.check('#optBleed');
  ({ buf } = await download(page, '#btnJpg'));
  // 3 mm = 35 px on each side; the photo runs on into the bleed
  r = await jpg(page, buf, [[2, 2], [2, 1300]]);
  expect([r.w, r.h]).toEqual([1748 + 70, 1240 + 70]);
  expect(near(r.px[0], [255, 0, 0])).toBe(true);
  expect(near(r.px[1], [255, 0, 0])).toBe(true);
});

test('PDF in card size (with TrimBox for bleed) and two cards on A4 with crop marks', async ({ page }) => {
  await addPhoto(page);
  let pages = readPdf((await download(page, '#btnPdf')).buf);
  expect(pages).toHaveLength(1);
  expect(pages[0].media[2]).toBeCloseTo(148 * MM, 1);
  expect(pages[0].media[3]).toBeCloseTo(105 * MM, 1);
  expect(pages[0].trim).toBeNull();
  expect(pages[0].images).toBe(1);
  await page.check('#optBleed');
  pages = readPdf((await download(page, '#btnPdf')).buf);
  expect(pages[0].media[2]).toBeCloseTo(154 * MM, 1);
  expect(pages[0].trim.map(v => v / MM)).toEqual([3, 3, 151, 108].map(v => expect.closeTo(v, 1)));
  // A4 portrait for landscape cards: two below each other, 8 marks per card
  await page.click('#pdfLayout [data-v="a4"]');
  const dl = await download(page, '#btnPdf');
  expect(dl.name).toBe('dankeskarten-a4.pdf');
  pages = readPdf(dl.buf);
  expect(pages[0].media[2]).toBeCloseTo(210 * MM, 1);
  expect(pages[0].media[3]).toBeCloseTo(297 * MM, 1);
  expect(pages[0]).toMatchObject({ images: 2, lines: 16, trim: null });
  // Portrait cards: A4 landscape, side by side
  await page.click('#orients [data-v="portrait"]');
  pages = readPdf((await download(page, '#btnPdf')).buf);
  expect(pages[0].media[2]).toBeCloseTo(297 * MM, 1);
  expect(pages[0].media[3]).toBeCloseTo(210 * MM, 1);
  expect(pages[0].images).toBe(2);
  await page.reload();
  await expect(page.locator('#pdfLayout [data-v="a4"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#optBleed')).toBeChecked();
});

test('works offline: the PDF library is in the offline cache', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await addPhoto(page);
  expect(readPdf((await download(page, '#btnPdf')).buf)).toHaveLength(1);
  await context.setOffline(false);
});

test('new card in the menu asks first and clears photo and details, keeps the design', async ({ page }) => {
  await addPhoto(page);
  await page.fill('#fName', 'Emma');
  await page.click('#designs [data-v="clouds"]');
  await onDialog(page, d => d.dismiss(), { once: true });
  await openMenuAt(page, '#btnClear');
  await page.click('#btnClear');
  await expect(page.locator('#fName')).toHaveValue('Emma');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnClear');
  await expect(page.locator('#fName')).toHaveValue('');
  await expect(page.locator('#btnPick')).toBeVisible();
  expect(await card(page)).toMatchObject({ name: '', design: 'clouds' });
  await page.reload();
  await expect(page.locator('#btnPick')).toBeVisible();
});

test('switching the language translates untouched defaults and the card words', async ({ page }) => {
  await page.fill('#fWeight', '3450');
  await switchLang(page, 'en');
  await expect(page.locator('#fHeadline')).toHaveValue('Thank you!');
  await expect(page.locator('#fMessage')).toHaveValue(/^Thank you so much/);
  await expect(page.locator('#formatInfo')).toHaveText('148 × 105 mm · image 1,748 × 1,240 pixels (300 dpi)');
  await expect(page.locator('#designs [data-v="full"]')).toHaveText('Full photo');
  expect((await card(page)).headline).toBeNull();
});

test('every design draws the photo and saves an image in both orientations', async ({ page }) => {
  await addPhoto(page);
  await page.fill('#fName', 'Nikolas');
  await page.fill('#fDate', '2022-08-21');
  await page.fill('#fWeight', '3680');
  const designs = await page.locator('#designs button').evaluateAll(bs => bs.map(b => b.dataset.v));
  expect(designs).toEqual(['classic', 'band', 'icons', 'panel', 'elegant', 'frame', 'round', 'full', 'minimal', 'clouds']);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const o of ['landscape', 'portrait']) {
    await page.click(`#orients [data-v="${o}"]`);
    for (const d of designs) {
      await page.click(`#designs [data-v="${d}"]`);
      await expect(page.locator(`#designs [data-v="${d}"]`)).toHaveAttribute('aria-pressed', 'true');
      const r = await jpg(page, (await download(page, '#btnJpg')).buf);
      expect([r.w, r.h]).toEqual(o === 'landscape' ? [1748, 1240] : [1240, 1748]);
      // The photo (pure red and blue halves) shows up somewhere on the card
      const seen = await page.evaluate(async b64 => {
        const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = 100; c.height = 100;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, 100, 100);
        const px = g.getImageData(0, 0, 100, 100).data;
        let red = 0, blue = 0;
        for (let i = 0; i < px.length; i += 4) { if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] < 60) red++; if (px[i + 2] > 200 && px[i] < 60 && px[i + 1] < 60) blue++; }
        return { red, blue };
      }, (await download(page, '#btnJpg')).buf.toString('base64'));
      expect(seen.red + seen.blue, `${d} ${o}`).toBeGreaterThan(300);
    }
  }
  expect(errors).toEqual([]);
});
