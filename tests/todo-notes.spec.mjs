// To-dos & Notizen: Listen (Enter, Einfügen mehrerer Zeilen, Abhaken in Übersicht und Editor, Erledigte),
// Notizen mit Text, Umwandeln, Bilder (verkleinert, über Tools.keep behalten), Suche/Filter, Löschen mit
// Rückgängig, leere Notizen, Teilen an die App, Sprache.
import zlib from 'node:zlib';
import { test, expect, switchLang, mockLaunchQueue, clipboardText, privateClipboard } from './helpers.mjs';

function crc32(buf) {
  if (zlib.crc32) return zlib.crc32(buf) >>> 0;
  let c = 0xFFFFFFFF;
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// One-colour RGB PNG of w × h pixels
function solidPng(w, h, [r, g, b]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const photo = (name = 'foto.png', w = 3200, h = 2000) => ({ name, mimeType: 'image/png', buffer: solidPng(w, h, [200, 60, 30]) });

const LS = 'todo-notes.notes.v1';
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), LS);
const editor = page => page.locator('#editor');
async function newList(page, title, items) {
  await page.click('#btnNewList');
  await expect(editor(page)).toBeVisible();
  await expect(page.locator('#edNew')).toBeFocused();
  await page.fill('#edTitle', title);
  for (const it of items) { await page.fill('#edNew', it); await page.press('#edNew', 'Enter'); }
}
const done = page => page.locator('#editor .dialog-actions .btn').click();

test.beforeEach(async ({ page }) => { await page.goto('/todo-notes/'); });

test('a list: Enter adds entries, ticks move to Erledigt, all is saved and survives a reload', async ({ page }) => {
  await expect(page.locator('#empty')).toBeVisible();
  await newList(page, 'Einkauf', ['Milch', 'Brot', 'Äpfel']);
  await expect(page.locator('#edOpen .item-text')).toHaveCount(3);
  await expect(page.locator('#edNew')).toBeFocused();
  await expect(page.locator('#edNew')).toHaveValue('');
  await page.getByRole('checkbox', { name: 'Erledigt: Brot' }).click();
  await expect(page.locator('#edOpen .item-text')).toHaveCount(2);
  await expect(page.locator('#edDoneSum')).toHaveText('Erledigt (1)');
  await expect(page.locator('#edDone .item-text')).toHaveValue('Brot');
  // Edit an entry in place
  await page.getByRole('textbox', { name: 'Eintrag 1' }).fill('Hafermilch');
  await done(page);
  await expect(editor(page)).toBeHidden();
  const card = page.locator('#notes > li');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.note-title')).toHaveText('Einkauf');
  await expect(card.locator('.note-items .check')).toHaveText(['Hafermilch', 'Äpfel']);
  await expect(card.locator('.note-sum')).toHaveText('1 erledigt');
  await expect(card.locator('.note-open')).toBeFocused();
  await page.reload();
  await expect(page.locator('#notes .note-items .check')).toHaveText(['Hafermilch', 'Äpfel']);
  const [n] = await stored(page);
  expect(n).toMatchObject({ kind: 'list', title: 'Einkauf', pinned: false, imgs: [] });
  expect(n.items.map(i => [i.text, i.done])).toEqual([['Hafermilch', false], ['Brot', true], ['Äpfel', false]]);
});

test('ticking in the overview can be undone; all done shows a summary', async ({ page }) => {
  await newList(page, 'Packen', ['Zelt', 'Schlafsack']);
  await done(page);
  await page.locator('#notes').getByRole('checkbox', { name: 'Zelt' }).click();
  await expect(page.locator('#notes .note-items .check')).toHaveText(['Schlafsack']);
  await expect(page.locator('#toast')).toContainText('Erledigt: Zelt');
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#notes .note-items .check')).toHaveText(['Zelt', 'Schlafsack']);
  await page.locator('#notes').getByRole('checkbox', { name: 'Zelt' }).click();
  await page.locator('#notes').getByRole('checkbox', { name: 'Schlafsack' }).click();
  await expect(page.locator('#notes .note-items')).toHaveCount(0);
  await expect(page.locator('#notes .note-sum')).toHaveText('Alles erledigt (2)');
  expect((await stored(page))[0].items.every(i => i.done)).toBe(true);
});

