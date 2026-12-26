/* Bücher lesen – page script: library, reader (scroll or pages), contents, bookmarks, search, Wikisource, WebMCP.
   EPUB parsing and the safe chapter DOM are in epub.js, Wikisource in wikisource.js (see README.md). */
(function () {
'use strict';
Tools.i18n({
  de: {
    levels: 'Ebenen', levelsAll: 'Alle', subShow: 'Unterpunkte zeigen: {t}', subHide: 'Unterpunkte verbergen: {t}',
    lib: 'Bibliothek', chapterN: 'Kapitel {n}', partN: 'Teil {n}', posLabel: '{p} %', pageOf: '{a} / {b}',
    progress: '{p} % gelesen', unread: 'ungelesen', finished: 'gelesen', byUnknown: 'Unbekannt',
    saveBook: 'Speichern: {t}', deleteBook: 'Löschen: {t}', deleted: '„{t}“ gelöscht', added: '„{t}“ hinzugefügt', already: '„{t}“ ist schon in der Bibliothek',
    inLib: 'In der Bibliothek – öffnen', addClassic: 'Zur Bibliothek hinzufügen',
    reading: 'Öffne Buch …', importing: 'Lese {name} …', notEpub: 'Das ist keine EPUB-Datei.', corrupt: 'Die Datei ist beschädigt.',
    drm: 'Das Buch ist kopiergeschützt (DRM) und lässt sich hier nicht öffnen.', tooBig: 'Die Datei ist zu groß.',
    oldBrowser: 'Dieser Browser kann EPUB-Dateien nicht entpacken. Bitte aktualisieren.', storeFail: 'Kein Platz im Speicher des Browsers – das Buch bleibt nur bis zum Neuladen.',
    missing: 'Die Datei des Buches fehlt im Speicher (vom Browser gelöscht?). Bitte neu öffnen.', failed: 'Das Buch ließ sich nicht öffnen.',
    wsSearching: 'Suche auf Wikisource …', wsNone: 'Nichts gefunden. Anderer Titel oder Autor?', wsCount: '{n} Treffer – Tippen lädt das Werk.',
    wsWords: '{n} Wörter', wsPart: 'Werk mit Unterseiten', wsLoading: 'Lade „{t}“ …', wsLoadingCh: 'Lade „{t}“ – Kapitel {a} von {b} …',
    wsOffline: 'Wikisource ist nicht erreichbar. Bist du online?', wsHttp: 'Wikisource hat mit einem Fehler geantwortet. Später noch einmal versuchen.',
    wsBusy: 'Wikisource meldet zu viele Anfragen. Bitte in einer Minute noch einmal versuchen.', wsNotFound: 'Diese Seite gibt es auf Wikisource nicht.', wsEmpty: 'Auf dieser Seite steht kein lesbarer Text (z. B. eine Übersichtsseite).',
    wsShort: 'Bitte mindestens 2 Zeichen eingeben.', wsDownload: 'Herunterladen: {t}',
    urlBad: 'Bitte eine Adresse mit https:// eingeben.', urlCors: 'Der Server erlaubt das direkte Laden nicht (oder ist nicht erreichbar). Die Datei im Browser herunterladen und dann öffnen.',
    urlHttp: 'Der Server antwortet mit Fehler {s}.', urlLoading: 'Lade …',
    findShort: 'Bitte mindestens 2 Zeichen eingeben.', findBusy: 'Durchsuche Kapitel {a} von {b} …', findNone: 'Kein Treffer.',
    findCount: '{n} Treffer', findMany: 'Mehr als {n} Treffer – nur die ersten werden gezeigt.',
    noMarks: 'Noch keine Lesezeichen. Das Lesezeichen-Symbol oben merkt sich die aktuelle Stelle.', markAdded: 'Lesezeichen gesetzt', markRemoved: 'Lesezeichen entfernt',
    removeMark: 'Lesezeichen löschen', fsFail: 'Vollbild ist hier nicht möglich.',
    iTitle: 'Titel', iAuthor: 'Autor', iLang: 'Sprache', iSource: 'Quelle', iChapters: 'Abschnitte', iSize: 'Größe', iAdded: 'Hinzugefügt', iDesc: 'Beschreibung',
    readAloud: 'Vorlesen', readStop: 'Vorlesen beenden',
    'group.tales': 'Märchen', 'group.german': 'Schullektüren auf Deutsch', 'group.english': 'Schullektüren auf Englisch', 'group.faith': 'Bibel und Kirchenlieder',
    'mcp.open': 'Buch geöffnet', 'mcp.goto': 'Kapitel aufgeschlagen', 'mcp.search': 'im Buch gesucht', 'mcp.mark': 'Lesezeichen gesetzt',
  },
  en: {
    title: 'Book Reader', lib: 'Library', add: 'Add books', toc: 'Contents and bookmarks', find: 'Search the book', findKey: 'Search the book (Ctrl + F)',
    mark: 'Bookmark', fs: 'Full screen', view: 'Books', emptyText: 'No books yet. Open an EPUB file or get a public-domain classic.',
    openEpub: 'Open EPUB', findFree: 'Find public-domain books', classicsH: 'Classics to start with',
    classicsHint: 'Fairy tales, school reading in German and English, the Bible and hymns – public domain, already inside the app, offline too.', continue: 'Continue reading', myBooks: 'My books',
    filter: 'Search the library', filterPh: 'Title or author …', noMatch: 'No book matches the search.', prevCh: 'Previous chapter', nextCh: 'Next chapter',
    theEnd: 'End of the book', pos: 'Position in the book', tocH: 'Contents', levels: 'Levels', levelsAll: 'All', subShow: 'Show sub-entries: {t}', subHide: 'Hide sub-entries: {t}', close: 'Close', tocView: 'View', chapters: 'Chapters', marks: 'Bookmarks',
    findTerm: 'Search term', findPh: 'Search …', search: 'Search', dropHint: 'or drag here – several at once too',
    wsH: 'Public-domain books (Wikisource)', wsHint: 'Searches Wikisource, the free text library of the Wikipedia family. The book is put into your library as an EPUB.',
    wsLang: 'Language of the books', wsQueryL: 'Title or author', wsQueryPh: 'Title or author, e.g. Dickens', urlH: 'EPUB from the web', urlL: 'Address of an EPUB file',
    urlHint: 'Many sites do not allow loading directly. Then download the file in the browser and open it above.', load: 'Load',
    saveEpub: 'Save EPUB', shareEpub: 'Share EPUB …', info: 'About this book', settings: 'Settings', lookH: 'Look while reading', size: 'Font size', font: 'Font',
    serif: 'Serif', sans: 'Sans serif', lh: 'Line spacing', lhS: 'Tight', lhM: 'Normal', lhL: 'Wide', mode: 'Move on by', scroll: 'Scrolling', pages: 'Turning pages',
    justify: 'Justified text', autoHide: 'Hide the bars while reading', infoH: 'About this book',
    chapterN: 'Chapter {n}', partN: 'Part {n}', posLabel: '{p} %', pageOf: '{a} / {b}',
    progress: '{p} % read', unread: 'unread', finished: 'finished', byUnknown: 'Unknown',
    saveBook: 'Save: {t}', deleteBook: 'Delete: {t}', deleted: '“{t}” deleted', added: '“{t}” added', already: '“{t}” is already in the library',
    inLib: 'In the library – open', addClassic: 'Add to the library',
    reading: 'Opening book …', importing: 'Reading {name} …', notEpub: 'This is not an EPUB file.', corrupt: 'The file is damaged.',
    drm: 'The book is copy-protected (DRM) and cannot be opened here.', tooBig: 'The file is too big.',
    oldBrowser: 'This browser cannot unpack EPUB files. Please update it.', storeFail: 'No room in the browser storage – the book stays only until reloading.',
    missing: 'The book file is missing from storage (deleted by the browser?). Please open it again.', failed: 'The book could not be opened.',
    wsSearching: 'Searching Wikisource …', wsNone: 'Nothing found. Another title or author?', wsCount: '{n} results – a tap loads the work.',
    wsWords: '{n} words', wsPart: 'Work with subpages', wsLoading: 'Loading “{t}” …', wsLoadingCh: 'Loading “{t}” – chapter {a} of {b} …',
    wsOffline: 'Wikisource cannot be reached. Are you online?', wsHttp: 'Wikisource answered with an error. Try again later.',
    wsBusy: 'Wikisource reports too many requests. Please try again in a minute.', wsNotFound: 'This page does not exist on Wikisource.', wsEmpty: 'This page has no readable text (e.g. an overview page).',
    wsShort: 'Please enter at least 2 characters.', wsDownload: 'Download: {t}',
    urlBad: 'Please enter an address starting with https://.', urlCors: 'The server does not allow loading directly (or cannot be reached). Download the file in the browser and then open it.',
    urlHttp: 'The server answers with error {s}.', urlLoading: 'Loading …',
    findShort: 'Please enter at least 2 characters.', findBusy: 'Searching chapter {a} of {b} …', findNone: 'No match.',
    findCount: '{n} matches', findMany: 'More than {n} matches – only the first are shown.',
    noMarks: 'No bookmarks yet. The bookmark icon at the top remembers the current place.', markAdded: 'Bookmark set', markRemoved: 'Bookmark removed',
    removeMark: 'Delete bookmark', fsFail: 'Full screen is not possible here.',
    iTitle: 'Title', iAuthor: 'Author', iLang: 'Language', iSource: 'Source', iChapters: 'Sections', iSize: 'Size', iAdded: 'Added', iDesc: 'Description',
    readAloud: 'Read aloud', readStop: 'Stop reading aloud',
    'group.tales': 'Fairy tales', 'group.german': 'School reading in German', 'group.english': 'School reading in English', 'group.faith': 'Bible and hymns',
    'mcp.open': 'book opened', 'mcp.goto': 'chapter opened', 'mcp.search': 'searched the book', 'mcp.mark': 'bookmark set',
  },
});
const t = Tools.t, $ = Tools.$, body = document.body;
// Two icons in a button, the second one while something is on (SVG elements know "hidden" only as an attribute)
const swapIcon = (off, onIcon, on) => { $(off).toggleAttribute('hidden', on); $(onIcon).toggleAttribute('hidden', !on); };
const view = $('view'), textEl = $('text'), readerEl = $('reader');

/* ---------- Stored state (localStorage, prefix book-reader.) ----------
   library: [{ id, title, author, lang, ident, source, size, added, opened }]
   progress: { id: { s: section, b: block, n: blocks in section, p: percent of the book, ts } }
   bookmarks: { id: [{ s, b, text, p, ts }] }
   The EPUB files are kept with Tools.keep ("book-<id>.epub", cover thumbnail "cover-<id>.jpg"). */
const LIB = 'book-reader.library.v1', POS = 'book-reader.progress.v1', MARKS = 'book-reader.bookmarks.v1', SET = 'book-reader.settings.v1';
let library = Tools.load(LIB, []); if (!Array.isArray(library)) library = [];
let positions = Tools.load(POS, {}); if (!positions || typeof positions !== 'object') positions = {};
let marks = Tools.load(MARKS, {}); if (!marks || typeof marks !== 'object') marks = {};
const settings = Object.assign({ size: 19, font: 'serif', lh: 1.6, mode: 'scroll', justify: true, autoHide: true, wsLang: Tools.lang() === 'en' ? 'en' : 'de', reading: null }, Tools.load(SET, {}));
const saveLib = () => Tools.save(LIB, library);
const savePositions = () => Tools.save(POS, positions);
const saveMarks = () => Tools.save(MARKS, marks);
const saveSettings = () => Tools.save(SET, settings);
const fileKey = id => `book-${id}.epub`, coverKey = id => `cover-${id}.jpg`;
const memFiles = new Map();   // books that could not be kept (no Cache Storage / storage full)

// Classics that come with the app (how they were made: README.md), listed by group
const GROUPS = ['tales', 'german', 'english', 'faith'];
const CLASSICS = [
  { file: 'classics/grimm-maerchen.epub', title: 'Grimms Märchen', author: 'Brüder Grimm', ident: 'urn:book-reader:grimm-maerchen', group: 'tales' },
  { file: 'classics/hauff-maerchen.epub', title: 'Hauffs Märchen', author: 'Wilhelm Hauff', ident: 'urn:book-reader:hauff-maerchen', group: 'tales' },
  { file: 'classics/bechstein-maerchen.epub', title: 'Ludwig Bechsteins Märchenbuch', author: 'Ludwig Bechstein', ident: 'urn:book-reader:bechstein-maerchen', group: 'tales' },
  { file: 'classics/runenberg.epub', title: 'Der Runenberg', author: 'Ludwig Tieck', ident: 'urn:book-reader:runenberg', group: 'german' },
  { file: 'classics/des-lebens-ueberfluss.epub', title: 'Des Lebens Überfluß', author: 'Ludwig Tieck', ident: 'urn:book-reader:des-lebens-ueberfluss', group: 'german' },
  { file: 'classics/bergwerke-zu-falun.epub', title: 'Die Bergwerke zu Falun', author: 'E. T. A. Hoffmann', ident: 'urn:book-reader:bergwerke-zu-falun', group: 'german' },
  { file: 'classics/nathan-der-weise.epub', title: 'Nathan der Weise', author: 'Gotthold Ephraim Lessing', ident: 'urn:book-reader:nathan-der-weise', group: 'german' },
  { file: 'classics/wilhelm-tell.epub', title: 'Wilhelm Tell', author: 'Friedrich Schiller', ident: 'urn:book-reader:wilhelm-tell', group: 'german' },
  { file: 'classics/zerbrochne-krug.epub', title: 'Der zerbrochne Krug', author: 'Heinrich von Kleist', ident: 'urn:book-reader:zerbrochne-krug', group: 'german' },
  { file: 'classics/woyzeck.epub', title: 'Woyzeck', author: 'Georg Büchner', ident: 'urn:book-reader:woyzeck', group: 'german' },
  { file: 'classics/kleider-machen-leute.epub', title: 'Kleider machen Leute', author: 'Gottfried Keller', ident: 'urn:book-reader:kleider-machen-leute', group: 'german' },
  { file: 'classics/schimmelreiter.epub', title: 'Der Schimmelreiter', author: 'Theodor Storm', ident: 'urn:book-reader:schimmelreiter', group: 'german' },
  { file: 'classics/immensee.epub', title: 'Immensee', author: 'Theodor Storm', ident: 'urn:wikisource:de:Immensee', group: 'german' },
  { file: 'classics/tonio-kroeger.epub', title: 'Tonio Kröger', author: 'Thomas Mann', ident: 'urn:book-reader:tonio-kroeger', group: 'german' },
  { file: 'classics/die-verwandlung.epub', title: 'Die Verwandlung', author: 'Franz Kafka', ident: 'urn:wikisource:de:Die Verwandlung (Franz Kafka)', group: 'german' },
  { file: 'classics/das-urteil.epub', title: 'Das Urteil', author: 'Franz Kafka', ident: 'urn:wikisource:de:Das Urteil', group: 'german' },
  { file: 'classics/robinson-crusoe.epub', title: 'Robinson Crusoe', author: 'Daniel Defoe', ident: 'urn:book-reader:robinson-crusoe', group: 'german' },
  { file: 'classics/macbeth.epub', title: 'Macbeth', author: 'William Shakespeare', ident: 'urn:book-reader:macbeth', group: 'english' },
  { file: 'classics/romeo-and-juliet.epub', title: 'Romeo and Juliet', author: 'William Shakespeare', ident: 'urn:book-reader:romeo-and-juliet', group: 'english' },
  { file: 'classics/christmas-carol.epub', title: 'A Christmas Carol', author: 'Charles Dickens', ident: 'urn:book-reader:christmas-carol', group: 'english' },
  { file: 'classics/treasure-island.epub', title: 'Treasure Island', author: 'Robert Louis Stevenson', ident: 'urn:book-reader:treasure-island', group: 'english' },
  { file: 'classics/jekyll-and-hyde.epub', title: 'The Strange Case of Dr Jekyll and Mr Hyde', author: 'Robert Louis Stevenson', ident: 'urn:book-reader:jekyll-and-hyde', group: 'english' },
  { file: 'classics/great-gatsby.epub', title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', ident: 'urn:book-reader:great-gatsby', group: 'english' },
  { file: 'classics/lutherbibel-1912.epub', title: 'Lutherbibel 1912', author: 'Martin Luther', ident: 'urn:book-reader:lutherbibel-1912', group: 'faith' },
  { file: 'classics/luther-lieder.epub', title: 'Geistliche Lieder', author: 'Martin Luther', ident: 'urn:book-reader:luther-lieder', group: 'faith' },
];

const errText = e => {
  const c = e && e.code;
  if (['notEpub', 'corrupt', 'drm', 'tooBig', 'oldBrowser'].includes(c)) return t(c);
  return t('failed');
};
const hue = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) % 360; return h; };
const safeName = s => (String(s || 'book').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'book') + '.epub';

/* ================= Library ================= */
const coverUrls = new Map();
async function coverUrl(id) {
  if (coverUrls.has(id)) return coverUrls.get(id);
  const f = await Tools.keep.get(coverKey(id));
  const url = f ? URL.createObjectURL(f) : null;
  coverUrls.set(id, url);
  return url;
}
function coverEl(entry) {
  const c = document.createElement('span');
  c.className = 'cover gen';
  c.style.setProperty('--h', String(hue(entry.title + entry.author)));
  c.textContent = entry.title;
  c.setAttribute('aria-hidden', 'true');
  coverUrl(entry.id).then(url => {
    if (!url) return;
    const img = document.createElement('img');
    img.src = url; img.alt = '';
    img.onload = () => { c.className = 'cover'; c.textContent = ''; c.appendChild(img); };
  });
  return c;
}
const pctOf = id => { const p = positions[id]; return p && typeof p.p === 'number' ? Math.max(0, Math.min(100, Math.round(p.p))) : 0; };
function progressText(id) {
  const p = pctOf(id);
  return p >= 99 ? t('finished') : p > 0 ? t('progress', { p: Tools.fmt(p, 0) }) : t('unread');
}
function sortedLibrary() {
  return library.slice().sort((a, b) => (b.opened || b.added || 0) - (a.opened || a.added || 0));
}
function renderLib() {
  const has = library.length > 0;
  $('emptyLib').hidden = has;
  $('startCard').hidden = has;
  $('libWrap').hidden = !has;
  renderClassics();
  if (!has) { $('books').replaceChildren(); return; }
  const list = sortedLibrary();
  const last = list.find(e => e.opened && pctOf(e.id) < 99);
  $('btnContinue').hidden = !last;
  if (last) {
    $('btnContinue').dataset.id = last.id;
    $('continueTitle').textContent = last.title;
    $('continueMeta').textContent = [last.author, progressText(last.id)].filter(Boolean).join(' · ');
  }
  const filter = $('libFilter');
  const box = $('libSearch');
  box.hidden = library.length < 5;
  const hit = Tools.search.query(box.hidden ? '' : filter.value);
  const shown = list.filter(e => hit(e.title + ' ' + e.author));
  const ul = $('books');
  ul.replaceChildren(...shown.map(e => {
    const li = document.createElement('li');
    if (cur && cur.id === e.id) li.className = 'current';
    const open = document.createElement('button');
    open.type = 'button'; open.className = 'open'; open.dataset.id = e.id;
    const info = document.createElement('span'); info.className = 'info';
    const name = document.createElement('span'); name.className = 'name'; name.textContent = e.title;
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = [e.author || t('byUnknown'), progressText(e.id)].join(' · ');
    const bar = document.createElement('span'); bar.className = 'bar'; bar.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span'); fill.style.width = pctOf(e.id) + '%'; bar.appendChild(fill);
    info.append(name, meta, bar);
    open.append(coverEl(e), info);
    const dl = document.createElement('button');
    dl.type = 'button'; dl.className = 'btn icon'; dl.dataset.save = e.id;
    dl.setAttribute('aria-label', t('saveBook', { t: e.title })); dl.title = dl.getAttribute('aria-label');
    dl.innerHTML = Tools.icon('download');
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn icon'; del.dataset.del = e.id;
    del.setAttribute('aria-label', t('deleteBook', { t: e.title })); del.title = del.getAttribute('aria-label');
    del.innerHTML = Tools.icon('trash');
    li.append(open, dl, del);
    return li;
  }));
  $('noMatch').hidden = shown.length > 0;
}
$('libFilter').addEventListener('input', renderLib);
$('books').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.id) openBook(b.dataset.id);
  else if (b.dataset.save) saveBook(b.dataset.save);
  else if (b.dataset.del) deleteBook(b.dataset.del);
});
$('btnContinue').addEventListener('click', () => openBook($('btnContinue').dataset.id));

