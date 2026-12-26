// Bücher lesen: test books from tests/fixtures/book-reader (made by make.py with Python's zipfile, independent of the
// app's EPUB writer), the bundled classics, Wikisource with a stand-in API, reading in both modes, contents,
// bookmarks, search, saving and deleting, errors, reload and offline.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, axe, expectNoHorizontalScroll, mockLaunchQueue, mockSpeech, spoken } from './helpers.mjs';

const FIX = 'tests/fixtures/book-reader/';
const epub = name => ({ name, mimeType: 'application/epub+zip', buffer: readFileSync(FIX + name) });
const addFile = (page, name) => page.setInputFiles('#fileIn', FIX + name);
const text = page => page.locator('#text');
// Scrolling hides the bars (setting "hide the bars while reading"); a tap in the middle brings them back
async function showBars(page) {
  // let a pending scroll event hide the bars first
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  if (await page.locator('body.bars-hidden').count()) {
    const v = page.viewportSize();
    await page.mouse.click(Math.round(v.width / 2), Math.round(v.height / 2));
  }
  await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
}

// First chapter from the contents; its position is saved once the chapter stands (scrolling earlier would be undone)
async function openChapter(page) {
  await page.locator('#tocList button', { hasText: 'Erstes Kapitel' }).click();
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('book-reader.progress.v1') || '{}'))[0]?.s)).toBe(1);
}

test.beforeEach(async ({ page }) => { await page.goto('/book-reader/'); });

test('first start: empty library with classics; a classic opens in the reader and stays in the library', async ({ page }) => {
  await expect(page.locator('#emptyLib')).toBeVisible();
  await expect(page.locator('#classicsMain li')).toHaveCount(25);
  await page.locator('#classicsMain button', { hasText: 'Die Verwandlung' }).click();
  await expect(page.locator('body')).toHaveClass(/reading/);
  await expect(page.locator('#bookName')).toHaveText('Die Verwandlung');
  await expect(text(page).locator('h2').first()).toHaveText('I.');
  await expect(text(page)).toContainText('Als Gregor Samsa eines Morgens aus unruhigen Träumen erwachte');
  // Contents: the three parts of the story
  await page.click('#btnToc');
  await expect(page.locator('#tocList button .t')).toHaveText(['I.', 'II.', 'III.']);
  await page.locator('#tocList button', { hasText: 'III.' }).click();
  await expect(text(page).locator('h2').first()).toHaveText('III.');
  await page.click('#btnLib');
  await expect(page.locator('body')).not.toHaveClass(/reading/);
  await expect(page.locator('#books li')).toHaveCount(1);
  await expect(page.locator('#books .name')).toHaveText('Die Verwandlung');
  await expect(page.locator('#books .meta')).toContainText('Franz Kafka');
  await expect(page.locator('#btnContinue')).toContainText('Die Verwandlung');
  // A second tap on the classic opens the copy in the library instead of adding it again
  await page.click('#btnAdd');
  await page.locator('#classicsMenu button', { hasText: 'Die Verwandlung' }).click();
  await expect(page.locator('body')).toHaveClass(/reading/);
  await page.click('#btnLib');
  await expect(page.locator('#books li')).toHaveCount(1);
});

test('every bundled classic opens with author, title and text', async ({ page }) => {
  // Without the menu's opening animation: a click during it is retried by Playwright with growing pauses, each time
  // scrolling the row elsewhere, finally under the sticky head – almost a second per book, too long for 25 books
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const names = await page.locator('#classicsMain .name').allTextContents();
  for (const name of names) {
    await page.click('#btnAdd');
    await page.locator('#classicsMenu button', { hasText: name }).click();
    await expect(page.locator('#bookName')).toHaveText(name);
    // Plays start with the list of characters, two novels with a dedication or preface: the text follows after it
    const first = await text(page).locator('h2').first().textContent();
    if (/^(Personen|Dramatis Personæ|Dedication|Preface)/.test(first)) {
      await showBars(page);
      await page.click('#barNext');
      await expect(text(page).locator('h2').first()).not.toHaveText(first);
    }
    expect((await text(page).textContent()).length, name).toBeGreaterThan(1500);
    await page.click('#btnLib');
  }
  await expect(page.locator('#books li')).toHaveCount(25);
});

test('the bundled classics are text only: no pictures, no Project Gutenberg licence text, sensible contents', async ({ page }) => {
  const files = await page.evaluate(() => [...document.querySelectorAll('#classicsMain button[data-classic]')].length);
  expect(files).toBe(25);
  const report = await page.evaluate(async () => {
    const out = {};
    for (const f of ['grimm-maerchen', 'hauff-maerchen', 'bechstein-maerchen', 'lutherbibel-1912', 'luther-lieder', 'die-verwandlung', 'das-urteil', 'immensee',
      'runenberg', 'des-lebens-ueberfluss', 'bergwerke-zu-falun', 'nathan-der-weise', 'wilhelm-tell', 'zerbrochne-krug', 'woyzeck', 'kleider-machen-leute',
      'schimmelreiter', 'tonio-kroeger', 'robinson-crusoe', 'macbeth', 'romeo-and-juliet', 'christmas-carol', 'treasure-island', 'jekyll-and-hyde', 'great-gatsby']) {
      const book = await Epub.open(new Uint8Array(await (await fetch(`classics/${f}.epub`)).arrayBuffer()));
      let text = '';
      for (let i = 0; i < book.spine.length; i++) text += Epub.textOf((await Epub.section(book, i)).body) + '\n';
      out[f] = { title: book.meta.title, lang: book.meta.language, sections: book.spine.length, toc: book.toc.length, sub: book.toc.filter(e => e.level > 0).length,
        images: book.zip.names().filter(n => /\.(png|jpe?g|gif|svg|webp)$/i.test(n)).length, gutenberg: /gutenberg/i.test(text), length: text.length };
    }
    return out;
  });
  for (const [f, r] of Object.entries(report)) {
    expect(r.images, f).toBe(0);
    expect(r.gutenberg, f).toBe(false);
    expect(r.length, f).toBeGreaterThan(20000);
  }
  expect(report['grimm-maerchen']).toMatchObject({ title: 'Grimms Märchen', sections: 62, toc: 62 });
  expect(report['luther-lieder']).toMatchObject({ title: 'Geistliche Lieder', sections: 39 });
  // 66 books with their 1189 chapters
  expect(report['lutherbibel-1912']).toMatchObject({ title: 'Lutherbibel 1912', sections: 66, toc: 66 + 1189, sub: 1189 });
  // School reading: acts and scenes as in the printed plays, chapters as in the novels
  expect(report['nathan-der-weise']).toMatchObject({ sections: 1 + 5, sub: 6 + 9 + 10 + 8 + 8 });
  expect(report['wilhelm-tell']).toMatchObject({ sections: 1 + 5, sub: 4 + 2 + 3 + 3 + 3 });
  expect(report['zerbrochne-krug']).toMatchObject({ sections: 1 + 13 });
  expect(report['macbeth']).toMatchObject({ lang: 'en', sections: 1 + 5, sub: 7 + 4 + 6 + 3 + 8 });
  expect(report['romeo-and-juliet']).toMatchObject({ lang: 'en', sections: 1 + 5, sub: 1 + 5 + 6 + 5 + 5 + 3 });
  expect(report['treasure-island']).toMatchObject({ lang: 'en', sections: 1 + 34 });
  expect(report['great-gatsby']).toMatchObject({ lang: 'en', sections: 1 + 9 });
  expect(report['tonio-kroeger']).toMatchObject({ lang: 'de', sections: 9 });
});