test('pasting several lines gives several entries; Backspace removes an empty one; done entries can be cleared', async ({ page }) => {
  await page.click('#btnNewList');
  await page.locator('#edNew').evaluate(el => {
    const dt = new DataTransfer(); dt.setData('text/plain', '- [ ] Eier\n- [x] Mehl\n* Zucker\n\nButter');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('#edOpen .item-text')).toHaveCount(3);
  await expect(page.locator('#edOpen .item-text').nth(1)).toHaveValue('Zucker');
  await expect(page.locator('#edDone .item-text')).toHaveValue('Mehl');
  const third = page.getByRole('textbox', { name: 'Eintrag 3' });
  await third.fill('');
  await third.press('Backspace');
  await expect(page.locator('#edOpen .item-text')).toHaveCount(2);
  await expect(page.getByRole('textbox', { name: 'Eintrag 2' })).toBeFocused();
  await page.locator('#edDoneBox summary').click();
  await page.click('#edClearDone');
  await expect(page.locator('#edDoneBox')).toBeHidden();
  expect((await stored(page))[0].items.map(i => i.text)).toEqual(['Eier', 'Zucker']);
  // Delete button of an entry, with undo
  await page.getByRole('button', { name: 'Eintrag 1 löschen' }).click();
  await expect(page.locator('#edOpen .item-text')).toHaveCount(1);
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#edOpen .item-text')).toHaveCount(2);
  await expect(page.locator('#edOpen .item-text').first()).toHaveValue('Eier');
});

const openTexts = page => page.locator('#edOpen .item-text').evaluateAll(els => els.map(e => e.value));
// Drags the handle of an open entry onto the middle of another one with the mouse, in small steps
async function dragItem(page, from, to) {
  const g = await page.locator('#edOpen .grip').nth(from).boundingBox();
  const target = await page.locator('#edOpen > li').nth(to).boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  const y0 = g.y + g.height / 2, y1 = target.y + target.height * (to > from ? 0.75 : 0.25);
  for (let i = 1; i <= 8; i++) await page.mouse.move(g.x + g.width / 2, y0 + (y1 - y0) * i / 8);
  await page.mouse.up();
}

test('entries are reordered by dragging the handle and with the keyboard; the order is saved', async ({ page }) => {
  await newList(page, 'Reihenfolge', ['A', 'B', 'C', 'D']);
  await page.getByRole('checkbox', { name: 'Erledigt: B' }).click();
  await expect(page.locator('#edOpen .grip')).toHaveCount(3);
  await expect(page.locator('#edDone .grip')).toHaveCount(0);
  await dragItem(page, 0, 2);
  await expect.poll(() => openTexts(page)).toEqual(['C', 'D', 'A']);
  await expect(page.getByRole('button', { name: 'Eintrag 3 verschieben' })).toBeFocused();
  await dragItem(page, 2, 0);
  await expect.poll(() => openTexts(page)).toEqual(['A', 'C', 'D']);
  // Keyboard: arrows on the handle, Alt+arrows in the text field
  await page.getByRole('button', { name: 'Eintrag 1 verschieben' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => openTexts(page)).toEqual(['C', 'A', 'D']);
  await expect(page.getByRole('button', { name: 'Eintrag 2 verschieben' })).toBeFocused();
  await expect(page.locator('#toast')).toHaveText('Eintrag A: Position 2 von 3');
  await page.getByRole('textbox', { name: 'Eintrag 3' }).press('Alt+ArrowUp');
  await expect.poll(() => openTexts(page)).toEqual(['C', 'D', 'A']);
  await expect(page.getByRole('textbox', { name: 'Eintrag 2' })).toBeFocused();
  await page.getByRole('button', { name: 'Eintrag 1 verschieben' }).press('ArrowUp');
  await expect.poll(() => openTexts(page)).toEqual(['C', 'D', 'A']);
  await done(page);
  await expect(page.locator('#notes .note-items .check')).toHaveText(['C', 'D', 'A']);
  await page.reload();
  expect((await stored(page))[0].items.map(i => i.text)).toEqual(['C', 'D', 'A', 'B']);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 740 } });
  test('dragging with a finger moves the entry, not the page', async ({ page }) => {
    await newList(page, 'Touch', ['eins', 'zwei', 'drei']);
    // Touch-style pointer events as a phone sends them (Playwright's touchscreen only taps)
    await page.evaluate(() => {
      const list = document.getElementById('edOpen'), grip = list.querySelector('.grip');
      const rows = [...list.children].map(li => li.getBoundingClientRect());
      const x = grip.getBoundingClientRect().x + 10, y0 = rows[0].y + rows[0].height / 2, y1 = rows[2].y + rows[2].height * 0.75;
      const ev = (type, y, target) => target.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }));
      ev('pointerdown', y0, grip);
      for (let i = 1; i <= 6; i++) ev('pointermove', y0 + (y1 - y0) * i / 6, list);
      ev('pointerup', y1, list);
    });
    await expect.poll(() => openTexts(page)).toEqual(['zwei', 'drei', 'eins']);
    expect(await page.locator('#edOpen .grip').first().evaluate(el => getComputedStyle(el).touchAction)).toBe('none');
  });
});