function renderClassics() {
  for (const [id, tag] of [['classicsMain', 'h3'], ['classicsMenu', 'h4']]) {
    $(id).replaceChildren(...GROUPS.flatMap(g => {
      const h = document.createElement(tag); h.id = `${id}-${g}`; h.textContent = t('group.' + g);
      const ul = document.createElement('ul'); ul.className = 'list-rows wrap'; ul.setAttribute('aria-labelledby', h.id);
      ul.append(...CLASSICS.map((c, i) => c.group === g ? classicRow(c, i) : null).filter(Boolean));
      return [h, ul];
    }));
  }
}
function classicRow(c, i) {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'open'; b.dataset.classic = String(i);
  const inLib = library.find(e => e.ident === c.ident);
  const name = document.createElement('span'); name.className = 'name'; name.textContent = c.title;
  const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = c.author + ' · ' + (inLib ? t('inLib') : t('addClassic'));
  b.append(name, meta);
  const ic = document.createElement('span'); ic.innerHTML = Tools.icon(inLib ? 'book' : 'plus'); ic.setAttribute('aria-hidden', 'true');
  li.append(b, ic);
  return li;
}
async function addClassic(i) {
  const c = CLASSICS[i];
  const have = library.find(e => e.ident === c.ident);
  if (have) { await closeMenu(); openBook(have.id); return; }
  try {
    const res = await fetch(c.file);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    const id = await addFile(new File([blob], c.file.split('/').pop(), { type: 'application/epub+zip' }), { source: 'classic' });
    if (id) { await closeMenu(); openBook(id); }
  } catch (e) { Tools.diag.log('classic failed', e && e.message); showLibError(t('failed')); }
}
for (const id of ['classicsMain', 'classicsMenu']) $(id).addEventListener('click', e => {
  const b = e.target.closest('button[data-classic]');
  if (b) addClassic(+b.dataset.classic);
});

