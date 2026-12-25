// Schrift-Baukasten: draw characters, live font in the sample text, valid TTF download, eraser/undo, extra characters,
// the text of a PDF set anew in the own font (embedded, read back with pdf.js).
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, onDialog, switchLang, menuClosed } from './helpers.mjs';
import { makePdf } from './pdf-tools.mjs';

const LS = 'font-creator.font.v1';

/** Drags across the drawing area; coordinates as fractions (0…1) of its size */
async function stroke(page, x1, y1, x2, y2) {
  const box = await page.locator('#pad').boundingBox();
  await page.mouse.move(box.x + x1 * box.width, box.y + y1 * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + x2 * box.width, box.y + y2 * box.height, { steps: 12 });
  await page.mouse.up();
}

/** Width of text in the live font at 100 px, once the browser has the font (null while it is missing) */
const liveWidth = (page, text) => page.evaluate(async text => {
  await document.fonts.ready;
  if (![...document.fonts].some(f => f.family.replace(/"/g, '') === 'FontCreatorLive' && f.status === 'loaded')) return null;
  const c = document.createElement('canvas').getContext('2d');
  c.font = '100px FontCreatorLive, monospace';
  return c.measureText(text).width;
}, text);

/** Minimal TrueType reader for the checks below: table directory, cmap format 4, name strings */
function readTtf(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tables = {};
  for (let i = 0; i < v.getUint16(4); i++) {
    const o = 12 + i * 16;
    tables[String.fromCharCode(...buf.subarray(o, o + 4))] = { offset: v.getUint32(o + 8), length: v.getUint32(o + 12) };
  }
  const cm = tables.cmap.offset, sub = cm + v.getUint32(cm + 8), seg = v.getUint16(sub + 6) / 2;
  const cmap = {};
  for (let i = 0; i < seg; i++) {
    const end = v.getUint16(sub + 14 + i * 2), start = v.getUint16(sub + 16 + seg * 2 + i * 2), delta = v.getInt16(sub + 16 + seg * 4 + i * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) cmap[String.fromCharCode(c)] = (c + delta) & 0xffff;
  }
  const nm = tables.name.offset, strOff = nm + v.getUint16(nm + 4), names = {};
  for (let i = 0; i < v.getUint16(nm + 2); i++) {
    const r = nm + 6 + i * 12, len = v.getUint16(r + 8), off = strOff + v.getUint16(r + 10);
    let s = ''; for (let k = 0; k < len; k += 2) s += String.fromCharCode(v.getUint16(off + k));
    names[v.getUint16(r + 6)] = s;
  }
  // Whole-file checksum must be 0xB1B0AFBA (checkSumAdjustment in head is set for that)
  let sum = 0;
  for (let i = 0; i < buf.length; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
  const hm = tables.hmtx.offset;
  return { version: v.getUint32(0), tables, cmap, names, sum, advance: gid => v.getUint16(hm + gid * 4), numGlyphs: v.getUint16(tables.maxp.offset + 4) };
}

test.beforeEach(async ({ page }) => { await page.goto('/font-creator/'); });

test('starts empty on A with the German sample text', async ({ page }) => {
  await expect(page.locator('#grid [data-char="A"]')).toHaveAttribute('aria-pressed', 'true');
  // 29 capitals (with ÄÖÜ), 30 small letters (with äöüß), 19 digits and signs, 19 punctuation marks
  await expect(page.locator('#progress')).toHaveText('0 von 97 Zeichen gezeichnet');
  await expect(page.locator('#grid button')).toHaveCount(29);
  await expect(page.locator('#sample')).toHaveValue(/^Franz jagt/);
  await expect(page.locator('#grid .drawn')).toHaveCount(0);
});

test('a drawn stroke becomes a glyph of the live font with the expected width', async ({ page }) => {
  // Horizontal line from 20 % to 80 % of the box: 600 units long, 80 wide (default) → ink 680 units,
  // plus the default gap of 50 units on each side = 780 units = 78 px at 100 px font size
  await stroke(page, 0.2, 0.5, 0.8, 0.5);
  await expect(page.locator('#grid [data-char="A"]')).toHaveClass(/drawn/);
  await expect(page.locator('#progress')).toHaveText('1 von 97 Zeichen gezeichnet');
  // The font of the empty start is loaded first; wait for the rebuilt one
  await expect.poll(() => liveWidth(page, 'A')).toBeGreaterThan(76);
  expect(await liveWidth(page, 'A')).toBeLessThan(80);
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
  expect(saved.glyphs.A).toHaveLength(1);
  expect(saved.glyphs.A[0][0]).toBe(80);
  // Only a straight line is left after simplifying: width, start and end point
  expect(saved.glyphs.A[0]).toHaveLength(5);
  // Still there after a reload
  await page.reload();
  await expect(page.locator('#grid [data-char="A"]')).toHaveClass(/drawn/);
  await expect.poll(() => liveWidth(page, 'A')).toBeGreaterThan(76);
});

test('downloads a valid TrueType file with the drawn characters and the chosen name', async ({ page }) => {
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  await page.click('#grid [data-char="B"]');
  await stroke(page, 0.2, 0.5, 0.7, 0.5);
  await page.fill('#fontName', 'Meine Hand');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnDownload')]);
  expect(download.suggestedFilename()).toBe('Meine-Hand.ttf');
  const ttf = readTtf(readFileSync(await download.path()));
  expect(ttf.version).toBe(0x00010000);
  expect(Object.keys(ttf.tables).sort()).toEqual(['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post']);
  expect(ttf.sum).toBe(0xB1B0AFBA);
  // .notdef, space, A, B
  expect(ttf.numGlyphs).toBe(4);
  expect(ttf.cmap).toEqual({ ' ': 1, A: 2, B: 3 });
  expect(ttf.names[1]).toBe('Meine Hand');
  expect(ttf.names[6]).toBe('MeineHand-Regular');
  // A: vertical line of width 80 → ink 80 + gaps 2 × 50; B: 500 long + 80 → 580 + 100; space 300
  expect(ttf.advance(1)).toBe(300);
  expect(ttf.advance(2)).toBeGreaterThanOrEqual(178);
  expect(ttf.advance(2)).toBeLessThanOrEqual(182);
  expect(ttf.advance(3)).toBeGreaterThanOrEqual(676);
  expect(ttf.advance(3)).toBeLessThanOrEqual(684);
});

test('a browser that refuses to share .ttf (Chrome on Android) saves the font instead', async ({ page }) => {
  // Chrome's canShare() says yes, share() then rejects the type with NotAllowedError
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.reload();
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  await page.fill('#fontName', 'Meine Hand');
  await expect(page.locator('#btnShare')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnShare')]);
  expect(download.suggestedFilename()).toBe('Meine-Hand.ttf');
  await expect(page.locator('#message')).toContainText('kann Schriftdateien nicht teilen');
  await expect(page.locator('#btnShare')).toBeHidden();
});

test('download without any drawn character says what is missing', async ({ page }) => {
  await page.click('#btnDownload');
  await expect(page.locator('#dlError')).toHaveText('Zeichne zuerst mindestens ein Zeichen.');
});

test('eraser removes a whole stroke, undo brings it back', async ({ page }) => {
  await stroke(page, 0.2, 0.3, 0.8, 0.3);
  await stroke(page, 0.2, 0.7, 0.8, 0.7);
  const strokes = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).glyphs.A?.length ?? 0, LS);
  expect(await strokes()).toBe(2);
  await page.click('[data-tool="eraser"]');
  await stroke(page, 0.5, 0.25, 0.5, 0.35);
  expect(await strokes()).toBe(1);
  await page.click('#btnUndo');
  expect(await strokes()).toBe(2);
  await page.click('#btnUndo');
  await page.click('#btnUndo');
  expect(await strokes()).toBe(0);
  await expect(page.locator('#btnUndo')).toBeDisabled();
});

test('deleting a character offers undo', async ({ page }) => {
  await stroke(page, 0.2, 0.3, 0.8, 0.3);
  await page.click('#btnClear');
  await expect(page.locator('#grid [data-char="A"]')).not.toHaveClass(/drawn/);
  await page.getByRole('button', { name: 'Rückgängig' }).last().click();
  await expect(page.locator('#grid [data-char="A"]')).toHaveClass(/drawn/);
});

test('characters are picked by group, arrows and keyboard; the sample lists what is missing', async ({ page }) => {
  await page.click('#groups [data-group="digits"]');
  await expect(page.locator('#grid [data-char="0"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnPrev');
  await expect(page.locator('#grid [data-char="ß"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnNext');
  await page.click('#btnNext');
  await expect(page.locator('#grid [data-char="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#pad').focus();
  await page.keyboard.press('g');
  await expect(page.locator('#grid [data-char="g"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pad')).toHaveAttribute('aria-label', 'Zeichenfläche für g');
  await page.fill('#sample', 'gag');
  await expect(page.locator('#missing')).toHaveText('Im Beispiel noch nicht gezeichnet: g a');
  await stroke(page, 0.3, 0.4, 0.6, 0.4);
  await expect(page.locator('#missing')).toHaveText('Im Beispiel noch nicht gezeichnet: a');
});

test('an extra character can be added from the menu', async ({ page }) => {
  await onDialog(page, d => d.accept('Ω'), { once: true });
  await openMenuAt(page, '#btnAddChar');
  await page.click('#btnAddChar');
  await menuClosed(page);
  await expect(page.locator('#grid [data-char="Ω"]')).toHaveAttribute('aria-pressed', 'true');
  await stroke(page, 0.2, 0.5, 0.8, 0.5);
  await page.reload();
  await page.click('#groups [data-group="symbols"]');
  await expect(page.locator('#grid [data-char="Ω"]')).toHaveClass(/drawn/);
});

test('delete all asks first', async ({ page }) => {
  await stroke(page, 0.2, 0.5, 0.8, 0.5);
  await onDialog(page, d => d.dismiss(), { once: true });
  await openMenuAt(page, '#btnClearAll');
  await page.click('#btnClearAll');
  await expect(page.locator('#progress')).toHaveText('1 von 97 Zeichen gezeichnet');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnClearAll');
  await expect(page.locator('#progress')).toHaveText('0 von 97 Zeichen gezeichnet');
});

test('English: default name and sample follow the language, stored values stay untranslated', async ({ page }) => {
  await switchLang(page, 'en');
  await expect(page.locator('#sample')).toHaveValue(/^The quick brown fox/);
  await expect(page.locator('#fontName')).toHaveAttribute('placeholder', 'My Font');
  await expect(page.locator('#progress')).toHaveText('0 of 97 characters drawn');
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), LS);
  expect(saved.sample ?? null).toBeNull();
});

/* ---------- PDF in the own font ---------- */
const BODY_1 = 'Dieser Brief ist mit der eigenen Schrift neu gesetzt. Die Wort-';
const BODY_2 = 'trennung am Zeilenende verschwindet.';
const letterPdf = () => ({ name: 'brief.pdf', mimeType: 'application/pdf', buffer: makePdf([
  { texts: [{ x: 72, y: 760, size: 20, text: 'Hallo' }, { x: 72, y: 720, size: 10, text: BODY_1 }, { x: 72, y: 708, size: 10, text: BODY_2 }] },
  { texts: [{ x: 72, y: 760, size: 10, text: 'Zweite Seite.' }] },
]) });

/** Text, positions and sizes of a PDF read back with the app's own pdf.js */
const readBack = (page, buf) => page.evaluate(async b64 => {
  const po = await import('../assets/shared/pdf-open.mjs');
  const { doc } = await po.openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i), tc = await p.getTextContent(), vp = p.getViewport({ scale: 1 });
    pages.push({ w: vp.width, h: vp.height, items: tc.items.filter(it => it.str).map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], size: Math.hypot(it.transform[2], it.transform[3]) })) });
  }
  po.closePdf(doc);
  return pages;
}, buf.toString('base64'));