test('a text note converts to a list and back; empty notes disappear on close', async ({ page }) => {
  await page.click('#btnNewNote');
  await expect(page.locator('#edText')).toBeFocused();
  await expect(page.locator('#edH')).toHaveText('Notiz');
  await done(page);
  await expect(page.locator('#notes > li')).toHaveCount(0);
  expect(await stored(page)).toEqual([]);

  await page.click('#btnNewNote');
  await page.fill('#edText', 'Ideen\nmehr schlafen');
  await page.click('#edKind');
  await expect(page.locator('#edH')).toHaveText('Liste');
  await expect(page.locator('#edOpen .item-text')).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Erledigt: Ideen' }).click();
  await expect(page.locator('#edKindLabel')).toHaveText('Als Text');
  await page.click('#edKind');
  await expect(page.locator('#edText')).toHaveValue('mehr schlafen\n[x] Ideen');
  await page.click('#edKind');
  expect((await stored(page))[0].items.map(i => [i.text, i.done])).toEqual([['mehr schlafen', false], ['Ideen', true]]);
});

test('search, filters, pinning and delete with undo', async ({ page }) => {
  await newList(page, 'Einkauf', ['Milch']);
  await done(page);
  await page.click('#btnNewNote');
  await page.fill('#edTitle', 'Gedanken');
  await page.fill('#edText', 'Urlaub planen');
  await page.click('#edPin');
  await expect(page.locator('#edPin')).toHaveAttribute('aria-pressed', 'true');
  await done(page);
  await newList(page, 'Baumarkt', ['Schrauben']);
  await done(page);
  // Pinned first, then the newest
  await expect(page.locator('#notes .note-title')).toHaveText(['GedankenAngeheftet', 'Baumarkt', 'Einkauf']);
  await expect(page.locator('#count')).toHaveText('3 Notizen');
  await page.fill('#q', 'milch');
  await expect(page.locator('#notes .note-title')).toHaveText(['Einkauf']);
  await expect(page.locator('#count')).toHaveText('1 von 3');
  await page.fill('#q', 'mílch einkauf');
  await expect(page.locator('#notes .note-title')).toHaveText(['Einkauf']);
  await page.fill('#q', 'nichtda');
  await expect(page.locator('#emptyText')).toHaveText('Nichts gefunden.');
  await page.fill('#q', '');
  await page.locator('#filter').getByRole('button', { name: 'Notizen' }).click();
  await expect(page.locator('#notes > li')).toHaveCount(1);
  await page.locator('#filter').getByRole('button', { name: 'Offene To-dos' }).click();
  await expect(page.locator('#notes > li')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('#filter [data-filter="open"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#filter').getByRole('button', { name: 'Alle' }).click();

  await page.locator('#notes').getByRole('button', { name: 'Baumarkt' }).click();
  await page.click('#edDelete');
  await expect(editor(page)).toBeHidden();
  await expect(page.locator('#notes > li')).toHaveCount(2);
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#notes .note-title')).toHaveText(['GedankenAngeheftet', 'Baumarkt', 'Einkauf']);
  expect((await stored(page)).length).toBe(3);
});

test('copy gives the note as text with checkboxes', async ({ page }) => {
  await privateClipboard(page);
  await newList(page, 'Einkauf', ['Milch', 'Brot']);
  await page.getByRole('checkbox', { name: 'Erledigt: Milch' }).click();
  await page.click('#edCopy');
  await expect(page.locator('#toast')).toHaveText('Kopiert.');
  expect(await clipboardText(page)).toBe('Einkauf\n\n- [ ] Brot\n- [x] Milch');
});

test('a photo note: the picture is made smaller, kept on the device and survives a reload', async ({ page }) => {
  await page.setInputFiles('#pickNew', photo());
  await expect(editor(page)).toBeVisible();
  await expect(page.locator('#edImgs img')).toHaveCount(1);
  await page.fill('#edText', 'Parkplatz Ebene 3');
  await done(page);
  await expect(page.locator('#notes .note-pic img')).toBeVisible();
  const [n] = await stored(page);
  expect(n.imgs).toHaveLength(1);
  const size = await page.evaluate(async id => {
    const f = await Tools.keep.get(id); const b = await createImageBitmap(f); return [b.width, b.height];
  }, n.imgs[0]);
  expect(size).toEqual([1600, 1000]);
  await page.reload();
  await expect(page.locator('#notes .note-pic img')).toBeVisible();
  expect(await page.locator('#notes .note-pic img').evaluate(img => img.complete && img.naturalWidth)).toBe(1600);
  // Viewer: open, delete with undo
  await page.locator('#notes .note-open').click();
  await page.getByRole('button', { name: 'Bild 1 von 1 ansehen' }).click();
  await expect(page.locator('#viewer')).toBeVisible();
  await expect(page.locator('#vwH')).toHaveText('Bild 1 von 1');
  await page.click('#vwDelete');
  await expect(page.locator('#viewer')).toBeHidden();
  await expect(page.locator('#edImgs img')).toHaveCount(0);
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#edImgs img')).toHaveCount(1);
  // A backup from another device: the picture is missing there – the reference is dropped
  await page.evaluate(() => Tools.keep.clear());
  await page.reload();
  await expect(page.locator('#toast')).toContainText('1 Bild(er) fehlen');
  await expect(page.locator('#notes .note-text')).toHaveText('Parkplatz Ebene 3');
  expect((await stored(page))[0].imgs).toEqual([]);
});

test('more pictures in the editor; the viewer pages through them', async ({ page }) => {
  await newList(page, 'Bilder', ['eins']);
  await page.setInputFiles('#pickImg', [photo('a.png', 300, 200), photo('b.png', 200, 300)]);
  await expect(page.locator('#edImgs img')).toHaveCount(2);
  await page.getByRole('button', { name: 'Bild 2 von 2 ansehen' }).click();
  await expect(page.locator('#vwH')).toHaveText('Bild 2 von 2');
  await page.click('#vwNext');
  await expect(page.locator('#vwH')).toHaveText('Bild 1 von 2');
  await page.locator('#viewer [data-close]').click();
  await done(page);
  await expect(page.locator('#notes .note-pic .more')).toHaveText('+1');
});

/* ---------- Attached files (logs, scripts …) ---------- */
const LOG = 'Start 10:00\nWARN disk 91%\nERROR backup failed\n';
const textFile = (name = 'backup.log', text = LOG, mimeType = 'text/plain') => ({ name, mimeType, buffer: Buffer.from(text) });
const fileRow = page => page.locator('#edFiles button.open');
const fileView = page => page.locator('#fileView');

test('a file is attached as it is: preview of the text, copy, save, survives a reload, delete with undo', async ({ page }) => {
  await privateClipboard(page);
  await newList(page, 'Server', ['Backup prüfen']);
  await page.setInputFiles('#pickFile', textFile());
  await expect(fileRow(page)).toHaveCount(1);
  await expect(fileRow(page).locator('.name')).toHaveText('backup.log');
  await expect(fileRow(page).locator('.meta')).toHaveText(`${LOG.length} B`);
  const [n] = await stored(page);
  expect(n.files).toEqual([{ id: expect.stringMatching(/^f-/), name: 'backup.log', type: 'text/plain', size: LOG.length }]);
  // Kept unchanged (not in localStorage)
  expect(await page.evaluate(id => Tools.keep.get(id).then(b => b.text()), n.files[0].id)).toBe(LOG);
  await done(page);
  await expect(page.locator('#notes .note-files')).toHaveText('backup.log');

  await page.reload();
  await page.locator('#notes .note-open').click();
  await fileRow(page).click();
  await expect(fileView(page)).toBeVisible();
  await expect(page.locator('#fvH')).toHaveText('backup.log');
  await expect(page.locator('#fvText')).toHaveText(LOG);
  await expect(page.locator('#fvMeta')).toHaveText(`${LOG.length} B · text/plain · 3 Zeilen`);
  await expect(page.locator('#fvNote')).toBeHidden();
  await page.click('#fvCopy');
  await expect(page.locator('#toast')).toHaveText('Kopiert.');
  expect(await clipboardText(page)).toBe(LOG);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#fvSave')]);
  expect(dl.suggestedFilename()).toBe('backup.log');
  expect((await (await import('node:fs')).promises.readFile(await dl.path())).toString()).toBe(LOG);

  await page.click('#fvDelete');
  await expect(fileView(page)).toBeHidden();
  await expect(fileRow(page)).toHaveCount(0);
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(fileRow(page)).toHaveCount(1);
  expect((await stored(page))[0].files).toHaveLength(1);
});

test('a binary file has no preview; too large files are refused; search and filter find files', async ({ page }) => {
  await page.setInputFiles('#pickNewFile', [{ name: 'dump.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 1, 2, 3, 255, 0, 7]) },
    { name: 'riesig.log', mimeType: 'text/plain', buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 65) }]);
  await expect(editor(page)).toBeVisible();
  await expect(page.locator('#toast')).toContainText('„riesig.log“ ist größer als 10 MB');
  await expect(fileRow(page)).toHaveCount(1);
  await fileRow(page).click();
  await expect(page.locator('#fvText')).toBeHidden();
  await expect(page.locator('#fvCopy')).toBeHidden();
  await expect(page.locator('#fvNote')).toHaveText(/Keine Textdatei/);
  await page.locator('#fileView [data-close]').click();
  // A script dropped in: attached as file, its picture as picture
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['#!/bin/sh\necho hallo\n'], 'deploy.sh', { type: 'application/x-sh' }));
    document.querySelector('#editor').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(fileRow(page)).toHaveCount(2);
  await expect(fileRow(page).nth(1).locator('.name')).toHaveText('deploy.sh');
  await expect(page.locator('#edFiles li').nth(1).locator('use')).toHaveAttribute('href', /#file-code$/);
  await page.fill('#edTitle', 'Werkzeug');
  await done(page);
  await newList(page, 'Einkauf', ['Milch']);
  await done(page);
  await page.fill('#q', 'deploy');
  await expect(page.locator('#notes .note-title')).toHaveText(['Werkzeug']);
  await page.fill('#q', '');
  await page.locator('#filter').getByRole('button', { name: 'Mit Datei' }).click();
  await expect(page.locator('#notes > li')).toHaveCount(1);
});