function showLibError(msg) { $('libError').hidden = !msg; $('libErrorText').textContent = msg || ''; }
function busy(msg, value) {
  $('busy').hidden = !msg; $('busyText').textContent = msg || '';
  const pr = $('busyProg');
  if (value == null) pr.removeAttribute('value'); else pr.value = value;
}

// Thumbnail of the cover for the library (JPEG, 120 × 180 at most)
async function makeCover(book, id) {
  if (!book.cover || !('createImageBitmap' in window)) return;
  try {
    const bytes = await book.zip.bytes(book.cover);
    if (!bytes || bytes.length > 20 * 1024 * 1024) return;
    const bmp = await createImageBitmap(new Blob([bytes], { type: mimeOf(book.cover) }));
    const s = Math.min(1, 180 / bmp.height, 120 / bmp.width);
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * s)); cv.height = Math.max(1, Math.round(bmp.height * s));
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close && bmp.close();
    const blob = await Tools.canvasBlob(cv, 'image/jpeg', 0.8);
    if (blob) await Tools.keep.put(coverKey(id), new File([blob], 'cover.jpg', { type: blob.type }));
  } catch (e) { Tools.diag.log('cover failed', e && e.message); }
}

// Adds an EPUB to the library → id (or null). An EPUB already there (same identifier and title) is not added twice.
async function addFile(file, { source = 'file' } = {}) {
  showLibError('');
  busy(t('importing', { name: file.name || 'EPUB' }));
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const book = await Epub.open(bytes);
    const title = book.meta.title || (file.name || '').replace(/\.epub$/i, '') || 'EPUB';
    const ident = book.meta.identifier || '';
    const have = library.find(e => e.title === title && (e.ident || '') === ident);
    if (have) { Tools.toast(t('already', { t: title })); return have.id; }
    const id = Tools.uid('b');
    const f = new File([bytes], safeName(title), { type: 'application/epub+zip' });
    let kept = Tools.keep.supported() && await Tools.keep.put(fileKey(id), f);
    if (!kept) { memFiles.set(id, f); Tools.notSaved(t('storeFail')); }
    else await makeCover(book, id);
    const entry = { id, title, author: book.meta.authors.join(', '), lang: book.meta.language || '', ident, source, size: bytes.length, added: Date.now(), opened: 0 };
    library.push(entry); saveLib();
    Tools.diag.log('book added', { size: bytes.length, sections: book.spine.length, toc: book.toc.length, cover: !!book.cover, source, kept });
    renderLib();
    Tools.toast(t('added', { t: title }));
    return id;
  } catch (e) {
    Tools.diag.log('import failed', e && (e.code || e.message));
    showLibError(errText(e));
    return null;
  } finally { busy(''); }
}
async function addFiles(files) {
  let last = null;
  for (const f of files) { const id = await addFile(f); if (id) last = id; }
  return last;
}
async function pickFiles(files) {
  const id = await addFiles([...files]);
  if (id) { await closeMenu(); openBook(id); }
}
for (const id of ['fileIn', 'fileIn2']) $(id).addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) pickFiles(fs); });
for (const b of document.querySelectorAll('.js-pick')) b.addEventListener('click', () => $('fileIn').click());
for (const b of document.querySelectorAll('.js-find-free')) b.addEventListener('click', () => { Tools.menu.open('addPage'); setTimeout(() => $('wsQuery').focus(), 50); });
$('btnAdd').addEventListener('click', () => Tools.menu.open('addPage'));

async function bookFile(id) {
  return memFiles.get(id) || (Tools.keep.supported() ? await Tools.keep.get(fileKey(id)) : null);
}
async function saveBook(id) {
  const e = library.find(x => x.id === id);
  const f = await bookFile(id);
  if (!e || !f) { Tools.failed(t('missing')); return; }
  Tools.download(f, safeName(e.title));
  Tools.diag.log('book saved', { size: f.size });
}
const pendingDeletes = new Map();
function deleteBook(id) {
  const i = library.findIndex(x => x.id === id);
  if (i < 0) return;
  const [entry] = library.splice(i, 1);
  const pos = positions[id], mk = marks[id];
  delete positions[id]; delete marks[id];
  saveLib(); savePositions(); saveMarks();
  if (settings.reading === id) { settings.reading = null; saveSettings(); }
  renderLib();
  // The file goes only when the undo is no longer offered
  const timer = setTimeout(() => { pendingDeletes.delete(id); removeFiles(id); }, 8000);
  pendingDeletes.set(id, timer);
  Tools.undo(t('deleted', { t: entry.title }), () => {
    clearTimeout(timer); pendingDeletes.delete(id);
    library.splice(Math.min(i, library.length), 0, entry);
    if (pos) positions[id] = pos;
    if (mk) marks[id] = mk;
    saveLib(); savePositions(); saveMarks(); renderLib();
  });
  Tools.diag.log('book deleted');
}
async function removeFiles(id) {
  memFiles.delete(id);
  const url = coverUrls.get(id); if (url) URL.revokeObjectURL(url); coverUrls.delete(id);
  if (Tools.keep.supported()) { await Tools.keep.remove(fileKey(id)); await Tools.keep.remove(coverKey(id)); }
}
// Files without a library entry (a delete interrupted by closing the app) are removed at the start
async function tidyKept() {
  if (!Tools.keep.supported()) return;
  const ids = new Set(library.map(e => e.id));
  for (const n of await Tools.keep.names()) {
    const m = /^(?:book-(.+)\.epub|cover-(.+)\.jpg)$/.exec(n);
    if (m && !ids.has(m[1] || m[2])) await Tools.keep.remove(n);
  }
}

/* ================= Reader ================= */
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' };
const mimeOf = p => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
const BLOCK_SEL = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,table,figure,img,hr,dt,dd';
const inertDoc = document.implementation.createHTMLDocument('');
let cur = null;          // { id, entry, book, sizes, before, total, images: Map, texts: Map }
let section = -1, blocks = [], loadToken = 0;
let page = 0, pages = 1, stride = 1;
const paged = () => settings.mode === 'pages';