test('classics are listed in groups; a play opens with its acts and scenes', async ({ page }) => {
  await expect(page.locator('#classicsMain h3')).toHaveText(['Märchen', 'Schullektüren auf Deutsch', 'Schullektüren auf Englisch', 'Bibel und Kirchenlieder']);
  await expect(page.getByRole('list', { name: 'Schullektüren auf Englisch' }).first().locator('.name')).toHaveText(
    ['Macbeth', 'Romeo and Juliet', 'A Christmas Carol', 'Treasure Island', 'The Strange Case of Dr Jekyll and Mr Hyde', 'The Great Gatsby']);
  await page.locator('#classicsMain button', { hasText: 'Wilhelm Tell' }).click();
  await expect(text(page).locator('h2')).toHaveText('Personen');
  await page.click('#btnToc');
  await page.locator('#tocList button', { hasText: 'Vierter Aufzug' }).first().click();
  await expect(text(page).locator('h2')).toHaveText('Vierter Aufzug');
  await expect(text(page).locator('h3')).toHaveText(['Erste Szene', 'Zweite Szene', 'Dritte Szene']);
  // Alignment written by the app's own EPUB writer is kept: stage directions are centred
  await expect(text(page).locator('p').first()).toHaveCSS('text-align', 'center');
  await expect(text(page)).toContainText('Durch diese hohle Gasse muß er kommen');
});