test('kept pictures and files of other profiles survive the tidying up at start', async ({ page }) => {
  // A note of the profile "Privat" with a picture and a file, then the app in another (local) profile
  await page.evaluate(async () => {
    localStorage.setItem('todo-notes.notes.v1', JSON.stringify([{ id: 'a', kind: 'text', title: 'Privat', text: '', items: [],
      imgs: ['img-privat1'], files: [{ id: 'f-privat1', name: 'a.log', type: 'text/plain', size: 1 }], pinned: false, created: 1, updated: 1 }]));
    await Tools.keep.put('img-privat1', new Blob(['x'], { type: 'image/png' }));
    await Tools.keep.put('f-privat1', new Blob(['x'], { type: 'text/plain' }));
    await Tools.keep.put('f-unused', new Blob(['x'], { type: 'text/plain' }));
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: 'arbeit1', name: 'Arbeit' }], active: { 'todo-notes': 'arbeit1' } }));
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Tools.keep.names().then(n => n.sort()))).toEqual(['f-privat1', 'img-privat1']);
});

test.describe('shared to the app', () => {
  test.beforeEach(async ({ page }) => {
    await mockLaunchQueue(page, [photo('geteilt.png', 400, 300)]);
    await page.goto('/todo-notes/?opened=1');
  });
  test('a shared picture becomes a new note', async ({ page }) => {
    await expect(editor(page)).toBeVisible();
    await expect(page.locator('#edImgs img')).toHaveCount(1);
    expect((await stored(page))[0].imgs).toHaveLength(1);
  });
});