async function openBook(id, { restore = true } = {}) {
  const entry = library.find(e => e.id === id);
  if (!entry) return false;
  const token = ++loadToken;
  tocOpen = new Set();
  showLibError('');
  busy(t('reading'));
  try {
    const f = await bookFile(id);
    if (!f) { showLibError(t('missing')); return false; }
    const book = await Epub.open(new Uint8Array(await f.arrayBuffer()));
    if (token !== loadToken) return false;
    closeBook(true);
    const sizes = book.spine.map(s => Math.max(1, book.zip.size(s.path)));
    const before = []; let sum = 0;
    for (const s of sizes) { before.push(sum); sum += s; }
    cur = { id, entry, book, sizes, before, total: sum, images: new Map(), texts: new Map() };
    entry.opened = Date.now(); saveLib();
    settings.reading = id; saveSettings();
    enterReader();
    const p = restore && positions[id];
    const s = p && p.s < book.spine.length ? p.s : firstSection(book);
    await showSection(s, p && p.s === s ? { block: p.b } : {});
    Tools.diag.log('book opened', { sections: book.spine.length, toc: book.toc.length, lang: book.meta.language || '' });
    return true;
  } catch (e) {
    Tools.diag.log('open failed', e && (e.code || e.message));
    showLibError(errText(e));
    return false;
  } finally { if (token === loadToken) busy(''); }
}
// Start at the first linear section that is not only the cover picture
function firstSection(book) {
  const i = book.spine.findIndex(s => s.linear);
  return i < 0 ? 0 : i;
}
function closeBook(keepView) {
  stopReading();
  if (cur) for (const url of cur.images.values()) URL.revokeObjectURL(url);
  cur = null; section = -1; blocks = [];
  textEl.replaceChildren();
  if (!keepView) leaveReader();
}

let histPushed = false;
function enterReader() {
  body.classList.add('reading');
  $('shelf').hidden = true; readerEl.hidden = false; $('bar').hidden = false;
  $('bookName').textContent = cur.entry.title;
  document.title = cur.entry.title;
  $('mShare').hidden = !Tools.canShareFile('book.epub', 'application/epub+zip');
  showBars(true);
  applyLook();
  if (!histPushed) { try { history.pushState(Object.assign({}, history.state, { bookReader: true }), ''); histPushed = true; } catch (_) {} }
}
function leaveReader() {
  body.classList.remove('reading', 'bars-hidden');
  $('shelf').hidden = false; readerEl.hidden = true; $('bar').hidden = true;
  document.title = t('title');
  renderLib();
}
function backToLibrary() {
  savePosition();
  settings.reading = null; saveSettings();
  ++loadToken;
  closeBook();
  if (histPushed) { histPushed = false; if (history.state && history.state.bookReader) history.back(); }
  view.scrollTop = 0;
}
$('btnLib').addEventListener('click', backToLibrary);
window.addEventListener('popstate', () => {
  const m = Tools.menu.element();
  if (m && m.open) return;
  if (cur && !(history.state && history.state.bookReader)) {
    histPushed = false;
    for (const d of document.querySelectorAll('dialog.dialog[open]')) d.close();
    savePosition(); settings.reading = null; saveSettings(); ++loadToken; closeBook(); view.scrollTop = 0;
  }
});
// Closes the menu and waits until its history entries are gone (before the reader adds its own)
function closeMenu() {
  const m = Tools.menu.element();
  if (!m || !m.open) return Promise.resolve();
  return new Promise(res => {
    let done = false;
    const fin = () => { if (done) return; done = true; window.removeEventListener('popstate', fin); setTimeout(res, 0); };
    window.addEventListener('popstate', fin);
    setTimeout(fin, 500);
    Tools.menu.close();
  });
}

