// Terminzettel: sample texts, editing saved over a reload, A4 PDF (cards per page, crop marks – read with
// an own minimal parser), PNG size, own logo kept over a reload, sample restore, offline, English.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { test, expect, onDialog, openMenuAt, switchLang } from './helpers.mjs';

const URL_ = '/appointment-card/';
const KEY = 'appointment-card.design.v1';
const design = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

async function download(page, button) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: dl.suggestedFilename(), buf: readFileSync(await dl.path()) };
}

/** Minimal reader for the PDF (saved without object streams): pages with drawn images and lines, colour images */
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
  const pages = Object.values(objs).filter(o => /\/Type \/Page\b(?!s)/.test(o.dict)).map(o => {
    const box = o.dict.match(/\/MediaBox \[([^\]]+)\]/)[1].trim().split(/\s+/).map(Number);
    const refs = o.dict.match(/\/Contents (?:\[([^\]]+)\]|(\d+) 0 R)/);
    const ids = (refs[1] || refs[2]).match(/\d+(?= 0 R)|^\d+$/g);
    const content = ids.map(id => objs[id].data.toString('latin1')).join('\n');
    return { width: box[2], height: box[3], images: (content.match(/ Do\b/g) || []).length, lines: (content.match(/ l\b/g) || []).length };
  });
  const images = Object.values(objs).filter(o => /\/Subtype \/Image/.test(o.dict) && /\/DeviceRGB/.test(o.dict))
    .map(o => ({ w: Number(o.dict.match(/\/Width (\d+)/)[1]), h: Number(o.dict.match(/\/Height (\d+)/)[1]) }));
  return { pages, images };
}

/** PNG size and the colour of one pixel (decoded by the browser) */
async function png(page, buf, px) {
  return page.evaluate(async ([b64, px]) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(px[0], px[1], 1, 1).data;
    return { w: img.width, h: img.height, rgb: [d[0], d[1], d[2]] };
  }, [buf.toString('base64'), px]);
}

test.beforeEach(async ({ page }) => {
  await page.goto(URL_);
});

test('starts with made-up sample texts; an edited text is saved, untouched ones stay samples', async ({ page }) => {
  await expect(page.locator('#fName')).toHaveValue('Hausarztpraxis Dr. Muster');
  await expect(page.locator('#fTitle')).toHaveValue('IHR NÄCHSTER TERMIN');
  await expect(page.locator('#fG2o')).toHaveValue('Krankenkassenkarte\nImpfausweis\nSonstiges:');
  await expect(page.locator('#info')).toHaveText('65 × 94 mm · 9 Zettel je A4-Seite');
  await page.fill('#fName', 'Praxis am Markt');
  await expect.poll(async () => (await design(page))?.name).toBe('Praxis am Markt');
  expect((await design(page)).title).toBeNull();
  await page.reload();
  await expect(page.locator('#fName')).toHaveValue('Praxis am Markt');
  await expect(page.locator('#fTitle')).toHaveValue('IHR NÄCHSTER TERMIN');
});

test('A4 PDF: 9 cards with crop marks; 4 per page without marks', async ({ page }) => {
  await expect(page.locator('#btnPdf')).toHaveText('PDF herunterladen (9 Zettel)');
  const a = await download(page, '#btnPdf');
  expect(a.name).toBe('terminzettel-a4.pdf');
  const pdf = readPdf(a.buf);
  expect(pdf.pages).toHaveLength(1);
  // A4 in points: 210 / 25.4 × 72 = 595.28, 297 / 25.4 × 72 = 841.89
  expect(pdf.pages[0].width).toBeCloseTo(595.28, 1);
  expect(pdf.pages[0].height).toBeCloseTo(841.89, 1);
  expect(pdf.pages[0].images).toBe(9);
  // 4 vertical and 4 horizontal cutting lines, each marked on both sides
  expect(pdf.pages[0].lines).toBe(2 * 4 + 2 * 4);
  // One card image at 300 dpi: 65.33 mm → 772 px, 94.33 mm → 1114 px
  expect(pdf.images).toEqual([{ w: 772, h: 1114 }]);
  await expect(page.locator('#status')).toHaveText('PDF gespeichert (9 Zettel auf einer A4-Seite).');

  await page.click('label:has(input[name="per"][value="4"])');
  await page.uncheck('#optMarks');
  await expect(page.locator('#info')).toHaveText('98 × 142 mm · 4 Zettel je A4-Seite');
  const b = readPdf((await download(page, '#btnPdf')).buf);
  expect(b.pages.map(p => [p.images, p.lines])).toEqual([[4, 0]]);
  // 98 mm → 1157 px, 141.5 mm → 1671 px
  expect(b.images).toEqual([{ w: 1157, h: 1671 }]);
  await page.reload();
  await expect(page.locator('input[name="per"][value="4"]')).toBeChecked();
  await expect(page.locator('#optMarks')).not.toBeChecked();
});

