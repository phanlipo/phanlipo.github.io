// Handschrift zu Text: reading order, line geometry, decoding (reader.js) and the whole way from picture or strokes
// to the text with tiny models (handwriting-fakes.mjs).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, onDialog, clipboardText, switchLang } from './helpers.mjs';
import { URL_, LS, PROBLEMS, fakeModels, picture, file, write } from './handwriting-fakes.mjs';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../handwriting/reader.js', import.meta.url), 'utf8'), ctx);
const R = ctx.Reader;
const plain = v => JSON.parse(JSON.stringify(v));

test.describe('reader.js', () => {
  // Output of the recognition from [class, probability] per step
  const probs = steps => {
    const n = 18710, d = new Float32Array(steps.length * n);
    steps.forEach(([c, p], i) => { d[i * n] = c ? 0.01 : p; if (c) d[i * n + c] = p; });
    return plain(R.decode(d, steps.length, n));
  };
  // Class numbers from the character list of the model (inference.yml; blank = 0, list from 1, space last)
  const CLASS = { 'f': 74, 'ü': 184, 'r': 86, 'l': 80, 'a': 69, ' ': 18709 }, at = c => CLASS[c];

  test('decode: repeated steps are one letter, blank separates, every word gets its weakest letter', () => {
    const r = probs([[at('f'), 0.9], [at('ü'), 0.5], [at('ü'), 0.8], [at('r'), 0.95], [at(' '), 0.9], [0, 0.9], [at('l'), 0.9], [0, 0.9], [at('l'), 0.7], [0, 0.99]]);
    expect(r.map(w => w.text)).toEqual(['für', 'll']);
    expect(r[0].sure).toBeCloseTo(0.8, 5);
    expect(r[1].sure).toBeCloseTo(0.7, 5);     // the blank after the last letter does not count
    expect(probs([[0, 0.9]])).toEqual([]);
    // A class outside the Latin table (Chinese …) is ignored
    expect(probs([[5000, 0.9], [at('a'), 0.8]]).map(w => w.text)).toEqual(['a']);
  });

  test('findLines: box in picture pixels with the angle of the line; specks are dropped', () => {
    const w = 320, h = 160, map = new Float32Array(w * h);
    // A bar 200 × 10 px, turned by 10° around (160, 80)
    const a = 10 * Math.PI / 180;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x - 160) * Math.cos(a) + (y - 80) * Math.sin(a), v = (y - 80) * Math.cos(a) - (x - 160) * Math.sin(a);
      if (Math.abs(u) <= 100 && Math.abs(v) <= 5) map[y * w + x] = 0.9;
    }
    map[5 * w + 5] = 0.9;
    const lines = R.findLines(map, w, h, 640, 320);        // picture twice as large
    expect(lines).toHaveLength(1);
    const [l] = lines;
    expect(l.a * 180 / Math.PI).toBeCloseTo(10, 0);
    expect(Math.abs(l.cx - 320)).toBeLessThan(4);
    expect(Math.abs(l.cy - 160)).toBeLessThan(4);
    // 400 × 20 px, both sides + 1.0 × height
    expect(Math.abs(l.w - 420)).toBeLessThan(10);
    expect(Math.abs(l.h - 40)).toBeLessThan(8);
  });

  test('rows: top to bottom also on a slanted page, parts of a line from left to right', () => {
    const a = 0.1, line = (n, u, v, w = 100) => ({ n, a, w, h: 30, cx: u * Math.cos(a) - v * Math.sin(a), cy: u * Math.sin(a) + v * Math.cos(a) });
    const rows = R.rows([line('2b', 300, 152), line('3', 100, 200, 300), line('1', 100, 100, 300), line('2a', 100, 150)]);
    expect(plain(rows.map(r => r.map(l => l.n)))).toEqual([['1'], ['2a', '2b'], ['3']]);
    expect(plain(R.rows([]))).toEqual([]);
  });

  test('lineInput: straightens the line to 48 px height, BGR, −1 … 1', () => {
    // 100 × 100: left half red, right half white; line turned by 90° (reads downwards)
    const px = new Uint8ClampedArray(100 * 100 * 4).fill(255);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 50; x++) { px[(y * 100 + x) * 4 + 1] = 0; px[(y * 100 + x) * 4 + 2] = 0; }
    const r = R.lineInput(px, 100, 100, { cx: 50, cy: 50, w: 96, h: 48, a: Math.PI / 2 });
    expect([r.w, r.h]).toEqual([96, 48]);
    const px3 = (x, y) => [0, 1, 2].map(c => r.data[c * 96 * 48 + y * 96 + x]);
    // Reading downwards: the top of the strip is the right side of the picture
    expect(px3(48, 4).map(v => Math.round(v))).toEqual([1, 1, 1]);
    expect(px3(48, 44).map(v => Math.round(v))).toEqual([-1, -1, 1]);
  });

  test('flow and detSize', () => {
    expect(R.flow('Die Hand-\nschrift ist\ngut.\n\nBaden-\nWürttemberg')).toBe('Die Handschrift ist gut.\n\nBaden-Württemberg');
    expect(plain(R.detSize(2600, 1950))).toEqual({ w: 1280, h: 960 });
    expect(plain(R.detSize(100, 20))).toEqual({ w: 96, h: 32 });
  });
});