// Pictures of a section become blob: URLs before the section is built (sanitize needs them at once)
async function loadImages(sec) {
  const srcs = [];
  for (const img of sec.body.getElementsByTagName('img')) srcs.push(img.getAttribute('src'));
  for (const im of sec.body.getElementsByTagNameNS('*', 'image')) srcs.push(im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href'));
  for (const src of srcs) {
    if (!src) continue;
    const [p] = Epub.resolve(sec.path, src);
    if (!p || cur.images.has(p) || !cur.book.zip.has(p)) continue;
    try {
      const bytes = await cur.book.zip.bytes(p);
      if (bytes) cur.images.set(p, URL.createObjectURL(new Blob([bytes], { type: mimeOf(p) })));
    } catch (e) { Tools.diag.log('image failed', e && e.code); }
  }
}
const sectionIndex = path => cur ? cur.book.spine.findIndex(s => s.path === path) : -1;
const linkTarget = (p, f) => { const i = sectionIndex(p); return i < 0 ? null : { section: i, id: f ? `s${i}-${f}` : '' }; };

// opts: { block, fraction, id, last (go to the last page), hit: { re, n } }
async function showSection(i, opts = {}) {
  if (!cur) return;
  if (!opts.aloud) stopReading();
  const token = loadToken;
  const book = cur.book;
  i = Math.max(0, Math.min(book.spine.length - 1, i));
  if (i !== section) {
    const sec = await Epub.section(book, i);
    if (token !== loadToken || !cur) return;
    await loadImages(sec);
    if (token !== loadToken || !cur) return;
    const frag = Epub.sanitize(sec.body, { doc: document, section: i, path: sec.path, image: p => cur.images.get(p) || null, link: linkTarget });
    textEl.replaceChildren(frag);
    textEl.lang = book.meta.language || '';
    for (const img of textEl.querySelectorAll('img')) img.loading = 'eager';
    section = i;
    blocks = [...textEl.querySelectorAll(BLOCK_SEL)];
    // Wait for the pictures: they change the height and the page count
    await Promise.race([Promise.allSettled([...textEl.querySelectorAll('img')].map(im => im.decode ? im.decode() : null)), new Promise(r => setTimeout(r, 1500))]);
    if (token !== loadToken || !cur) return;
  } else clearHits();
  $('secPrev').hidden = i <= 0;
  $('secNext').hidden = i >= book.spine.length - 1;
  $('endNote').hidden = i < book.spine.length - 1;
  layout();
  let target = null;
  if (opts.hit) target = highlight(opts.hit.re, opts.hit.n);
  if (!target && opts.id) target = document.getElementById(opts.id);
  if (!target && opts.block != null) target = blocks[Math.max(0, Math.min(blocks.length - 1, opts.block))];
  if (!target && opts.fraction != null && blocks.length) target = blocks[Math.min(blocks.length - 1, Math.floor(opts.fraction * blocks.length))];
  if (target) goToElement(target);
  else if (opts.last) { if (paged()) goPage(pages - 1); else view.scrollTop = view.scrollHeight; }
  else { if (paged()) goPage(0); else view.scrollTop = 0; }
  savePosition();
  renderPos();
}

/* ---------- Layout: scroll or pages ---------- */
function layout() {
  body.classList.toggle('paged', paged());
  if (!paged() || readerEl.hidden) { textEl.style.removeProperty('width'); pages = 1; page = 0; return; }
  const cs = getComputedStyle(readerEl);
  const avail = readerEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // Wide screens: two columns per page (like an open book)
  const cols = avail >= 900 ? 2 : 1;
  const gap = Math.max(32, Math.round(parseFloat(cs.paddingLeft) * 2));
  const w = Math.floor(Math.min(avail, cols === 2 ? 1400 : 760));
  textEl.style.width = w + 'px';
  textEl.style.marginInline = 'auto';
  textEl.style.setProperty('--col-w', Math.floor((w - (cols - 1) * gap) / cols) + 'px');
  textEl.style.setProperty('--col-gap', gap + 'px');
  textEl.style.setProperty('--page-h', textEl.clientHeight + 'px');
  stride = w + gap;
  pages = Math.max(1, Math.round((textEl.scrollWidth + gap) / stride));
  page = Math.min(page, pages - 1);
  textEl.scrollLeft = page * stride;
}
function goPage(n) {
  page = Math.max(0, Math.min(pages - 1, n));
  textEl.scrollLeft = page * stride;
  renderPos();
}
function goToElement(el) {
  if (paged()) {
    const r = el.getBoundingClientRect(), tr = textEl.getBoundingClientRect();
    goPage(Math.floor((r.left - tr.left + textEl.scrollLeft + 1) / stride));
  } else {
    const top = el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop;
    view.scrollTop = Math.max(0, top - READ_LINE - 8);
  }
}
// Index of the first block that is (partly) visible: the reading position
const READ_LINE = 64;
function currentBlock() {
  if (!blocks.length) return 0;
  let lo = 0, hi = blocks.length - 1, ans = blocks.length - 1;
  if (paged()) {
    const left = textEl.getBoundingClientRect().left + 1;
    while (lo <= hi) { const m = (lo + hi) >> 1; const r = blocks[m].getBoundingClientRect(); if (r.right > left && r.height) { ans = m; hi = m - 1; } else lo = m + 1; }
    // A paragraph that started on the previous page: take the next one if it begins on this page
    const r = blocks[ans].getBoundingClientRect();
    if (r.left < left - 2 && ans + 1 < blocks.length && blocks[ans + 1].getBoundingClientRect().left >= left - 2) ans++;
  } else {
    // A fixed reading line below the top bar – the same whether the bars show or not (hiding them must not move the place)
    const top = view.getBoundingClientRect().top + READ_LINE;
    while (lo <= hi) { const m = (lo + hi) >> 1; const r = blocks[m].getBoundingClientRect(); if (r.bottom > top) { ans = m; hi = m - 1; } else lo = m + 1; }
  }
  return ans;
}
// Fraction of the current section already read (0 … 1)
function sectionFraction() {
  if (paged()) return pages > 1 ? page / (pages - 1) : 0;
  const max = view.scrollHeight - view.clientHeight;
  return max > 0 ? Math.min(1, view.scrollTop / max) : 0;
}
function bookPercent() {
  if (!cur || section < 0) return 0;
  const isLast = section === cur.book.spine.length - 1;
  const f = sectionFraction();
  return Math.min(100, ((cur.before[section] + cur.sizes[section] * f) / cur.total) * 100 + (isLast && f >= 0.999 ? 100 : 0));
}
function savePosition() {
  if (!cur || section < 0) return;
  positions[cur.id] = { s: section, b: currentBlock(), n: blocks.length, p: Math.round(bookPercent() * 10) / 10, ts: Date.now() };
  savePositions();
}
let posTimer = 0;
const savePositionSoon = () => { clearTimeout(posTimer); posTimer = setTimeout(savePosition, 400); };
window.addEventListener('pagehide', savePosition);
document.addEventListener('visibilitychange', () => { if (document.hidden) savePosition(); });

function chapterOf(s) {
  if (!cur) return null;
  let best = null;
  // the first entry of the last section that has one ("Erstes Kapitel", not its sub-entry "Am Leuchtturm")
  for (const e of cur.book.toc) if (e.index >= 0 && e.index <= s && (!best || e.index > best.index)) best = e;
  return best;
}
function sectionLabel(s) {
  const c = chapterOf(s);
  return c ? c.title : t('partN', { n: s + 1 });
}
function renderPos() {
  if (!cur || section < 0) return;
  const p = bookPercent();
  const r = $('posRange');
  if (!rangeDragging) r.value = String(Math.round(p * 10));
  $('posLabel').textContent = t('posLabel', { p: Tools.fmt(Math.floor(p), 0) });
  r.setAttribute('aria-valuetext', `${t('posLabel', { p: Tools.fmt(Math.floor(p), 0) })} – ${sectionLabel(section)}`);
  $('pageNo').textContent = paged() ? t('pageOf', { a: Tools.fmt(page + 1, 0), b: Tools.fmt(pages, 0) }) : '';
  $('barPrev').disabled = section <= 0;
  $('barNext').disabled = section >= cur.book.spine.length - 1;
  renderMarkBtn();
}
let rangeDragging = false;
$('posRange').addEventListener('input', () => {
  rangeDragging = true;
  $('posLabel').textContent = t('posLabel', { p: Tools.fmt(Math.floor(+$('posRange').value / 10), 0) });
});
$('posRange').addEventListener('change', () => {
  rangeDragging = false;
  if (!cur) return;
  const target = (+$('posRange').value / 1000) * cur.total;
  let s = cur.before.findIndex((b, i) => target < b + cur.sizes[i]);
  if (s < 0) s = cur.sizes.length - 1;
  const f = Math.max(0, Math.min(1, (target - cur.before[s]) / cur.sizes[s]));
  showSection(s, { fraction: f });
});

function next() {
  if (!cur) return;
  if (paged()) {
    if (page < pages - 1) { goPage(page + 1); savePositionSoon(); }
    else if (section < cur.book.spine.length - 1) showSection(section + 1);
  } else {
    const max = view.scrollHeight - view.clientHeight;
    if (view.scrollTop >= max - 2) { if (section < cur.book.spine.length - 1) showSection(section + 1); }
    else view.scrollBy({ top: view.clientHeight * 0.85, behavior: Tools.reducedMotion() ? 'auto' : 'smooth' });
  }
  autoHideBars();
}
function prev() {
  if (!cur) return;
  if (paged()) {
    if (page > 0) { goPage(page - 1); savePositionSoon(); }
    else if (section > 0) showSection(section - 1, { last: true });
  } else {
    if (view.scrollTop <= 2) { if (section > 0) showSection(section - 1, { last: true }); }
    else view.scrollBy({ top: -view.clientHeight * 0.85, behavior: Tools.reducedMotion() ? 'auto' : 'smooth' });
  }
  autoHideBars();
}
$('secPrev').addEventListener('click', () => showSection(section - 1));
$('secNext').addEventListener('click', () => showSection(section + 1));
$('barPrev').addEventListener('click', () => showSection(section - 1));
$('barNext').addEventListener('click', () => showSection(section + 1));

// Links inside the book (footnotes, contents pages)
textEl.addEventListener('click', e => {
  const a = e.target.closest('a[data-section]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const s = +a.dataset.section;
  showSection(s, a.dataset.target ? { id: a.dataset.target } : {});
});

let lastScroll = 0;
view.addEventListener('scroll', () => {
  if (!cur || paged()) return;
  const y = view.scrollTop;
  if (y > lastScroll + 30) autoHideBars();
  lastScroll = y;
  renderPos();
  savePositionSoon();
}, { passive: true });

/* ---------- Bars and taps ---------- */
const barsHidden = () => body.classList.contains('bars-hidden');
function showBars(on) {
  if (!cur) on = true;
  body.classList.toggle('bars-hidden', !on);
  if (!on) {
    const a = document.activeElement;
    if (a && (a.closest('body>header') || a.closest('#bar'))) view.focus({ preventScroll: true });
  }
}
function autoHideBars() { if (settings.autoHide && cur && !barsHidden() && !document.querySelector('dialog[open]')) showBars(false); }
view.tabIndex = -1;
let down = null;
// Times from the events (when the finger touched and left), not from when the page got round to them: on a busy page
// (slow phone, large book being laid out) a quick tap would otherwise count as a long press and be ignored
readerEl.addEventListener('pointerdown', e => { if (e.isPrimary) down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
readerEl.addEventListener('pointerup', e => {
  if (!down || !e.isPrimary || !cur) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = e.timeStamp - down.t;
  down = null;
  if (e.target.closest('a,button,input')) return;
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) return;
  if (paged() && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 800) { if (dx < 0) next(); else prev(); return; }
  if (Math.abs(dx) > 10 || Math.abs(dy) > 10 || dt > 600) return;
  const r = view.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  if (paged() && x < 0.3) prev();
  else if (paged() && x > 0.7) next();
  else showBars(barsHidden());
});
readerEl.addEventListener('pointercancel', () => { down = null; });
for (const el of [document.querySelector('body>header'), $('bar')]) el.addEventListener('focusin', () => showBars(true));

document.addEventListener('keydown', e => {
  if (!cur || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey && e.key.toLowerCase() === 'f')) { e.preventDefault(); openFind(); return; }
  if (e.ctrlKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) return;
  if (e.key === ' ' && e.target.closest && e.target.closest('button,a,summary')) return;   // Space presses the button
  if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); prev(); }
  else if (paged() && e.key === 'ArrowDown') { e.preventDefault(); next(); }
  else if (paged() && e.key === 'ArrowUp') { e.preventDefault(); prev(); }
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  if (!cur) return;
  clearTimeout(resizeTimer);
  const b = currentBlock();
  resizeTimer = setTimeout(() => { relayout(b); }, 150);
});
function relayout(b = currentBlock()) {
  if (!cur) return;
  layout();
  if (blocks[b]) goToElement(blocks[b]);
  renderPos();
}

/* ---------- Reading aloud (read-aloud.js: sentences and their place; voice and speed: assets/shared/speech-ui.js) ----------
   From the first sentence on the screen to the end of the book, chapter by chapter. The view follows as long as the
   sentence read last is on the screen – whoever turned the page or scrolled away is not pulled back. */
SpeechUI.settings($('speechSet'), { ai: 'tts-worker.js' });
const speech = SpeechUI.reader({ worker: 'tts-worker.js' });
let aloud = null;   // { item } while reading
const place = item => item.range().getClientRects()[0] || item.el.getBoundingClientRect();
/** Where a sentence starts: -1 before the visible text, 0 on the screen, 1 after it */
function whereIs(item) {
  const r = place(item), v = (paged() ? textEl : view).getBoundingClientRect();
  if (paged()) return r.left < v.left - 1 ? -1 : r.left >= v.right ? 1 : 0;
  return r.top < v.top + READ_LINE - 8 ? -1 : r.top > v.bottom - 90 ? 1 : 0;
}
function followTo(item) {
  if (!whereIs(item)) return;
  const r = place(item);
  if (paged()) goPage(Math.floor((r.left - textEl.getBoundingClientRect().left + textEl.scrollLeft + 1) / stride));
  else view.scrollTo({ top: view.scrollTop + r.top - view.getBoundingClientRect().top - READ_LINE - 8, behavior: Tools.reducedMotion() ? 'auto' : 'smooth' });
  savePositionSoon();
}
function renderRead() {
  const on = !!aloud, b = $('btnRead');
  swapIcon('icoRead', 'icoReadStop', on);
  b.title = t(on ? 'readStop' : 'readAloud'); b.setAttribute('aria-label', b.title);
}
async function startReading() {
  if (!cur || section < 0) return;
  const run = aloud = { item: null }, lang = cur.book.meta.language || Tools.lang();
  Tools.wakeLock.hold('reading'); renderRead();
  Tools.diag.log('read aloud', { section, lang });
  let items = ReadAloud.items(textEl, BLOCK_SEL);
  items = items.slice(Math.max(0, items.findIndex(x => whereIs(x) >= 0)));
  let how = 'done';
  for (;;) {
    how = await speech.speak(items, { lang, onPart: i => {
      if (aloud !== run) return;
      const follow = !run.item || !whereIs(run.item);
      run.item = items[i];
      ReadAloud.mark(run.item);
      if (follow) followTo(run.item);
    } });
    if (aloud !== run) return;
    if (how !== 'done' || section >= cur.book.spine.length - 1) break;
    run.item = null;
    await showSection(section + 1, { aloud: true });
    if (aloud !== run) return;
    items = ReadAloud.items(textEl, BLOCK_SEL);
  }
  Tools.diag.log('read aloud: end', { how, section });
  stopReading();
}
function stopReading() {
  if (!aloud) return;
  aloud = null;
  speech.stop(); ReadAloud.mark(null);
  Tools.wakeLock.release('reading'); renderRead();
}
$('btnRead').addEventListener('click', () => { if (aloud) stopReading(); else startReading(); });
window.addEventListener('pagehide', stopReading);   // otherwise speech would go on without the page
Tools.onLang(renderRead);
renderRead();