test('contents: choice of levels per book, a single group opens with its arrow', async ({ page }) => {
  // The Bible (66 books, 1189 chapters) starts with the first level
  await page.locator('#classicsMain button', { hasText: 'Lutherbibel 1912' }).click();
  await page.click('#btnToc');
  await expect(page.locator('#tocDepth button')).toHaveText(['1', 'Alle']);
  await expect(page.locator('#tocDepth button', { hasText: '1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tocList li')).toHaveCount(66);
  // Open one book: its chapters show below it
  const exodus = page.getByRole('button', { name: 'Unterpunkte zeigen: 2. Mose' });
  await expect(exodus).toHaveAttribute('aria-expanded', 'false');
  await exodus.click();
  await expect(page.getByRole('button', { name: 'Unterpunkte verbergen: 2. Mose' })).toBeFocused();
  await expect(page.locator('#tocList li')).toHaveCount(66 + 40);
  await page.getByRole('button', { name: 'Unterpunkte verbergen: 2. Mose' }).click();
  await expect(page.locator('#tocList li')).toHaveCount(66);
  // All levels, kept for this book after a reload
  await page.locator('#tocDepth button', { hasText: 'Alle' }).click();
  await expect(page.locator('#tocList li')).toHaveCount(66 + 1189);
  await expect(page.locator('#tocList [data-grp]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('#bookName')).toHaveText('Lutherbibel 1912');
  await page.click('#btnToc');
  await expect(page.locator('#tocList li')).toHaveCount(66 + 1189);
  await page.locator('#tocDepth button', { hasText: '1' }).click();
  await expect(page.locator('#tocList li')).toHaveCount(66);
  await page.keyboard.press('Escape');
  // A short book with sub-entries shows everything; the choice belongs to each book
  await addFile(page, 'sample.epub');
  // wait until it is open – otherwise the contents of the Bible (still open) would show
  await expect(page.locator('#bookName')).toHaveText('Das Testbuch');
  await page.click('#btnToc');
  await expect(page.locator('#tocList .t')).toHaveText(['Titelseite', 'Erstes Kapitel', 'Am Leuchtturm', 'Zweites Kapitel', 'Anmerkungen']);
  await expect(page.locator('#tocDepth button', { hasText: 'Alle' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#tocDepth button', { hasText: '1' }).click();
  await expect(page.locator('#tocList .t')).toHaveText(['Titelseite', 'Erstes Kapitel', 'Zweites Kapitel', 'Anmerkungen']);
  // Bookmarks tab: no choice of levels
  await page.locator('#tocSeg button', { hasText: 'Lesezeichen' }).click();
  await expect(page.locator('#tocDepthRow')).toBeHidden();
  // A book without sub-entries: no choice either
  await page.keyboard.press('Escape');
  await page.click('#btnLib');
  await page.click('#btnAdd');
  await page.locator('#classicsMenu button', { hasText: 'Immensee' }).click();
  await expect(page.locator('#bookName')).toHaveText('Immensee');
  await page.click('#btnToc');
  await expect(page.locator('#tocDepthRow')).toBeHidden();
});

test('Bible: a chapter from the contents, the chapter links of a book, verse numbers', async ({ page }) => {
  await page.locator('#classicsMain button', { hasText: 'Lutherbibel 1912' }).click();
  await expect(text(page).locator('h2')).toHaveText('1. Mose');
  await expect(text(page)).toContainText('Am Anfang schuf Gott Himmel und Erde.');
  await page.click('#btnToc');
  await expect(page.locator('#tocList button[data-s]', { hasText: 'Psalmen' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Unterpunkte zeigen: Psalmen' }).click();
  await page.locator('#tocList button').filter({ has: page.locator('.t', { hasText: /^Psalm 23$/ }) }).click();
  await expect(text(page).locator('h2')).toHaveText('Psalmen');
  // The heading of Psalm 23 is at the top of the screen
  await expect.poll(() => page.evaluate(() => { const h = [...document.querySelectorAll('#text h3')].find(e => e.textContent === 'Psalm 23'); return Math.round(h.getBoundingClientRect().top); })).toBeLessThan(150);
  await expect(text(page)).toContainText('Der HERR ist mein Hirte; mir wird nichts mangeln.');
  await expect(text(page).locator('sup').first()).toHaveText('1');
  // Links at the top of the book jump to its chapters
  await page.locator('#view').evaluate(v => { v.scrollTop = 0; });
  await text(page).locator('a', { hasText: /^100$/ }).click();
  await expect.poll(() => page.evaluate(() => { const h = [...document.querySelectorAll('#text h3')].find(e => e.textContent === 'Psalm 100'); return Math.round(h.getBoundingClientRect().top); })).toBeLessThan(150);
});

test('an EPUB 3 file: metadata, cover, safe text with picture and links, nested contents', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await expect(page.locator('#bookName')).toHaveText('Das Testbuch');
  // Starts at the first section (title page)
  await expect(text(page).locator('h1')).toHaveText('Das Testbuch');
  await expect(text(page).locator('h1')).toHaveCSS('text-align', 'center');
  await expect(text(page).locator('p').first()).toHaveClass('ta-c');
  await page.click('#btnToc');
  const toc = page.locator('#tocList button');
  await expect(toc.locator('.t')).toHaveText(['Titelseite', 'Erstes Kapitel', 'Am Leuchtturm', 'Zweites Kapitel', 'Anmerkungen']);
  // Nested entry indented
  expect(await toc.nth(2).evaluate(b => getComputedStyle(b).paddingInlineStart)).not.toBe(await toc.nth(1).evaluate(b => getComputedStyle(b).paddingInlineStart));
  await toc.nth(1).click();
  await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
  // No script, no event handlers, no frames from the book
  expect(await page.evaluate(() => window.__bad)).toBeUndefined();
  await expect(text(page).locator('script,iframe,[onclick],[style]')).toHaveCount(0);
  // The picture comes from the EPUB (blob: URL, file name with a space)
  const img = text(page).locator('img');
  await expect(img).toHaveAttribute('alt', 'Blaues Bild');
  await expect(img).toHaveAttribute('src', /^blob:/);
  expect(await img.evaluate(i => i.decode().then(() => i.naturalWidth))).toBe(40);
  // External link opens in a new tab without referrer
  const ext = text(page).locator('a[href="https://example.org/mehr"]');
  await expect(ext).toHaveAttribute('target', '_blank');
  await expect(ext).toHaveAttribute('rel', 'noopener noreferrer');
  // Footnote link leads into the notes section
  await text(page).locator('a.noteref').click();
  await expect(text(page).locator('h2')).toHaveText('Anmerkungen');
  await expect(page.locator('#s3-fn1')).toContainText('Eine Fußnote zum Turm.');
  // A section that is not well-formed XML is read with the HTML parser
  await page.click('#barPrev');
  await expect(text(page).locator('h2')).toHaveText('Zweites Kapitel');
  await expect(text(page)).toContainText('Am Ende stand der Leuchtturm noch immer — wie seit hundert Jahren.');
  // Library: cover thumbnail from the EPUB, both authors
  await page.click('#btnLib');
  await expect(page.locator('#books .meta')).toContainText('Erika Muster, Max Probe');
  const cover = page.locator('#books .cover img');
  await expect(cover).toHaveCount(1);
  expect(await cover.evaluate(i => [i.naturalWidth, i.naturalHeight])).toEqual([60, 90]);
  // Info about the book
  await page.locator('#books .open').click();
  await openMenuAt(page, '#mInfo');
  await page.click('#mInfo');
  // The description holds escaped HTML: only its text is shown
  await expect(page.locator('#infoList dd', { hasText: 'Ein Buch' })).toHaveText('Ein Buch für Tests.');
  await expect(page.locator('#infoList img, #infoList b')).toHaveCount(0);
  await expect(page.locator('#infoList')).toContainText('Erika Muster, Max Probe');
});

test('an EPUB 2 file: contents from the NCX, jump to an anchor', async ({ page }) => {
  await addFile(page, 'epub2.epub');
  await expect(page.locator('#bookName')).toHaveText('Altes Format');
  await page.click('#btnToc');
  await expect(page.locator('#tocList .t')).toHaveText(['Part One', 'Section 1.1', 'Part Two']);
  await page.locator('#tocList button', { hasText: 'Part Two' }).click();
  await expect(text(page).locator('h1')).toHaveText('Part Two');
  await expect(text(page)).toHaveAttribute('lang', 'en');
});

test('files that are not EPUB or are copy-protected are refused with a message', async ({ page }) => {
  await addFile(page, 'broken.epub');
  await expect(page.locator('#libError')).toContainText('keine EPUB-Datei');
  await addFile(page, 'drm.epub');
  await expect(page.locator('#libError')).toContainText('kopiergeschützt');
  await expect(page.locator('#books li')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveClass(/reading/);
});

test('the same book is added only once; several files at once', async ({ page }) => {
  await page.setInputFiles('#fileIn', [FIX + 'sample.epub', FIX + 'epub2.epub']);
  await expect(page.locator('#bookName')).toHaveText('Altes Format');
  await page.click('#btnLib');
  await expect(page.locator('#books li')).toHaveCount(2);
  await addFile(page, 'sample.epub');
  await expect(page.locator('.toast')).toContainText('schon in der Bibliothek');
  await page.click('#btnLib');
  await expect(page.locator('#books li')).toHaveCount(2);
});

test('search finds every match (also across formatting) and marks the chosen one', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await page.click('#btnFind');
  await page.fill('#findInput', 'leuchtturm');
  await page.press('#findInput', 'Enter');
  // "Leuchtturm" in chapter 1 (text, heading "Am Leuchtturm", Leucht<em>turm</em>) and chapter 2 (once); the
  // contents page (nav) is not part of the reading order and does not count
  await expect(page.locator('#findInfo')).toHaveText('4 Treffer');
  await expect(page.locator('#findList button .t')).toHaveText([/^Erstes Kapitel/, /^Erstes Kapitel/, /^Erstes Kapitel/, /^Zweites Kapitel/]);
  await expect(page.locator('#findList .snip b').nth(2)).toHaveText('Leuchtturm');
  await expect(page.locator('#findList .snip').nth(2)).toContainText('Der Leuchtturm leuchtete hell.');
  await page.locator('#findList button').nth(2).click();
  const hit = text(page).locator('mark.hit');
  await expect(hit).toHaveCount(2);   // split by <em>
  await expect(hit.first()).toHaveText('Leucht');
  await expect(hit.nth(1)).toHaveText('turm');
  await expect(hit.first()).toBeInViewport();
  await showBars(page);
  await page.click('#btnFind');
  await page.fill('#findInput', 'x');
  await page.press('#findInput', 'Enter');
  await expect(page.locator('#findInfo')).toContainText('mindestens 2 Zeichen');
  await page.fill('#findInput', 'Zebra');
  await page.press('#findInput', 'Enter');
  await expect(page.locator('#findInfo')).toHaveText('Kein Treffer.');
});

test('bookmarks: set, list, jump, delete with undo', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await page.click('#btnToc');
  await openChapter(page);
  await page.locator('#view').evaluate(v => { v.scrollTop = 1500; });
  await showBars(page);
  await page.click('#btnMark');
  await expect(page.locator('#btnMark')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.toast')).toContainText('Lesezeichen gesetzt');
  const marked = await page.evaluate(() => JSON.parse(localStorage.getItem('book-reader.bookmarks.v1')));
  const [m] = Object.values(marked)[0];
  expect(m.s).toBe(1);
  expect(m.text).toMatch(/^Absatz \d+:/);
  await page.locator('#view').evaluate(v => { v.scrollTop = 0; });
  await showBars(page);
  await page.click('#btnToc');
  await page.locator('#tocSeg button', { hasText: 'Lesezeichen' }).click();
  await expect(page.locator('#markList li')).toHaveCount(1);
  await expect(page.locator('#markList .snip')).toHaveText(m.text);
  await page.locator('#markList button[data-s]').click();
  await expect(page.locator('#btnMark')).toHaveAttribute('aria-pressed', 'true');
  // Showing or hiding the bars does not move the place: still at the bookmark
  const v = page.viewportSize();
  for (let i = 0; i < 2; i++) {
    // the jump scrolls: let its scroll event (which may hide the bars) run before reading the state
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const hidden = await page.locator('body.bars-hidden').count();
    await page.mouse.click(Math.round(v.width / 2), Math.round(v.height / 2));
    await expect(page.locator('body.bars-hidden')).toHaveCount(hidden ? 0 : 1);
    await page.evaluate(() => document.getElementById('view').dispatchEvent(new Event('scroll')));
    await expect(page.locator('#btnMark')).toHaveAttribute('aria-pressed', 'true');
  }
  await showBars(page);
  await page.click('#btnMark');
  await expect(page.locator('#btnMark')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('.toast button', { hasText: 'Rückgängig' }).click();
  await expect(page.locator('#btnMark')).toHaveAttribute('aria-pressed', 'true');
});

test('reading position survives a reload; back in the library a reload shows the library', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await page.click('#btnToc');
  await openChapter(page);
  await page.locator('#view').evaluate(v => { v.scrollTop = 2000; });
  const first = await page.evaluate(() => document.elementFromPoint(150, 300).textContent.slice(0, 12));
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/reading/);
  await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
  await expect.poll(() => page.evaluate(() => document.elementFromPoint(150, 300).textContent.slice(0, 12))).toBe(first);
  await showBars(page);
  await page.click('#btnLib');
  await expect(page.locator('#books .meta')).toContainText('% gelesen');
  await page.reload();
  await expect(page.locator('body')).not.toHaveClass(/reading/);
  await expect(page.locator('#books li')).toHaveCount(1);
});

test('back gesture leaves the book for the library', async ({ page }) => {
  await addFile(page, 'epub2.epub');
  await expect(page.locator('body')).toHaveClass(/reading/);
  await page.goBack();
  await expect(page.locator('body')).not.toHaveClass(/reading/);
  await expect(page).toHaveURL(/\/book-reader\/$/);
  await expect(page.locator('#books li')).toHaveCount(1);
});

test('turning pages: page number, keys, taps, swipes and chapter changes; nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await addFile(page, 'sample.epub');
  await openMenuAt(page, '#setPage summary');
  await page.locator('#setPage summary').click();
  await page.locator('#optMode button', { hasText: 'Blättern' }).click();
  await closeMenu(page);
  await page.click('#btnToc');
  await page.locator('#tocList button', { hasText: 'Erstes Kapitel' }).click();
  await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
  const no = page.locator('#pageNo');
  await expect(no).toHaveText(/^1 \/ \d+$/);
  const total = +(await no.textContent()).split('/')[1];
  expect(total).toBeGreaterThan(5);
  await expectNoHorizontalScroll(page);
  await page.keyboard.press('ArrowRight');
  await expect(no).toHaveText(`2 / ${total}`);
  // The text moved by exactly one page
  const left = await page.locator('#text').evaluate(el => el.scrollLeft);
  expect(left).toBeGreaterThan(300);
  // Tap at the right edge turns forward, at the left edge back, in the middle it shows/hides the bars
  await page.mouse.click(360, 400);
  await expect(no).toHaveText(`3 / ${total}`);
  await page.mouse.click(15, 400);
  await expect(no).toHaveText(`2 / ${total}`);
  // turning a page hid the bars (setting "hide the bars while reading")
  await expect(page.locator('body')).toHaveClass(/bars-hidden/);
  await page.mouse.click(187, 400);
  await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
  await page.mouse.click(187, 400);
  await expect(page.locator('body')).toHaveClass(/bars-hidden/);
  // Swipe to the left = forward
  await page.locator('#reader').dispatchEvent('pointerdown', { clientX: 300, clientY: 400, isPrimary: true });
  await page.locator('#reader').dispatchEvent('pointerup', { clientX: 150, clientY: 410, isPrimary: true });
  await expect(no).toHaveText(`3 / ${total}`);
  // From the first page back into the previous section (its last page), forward again into chapter 2
  await page.keyboard.press('Home');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  await expect(text(page).locator('h1')).toHaveText('Das Testbuch');
  await page.keyboard.press('ArrowRight');
  await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
  await expect(no).toHaveText(`1 / ${total}`);
  await showBars(page);
  await page.click('#barNext');
  await expect(text(page).locator('h2')).toHaveText('Zweites Kapitel');
  await expect(no).toHaveText('1 / 1');
  await expectNoHorizontalScroll(page);
});

test.describe('touch screen', () => {
  test.use({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  // Real touch input (not synthetic pointer events): the browser must not take the swipe for itself
  test('a swipe turns the page, left forward and right back', async ({ page, context }) => {
    await page.evaluate(() => localStorage.setItem('book-reader.settings.v1', JSON.stringify({ mode: 'pages' })));
    await page.reload();
    await addFile(page, 'sample.epub');
    await page.click('#btnToc');
    await page.locator('#tocList button', { hasText: 'Erstes Kapitel' }).click();
    await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
    const no = page.locator('#pageNo');
    await expect(no).toHaveText(/^1 \/ \d+$/);
    const total = +(await no.textContent()).split('/')[1];
    const cdp = await context.newCDPSession(page);
    const swipe = async (x0, x1, y = 400) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
      for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y + i }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(300, 100);
    await expect(no).toHaveText(`2 / ${total}`);
    await swipe(300, 100);
    await expect(no).toHaveText(`3 / ${total}`);
    await swipe(100, 300);
    await expect(no).toHaveText(`2 / ${total}`);
    // A small movement is no swipe (a tap in the middle only shows or hides the bars)
    await swipe(200, 210, 300);
    await expect(no).toHaveText(`2 / ${total}`);
  });
});

test('font size and font change the text and keep the place', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await page.click('#btnToc');
  await openChapter(page);
  await page.locator('#view').evaluate(v => { v.scrollTop = 2500; });
  const before = await page.evaluate(() => [...document.querySelectorAll('#text p')].find(p => p.getBoundingClientRect().bottom > 64).textContent.slice(0, 12));
  await showBars(page);
  await openMenuAt(page, '#setPage summary');
  await page.locator('#setPage summary').click();
  await page.locator('#optSize').fill('26');
  await expect(page.locator('#optSizeOut')).toHaveText('26 px');
  await page.locator('#optFont button', { hasText: 'Ohne Serifen' }).click();
  await page.locator('#optLh button', { hasText: 'Weit' }).click();
  await closeMenu(page);
  await expect(text(page).locator('p').nth(5)).toHaveCSS('font-size', '26px');
  expect(await text(page).evaluate(el => getComputedStyle(el).fontFamily)).toMatch(/sans-serif/);
  // The paragraph at the top of the screen is still the one read before
  const after = await page.evaluate(() => [...document.querySelectorAll('#text p')].find(p => p.getBoundingClientRect().bottom > 64).textContent.slice(0, 12));
  expect(after).toBe(before);
  await page.reload();
  await expect(text(page).locator('p').nth(5)).toHaveCSS('font-size', '26px');
});

test('save the EPUB, delete the book with undo; the file goes with it', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await openMenuAt(page, '#mSave');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#mSave')]);
  expect(dl.suggestedFilename()).toBe('Das Testbuch.epub');
  const saved = readFileSync(await dl.path());
  expect(saved.equals(readFileSync(FIX + 'sample.epub'))).toBe(true);
  await page.click('#btnLib');
  await page.getByRole('button', { name: 'Löschen: Das Testbuch' }).click();
  await expect(page.locator('#books li')).toHaveCount(0);
  await page.locator('.toast button', { hasText: 'Rückgängig' }).click();
  await expect(page.locator('#books li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Löschen: Das Testbuch' }).click();
  await expect(page.locator('#emptyLib')).toBeVisible();
  // Gone after the undo time (or at the next start)
  await page.reload();
  await expect.poll(() => page.evaluate(async () => (await Tools.keep.names()).length)).toBe(0);
});

test('a book shared to the app (or opened with it) is added and opened', async ({ page }) => {
  await mockLaunchQueue(page, [epub('epub2.epub')]);
  await page.goto('/book-reader/?opened=1');
  await expect(page.locator('#bookName')).toHaveText('Altes Format');
  await page.click('#btnLib');
  await expect(page.locator('#books li')).toHaveCount(1);
});

test('classics and books in the library work offline', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addFile(page, 'epub2.epub');
  await page.click('#btnLib');
  await context.setOffline(true);
  await page.reload();
  await page.locator('#btnAdd').click();
  await page.locator('#classicsMenu button', { hasText: 'Das Urteil' }).click();
  await expect(page.locator('#bookName')).toHaveText('Das Urteil');
  await page.click('#btnLib');
  await page.locator('#books button.open', { hasText: 'Altes Format' }).click();
  await expect(text(page).locator('h1')).toHaveText('Part One');
  await context.setOffline(false);
});

test('reader and library are accessible and fit a phone (light and dark)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await addFile(page, 'sample.epub');
  await expect(page.locator('#bookName')).toBeVisible();
  // the "added" toast fades out after a while; measured half transparent it would fail the contrast check
  await expect(page.locator('#toast')).not.toHaveClass(/show/);
  await expectNoHorizontalScroll(page);
  expect((await axe(page).analyze()).violations).toEqual([]);
  await page.click('#btnToc');
  expect((await axe(page).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await page.click('#btnLib');
  await page.emulateMedia({ colorScheme: 'dark' });
  expect((await axe(page).analyze()).violations).toEqual([]);
  await expectNoHorizontalScroll(page);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('library and reader speak English', async ({ page }) => {
    await page.goto('/book-reader/');
    await expect(page.locator('#appTitle')).toHaveText('Book Reader');
    await expect(page.locator('#classicsMain .meta').first()).toContainText('Add to the library');
    await addFile(page, 'epub2.epub');
    await page.click('#btnFind');
    await page.fill('#findInput', 'words');
    await page.press('#findInput', 'Enter');
    await expect(page.locator('#findInfo')).toHaveText('3 matches');
    // In the search field the first Escape empties it (browser), the second closes the dialog
    await page.keyboard.press('Escape');
    await expect(page.locator('#findInput')).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(page.locator('#findDlg')).not.toBeVisible();
    await showBars(page);
    await page.click('#btnLib');
    await expect(page.getByRole('button', { name: 'Delete: Altes Format' })).toBeVisible();
  });
});

/* ---------- Wikisource with a stand-in API ---------- */
const WS = 'https://de.wikisource.org/w/api.php';
const MAIN = `<div class="mw-content-ltr mw-parser-output"><div id="textdaten" class="ws-noexport"><span id="ws-author"><a href="/wiki/Erna_Ernst">Erna Ernst</a></span><span id="ws-title">Das Werk</span></div>
<p>Inhalt:</p><ul><li><a href="/wiki/Das_Werk/Erstes_Buch" title="Das Werk/Erstes Buch">Erstes Buch</a></li><li><a href="/wiki/Das_Werk/Zweites_Buch" title="Das Werk/Zweites Buch">Zweites Buch</a></li><li><a href="/wiki/Erna_Ernst">Autorin</a></li></ul></div>`;
const SUB = n => `<div class="mw-parser-output"><span class="PageNumber">[<a href="/wiki/Seite:X_${n}.jpg">${n}</a>]</span><p><br>
Text des Buches ${n}. Mit <i>Kursivem</i> und einem <a href="/wiki/Woanders">Link</a>.</p><figure typeof="mw:File"><img src="//upload.wikimedia.org/x.png"></figure></div>`;
const SHORT = `<div class="mw-parser-output"><div id="textdaten"><span id="ws-author">Karl Kurz</span><span id="ws-title">Kurzgeschichte</span></div>
<div style="display:table"><div style="text-align:center"><i>Karl Kurz:</i></div><div style="text-align:center">I.</div><p>Erster Teil.</p>
<div style="text-align:center">II.</div><p>Zweiter Teil.</p><div style="text-align:center"><b>Das Ende.</b></div><p>Schluss.</p></div></div>`;

async function mockWikisource(page, { fail } = {}) {
  const calls = [];
  await page.route(`${WS}**`, async route => {
    const req = route.request();
    const u = new URL(req.url());
    const p = Object.fromEntries(u.searchParams);
    calls.push({ ...p, cookie: req.headers().cookie || '' });
    if (fail === 'offline') return route.abort();
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (fail === 'busy' && calls.length === 1) return route.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*', 'retry-after': '1' }, body: '' });
    if (p.list === 'search') return json({ query: { search: [
      { title: 'Das Werk', snippet: '<span class="searchmatch">Werk</span> in zwei Büchern', wordcount: 5400 },
      { title: 'Das Werk/Zweites Buch', snippet: '', wordcount: 2000 },
      { title: 'MKL1888:Werk', snippet: 'Lexikon', wordcount: 50 },
      { title: 'Kurzgeschichte', snippet: 'Kurz', wordcount: 900 },
    ] } });
    if (p.action === 'parse') {
      const pages = { 'Das Werk': MAIN, 'Das Werk/Erstes Buch': SUB(1), 'Das Werk/Zweites Buch': SUB(2), Kurzgeschichte: SHORT };
      if (!pages[p.page]) return json({ error: { code: 'missingtitle' } });
      return json({ parse: { title: p.page, displaytitle: p.page, text: pages[p.page] } });
    }
    return route.fulfill({ status: 400, body: '' });
  });
  return calls;
}

test.describe('Wikisource', () => {
  // Requests to the (stand-in) API, and the browser's console notes about the failed ones in the error test
  test.use({ allowedProblems: /wikisource\.org|Failed to load resource/ });

  test('search (works only, subpages folded), load a work with subpages as chapters, then offline from the library', async ({ page, context }) => {
    const calls = await mockWikisource(page);
    await page.click('#btnAdd');
    await page.fill('#wsQuery', 'Werk');
    await page.click('#wsGo');
    await expect(page.locator('#wsResults .name')).toHaveText(['Das Werk', 'Kurzgeschichte']);
    await expect(page.locator('#wsResults .meta').first()).toHaveText('5.400 Wörter · Werk in zwei Büchern');
    expect(calls[0]).toMatchObject({ action: 'query', list: 'search', srsearch: 'Werk', origin: '*', srnamespace: '0', cookie: '' });
    await page.locator('#wsResults button', { hasText: 'Das Werk' }).click();
    await expect(page.locator('body')).toHaveClass(/reading/);
    await expect(page.locator('#bookName')).toHaveText('Das Werk');
    expect(calls.filter(c => c.action === 'parse').map(c => c.page)).toEqual(['Das Werk', 'Das Werk/Erstes Buch', 'Das Werk/Zweites Buch']);
    await page.click('#btnToc');
    await expect(page.locator('#tocList .t')).toHaveText(['Erstes Buch', 'Zweites Buch']);
    await page.keyboard.press('Escape');
    await expect(text(page)).toContainText('Text des Buches 1. Mit Kursivem und einem Link.');
    // Page numbers of the scans, pictures and wiki links are not part of the book
    await expect(text(page)).not.toContainText('[1]');
    await expect(text(page).locator('img,a')).toHaveCount(0);
    await expect(text(page).locator('i')).toHaveText('Kursivem');
    await page.click('#btnLib');
    await expect(page.locator('#books .meta')).toContainText('Erna Ernst');
    // The book is a real EPUB: it can be saved and read again
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Speichern: Das Werk' }).click()]);
    const bytes = readFileSync(await dl.path());
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004');
    expect(bytes.subarray(30, 38).toString('latin1')).toBe('mimetype');
    expect(bytes.subarray(38, 58).toString('latin1')).toBe('application/epub+zip');
    await context.setOffline(true);
    await page.locator('#books button.open').click();
    await expect(text(page)).toContainText('Text des Buches 1.');
    await context.setOffline(false);
  });

  test('a single page is split at its chapter headings', async ({ page }) => {
    await mockWikisource(page);
    await page.click('#btnAdd');
    await page.fill('#wsQuery', 'Kurz');
    await page.press('#wsQuery', 'Enter');
    await page.locator('#wsResults button', { hasText: 'Kurzgeschichte' }).click();
    await expect(page.locator('#bookName')).toHaveText('Kurzgeschichte');
    await page.click('#btnToc');
    await expect(page.locator('#tocList .t')).toHaveText(['I.', 'II.', 'Das Ende']);
    await page.keyboard.press('Escape');
    await expect(text(page)).toContainText('Karl Kurz:');
    await expect(text(page)).toContainText('Erster Teil.');
    await expect(text(page)).not.toContainText('Zweiter Teil.');
  });

  test('errors: offline and too many requests (tried again after Retry-After)', async ({ page }) => {
    await mockWikisource(page, { fail: 'offline' });
    await page.click('#btnAdd');
    await page.fill('#wsQuery', 'Werk');
    await page.click('#wsGo');
    await expect(page.locator('#wsInfo')).toHaveText('Wikisource ist nicht erreichbar. Bist du online?');
    await page.unrouteAll();
    const calls = await mockWikisource(page, { fail: 'busy' });
    await page.click('#wsGo');
    await expect(page.locator('#wsResults li')).toHaveCount(2);
    expect(calls).toHaveLength(2);
    await page.fill('#wsQuery', 'W');
    await page.click('#wsGo');
    await expect(page.locator('#wsInfo')).toContainText('mindestens 2 Zeichen');
  });
});

test.describe('EPUB from an address', () => {
  test.use({ allowedProblems: /books\.example\.org|Failed to load resource/ });
  test('loads a file from a server that allows it; explains when it does not', async ({ page }) => {
    await page.route('https://books.example.org/**', route => {
      if (route.request().url().endsWith('/ok.epub')) return route.fulfill({ status: 200, contentType: 'application/epub+zip', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(FIX + 'epub2.epub') });
      return route.abort();   // what the page sees when the server does not allow it (CORS) or cannot be reached
    });
    await page.click('#btnAdd');
    await page.fill('#urlIn', 'http://books.example.org/ok.epub');
    await page.click('#urlGo');
    await expect(page.locator('#urlError')).toContainText('https://');
    await page.fill('#urlIn', 'https://books.example.org/blocked.epub');
    await page.click('#urlGo');
    await expect(page.locator('#urlError')).toContainText('erlaubt das direkte Laden nicht');
    await page.fill('#urlIn', 'https://books.example.org/ok.epub');
    await page.click('#urlGo');
    await expect(page.locator('#bookName')).toHaveText('Altes Format');
  });
});

// A quick tap counts as a tap although the page was busy in between (slow phone, a large book being laid out): the
// app takes the times of the events, not the time it handled them (the bookmark test was flaky on busy runners)
test('a quick tap toggles the bars even when the page is busy between touching and letting go', async ({ page }) => {
  await addFile(page, 'sample.epub');
  await expect(page.locator('#bookName')).toHaveText('Das Testbuch');
  await showBars(page);
  await page.locator('#reader').evaluate(el => el.addEventListener('pointerdown', () => {
    const end = performance.now() + 800;
    while (performance.now() < end) { /* busy */ }
  }, { once: true }));
  // Touch and let go right away: the browser stamps both at once, the page handles pointerup 800 ms later
  const h = await text(page).locator('h1').boundingBox();
  await page.mouse.move(Math.round(h.x + h.width / 2), Math.round(h.y + h.height / 2));
  await Promise.all([page.mouse.down(), page.mouse.up()]);
  await expect(page.locator('body.bars-hidden')).toHaveCount(1);
});

test.describe('reading aloud', () => {
  test.beforeEach(async ({ page }) => { await mockSpeech(page); await page.goto('/book-reader/'); await addFile(page, 'sample.epub'); await expect(page.locator('body')).toHaveClass(/reading/); });
  const end = page => page.evaluate(() => window.__endLine());
  const marked = page => page.evaluate(() => { const h = CSS.highlights.get('reading'); return h ? [...h].map(r => r.toString()).join('') : null; });
  const btn = page => page.locator('#btnRead');

  test('sentence by sentence into the next chapter, without footnote numbers, highlighted', async ({ page }) => {
    await expect(btn(page)).toHaveAccessibleName('Vorlesen');
    await btn(page).click();
    await expect(btn(page)).toHaveAccessibleName('Vorlesen beenden');
    await expect(page.locator('#icoReadStop')).toBeVisible();
    await expect(page.locator('#icoRead')).toBeHidden();
    await expect.poll(() => spoken(page)).toEqual(['Das Testbuch']);
    expect(await marked(page)).toBe('Das Testbuch');
    await end(page);
    await expect.poll(() => spoken(page)).toHaveLength(2);
    await end(page);   // last sentence of the title page → chapter 1
    await expect.poll(() => spoken(page)).toHaveLength(3);
    await expect(text(page).locator('h2')).toHaveText('Erstes Kapitel');
    await end(page);
    await expect.poll(() => spoken(page)).toHaveLength(4);
    expect(await spoken(page)).toEqual(['Das Testbuch', 'von Erika Muster', 'Erstes Kapitel', 'Es war einmal ein Leuchtturm am Meer.']);
    expect(await marked(page)).toBe('Es war einmal ein Leuchtturm am Meer.');
    expect(await page.evaluate(() => window.__spoken.every(s => s.lang === 'de-DE'))).toBe(true);
    await showBars(page);
    await btn(page).click();
    await expect(btn(page)).toHaveAccessibleName('Vorlesen');
    expect(await marked(page)).toBe(null);
    expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(0);
  });

  for (const mode of ['scroll', 'pages']) {
    test(`starts at the place on the screen; the page follows, but does not pull back (${mode})`, async ({ page }) => {
      if (mode === 'pages') { await openMenuAt(page, '#setPage summary'); await page.locator('#setPage summary').click(); await page.locator('#optMode [data-v="pages"]').click(); await closeMenu(page); }
      await page.click('#btnToc');
      await openChapter(page);
      const onScreen = () => page.evaluate(() => { const r = [...CSS.highlights.get('reading')][0].getClientRects()[0]; return r.top >= 0 && r.top < innerHeight && r.left >= 0 && r.left < innerWidth; });
      if (mode === 'scroll') await page.locator('#view').evaluate(v => { v.scrollTop = 2500; });
      else for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
      await showBars(page);
      await btn(page).click();
      await expect.poll(() => spoken(page)).toHaveLength(1);
      const first = +/^Absatz (\d+):/.exec((await spoken(page))[0])[1];
      expect(first).toBeGreaterThan(3);
      expect(await onScreen()).toBe(true);
      for (let i = 2; i < 24; i++) { await end(page); await expect.poll(() => spoken(page)).toHaveLength(i); await expect.poll(onScreen).toBe(true); }
      // back to the start of the chapter: the view stays there
      if (mode === 'scroll') await page.locator('#view').evaluate(v => { v.scrollTo({ top: 0, behavior: 'instant' }); });
      else for (let i = 0; i < 12; i++) await page.locator('#text').evaluate(e => { e.scrollLeft = 0; });
      await expect.poll(onScreen).toBe(false);
      await end(page);
      await expect.poll(() => spoken(page)).toHaveLength(24);
      expect(await onScreen()).toBe(false);
    });
  }

  test('another chapter or the library end it', async ({ page }) => {
    await btn(page).click();
    await expect.poll(() => spoken(page)).toHaveLength(1);
    await page.click('#barNext');
    await expect(btn(page)).toHaveAccessibleName('Vorlesen');
    await btn(page).click();
    await expect.poll(() => spoken(page)).toHaveLength(2);
    await showBars(page);
    await page.click('#btnLib');
    expect(await marked(page)).toBe(null);
    await expect(page.locator('#shelf')).toBeVisible();
  });

  test('verse lines stay apart, unread numbers do not shift the highlight', async ({ page }) => {
    const got = await page.evaluate(() => {
      const el = document.createElement('div');
      el.innerHTML = '<p><sup>1</sup>Am Anfang  schuf<br>Gott <em>Himmel</em> und Erde, und es war alles sehr gut geraten. <sup>2</sup>Und die Erde war wüst.</p><ul><li>Eins<ul><li>Zwei</li></ul></li></ul><table><tbody><tr><td>A</td><td>B</td></tr></tbody></table>';
      document.body.append(el);
      return ReadAloud.items(el, 'p,li,table').map(x => [x.text, x.range().toString()]);
    });
    expect(got).toEqual([
      ['Am Anfang schuf Gott Himmel und Erde, und es war alles sehr gut geraten.', 'Am Anfang  schufGott Himmel und Erde, und es war alles sehr gut geraten.'],
      ['Und die Erde war wüst.', 'Und die Erde war wüst.'], ['Eins', 'Eins'], ['Zwei', 'Zwei'], ['A', 'A'], ['B', 'B'],
    ]);
  });

  test('works offline; a long chapter with an AI voice is computed only a little ahead', async ({ page, context }) => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('body')).toHaveClass(/reading/);
    await btn(page).click();
    await expect.poll(() => spoken(page)).toHaveLength(1);
    expect(await page.evaluate(async () => (await fetch('tts-worker.js')).ok)).toBe(true);
    await context.setOffline(false);
    // 30 sentences of 10 s each; the reader keeps at most 40 s ahead, so 5 are computed (0, 10 … 40 s), not 30
    const asked = await page.evaluate(async () => {
      let n = 0;
      const client = { supports: () => true, kindFor: () => 'onnx', ask: async (kind, m) => { if (m.type === 'speak') n++; return { samples: new Float32Array(80000), sampleRate: 8000 }; } };
      const r = Speech.reader({ client });
      r.speak(Array.from({ length: 30 }, (_, i) => ({ text: 'Satz ' + i, pause: 0 })), { engine: 'piper', voice: 'x', lang: 'de' });
      await new Promise(res => setTimeout(res, 1200));
      r.stop();
      return n;
    });
    expect(asked).toBeGreaterThanOrEqual(4);
    expect(asked).toBeLessThanOrEqual(6);
  });
});