test.describe('app', () => {
  test.use({ allowedProblems: PROBLEMS });
  const accept = page => onDialog(page, d => d.accept());
  const text = page => page.locator('#text');

  test('photo → text; asks once, works offline after a reload', async ({ page, context }) => {
    const asked = await fakeModels(context), questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.accept(); });
    await page.goto(URL_);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect(page.locator('#btnRead')).toBeHidden();
    await page.setInputFiles('#inPick', file(await picture(page, [3, 2])));
    await expect(page.locator('#pic')).toBeVisible();
    expect(asked.n).toBe(0);                                  // choosing a file loads nothing
    await page.click('#btnRead');
    await expect(text(page)).toHaveValue('!!!\n!!', { timeout: 30000 });
    await expect(page.locator('#boxes polygon.unsure')).toHaveCount(2);
    expect(questions).toHaveLength(1);
    expect(questions[0]).toContain('57 MB');                  // 31,039,890 bytes + 27 MB, rounded up
    expect(asked.n).toBe(2);
    // The engine was loaded by a page the service worker controls, so it is in the cache
    await page.reload();
    await expect(page.locator('#pic')).toBeVisible();         // page and text are kept
    await expect(text(page)).toHaveValue('!!!\n!!');
    await page.click('#btnRead');
    await expect(page.locator('#boxes polygon')).toHaveCount(2, { timeout: 30000 });
    await context.setOffline(true);
    await page.reload();
    await page.click('#btnClear');
    await page.click('#btnRead');
    await expect(text(page)).toHaveValue('!!!\n!!', { timeout: 30000 });
    expect(questions).toHaveLength(1);
    expect(asked.n).toBe(2);
  });

  test('saying no to the download loads nothing; a failed download is reported', async ({ page, context }) => {
    const asked = await fakeModels(context, { fail: true });
    await page.goto(URL_);
    await page.setInputFiles('#inPick', file(await picture(page, [1])));
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnRead');
    await expect(page.locator('#busy')).toBeHidden();
    expect(asked.n).toBe(0);
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnRead');
    await expect(page.locator('#message')).toContainText('konnte nicht geladen werden');
    await expect(page.locator('#btnRead')).toBeEnabled();
  });

  test('writing: strokes, undo and redo; the text is added at the end and the area is free again', async ({ page, context }) => {
    await fakeModels(context); await accept(page);
    await page.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ mode: 'ink', text: 'Anfang' })); }, LS);
    await page.goto(URL_);
    await expect(page.locator('#btnRead')).toBeDisabled();
    await write(page, 3);
    await page.click('#btnUndo');
    await page.click('#btnRead');
    await expect(text(page)).toHaveValue('Anfang\n!!', { timeout: 30000 });
    await expect(page.locator('#btnRead')).toBeDisabled();    // area empty
    await page.click('#btnUndo');                             // the writing comes back
    await expect(page.locator('#btnRead')).toBeEnabled();
    // Strokes survive a reload
    await expect.poll(() => page.evaluate(async () => (await Tools.keep.json('ink', [])).length)).toBe(2);
    await page.reload();
    await expect(page.locator('#btnRead')).toBeEnabled();
    await page.click('#btnRead');
    await expect(text(page)).toHaveValue('Anfang\n!!\n!!', { timeout: 30000 });
  });

  test('several pages, rotating, removing with undo', async ({ page, context }) => {
    await fakeModels(context); await accept(page);
    await page.goto(URL_);
    await page.setInputFiles('#inPick', [file(await picture(page, [2])), file(await picture(page, [4]), 'b.png')]);
    await expect(page.locator('#pageNo')).toHaveText('Seite 1 von 2');
    await page.click('#btnRotate');
    expect(await page.locator('#photo').evaluate(c => [c.width, c.height])).toEqual([200, 320]);
    for (let i = 0; i < 3; i++) await page.click('#btnRotate');
    expect(await page.locator('#photo').evaluate(c => [c.width, c.height])).toEqual([320, 200]);
    await page.click('#btnRead');
    await expect(text(page)).toHaveValue('!!\n\n!!!!', { timeout: 30000 });
    await page.click('#btnNext');
    await expect(page.locator('#pageNo')).toHaveText('Seite 2 von 2');
    await page.click('#btnRemove');
    await expect(page.locator('#btnCamera')).toBeVisible();
    await page.locator('#toast button').click();
    await expect(page.locator('#pageNo')).toHaveText('Seite 2 von 2');
  });

  test('unsure lines: tapping selects the line, correcting it removes it from the list', async ({ page, context }) => {
    await fakeModels(context); await accept(page);
    await page.goto(URL_);
    await page.setInputFiles('#inPick', file(await picture(page, [3, 2])));
    await page.click('#btnRead');
    await expect(page.locator('#checks li')).toHaveCount(2, { timeout: 30000 });
    await expect(page.locator('#checks mark')).toHaveText(['!!!', '!!']);
    await page.locator('#checks button').nth(1).click();
    expect(await text(page).evaluate(e => e.value.slice(e.selectionStart, e.selectionEnd))).toBe('!!');
    await page.keyboard.type('Hallo');
    await expect(text(page)).toHaveValue('!!!\nHallo');
    await expect(page.locator('#checks li')).toHaveCount(1);
    await page.click('#btnFlow');
    await expect(text(page)).toHaveValue('!!! Hallo');
    await page.click('#btnCopy');
    expect(await clipboardText(page)).toBe('!!! Hallo');
    await switchLang(page, 'en');
    await expect(page.locator('#btnRead')).toHaveText('Recognise text');
  });

  test('empty picture and broken file: a message, no text', async ({ page, context }) => {
    await fakeModels(context); await accept(page);
    await page.goto(URL_);
    await page.setInputFiles('#inPick', file(Buffer.from('no picture'), 'kaputt.png'));
    await expect(page.locator('#message')).toContainText('kaputt.png');
    await page.locator('.message-x').click();
    await page.setInputFiles('#inPick', file(await picture(page, [])));
    await page.click('#btnRead');
    await expect(page.locator('#message')).toContainText('Kein Text gefunden', { timeout: 30000 });
    await expect(page.locator('#empty')).toBeVisible();
  });

  test('PDF: every page becomes a picture', async ({ page }) => {
    await page.goto(URL_);
    await page.addScriptTag({ url: '/assets/shared/pdf-lib.js' });
    const pdf = await page.evaluate(async () => {
      const { PDFDocument } = await PdfLib.load(), d = await PDFDocument.create();
      d.addPage([300, 400]); d.addPage([400, 300]);
      return [...await d.save()];
    });
    await page.setInputFiles('#inPick', file(Buffer.from(pdf), 'a.pdf', 'application/pdf'));
    await expect(page.locator('#pageNo')).toHaveText('Seite 1 von 2');
    // 200 dpi: 300 pt → 833 px
    expect(await page.locator('#photo').evaluate(c => [c.width, c.height])).toEqual([833, 1111]);
  });
});