/* ---------- Look ---------- */
function applyLook() {
  const root = document.documentElement;
  root.style.setProperty('--rd-size', settings.size + 'px');
  root.style.setProperty('--rd-lh', String(settings.lh));
  root.classList.toggle('sans', settings.font === 'sans');
  textEl.classList.toggle('justify', !!settings.justify);
  body.classList.toggle('paged', paged());
}
function renderSettings() {
  $('optSize').value = String(settings.size);
  $('optSizeOut').textContent = Tools.fmt(settings.size, 0) + ' px';
  for (const [id, v] of [['optFont', settings.font], ['optLh', String(settings.lh)], ['optMode', settings.mode]])
    for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
  $('optJustify').checked = !!settings.justify;
  $('optAutoHide').checked = !!settings.autoHide;
  for (const b of $('wsLang').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.langWs === settings.wsLang));
}
function changeLook(fn) {
  const b = cur ? currentBlock() : 0;
  fn(); saveSettings(); applyLook(); renderSettings();
  if (cur) relayout(b);
}
$('optSize').addEventListener('input', () => changeLook(() => { settings.size = Tools.clamp(+$('optSize').value, 14, 32); }));
for (const [id, key, conv] of [['optFont', 'font', String], ['optLh', 'lh', Number], ['optMode', 'mode', String]])
  $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { changeLook(() => { settings[key] = conv(b.dataset.v); }); Tools.diag.log('setting', { [key]: settings[key] }); } });
$('optJustify').addEventListener('change', () => changeLook(() => { settings.justify = $('optJustify').checked; }));
$('optAutoHide').addEventListener('change', () => { settings.autoHide = $('optAutoHide').checked; saveSettings(); });

/* ---------- Full screen ---------- */
const fs = Tools.fullscreen;
function renderFs() {
  const on = fs.active();
  $('mFs').hidden = !fs.supported() || fs.system();
  $('mFs').setAttribute('aria-pressed', String(on));
  swapIcon('icoFsOn', 'icoFsOff', on);
  body.classList.toggle('edge-gap', on || fs.system());
}
$('mFs').addEventListener('click', async () => {
  Tools.menu.close();
  const wasOn = fs.active();
  const on = await fs.toggle();
  if (!wasOn && !on) Tools.toast(t('fsFail'));
  renderFs();
  setTimeout(() => relayout(), 200);
});
fs.onChange(() => { renderFs(); setTimeout(() => relayout(), 200); });
renderFs();

/* ================= Contents and bookmarks ================= */
// Contents: how many levels show (per book, 0 = all; long nested contents like the Bible start with the first level);
// a group whose sub-entries are hidden opens on its own with its arrow button
let tocOpen = new Set();
function tocItems() {
  const entries = cur.book.toc.filter(e => e.index >= 0);
  return entries.length ? entries : cur.book.spine.map((s, i) => ({ title: t('partN', { n: i + 1 }), index: i, level: 0, frag: '' }));
}
function tocDepth(items) {
  const max = Math.max(0, ...items.map(e => e.level || 0));
  if (!max) return 0;
  const saved = (settings.tocDepth || {})[cur.id];
  if (saved != null) return saved > max ? 0 : saved;
  return items.length > 100 ? 1 : 0;
}
function renderToc() {
  if (!cur) return;
  const list = $('tocList');
  const items = tocItems();
  const curEntry = cur.book.toc.some(e => e.index >= 0) ? chapterOf(section) : items[section];
  const max = Math.max(0, ...items.map(e => e.level || 0));
  const depth = tocDepth(items);
  // Choice of levels: 1, 2 (if there are more than two) and all
  $('tocDepthRow').hidden = !max;
  const opts = [...Array(Math.min(max, 2)).keys()].map(n => n + 1).concat(0);
  $('tocDepth').replaceChildren(...opts.map(n => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.depth = String(n);
    b.textContent = n ? Tools.fmt(n, 0) : t('levelsAll'); b.setAttribute('aria-pressed', String(n === depth));
    return b;
  }));
  // Parents of each entry; the group of the current entry stays open
  const parent = [], stack = [];
  items.forEach((e, i) => {
    const l = e.level || 0;
    while (stack.length && (items[stack[stack.length - 1]].level || 0) >= l) stack.pop();
    parent[i] = stack.length ? stack[stack.length - 1] : -1;
    stack.push(i);
  });
  if (depth) for (let p = parent[items.indexOf(curEntry)]; p >= 0; p = parent[p]) if ((items[p].level || 0) >= depth - 1) tocOpen.add(p);
  const shown = [];
  items.forEach((e, i) => { const l = e.level || 0; shown[i] = !depth || l < depth || (shown[parent[i]] && tocOpen.has(parent[i])); });
  const lis = [];
  items.forEach((e, i) => {
    if (!shown[i]) return;
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.style.setProperty('--lvl', String(Math.min(e.level || 0, 4)));
    b.dataset.s = String(e.index); if (e.frag) b.dataset.id = `s${e.index}-${e.frag}`;
    if (e === curEntry) b.setAttribute('aria-current', 'true');
    const tt = document.createElement('span'); tt.className = 't'; tt.textContent = e.title;
    const pp = document.createElement('span'); pp.className = 'p'; pp.textContent = Tools.fmt(Math.floor(cur.before[e.index] / cur.total * 100), 0) + ' %';
    b.append(tt, pp); li.appendChild(b);
    // Sub-entries hidden by the chosen levels: an arrow opens just this group
    const hasSub = i + 1 < items.length && (items[i + 1].level || 0) > (e.level || 0);
    if (depth && hasSub && (e.level || 0) + 1 >= depth) {
      const open = tocOpen.has(i);
      const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'btn icon sub-toggle'; tg.dataset.grp = String(i);
      tg.setAttribute('aria-expanded', String(open));
      tg.setAttribute('aria-label', t(open ? 'subHide' : 'subShow', { t: e.title })); tg.title = tg.getAttribute('aria-label');
      tg.innerHTML = Tools.icon('chevron-down');
      li.className = 'grp'; li.appendChild(tg);
    }
    lis.push(li);
  });
  list.replaceChildren(...lis);
}
$('tocDepth').addEventListener('click', e => {
  const b = e.target.closest('button[data-depth]'); if (!b || !cur) return;
  settings.tocDepth = Object.assign({}, settings.tocDepth, { [cur.id]: +b.dataset.depth });
  saveSettings(); tocOpen = new Set(); renderToc();
  $('tocDepth').querySelector(`[data-depth="${b.dataset.depth}"]`).focus();
});
function renderMarks() {
  if (!cur) return;
  const list = $('markList');
  const mk = (marks[cur.id] || []).slice().sort((a, b) => a.s - b.s || a.b - b.b);
  if (!mk.length) { const li = document.createElement('li'); li.className = 'empty-state'; li.textContent = t('noMarks'); list.replaceChildren(li); return; }
  list.replaceChildren(...mk.map(m => {
    const li = document.createElement('li'); li.className = 'mark';
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = String(m.s); b.dataset.b = String(m.b);
    const tt = document.createElement('span'); tt.className = 't';
    tt.append(document.createTextNode(sectionLabel(m.s)));
    const sn = document.createElement('span'); sn.className = 'snip'; sn.textContent = m.text || ''; tt.appendChild(sn);
    const pp = document.createElement('span'); pp.className = 'p'; pp.textContent = Tools.fmt(Math.floor(m.p || 0), 0) + ' %';
    b.append(tt, pp);
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn icon'; del.dataset.del = String(m.ts);
    del.setAttribute('aria-label', t('removeMark')); del.title = t('removeMark'); del.innerHTML = Tools.icon('trash');
    li.append(b, del);
    return li;
  }));
}
function setTocTab(tab) {
  for (const b of $('tocSeg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
  $('tocList').hidden = tab !== 'toc'; $('markList').hidden = tab !== 'marks';
  $('tocDepthRow').classList.toggle('off', tab !== 'toc');
  $('tocDlgH').textContent = t(tab === 'toc' ? 'tocH' : 'marks');
}
$('tocSeg').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) setTocTab(b.dataset.tab); });
$('btnToc').addEventListener('click', () => {
  if (!cur) return;
  renderToc(); renderMarks(); setTocTab('toc');
  $('tocDlg').showModal();
  const c = $('tocList').querySelector('[aria-current="true"]');
  if (c) c.scrollIntoView({ block: 'center' });
});
$('tocList').addEventListener('click', e => {
  const g = e.target.closest('button[data-grp]');
  if (g) {
    const i = +g.dataset.grp;
    if (tocOpen.has(i)) tocOpen.delete(i); else tocOpen.add(i);
    renderToc();
    $('tocList').querySelector(`[data-grp="${i}"]`).focus();
    return;
  }
  const b = e.target.closest('button[data-s]'); if (!b) return;
  $('tocDlg').close();
  showSection(+b.dataset.s, b.dataset.id ? { id: b.dataset.id } : {});
});
$('markList').addEventListener('click', e => {
  const d = e.target.closest('button[data-del]');
  if (d) { removeMark(+d.dataset.del); renderMarks(); return; }
  const b = e.target.closest('button[data-s]'); if (!b) return;
  $('tocDlg').close();
  showSection(+b.dataset.s, { block: +b.dataset.b });
});