test.describe('a shared log file', () => {
  test.beforeEach(async ({ page }) => {
    await mockLaunchQueue(page, [textFile('app.log'), photo('bild.png', 400, 300)]);
    await page.goto('/todo-notes/?opened=1');
  });
  test('becomes a new note with the file and the picture', async ({ page }) => {
    await expect(editor(page)).toBeVisible();
    await expect(page.locator('#edImgs img')).toHaveCount(1);
    await expect(fileRow(page).locator('.name')).toHaveText('app.log');
    await expect(page.locator('#toast')).toHaveText('Geteilte Dateien als neue Notiz angelegt.');
  });
});

test('app shortcut opens a new list', async ({ page }) => {
  await page.goto('/todo-notes/?shortcut=list');
  await expect(editor(page)).toBeVisible();
  await expect(page.locator('#edH')).toHaveText('Liste');
  await expect(page.locator('#edNew')).toBeFocused();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts written by the script follow the language', async ({ page }) => {
    await newList(page, 'Shopping', ['Milk', 'Bread']);
    await page.getByRole('checkbox', { name: 'Done: Milk' }).click();
    await expect(page.locator('#edDoneSum')).toHaveText('Done (1)');
    await expect(page.locator('#edKindLabel')).toHaveText('As text');
    await page.locator('#editor .dialog-actions .btn').click();
    await expect(page.locator('#notes .note-sum')).toHaveText('1 done');
    await switchLang(page, 'de');
    await expect(page.locator('#notes .note-sum')).toHaveText('1 erledigt');
  });
});
