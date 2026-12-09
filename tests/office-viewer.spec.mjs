// Office ansehen: every format from tests/fixtures/office (made by make.py with python-docx/openpyxl/python-pptx
// and converted by LibreOffice), sheets, slides, PDF via the print dialog, keeping the file, errors.
import { test, expect, openMenuAt, switchLang, switchTheme, expectNoHorizontalScroll, axe } from './helpers.mjs';

const FIX = 'tests/fixtures/office/';
const open = (page, name) => page.setInputFiles('#fileIn', FIX + name);
const view = page => page.locator('#view');

test.beforeEach(async ({ page }) => { await page.goto('/office-viewer/'); });

for (const [file, kind] of [['sample.docx', 'Word (DOCX)'], ['sample.odt', 'OpenDocument Text (ODT)'], ['sample.rtf', 'Rich Text (RTF)']]) {
  test(`${file}: text with formatting, lists, table, picture and page break`, async ({ page }) => {
    await open(page, file);
    await expect(page.locator('#docName')).toHaveText(file);
    await expect(page.locator('#docKind')).toHaveText(kind);
    const paper = view(page).locator('.paper');
    await expect(paper.getByRole('heading', { name: 'Quartalsbericht' })).toBeVisible();
    await expect(paper.locator('span', { hasText: /^fettem$/ })).toHaveCSS('font-weight', '700');
    await expect(paper.locator('span', { hasText: /^kursivem$/ })).toHaveCSS('font-style', 'italic');
    await expect(paper.locator('span', { hasText: /^Blau$/ })).toHaveCSS('color', 'rgb(31, 78, 153)');
    await expect(paper.locator('p', { hasText: 'Zentrierte Zeile' })).toHaveCSS('text-align', 'center');
    // Lists: bullets and numbers (RTF carries the labels as text)
    await expect(paper.locator('p', { hasText: 'Erster Punkt' })).toContainText('•');
    await expect(paper.locator('p', { hasText: 'Schritt drei' })).toContainText('3.');
    const rows = paper.locator('table tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(1).locator('td')).toHaveText(['Äpfel', '3', '1,20 €']);
    const img = paper.locator('img');
    await expect(img).toHaveCount(1);
    expect(await img.evaluate(i => i.complete && i.naturalWidth)).toBe(40);
    await expect(paper.locator('hr.page-break')).toHaveCount(1);
    await expect(paper.locator('p', { hasText: 'Zweite Seite.' })).toBeVisible();
    await expect(page.locator('#notices')).toBeEmpty();
  });
}

test('sample.doc (Word 97–2003): text and table, with a note that only text is shown', async ({ page }) => {
  await open(page, 'sample.doc');
  await expect(page.locator('#docKind')).toHaveText('Word 97–2003 (DOC)');
  await expect(page.locator('#notices')).toContainText('nur der Text');
  const paper = view(page).locator('.paper');
  await expect(paper.locator('p').first()).toHaveText('Quartalsbericht');
  await expect(paper.locator('p', { hasText: 'Ein Absatz mit fettem und kursivem Text in Blau.' })).toHaveCount(1);
  await expect(paper.locator('table tr')).toHaveCount(3);
  await expect(paper.locator('table tr').nth(2).locator('td')).toHaveText(['Birnen', '5', '2,50 €']);
  await expect(paper.locator('p', { hasText: 'Zweite Seite.' })).toHaveCount(1);
});

test('the document fits a phone screen and the PDF gets the page size of the file', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await open(page, 'sample.docx');
  await expect(view(page).locator('.paper')).toBeVisible();
  await expectNoHorizontalScroll(page);
  // python-docx writes US Letter with 1 inch margins at the top and bottom, 1.25 inch at the sides
  expect(await page.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules]).find(r => r instanceof CSSPageRule).cssText))
    .toBe('@page { size: 816px 1056px; margin: 96px 120px; }');
});