const markHere = () => cur && (marks[cur.id] || []).find(m => m.s === section && m.b === currentBlock());
function renderMarkBtn() {
  const on = !!markHere();
  $('btnMark').setAttribute('aria-pressed', String(on));
  $('icoMark').classList.toggle('filled', on);
}
function addMark() {
  if (!cur || section < 0) return null;
  const b = currentBlock();
  const text = (blocks[b] ? blocks[b].textContent : '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const m = { s: section, b, text, p: Math.round(bookPercent() * 10) / 10, ts: Date.now() };
  (marks[cur.id] = marks[cur.id] || []).push(m);
  saveMarks(); renderMarkBtn();
  return m;
}
function removeMark(ts) {
  if (!cur) return;
  const list = marks[cur.id] || [];
  const i = list.findIndex(m => m.ts === ts);
  if (i < 0) return;
  const [m] = list.splice(i, 1);
  saveMarks(); renderMarkBtn();
  Tools.undo(t('markRemoved'), () => { (marks[cur.id] = marks[cur.id] || []).push(m); saveMarks(); renderMarkBtn(); if ($('tocDlg').open) renderMarks(); });
}
$('btnMark').addEventListener('click', () => {
  const m = markHere();
  if (m) removeMark(m.ts);
  else if (addMark()) Tools.toast(t('markAdded'));
});

/* ================= Search in the book ================= */
// Words of the query, any whitespace between them, case-insensitive
function queryRe(q) {
  const words = q.trim().split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(words.join('\\s+'), 'giu');
}
// Text of a section exactly as the reader builds it (inert document: no pictures load)
async function sectionText(i) {
  if (cur.texts.has(i)) return cur.texts.get(i);
  const sec = await Epub.section(cur.book, i);
  const frag = Epub.sanitize(sec.body, { doc: inertDoc, section: i, path: sec.path, image: p => (cur.book.zip.has(p) ? 'data:,' : null) });
  const div = inertDoc.createElement('div'); div.appendChild(frag);
  const s = div.textContent;
  cur.texts.set(i, s);
  return s;
}
const FIND_MAX = 300;
let findToken = 0;
async function searchBook(q, onProgress) {
  const token = ++findToken;
  const re = queryRe(q);
  const hits = [];
  const n = cur.book.spine.length;
  for (let i = 0; i < n && hits.length <= FIND_MAX; i++) {
    if (onProgress) onProgress(i, n);
    const s = await sectionText(i);
    if (token !== findToken || !cur) return null;
    re.lastIndex = 0; let m, k = 0;
    while ((m = re.exec(s)) && hits.length <= FIND_MAX) {
      const a = Math.max(0, m.index - 50), b = Math.min(s.length, m.index + m[0].length + 50);
      hits.push({ s: i, n: k++, before: (a > 0 ? '…' : '') + s.slice(a, m.index).replace(/\s+/g, ' ').trimStart(), match: m[0].replace(/\s+/g, ' '), after: s.slice(m.index + m[0].length, b).replace(/\s+/g, ' ').trimEnd() + (b < s.length ? '…' : '') });
      if (!m[0].length) re.lastIndex++;
    }
  }
  return hits;
}
let lastQuery = '';
function openFind() {
  if (!cur) return;
  $('findDlg').showModal();
  $('findInput').focus(); $('findInput').select();
}
$('btnFind').addEventListener('click', openFind);
async function runFind(q) {
  const info = $('findInfo'), list = $('findList');
  if (q.trim().length < 2) { info.textContent = t('findShort'); list.replaceChildren(); return null; }
  lastQuery = q;
  list.replaceChildren();
  const hits = await searchBook(q, (a, b) => { info.textContent = t('findBusy', { a: a + 1, b }); });
  if (!hits) return null;
  info.textContent = !hits.length ? t('findNone') : hits.length > FIND_MAX ? t('findMany', { n: Tools.fmt(FIND_MAX, 0) }) : t('findCount', { n: Tools.fmt(hits.length, 0) });
  list.replaceChildren(...hits.slice(0, FIND_MAX).map(h => {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = String(h.s); b.dataset.n = String(h.n);
    const tt = document.createElement('span'); tt.className = 't';
    tt.append(document.createTextNode(sectionLabel(h.s)));
    const sn = document.createElement('span'); sn.className = 'snip';
    const mk = document.createElement('b'); mk.textContent = h.match;
    sn.append(document.createTextNode(h.before), mk, document.createTextNode(h.after));
    tt.appendChild(sn); b.appendChild(tt); li.appendChild(b);
    return li;
  }));
  Tools.diag.log('search', { hits: hits.length });
  return hits;
}
$('findForm').addEventListener('submit', e => { e.preventDefault(); runFind($('findInput').value); });
$('findList').addEventListener('click', e => {
  const b = e.target.closest('button[data-s]'); if (!b) return;
  $('findDlg').close();
  showSection(+b.dataset.s, { hit: { re: queryRe(lastQuery), n: +b.dataset.n } });
});
function clearHits() {
  for (const m of textEl.querySelectorAll('mark.hit')) m.replaceWith(...m.childNodes);
  textEl.normalize();
}
// Marks the n-th match of re in the text shown → first <mark> (or null)
function highlight(re, n) {
  clearHits();
  const nodes = []; let all = '';
  const walk = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
  for (let x = walk.nextNode(); x; x = walk.nextNode()) { nodes.push([x, all.length]); all += x.data; }
  re.lastIndex = 0; let m, k = 0;
  while ((m = re.exec(all))) { if (k === n) break; k++; if (!m[0].length) re.lastIndex++; }
  if (!m) return null;
  const start = m.index, end = m.index + m[0].length;
  let first = null;
  for (const [node, off] of nodes) {
    const a = Math.max(start, off), b = Math.min(end, off + node.data.length);
    if (a >= b) continue;
    let target = node;
    if (b - off < target.data.length) target.splitText(b - off);
    if (a - off > 0) target = target.splitText(a - off);
    const mark = document.createElement('mark'); mark.className = 'hit cur';
    target.replaceWith(mark); mark.appendChild(target);
    if (!first) first = mark;
  }
  return first;
}

/* ================= Book menu: save, share, info ================= */
$('mSave').addEventListener('click', () => { if (cur) { Tools.menu.close(); saveBook(cur.id); } });
$('mShare').addEventListener('click', async () => {
  if (!cur) return;
  const f = await bookFile(cur.id);
  if (!f) { Tools.failed(t('missing')); return; }
  await Tools.share({ files: [new File([f], safeName(cur.entry.title), { type: 'application/epub+zip' })], title: cur.entry.title });
});
$('mInfo').addEventListener('click', () => {
  if (!cur) return;
  Tools.menu.close();
  const m = cur.book.meta, e = cur.entry;
  const rows = [['iTitle', m.title || e.title], ['iAuthor', m.authors.join(', ')], ['iLang', m.language], ['iDesc', m.description],
    ['iChapters', Tools.fmt(cur.book.spine.length, 0)], ['iSize', Tools.fmtSize(e.size || 0)], ['iAdded', e.added ? new Date(e.added).toLocaleDateString(Tools.locale()) : '']];
  const dl = $('infoList');
  dl.replaceChildren();
  for (const [k, v] of rows) {
    if (!v) continue;
    const dt = document.createElement('dt'); dt.textContent = t(k);
    const dd = document.createElement('dd'); dd.textContent = v;
    dl.append(dt, dd);
  }
  const src = /^https:\/\//.test(e.source || '') ? e.source : '';
  if (src) {
    const dt = document.createElement('dt'); dt.textContent = t('iSource');
    const dd = document.createElement('dd'); const a = document.createElement('a');
    a.href = src; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = src.replace(/^https:\/\//, '');
    dd.appendChild(a); dl.append(dt, dd);
  }
  $('infoDlg').showModal();
});

/* ================= Wikisource ================= */
let wsAbort = null;
$('wsLang').addEventListener('click', e => {
  const b = e.target.closest('button[data-lang-ws]'); if (!b) return;
  settings.wsLang = b.dataset.langWs; saveSettings(); renderSettings();
  $('wsResults').replaceChildren(); $('wsInfo').textContent = '';
});
const wsErr = e => ({ offline: 'wsOffline', busy: 'wsBusy', notFound: 'wsNotFound', empty: 'wsEmpty' })[e && e.code] || 'wsHttp';
// Pseudo-namespaces of encyclopedias and registers on Wikisource ("MKL1888:…", "BLKÖ:…", "ADB:…")
const NOT_A_WORK = /^[^\s:]{2,14}:\S/;
$('wsForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('wsQuery').value.trim();
  const info = $('wsInfo'), list = $('wsResults');
  if (q.length < 2) { info.textContent = t('wsShort'); return; }
  if (wsAbort) wsAbort.abort();
  wsAbort = new AbortController();
  info.textContent = t('wsSearching'); list.replaceChildren();
  try {
    const res = (await Wikisource.search(settings.wsLang, q, { signal: wsAbort.signal })).filter(r => !NOT_A_WORK.test(r.title));
    info.textContent = res.length ? t('wsCount', { n: Tools.fmt(res.length, 0) }) : t('wsNone');
    list.replaceChildren(...res.map(r => {
      const li = document.createElement('li');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'open'; b.dataset.title = r.title;
      b.setAttribute('aria-label', t('wsDownload', { t: r.title }));
      const name = document.createElement('span'); name.className = 'name'; name.textContent = r.title;
      const meta = document.createElement('span'); meta.className = 'meta';
      meta.textContent = [r.part ? t('wsPart') : r.words ? t('wsWords', { n: Tools.fmt(r.words, 0) }) : '', r.snippet.slice(0, 140)].filter(Boolean).join(' · ');
      b.append(name, meta);
      const ic = document.createElement('span'); ic.innerHTML = Tools.icon('download'); ic.setAttribute('aria-hidden', 'true');
      li.append(b, ic);
      return li;
    }));
    Tools.diag.log('wikisource search', { lang: settings.wsLang, results: res.length });
  } catch (err) {
    if (err.code === 'aborted') return;
    Tools.diag.log('wikisource search failed', err.code);
    info.textContent = t(wsErr(err));
  }
});
$('wsResults').addEventListener('click', e => {
  const b = e.target.closest('button[data-title]');
  if (b) loadFromWikisource(b.dataset.title);
});
let wsLoading = false;
async function loadFromWikisource(title) {
  if (wsLoading) return;
  const have = library.find(x => x.ident === `urn:wikisource:${settings.wsLang}:${title}`);
  if (have) { await closeMenu(); openBook(have.id); return; }
  wsLoading = true;
  const info = $('wsInfo');
  info.textContent = t('wsLoading', { t: title });
  if (wsAbort) wsAbort.abort();
  wsAbort = new AbortController();
  try {
    const model = await Wikisource.fetchBook(settings.wsLang, title, {
      signal: wsAbort.signal,
      onProgress: (a, b) => { if (b > 1) info.textContent = t('wsLoadingCh', { t: title, a: Math.min(a + 1, b), b }); },
    });
    const bytes = await Epub.build(model);
    Tools.diag.log('wikisource book', { chapters: model.chapters.length, size: bytes.length });
    const id = await addFile(new File([bytes], safeName(model.title), { type: 'application/epub+zip' }), { source: model.source });
    info.textContent = '';
    if (id) { await closeMenu(); openBook(id); }
  } catch (err) {
    if (err.code !== 'aborted') { Tools.diag.log('wikisource load failed', err.code || err.message); info.textContent = t(wsErr(err)); }
  } finally { wsLoading = false; }
}

/* ================= EPUB from an address ================= */
$('urlForm').addEventListener('submit', async e => {
  e.preventDefault();
  const url = $('urlIn').value.trim(), errEl = $('urlError');
  errEl.textContent = '';
  let u;
  try { u = new URL(url); } catch (_) { u = null; }
  if (!u || u.protocol !== 'https:') { errEl.textContent = t('urlBad'); return; }
  $('urlGo').disabled = true;
  try {
    let res;
    try { res = await fetch(u.href, { credentials: 'omit' }); } catch (_) { errEl.textContent = t('urlCors'); Tools.diag.log('url fetch failed'); return; }
    if (!res.ok) { errEl.textContent = t('urlHttp', { s: res.status }); return; }
    const blob = await res.blob();
    const name = decodeURIComponent(u.pathname.split('/').pop() || 'book.epub');
    const id = await addFile(new File([blob], name, { type: 'application/epub+zip' }), { source: u.href });
    if (id) { $('urlIn').value = ''; await closeMenu(); openBook(id); }
  } finally { $('urlGo').disabled = false; }
});

/* ================= Drag & drop, shared files, start ================= */
Tools.dropFiles(files => pickFiles(files), { zone: body, cls: 'drop', when: () => !cur });

applyLook();
renderSettings();
renderLib();
(async () => {
  const shared = await Tools.takeSharedFiles();
  if (shared.length) {
    Tools.diag.log('shared files', { n: shared.length });
    const id = await addFiles(shared);
    if (id) { openBook(id); return; }
  }
  // Reading when the page was reloaded or the phone ended the app: open the same book again
  if (settings.reading && library.some(e => e.id === settings.reading)) await openBook(settings.reading);
  tidyKept();
})();

Tools.onLang(() => {
  renderLib();
  if (cur) { renderPos(); document.title = cur.entry.title; } else document.title = t('title');
});
Tools.diag.info(async () => ({
  books: library.length, open: !!cur, sections: cur ? cur.book.spine.length : 0, toc: cur ? cur.book.toc.length : 0, section, blocks: blocks.length,
  mode: settings.mode, page: paged() ? `${page + 1}/${pages}` : '', size: settings.size, barsHidden: barsHidden(),
  kept: Tools.keep.supported() ? (await Tools.keep.names()).length : 'unsupported', inMemory: memFiles.size, bookmarks: Object.values(marks).reduce((n, l) => n + l.length, 0),
}));

/* ================= WebMCP ================= */
const needBook = () => { if (!cur) throw new Error('no book is open – use open_book first'); };
const chapterList = () => cur.book.spine.map((s, i) => ({ chapter: i + 1, title: sectionLabel(i) }));
Tools.mcp.register({
  name: 'list_books', title: 'List books', readOnly: true, untrusted: true,
  description: 'Lists the books in the library of the app with id, title, author, reading progress in percent and whether the book is open now.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => ({ books: sortedLibrary().map(e => ({ id: e.id, title: e.title, author: e.author, progressPercent: pctOf(e.id), open: !!cur && cur.id === e.id })) }),
});
Tools.mcp.register({
  name: 'open_book', title: 'Open a book', label: 'mcp.open',
  description: 'Opens a book of the library in the reader at its last reading position, so the user sees it. Give the id from list_books or (part of) the title.',
  inputSchema: { type: 'object', properties: { id: { type: 'string', maxLength: 100 }, title: { type: 'string', maxLength: 200 } }, additionalProperties: false },
  execute: async ({ id, title }) => {
    let e = id && library.find(x => x.id === id);
    if (!e && title) {
      const { norm } = Tools.search, q = norm(title).trim();
      e = library.find(x => norm(x.title).trim() === q) || (q && library.find(x => norm(x.title).includes(q)));
    }
    if (!e) throw new Error('no such book in the library');
    await closeMenu();
    if (!await openBook(e.id)) throw new Error('the book could not be opened');
    return { title: e.title, author: e.author, chapters: cur.book.spine.length, chapter: section + 1, progressPercent: Math.floor(bookPercent()) };
  },
});
Tools.mcp.register({
  name: 'get_reading_state', title: 'Get reading state', readOnly: true, untrusted: true,
  description: 'Tells whether a book is open and returns its title, author, language, the chapter shown (number and title), the number of chapters, the progress in percent, the reading mode (scroll or pages) and the number of bookmarks.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => {
    if (!cur) return { open: false, books: library.length };
    return { open: true, title: cur.entry.title, author: cur.entry.author, language: cur.book.meta.language, chapter: section + 1, chapterTitle: sectionLabel(section),
      chapters: cur.book.spine.length, progressPercent: Math.floor(bookPercent()), mode: settings.mode, bookmarks: (marks[cur.id] || []).length };
  },
});
Tools.mcp.register({
  name: 'list_chapters', title: 'List chapters', readOnly: true, untrusted: true,
  description: 'Lists the chapters (sections) of the open book in reading order with their number and title. The numbers are used by go_to_chapter and get_chapter_text.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => { needBook(); return { chapters: chapterList(), current: section + 1 }; },
});
Tools.mcp.register({
  name: 'go_to_chapter', title: 'Go to a chapter', label: 'mcp.goto',
  description: 'Shows the start of a chapter of the open book (number from list_chapters, 1 = first) to the user. Returns the chapter now shown.',
  inputSchema: { type: 'object', properties: { chapter: { type: 'integer', minimum: 1, maximum: 100000 } }, required: ['chapter'], additionalProperties: false },
  execute: async ({ chapter }) => {
    needBook();
    if (chapter > cur.book.spine.length) throw new Error(`chapter must be between 1 and ${cur.book.spine.length}`);
    await showSection(chapter - 1);
    return { chapter: section + 1, title: sectionLabel(section) };
  },
});
Tools.mcp.register({
  name: 'get_chapter_text', title: 'Read a chapter', readOnly: true, untrusted: true,
  description: 'Returns the plain text of a chapter of the open book (default: the chapter shown), cut after maxChars characters.',
  inputSchema: { type: 'object', properties: { chapter: { type: 'integer', minimum: 1, maximum: 100000 }, maxChars: { type: 'integer', minimum: 100, maximum: 100000 } }, additionalProperties: false },
  execute: async ({ chapter, maxChars = 20000 }) => {
    needBook();
    const i = chapter ? chapter - 1 : section;
    if (i < 0 || i >= cur.book.spine.length) throw new Error(`chapter must be between 1 and ${cur.book.spine.length}`);
    const sec = await Epub.section(cur.book, i);
    const text = Epub.textOf(sec.body);
    return { chapter: i + 1, title: sectionLabel(i), text: text.slice(0, maxChars), truncated: text.length > maxChars, length: text.length };
  },
});
Tools.mcp.register({
  name: 'search_book', title: 'Search the book', label: 'mcp.search',
  description: 'Searches the whole open book for words (case-insensitive) and shows the matches in the search dialog of the app. Returns up to 50 matches with chapter number and a short excerpt.',
  inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 2, maxLength: 200 } }, required: ['query'], additionalProperties: false },
  execute: async ({ query }) => {
    needBook();
    if (!$('findDlg').open) $('findDlg').showModal();
    $('findInput').value = query;
    const hits = await runFind(query) || [];
    return { total: Math.min(hits.length, FIND_MAX), matches: hits.slice(0, 50).map(h => ({ chapter: h.s + 1, excerpt: h.before + h.match + h.after })) };
  },
});
Tools.mcp.register({
  name: 'add_bookmark', title: 'Set a bookmark', label: 'mcp.mark',
  description: 'Sets a bookmark at the place of the open book the user sees now. Returns the chapter, progress in percent and the start of the text there.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => {
    needBook();
    const m = markHere() || addMark();
    return { chapter: m.s + 1, progressPercent: Math.floor(m.p), text: m.text };
  },
});
})();