test('PNG of one card: size, white paper and the chosen frame colour', async ({ page }) => {
  await page.fill('#fInk', '#cc0000');
  const { name, buf } = await download(page, '#btnPng');
  expect(name).toBe('terminzettel.png');
  // Outer frame line: inset 2.5 % of the width (1.63 mm ≈ 19 px), 0.8 % thick
  expect(await png(page, buf, [5, 500])).toEqual({ w: 772, h: 1114, rgb: [255, 255, 255] });
  expect((await png(page, buf, [19, 500])).rgb).toEqual([0xcc, 0, 0]);
});

test('an own logo is drawn, survives a reload and can be switched off and on again', async ({ page }) => {
  const pngBuf = Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 200; c.height = 200;
    const x = c.getContext('2d');
    x.fillStyle = '#2244cc'; x.fillRect(0, 0, 200, 200);
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await page.locator('#pickImg').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: pngBuf });
  await expect(page.locator('#status')).toHaveText('Logo übernommen.');
  await expect(page.locator('input[name="logo"][value="own"]')).toBeChecked();
  const centre = async () => {
    const { buf } = await download(page, '#btnPng');
    // The logo sits at the top centre: x = 386, a few mm below the padding (8.5 % of the width ≈ 66 px)
    return (await png(page, buf, [386, 110])).rgb;
  };
  expect(await centre()).toEqual([0x22, 0x44, 0xcc]);
  await page.reload();
  await expect(page.locator('input[name="logo"][value="own"]')).toBeChecked();
  expect(await centre()).toEqual([0x22, 0x44, 0xcc]);
  await page.click('label:has(input[name="logo"][value="none"])');
  expect(await centre()).not.toEqual([0x22, 0x44, 0xcc]);
  await page.click('label:has(input[name="logo"][value="own"])');
  expect(await centre()).toEqual([0x22, 0x44, 0xcc]);
  expect(await page.evaluate(async () => (await (await caches.open('file:appointment-card')).keys()).length)).toBe(1);
});

test('restoring the sample texts asks first and keeps the design', async ({ page }) => {
  await page.fill('#fTitle', 'TERMIN');
  await page.click('label:has(input[name="frame"][value="single"])');
  await onDialog(page, d => d.accept(), { once: true });
  await openMenuAt(page, '#btnSample');
  await page.click('#btnSample');
  await expect(page.locator('#fTitle')).toHaveValue('IHR NÄCHSTER TERMIN');
  expect(await design(page)).toMatchObject({ title: null, frame: 'single' });
});

test('works offline: PDF library cached', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  expect(readPdf((await download(page, '#btnPdf')).buf).pages[0].images).toBe(9);
  await context.setOffline(false);
});

test('switching the language shows English sample texts, an edited text stays', async ({ page }) => {
  await page.fill('#fName', 'Praxis am Markt');
  await switchLang(page, 'en');
  await expect(page.locator('#fTitle')).toHaveValue('YOUR NEXT APPOINTMENT');
  await expect(page.locator('#fName')).toHaveValue('Praxis am Markt');
  await expect(page.locator('#btnPdf')).toHaveText('Download PDF (9 cards)');
  expect((await download(page, '#btnPng')).name).toBe('appointment-card.png');
});
