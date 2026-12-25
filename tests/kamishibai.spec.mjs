// Kamishibai: stories from ZIP files (pictures + texts), showing, reading aloud, editing, PDF and ZIP export.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { test, expect, openMenuAt, closeMenu, switchLang, mockLaunchQueue, axe } from './helpers.mjs';
import { PICS, STORY_ZIP, RED, BLUE, GREEN, zip, zipFile } from './kamishibai-files.mjs';

const open = (page, files) => page.setInputFiles('#file', files);
const shown = page => page.evaluate(() => { const i = document.getElementById('pic'); return [i.naturalWidth, i.naturalHeight]; });
async function picIs(page, [w, h]) {
  await expect.poll(() => shown(page)).toEqual([w, h]);
}
// Device voices: every utterance ends after 20 ms (headless browsers have no voice)
const quickVoice = page => page.addInitScript(() => {
  window.__spoken = [];
  speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 20); };
  speechSynthesis.cancel = () => {};
});
/** Entries of a ZIP file read here (central directory, stored/deflate) → { name: Buffer } */
function unzip(buf) {
  let eocd = buf.length - 22;
  while (buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const n = buf.readUInt16LE(eocd + 10), out = {};
  let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28);
    const xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nl).toString('utf8');
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(start, start + csize);
    out[name] = method === 8 ? inflateRawSync(raw) : Buffer.from(raw);
    p += 46 + nl + xl + cl;
  }
  return out;
}
/** Pages of a PDF read back with the site's pdf.js (in the page of PDF ansehen, which has the pdf.js worker): size,
 *  texts with position, colour at the centre, at the edge and just inside the margin */
const readPdf = async (page, buf) => {
  const viewer = await page.context().newPage();
  await viewer.goto('/pdf-viewer/');
  try { return await readIn(viewer, buf); } finally { await viewer.close(); }
};
const readIn = (page, buf) => page.evaluate(async b64 => {
  const po = await import('../assets/shared/pdf-open.mjs');
  const { doc } = await po.openPdf(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const g = c.getContext('2d');
    const px = (x, y) => [...g.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)];
    pages.push({
      w: Math.round(vp.width), h: Math.round(vp.height),
      items: tc.items.filter(it => it.str.trim()).map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5] })),
      centre: px(vp.width / 2, vp.height / 2), edge: px(4, 4), inner: px(16, vp.height / 2),
    });
  }
  po.closePdf(doc);
  return pages;
}, buf.toString('base64'));
const near = (a, b, tol = 24) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