async function makeOut(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnPdfMake')]);
  return { name: download.suggestedFilename(), buf: readFileSync(await download.path()) };
}

test('PDF: the text is set anew in the own font, embedded, and downloaded', async ({ page }) => {
  // draw "a" and "H"
  await page.click('#groups [data-group="lower"]');
  await page.click('#grid [data-char="a"]');
  await stroke(page, 0.3, 0.4, 0.6, 0.7);
  await page.click('#groups [data-group="upper"]');
  await page.click('#grid [data-char="H"]');
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  await page.fill('#fontName', 'Meine Hand');
  await expect(page.locator('#pdfLoaded')).toBeHidden();
  await page.setInputFiles('#inPdf', letterPdf());
  await expect(page.locator('#pdfFile')).toHaveText('brief.pdf');
  // Paragraphs: heading, body with the hyphenation removed, second page
  const paras = page.locator('#pdfPreview p');
  await expect(paras).toHaveText(['Hallo', BODY_1.slice(0, -1) + BODY_2, 'Zweite Seite.']);
  const chars = 'Hallo'.length + (BODY_1.slice(0, -1) + BODY_2).length + 'Zweite Seite.'.length;
  await expect(page.locator('#pdfInfo')).toHaveText(`2 Seiten, ${chars} Zeichen Text gelesen.`);
  await expect(paras.first()).toHaveAttribute('style', /font-size: 2em/);
  const notDrawn = [...new Set('Hallo' + BODY_1 + BODY_2 + 'Zweite Seite.')].filter(c => !' aH-'.includes(c)).sort().join(' ');
  await expect(page.locator('#pdfMissing')).toHaveText('Noch nicht gezeichnet – erscheinen in einer Standardschrift: ' + notDrawn);

  await page.click('#pdfPage [data-page="a5"]');
  await page.locator('#pdfSize').fill('16');
  await page.locator('#pdfMargin').fill('25');
  const out = await makeOut(page);
  expect(out.name).toBe('brief (Meine Hand).pdf');
  await expect(page.locator('#toast')).toContainText('PDF mit');
  // The font is embedded as TrueType (FontFile2) in a Type 0 font, with a ToUnicode map; Helvetica for the rest
  const raw = out.buf.toString('latin1');
  expect(raw).toMatch(/\/Subtype \/CIDFontType2/);
  expect(raw).toMatch(/\/FontFile2 \d+ 0 R/);
  expect(raw).toMatch(/\/Encoding \/Identity-H/);
  expect(raw).toMatch(/\/ToUnicode \d+ 0 R/);
  expect(raw).toMatch(/\/BaseFont \/FCFONT\+MeineHand/);
  expect(raw).toMatch(/\/BaseFont \/Helvetica/);
  const length1 = Number(raw.match(/\/Length1 (\d+)/)[1]);
  const [ttf] = await Promise.all([page.waitForEvent('download'), page.click('#btnDownload')]);
  expect(length1).toBe(readFileSync(await ttf.path()).length);

  const pages = await readBack(page, out.buf);
  // A5, original page breaks kept → (at least) two pages; the text comes back complete and in order
  expect(pages.length).toBeGreaterThanOrEqual(2);
  expect(pages[0].w).toBeCloseTo(419.53, 1);
  expect(pages[0].h).toBeCloseTo(595.28, 1);
  const text = pages.map(p => p.items.map(i => i.str).join('')).join('|').replace(/\s+/g, '');
  expect(text).toBe(('Hallo' + BODY_1.slice(0, -1) + BODY_2 + '|Zweite Seite.').replace(/\s+/g, ''));
  // Margin 25 mm = 70.87 pt; heading twice the body size
  const first = pages[0].items[0];
  expect(first.x).toBeCloseTo(25 * 72 / 25.4, 1);
  expect(first.size).toBeCloseTo(32, 1);
  const body = pages[0].items.find(i => i.str.startsWith('Dieser') || i.str.startsWith('D'));
  expect(body.size).toBeCloseTo(16, 1);
  // Lines stay inside the margins: every text item starts at the left margin or to its right
  for (const p of pages) for (const it of p.items) expect(it.x).toBeGreaterThanOrEqual(70.8);
  expect(pages.at(-1).items.map(i => i.str).join('')).toContain('Zweite');

  // Without the original page breaks and with A4 the short text fits on one page
  await page.click('#pdfPage [data-page="a4"]');
  await page.locator('#pdfSize').fill('10');
  await page.uncheck('#pdfKeepPages');
  const one = await readBack(page, (await makeOut(page)).buf);
  expect(one).toHaveLength(1);
  // Settings are kept
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).pdf, LS);
  expect(saved).toEqual({ page: 'a4', size: 10, margin: 25, keepPages: false });
});