for (const file of ['sample.xlsx', 'sample.ods', 'sample.xls']) {
  test(`${file}: sheets with number formats, styles and merged cells`, async ({ page }) => {
    await open(page, file);
    const tabs = view(page).getByRole('tab');
    await expect(tabs).toHaveText(['Umsatz', 'Notizen']);
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    const grid = page.locator('#sheet-0 table.grid');
    await expect(grid.locator('thead th')).toHaveText(['', 'A', 'B', 'C', 'D']);
    const row = n => grid.locator('tbody tr').nth(n).locator('td');
    await expect(row(0).first()).toHaveText('Monat');
    await expect(row(0).first()).toHaveCSS('font-weight', '700');
    await expect(row(0).first()).toHaveCSS('background-color', 'rgb(255, 217, 102)');
    // LibreOffice stores the display text of .ods in the file's own locale (en-US); xlsx/xls are formatted here
    const de = file !== 'sample.ods';
    await expect(row(1)).toHaveText(['Januar', de ? '1.234,50' : '1,234.50', '25%', '31.01.2024']);
    await expect(row(1).nth(1)).toHaveClass(/\bn\b/);
    await expect(row(3).nth(1)).toHaveText(de ? '2.214,50' : '2,214.50'); // stored result of =SUM(B2:B3)
    const merged = grid.locator('td', { hasText: 'Zusammengeführt' });
    await expect(merged).toHaveAttribute('colspan', '3');
    await expect(page.locator('#notices')).toBeEmpty();
    // Second sheet with the arrow keys
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(page.locator('#sheet-0')).toBeHidden();
    await expect(page.locator('#sheet-1 tbody tr').nth(1).locator('td')).toHaveText(['', '42']);
  });
}

test('CSV: separator and quotes are detected', async ({ page }) => {
  await open(page, 'sample.csv');
  await expect(view(page).getByRole('tab')).toHaveCount(0);
  const rows = view(page).locator('table.grid tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1).locator('td')).toHaveText(['Müller; Anna', '12,50', 'Köln']);
  await expect(rows.nth(2).locator('td')).toHaveText(['Schmidt', '7', 'Bad "Neu" Stadt']);
});

for (const file of ['sample.pptx', 'sample.odp']) {
  test(`${file}: slides with positioned text, bullets, shapes, picture, table and notes`, async ({ page }) => {
    await open(page, file);
    const figs = view(page).locator('.slide-fig');
    await expect(figs).toHaveCount(3);
    await expect(figs.nth(0).locator('figcaption')).toContainText('Folie 1 von 3');
    await expect(figs.nth(0)).toContainText('Projektstart');
    // Bullets from the master's body style
    const items = figs.nth(1).locator('p', { hasText: /Begrüßung|Ziele|Zeitplan/ });
    await expect(items).toHaveCount(3);
    for (const p of await items.all()) await expect(p.locator('.label')).toHaveText('•');
    await figs.nth(1).locator('.slide-notes summary').click();
    await expect(figs.nth(1).locator('.slide-notes p')).toHaveText('Nicht zu lange reden');
    const s3 = figs.nth(2);
    const box = s3.locator('.item', { hasText: 'Grüne Box' });
    await expect(box).toHaveCSS('background-color', 'rgb(46, 125, 50)');
    expect(parseFloat(await box.evaluate(e => getComputedStyle(e).borderTopLeftRadius))).toBeGreaterThan(5);
    await expect(s3.locator('.item img')).toHaveCount(1);
    await expect(s3.locator('table td')).toHaveText(['A', 'B', '1', '2']);
    // Slide 4:3 at 96 dpi (python-pptx default 10 × 7.5 in); scaled to the width of the page
    expect(await s3.locator('.slide').evaluate(e => [e.offsetWidth, e.offsetHeight])).toEqual([960, 720]);
    const w = await s3.locator('.slide-box').evaluate(e => e.clientWidth);
    expect(Number(await view(page).locator('.slides').evaluate(e => e.style.getPropertyValue('--s')))).toBeCloseTo(w / 960, 3);
    expect(await page.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules]).find(r => r instanceof CSSPageRule).style.size)).toBe('960px 720px');
  });
}

test('notes can be switched off in the settings', async ({ page }) => {
  await open(page, 'sample.pptx');
  await expect(page.locator('.slide-notes')).toHaveCount(1);
  await openMenuAt(page, '#setPage summary');
  await page.locator('#setPage summary').click();
  await page.locator('#optNotes').uncheck();
  await expect(page.locator('.slide-notes')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('office-viewer.settings.v1')))).toEqual({ keep: true, notes: false });
});