test.describe('kamishibai', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/kamishibai/'); });

  test('first start shows only the form; a zipped folder opens in natural order with texts and title, and survives a reload', async ({ page }) => {
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#show')).toBeHidden();
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await expect(page.locator('#show')).toBeVisible();
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 1 von 3');
    await expect(page.locator('#txt')).toHaveText('Es war einmal ein Bär. Er hatte Hunger.');
    await expect(page.locator('#pageNo')).toHaveText('1');
    await expect(page.locator('#theater')).toHaveAttribute('aria-label', 'Bild 1 von 3: Der Bär im Wald');
    await picIs(page, [60, 40]);
    await expect(page.locator('#btnPrev')).toBeDisabled();
    await page.click('#btnNext');
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 2 von 3');
    await picIs(page, [40, 60]);
    // Windows-1252 text, two paragraphs
    await expect(page.locator('#txt p')).toHaveText(['Der Bär fand Honig.', 'Dann schlief er.']);
    await page.click('#btnNext');
    await picIs(page, [50, 50]);
    await expect(page.locator('#txt')).toHaveText('Zu diesem Bild gibt es keinen Text.');
    await expect(page.locator('#btnNext')).toBeDisabled();
    await page.reload();
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 3 von 3');
    await picIs(page, [50, 50]);
    // the credit is part of the story
    await openMenuAt(page, '#edCredit');
    await expect(page.locator('#edCredit')).toHaveValue('Bilder: Anna Muster');
  });

  test('turning: swipe, tap left/right, keys; text on/off and its size stay', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await expect(page.locator('#pageNo')).toHaveText('1');
    const box = await page.locator('#theater').boundingBox();
    const y = box.y + box.height / 2;
    // swipe to the left: next
    await page.mouse.move(box.x + box.width * 0.8, y); await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, y, { steps: 5 }); await page.mouse.up();
    await expect(page.locator('#pageNo')).toHaveText('2');
    // tap on the right: next, on the left edge: back
    await page.mouse.click(box.x + box.width * 0.8, y);
    await expect(page.locator('#pageNo')).toHaveText('3');
    await page.mouse.click(box.x + box.width * 0.1, y);
    await expect(page.locator('#pageNo')).toHaveText('2');
    await page.keyboard.press('Home');
    await expect(page.locator('#pageNo')).toHaveText('1');
    await page.keyboard.press('PageDown');
    await expect(page.locator('#pageNo')).toHaveText('2');
    await page.keyboard.press('End');
    await expect(page.locator('#pageNo')).toHaveText('3');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#pageNo')).toHaveText('2');
    // text off: the picture gets the room (below it on a phone, beside it in landscape)
    const area = async () => { const b = await page.locator('#theater').boundingBox(); return b.width * b.height; };
    const a1 = await area();
    await page.click('#btnText');
    await expect(page.locator('#btnText')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#textBox')).toBeHidden();
    expect(await area()).toBeGreaterThan(a1 * 1.2);
    await openMenuAt(page, '#sizeSeg');
    await page.click('#sizeSeg [data-size="l"]');
    await closeMenu(page);
    await page.reload();
    await expect(page.locator('#textBox')).toBeHidden();
    await page.click('#btnText');
    await expect(page.locator('#txt')).toHaveCSS('font-size', '24px');
  });

  test('story.json sets order and texts; problems are explained', async ({ page }) => {
    await open(page, zipFile('x.zip', Buffer.from('no zip at all')));
    await expect(page.locator('#err')).toHaveText('Das ist keine ZIP-Datei.');
    await open(page, zipFile('x.zip', zip([{ name: 'a.txt', data: 'Hallo' }])));
    await expect(page.locator('#err')).toHaveText('Keine Bilder gefunden (JPG, PNG, WebP, GIF oder AVIF).');
    await open(page, zipFile('x.zip', zip([{ name: 'story.json', data: '{ "pages": [' }, { name: 'a.png', data: PICS.red }])));
    await expect(page.locator('#err')).toHaveText('story.json ist kein gültiges JSON mit „pages“ – siehe Hilfe.');
    await open(page, zipFile('x.zip', zip([{ name: 'story.json', data: JSON.stringify({ pages: [{ image: 'fehlt.png' }] }) }, { name: 'a.png', data: PICS.red }])));
    await expect(page.locator('#err')).toHaveText('In story.json steht das Bild „fehlt.png“, es fehlt aber in der ZIP-Datei.');
    await expect(page.locator('#setup')).toBeVisible();

    const json = { title: 'Reihenfolge', credit: '© Test', lang: 'en', pages: [{ image: 'bilder/b.png', text: 'Blue first.' }, { image: 'a.png', text: 'Then red.' }] };
    await open(page, zipFile('x.zip', zip([
      { name: 'story.json', data: JSON.stringify(json) }, { name: 'a.png', data: PICS.red }, { name: 'bilder/b.png', data: PICS.blue }, { name: 'c.png', data: PICS.green },
    ])));
    await expect(page.locator('#meta')).toHaveText('Reihenfolge · Bild 1 von 2');
    await expect(page.locator('#txt')).toHaveText('Blue first.');
    await picIs(page, [40, 60]);
    await expect(page.locator('#message')).toContainText('Ein Bild steht nicht in story.json');
    await openMenuAt(page, '#edLang');
    await expect(page.locator('#edLang [data-lang-v="en"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#edCredit')).toHaveValue('© Test');
  });

  test('pictures picked without a ZIP (with a text file, old Windows ZIP names) and more added in the menu', async ({ page }) => {
    await open(page, [
      { name: '2.png', mimeType: 'image/png', buffer: PICS.blue },
      { name: '1.png', mimeType: 'image/png', buffer: PICS.red },
      { name: '1.txt', mimeType: 'text/plain', buffer: Buffer.from('Rot.') },
    ]);
    await expect(page.locator('#meta')).toHaveText('Meine Geschichte · Bild 1 von 2');
    await expect(page.locator('#txt')).toHaveText('Rot.');
    await openMenuAt(page, '#btnAddPics');
    await page.setInputFiles('#addFile', [{ name: 'gelb.png', mimeType: 'image/png', buffer: PICS.yellow }]);
    await expect(page.locator('#edPages > li')).toHaveCount(3);
    await expect(page.locator('#toast')).toContainText('1 Bild hinzugefügt');
    await closeMenu(page);
    await page.keyboard.press('End');
    await picIs(page, [64, 32]);

    // ZIP from an old Windows program: names in CP437 without the UTF-8 flag
    await openMenuAt(page, '#btnOpen');
    await page.setInputFiles('#file', zipFile('alt.zip', zip([
      { name: 'Bär.png', data: PICS.green, utf8: false }, { name: 'Bär.txt', data: 'Grün.', utf8: false }, { name: 'Über.png', data: PICS.red, utf8: false },
    ])));
    await expect(page.locator('#meta')).toHaveText('alt · Bild 1 von 2');
    await expect(page.locator('#txt')).toHaveText('Grün.');
  });

  test('editing in the menu: title, text, order, removing with undo – kept after a reload', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await openMenuAt(page, '#edTitle');
    await page.fill('#edTitle', 'Bärengeschichte');
    await page.fill('#edPages > li:nth-child(3) textarea', 'Ende.');
    // move picture 3 to the front
    await page.click('#edPages > li:nth-child(3) [data-act="up"]');
    await expect(page.locator('#edPages > li:nth-child(2) textarea')).toHaveValue('Ende.');
    await expect(page.locator('#edPages > li:nth-child(2) [data-act="up"]')).toBeFocused();
    await page.click('#edPages > li:nth-child(2) [data-act="up"]');
    await expect(page.locator('#edPages > li:nth-child(1) textarea')).toHaveValue('Ende.');
    await expect(page.locator('#edPages > li:nth-child(1) [data-act="up"]')).toBeDisabled();
    // remove picture 2 (the red one) – undo brings it back at its place
    await page.click('#edPages > li:nth-child(2) [data-act="remove"]');
    await expect(page.locator('#edPages > li')).toHaveCount(2);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#edPages > li')).toHaveCount(3);
    await expect(page.locator('#edPages > li:nth-child(2) textarea')).toHaveValue('Es war einmal ein Bär. Er hatte Hunger.');
    await page.click('#edPages > li:nth-child(3) [data-act="remove"]');
    await expect(page.locator('#edPages > li')).toHaveCount(2);
    await closeMenu(page);
    await page.keyboard.press('Home');
    await expect(page.locator('#meta')).toHaveText('Bärengeschichte · Bild 1 von 2');
    await expect(page.locator('#txt')).toHaveText('Ende.');
    await picIs(page, [50, 50]);
    await page.waitForTimeout(600);   // texts are stored 0.4 s after typing
    await page.reload();
    await page.keyboard.press('Home');
    await expect(page.locator('#meta')).toHaveText('Bärengeschichte · Bild 1 von 2');
    await expect(page.locator('#txt')).toHaveText('Ende.');
    await page.keyboard.press('End');
    await picIs(page, [60, 40]);
  });

  test('several stories: switch in the menu, delete with undo, the last one gone shows the form', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await openMenuAt(page, '#btnOpen');
    await page.setInputFiles('#file', zipFile('Zweite Geschichte.zip', zip([{ name: 'a.png', data: PICS.yellow }])));
    await expect(page.locator('#meta')).toHaveText('Zweite Geschichte · Bild 1 von 1');
    await openMenuAt(page, '#storyList');
    await expect(page.locator('#storyList .name')).toHaveText(['Zweite Geschichte', 'Der Bär im Wald']);
    await expect(page.locator('#storyList .meta')).toHaveText(['1 Bild · wird gezeigt', '3 Bilder']);
    await page.click('#storyList li:nth-child(2) .open');
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 1 von 3');
    await openMenuAt(page, '#storyList');
    await page.getByRole('button', { name: 'Löschen: Der Bär im Wald' }).click();
    await expect(page.locator('#storyList .name')).toHaveText(['Zweite Geschichte']);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#storyList .name')).toHaveText(['Zweite Geschichte', 'Der Bär im Wald']);
    await closeMenu(page);
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 1 von 3');
    await page.reload();
    await picIs(page, [60, 40]);
    await openMenuAt(page, '#storyList');
    for (const name of ['Der Bär im Wald', 'Zweite Geschichte']) await page.getByRole('button', { name: `Löschen: ${name}` }).click();
    await closeMenu(page);
    await expect(page.locator('#setup')).toBeVisible();
    await page.reload();
    await expect(page.locator('#setup')).toBeVisible();
    expect(await page.evaluate(async () => (await Tools.keep.names()).filter(n => n.startsWith('img/')))).toEqual([]);
  });

  test('PDF: a page with title, credit and all texts, then every picture large on its own page with its number', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await openMenuAt(page, '#btnPdf');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnPdf')]);
    expect(dl.suggestedFilename()).toBe('Der Baer im Wald.pdf');
    const pages = await readPdf(page, readFileSync(await dl.path()));
    expect(pages.map(p => [p.w, p.h])).toEqual([[595, 842], [842, 595], [595, 842], [842, 595]]);   // wide, tall, square (as wide)
    const text = pages[0].items.map(i => i.str).join(' ');
    expect(text).toContain('Der Bär im Wald');
    expect(text).toContain('Bilder: Anna Muster');
    expect(text).toMatch(/1\s+Es war einmal ein Bär\. Er hatte Hunger\./);
    expect(text).toMatch(/2\s+Der Bär fand Honig\.\s+Dann schlief er\./);
    expect(text).toMatch(/3\s+–/);
    // the numbers stand in order, top to bottom, left of the texts
    const nums = pages[0].items.filter(i => /^[123]$/.test(i.str));
    expect(nums.map(i => i.str)).toEqual(['1', '2', '3']);
    expect(nums[0].y).toBeGreaterThan(nums[1].y);
    // picture pages: the picture in the middle, as large as the page allows (12 pt margin)
    for (const [k, colour] of [[1, RED], [2, BLUE], [3, GREEN]]) {
      const p = pages[k];
      expect(near(p.centre, colour), `page ${k + 1} centre ${p.centre}`).toBe(true);
      expect(near(p.edge, [255, 255, 255]), `page ${k + 1} margin`).toBe(true);
      expect(p.items.map(i => i.str)).toEqual([String(k)]);
      // number at the bottom right
      expect(p.items[0].x).toBeGreaterThan(p.w * 0.8);
      expect(p.items[0].y).toBeLessThan(p.h * 0.2);
    }
    // wide picture (3:2) on landscape A4: fills the width up to the margin
    expect(near(pages[1].inner, RED)).toBe(true);
  });

  test('ZIP export: story.json with the pictures as they came – opens again as the same story', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await openMenuAt(page, '#edTitle');
    await page.fill('#edTitle', 'Bär / Wald');
    await closeMenu(page);
    await openMenuAt(page, '#btnZip');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnZip')]);
    expect(dl.suggestedFilename()).toBe('Baer Wald.zip');
    const buf = readFileSync(await dl.path());
    const files = unzip(buf);
    expect(Object.keys(files)).toEqual(['story.json', '01.png', '02.png', '03.png']);
    expect(JSON.parse(files['story.json'])).toEqual({ title: 'Bär / Wald', credit: 'Bilder: Anna Muster', lang: 'de', pages: [
      { image: '01.png', text: 'Es war einmal ein Bär. Er hatte Hunger.' },
      { image: '02.png', text: 'Der Bär fand Honig.\n\nDann schlief er.' },
      { image: '03.png', text: '' },
    ] });
    expect(files['01.png'].equals(PICS.red)).toBe(true);
    expect(files['03.png'].equals(PICS.green)).toBe(true);
    await openMenuAt(page, '#btnOpen');
    await page.setInputFiles('#file', zipFile('Baer Wald.zip', buf));
    await expect(page.locator('#meta')).toHaveText('Bär / Wald · Bild 1 von 3');
    await openMenuAt(page, '#storyList');
    await expect(page.locator('#storyList .name')).toHaveText(['Bär / Wald', 'Bär / Wald']);
  });

  test('reading aloud: sentence by sentence highlighted, turns the pages by itself, stop', async ({ page }) => {
    await quickVoice(page);
    await page.reload();
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await page.evaluate(() => {
      window.__marks = [];
      new MutationObserver(() => { const n = document.querySelector('#txt .part.now'); if (n) window.__marks.push(n.textContent); })
        .observe(document.getElementById('txt'), { subtree: true, childList: true, attributes: true });
    });
    await page.click('#btnRead');
    await expect(page.locator('#readLabel')).toHaveText('Stopp');
    // page 3 has no text: it stays a few seconds, then reading ends at the last picture
    await expect(page.locator('#pageNo')).toHaveText('3', { timeout: 10000 });
    await expect(page.locator('#readLabel')).toHaveText('Vorlesen', { timeout: 10000 });
    // short sentences are read together, paragraphs one by one – and highlighted as read
    expect(await page.evaluate(() => window.__spoken)).toEqual(['Es war einmal ein Bär. Er hatte Hunger.', 'Der Bär fand Honig.', 'Dann schlief er.']);
    expect(await page.evaluate(() => window.__marks)).toEqual(expect.arrayContaining(['Es war einmal ein Bär. Er hatte Hunger.', 'Der Bär fand Honig.', 'Dann schlief er.']));
    // without turning on: only the page shown; stopping in between
    await openMenuAt(page, '#optAuto');
    await page.uncheck('#optAuto');
    await closeMenu(page);
    await page.keyboard.press('Home');
    await page.evaluate(() => { window.__spoken = []; });
    await page.click('#btnRead');
    await expect(page.locator('#readLabel')).toHaveText('Vorlesen');
    expect(await page.evaluate(() => window.__spoken)).toEqual(['Es war einmal ein Bär. Er hatte Hunger.']);
    await expect(page.locator('#pageNo')).toHaveText('1');
    // turning by hand stops the reading
    await page.evaluate(() => { speechSynthesis.speak = u => { window.__spoken.push(u.text); }; });
    await page.click('#btnRead');
    await expect(page.locator('#readLabel')).toHaveText('Stopp');
    await page.click('#btnNext');
    await expect(page.locator('#readLabel')).toHaveText('Vorlesen');
  });

  test('a ZIP shared to the app ("Open with") opens at once', async ({ page }) => {
    await mockLaunchQueue(page, [zipFile('baer.zip', STORY_ZIP)]);
    await page.goto('/kamishibai/?opened=1');
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 1 von 3');
    await expect(page).toHaveURL(/\/kamishibai\/$/);
  });

  test('full screen: header and bar slide away and come back with a tap that does not turn', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await page.click('#btnFull');
    await expect(page.locator('body')).toHaveClass(/presenting/);
    await expect(page.locator('body')).toHaveClass(/bars-hidden/, { timeout: 6000 });
    const box = await page.locator('#theater').boundingBox();
    await page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
    await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
    await expect(page.locator('#pageNo')).toHaveText('1');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#pageNo')).toHaveText('2');
    await page.click('#btnFull');
    await expect(page.locator('body')).not.toHaveClass(/presenting/);
  });

  test('accessible with a story, light and dark', async ({ page }) => {
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await expect(page.locator('#show')).toBeVisible();
    expect((await axe(page).analyze()).violations).toEqual([]);
    await page.emulateMedia({ colorScheme: 'dark' });
    expect((await axe(page).analyze()).violations).toEqual([]);
  });
});

test.describe('kamishibai (English)', () => {
  test.use({ locale: 'en-US' });
  test('texts in English, the story stays as it is', async ({ page }) => {
    await page.goto('/kamishibai/');
    await expect(page.locator('#h-setup')).toHaveText('Open a story');
    await open(page, zipFile('x.zip', Buffer.from('nope')));
    await expect(page.locator('#err')).toHaveText('This is not a ZIP file.');
    await open(page, zipFile('baer.zip', STORY_ZIP));
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Picture 1 of 3');
    await page.keyboard.press('End');
    await expect(page.locator('#txt')).toHaveText('There is no text for this picture.');
    await switchLang(page, 'de');
    await expect(page.locator('#meta')).toHaveText('Der Bär im Wald · Bild 3 von 3');
  });
});