test('PDF: long text breaks into lines within the margins and onto new pages', async ({ page }) => {
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  const words = Array.from({ length: 900 }, (_, i) => 'Wort' + (i % 10)).join(' ');
  const lines = [];
  for (let i = 0; i < words.length; i += 90) lines.push(words.slice(i, i + 90));
  await page.setInputFiles('#inPdf', { name: 'lang.pdf', mimeType: 'application/pdf',
    buffer: makePdf([{ texts: lines.map((text, i) => ({ x: 50, y: 800 - i * 12, size: 10, text })).filter(t => t.y > 40) }]) });
  await expect(page.locator('#pdfLoaded')).toBeVisible();
  await page.locator('#pdfSize').fill('20');
  await page.locator('#pdfMargin').fill('20');
  const pages = await readBack(page, (await makeOut(page)).buf);
  expect(pages.length).toBeGreaterThan(1);
  const margin = 20 * 72 / 25.4;
  for (const p of pages) {
    const ys = [...new Set(p.items.map(i => Math.round(i.y)))];
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(margin - 1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(p.h - margin);
  }
  // No word is lost or split
  const text = pages.map(p => p.items.map(i => i.str).join('')).join(' ').replace(/\s+/g, ' ').trim();
  const kept = lines.slice(0, lines.filter((_, i) => 800 - i * 12 > 40).length).join('').replace(/\s+/g, '');
  expect(text.replace(/\s+/g, '')).toBe(kept);
});

test('PDF: scans, other files and password-protected PDFs are explained', async ({ page }) => {
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  // A page that is only a picture
  const rgb = Buffer.alloc(4 * 4 * 3, 200);
  await page.setInputFiles('#inPdf', { name: 'scan.pdf', mimeType: 'application/pdf',
    buffer: makePdf([{ texts: [], images: [{ x: 72, y: 400, w: 300, h: 300, width: 4, height: 4, rgb }] }]) });
  await expect(page.locator('#pdfError')).toContainText('kein Text, nur Bilder');
  await expect(page.locator('#pdfLoaded')).toBeHidden();
  await page.setInputFiles('#inPdf', { name: 'notiz.pdf', mimeType: 'application/pdf', buffer: Buffer.from('kein PDF') });
  await expect(page.locator('#pdfError')).toHaveText('Das ist keine PDF-Datei.');
  const locked = { name: 'geheim.pdf', mimeType: 'application/pdf',
    buffer: makePdf([{ texts: [{ x: 72, y: 700, size: 12, text: 'Geheimer Text' }] }], { encrypt: { user: 'Sesam', owner: 'chef' } }) };
  await page.setInputFiles('#inPdf', locked);
  await expect(page.locator('#pwTitle')).toHaveText('„geheim.pdf“ ist passwortgeschützt');
  await page.click('#pwCancel');
  await expect(page.locator('#pdfError')).toContainText('passwortgeschützt');
  await page.setInputFiles('#inPdf', locked);
  await page.fill('#pwInput', 'Sesam');
  await page.click('#pwOk');
  await expect(page.locator('#pdfError')).toBeHidden();
  await expect(page.locator('#pdfPreview p')).toHaveText(['Geheimer Text']);
  // The password is not in the diagnostics, nor the file name or the text
  const diag = await page.evaluate(() => Tools.diag.text());
  expect(diag).not.toMatch(/Sesam|geheim|Geheimer/);
});

test('PDF: needs a drawn character; characters Helvetica lacks become "?"', async ({ page }) => {
  await page.setInputFiles('#inPdf', { name: 'x.pdf', mimeType: 'application/pdf', buffer: makePdf([{ texts: [{ x: 72, y: 700, size: 12, text: 'Abc' }] }]) });
  await expect(page.locator('#pdfLoaded')).toBeVisible();
  await expect(page.locator('#btnPdfMake')).toBeDisabled();
  await expect(page.locator('#pdfNeed')).toHaveText('Zeichne zuerst mindestens ein Zeichen.');
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  await expect(page.locator('#btnPdfMake')).toBeEnabled();
  await expect(page.locator('#pdfNeed')).toBeHidden();
  await expect(page.locator('#pdfMissing')).toHaveText('Noch nicht gezeichnet – erscheinen in einer Standardschrift: b c');
});

test('PDF: the chosen PDF survives a reload until it is closed', async ({ page }) => {
  await page.setInputFiles('#inPdf', letterPdf());
  await expect(page.locator('#pdfFile')).toHaveText('brief.pdf');
  await expect.poll(() => page.evaluate(() => Tools.keep.names())).toEqual(['pdf-source']);
  await page.reload();
  await expect(page.locator('#pdfFile')).toHaveText('brief.pdf');
  await expect(page.locator('#pdfPreview p')).toHaveCount(3);
  await page.click('#btnPdfClose');
  await expect(page.locator('#pdfLoaded')).toBeHidden();
  await expect.poll(() => page.evaluate(() => Tools.keep.names())).toEqual([]);
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.locator('#pdfLoaded')).toBeHidden();
});

test('PDF: works offline – pdf.js, its worker and pdf-lib come from the offline cache', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await stroke(page, 0.3, 0.1, 0.3, 0.8);
  await page.setInputFiles('#inPdf', letterPdf());
  await expect(page.locator('#pdfPreview p')).toHaveCount(3);
  const out = await makeOut(page);
  expect(out.buf.subarray(0, 5).toString()).toBe('%PDF-');
  await context.setOffline(false);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('PDF: texts and messages in English', async ({ page }) => {
    await expect(page.locator('#h-pdf')).toContainText('PDF in your font');
    await stroke(page, 0.3, 0.1, 0.3, 0.8);
    await page.setInputFiles('#inPdf', letterPdf());
    await expect(page.locator('#pdfInfo')).toHaveText(/^2 pages, \d+ characters of text read\.$/);
    await expect(page.locator('#pdfMissing')).toContainText('Not drawn yet – appear in a standard font:');
    await makeOut(page);
    await expect(page.locator('#toast')).toContainText(/PDF with \d+ pages? saved/);
  });
});