test('sample.ppt (PowerPoint 97–2003): text per slide', async ({ page }) => {
  await open(page, 'sample.ppt');
  const figs = view(page).locator('.slide-fig');
  await expect(figs).toHaveCount(3);
  await expect(page.locator('#notices')).toContainText('nur der Text');
  await expect(figs.nth(0)).toContainText('Projektstart');
  await expect(figs.nth(0)).toContainText('Kick-off 2024');
  await expect(figs.nth(1)).toContainText('Zeitplan');
  await expect(figs.nth(2)).toContainText('Grüne Box');
  await expect(figs.nth(2)).toContainText('Freier Text');
});

test('the open file survives a reload (app update); closing removes it', async ({ page }) => {
  await open(page, 'sample.xlsx');
  await expect(page.locator('#docName')).toHaveText('sample.xlsx');
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:office-viewer')).keys()).length)).toBe(1);
  await page.reload();
  await expect(page.locator('#docName')).toHaveText('sample.xlsx');
  await expect(view(page).locator('table.grid').first()).toContainText('Januar');
  await openMenuAt(page, '#mClose');
  await page.click('#mClose');
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#docCard')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:office-viewer')).keys()).length)).toBe(0);
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
});

test('a damaged kept file is dropped instead of failing at every start', async ({ page }) => {
  await page.evaluate(async () => {
    const c = await caches.open('file:office-viewer');
    await c.put('kept-file', new Response(new Blob(['PK\x03\x04 kaputt']), { headers: { 'X-File-Name': 'x.docx' } }));
  });
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#openErr')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:office-viewer')).keys()).length)).toBe(0);
});

test('unknown and damaged files show a clear error; the language switch translates it', async ({ page }) => {
  await page.setInputFiles('#fileIn', { name: 'bild.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47, 0, 0, 0, 0]) });
  await expect(page.locator('#openErr')).toContainText('Dateiformat wird nicht erkannt');
  await page.setInputFiles('#fileIn', { name: 'kaputt.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK\x03\x04 nicht wirklich') });
  await expect(page.locator('#openErr')).toContainText('beschädigt');
  await switchLang(page, 'en');
  await expect(page.locator('#openErr')).toContainText('damaged');
  await expect(page.locator('#start')).toBeVisible();
});

test('printing: the title is the file name, every sheet goes into the PDF', async ({ page }) => {
  await open(page, 'sample.xlsx');
  await expect(page.locator('#sheet-1')).toBeEmpty(); // drawn when shown
  await page.evaluate(() => { window.print = () => { window.__printed = { title: document.title, sheets: document.querySelectorAll('.sheet-wrap table').length }; }; });
  await page.click('#btnPrint');
  expect(await page.evaluate(() => window.__printed)).toEqual({ title: 'sample', sheets: 2 });
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(page).toHaveTitle('Office ansehen');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#sheet-1')).toBeVisible();
  await expect(page.locator('body > header')).toBeHidden();
});

test('switching the language re-renders texts written by the script', async ({ page }) => {
  await open(page, 'sample.pptx');
  await expect(page.locator('.slide-fig figcaption').first()).toContainText('Folie 1 von 3');
  await switchLang(page, 'en');
  await expect(page.locator('.slide-fig figcaption').first()).toContainText('Slide 1 of 3');
  await expect(page.locator('#btnOpen')).toHaveAttribute('aria-label', 'Open file');
});

// Full axe check with a document open. The text documents are not in the list: their headings use the theme colour
// of python-docx's template (#4f81bd on white, 3.9:1) – a colour of the file itself, which the viewer shows as it is.
test('open documents are accessible in light and dark mode (axe)', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await switchTheme(page, theme);
    for (const file of ['sample.xlsx', 'sample.pptx']) {
      await open(page, file);
      await expect(page.locator('#docName')).toHaveText(file);
      const { violations } = await axe(page).analyze();
      expect(violations.map(v => `${theme} ${file}: ${v.id} ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
    }
  }
});
