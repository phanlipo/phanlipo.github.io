/* Kamishibai – the page: open stories (ZIP or pictures), show them picture by picture, read aloud, edit, save as
   PDF or ZIP, WebMCP. Reading the files: story.js (Kami), PDF: export.js (KamiExport). Architecture in README.md.

   Kept on the device (Tools.keep, Cache Storage "file:kamishibai" – too big for localStorage, not in the backup):
     "stories.json"     [{ id, title, credit, lang, added, pages: [{ id, text }] }]   newest first
     "img/<id>/<page>"  the picture of a page, as it came (name and type kept)
   localStorage "kamishibai.settings.v1" { current, pages: { <id>: index }, auto, text, size } */
'use strict';
(() => {
const $ = Tools.$, t = Tools.t;
const log = (...a) => Tools.diag.log(...a);
Tools.i18n({
  de: {
    untitled: 'Meine Geschichte', counter: 'Bild {i} von {n}', picLabel: 'Bild {i} von {n}: {title}', noText: 'Zu diesem Bild gibt es keinen Text.',
    stop: 'Stopp', stopL: 'Stopp: Vorlesen beenden', pagesN: '{n} Bilder', page1: '1 Bild', current: 'wird gezeigt',
    none: 'Noch keine Geschichten.', del: 'Löschen: {name}', deleted: '„{name}“ gelöscht', pageDeleted: 'Bild {i} entfernt', up: 'Nach vorn: Bild {i}', down: 'Nach hinten: Bild {i}',
    removePage: 'Entfernen: Bild {i}', pageLabel: 'Text zu Bild {i}', pageN: 'Bild {i}',
    loading: 'Geschichte wird geladen …', saving: 'Bilder werden gespeichert …', opened: '„{name}“ geöffnet – {pages}',
    added: '{n} Bilder hinzugefügt', added1: '1 Bild hinzugefügt', notKept: 'Die Bilder ließen sich auf diesem Gerät nicht dauerhaft speichern – nach dem Schließen sind sie weg.',
    skipped: '{n} Bilder stehen nicht in story.json und wurden ausgelassen.', skipped1: 'Ein Bild steht nicht in story.json und wurde ausgelassen.',
    'e.noZip': 'Das ist keine ZIP-Datei.', 'e.zip64': 'Diese ZIP-Datei ist zu groß (ZIP64) – bitte ohne ZIP64 oder kleiner packen.',
    'e.badZip': 'Die ZIP-Datei ist beschädigt.', 'e.zipMethod': 'Die ZIP-Datei nutzt eine unbekannte Kompression – bitte normal („Deflate“) packen.',
    'e.encrypted': 'Die ZIP-Datei ist mit einem Passwort geschützt – das geht hier nicht.', 'e.noInflate': 'Dieser Browser kann keine gepackten ZIP-Dateien entpacken – bitte den Browser aktualisieren.',
    'e.noPictures': 'Keine Bilder gefunden (JPG, PNG, WebP, GIF oder AVIF).', 'e.badJson': 'story.json ist kein gültiges JSON mit „pages“ – siehe Hilfe.',
    'e.missing': 'In story.json steht das Bild „{n}“, es fehlt aber in der ZIP-Datei.', 'e.tooBig': 'Die Datei ist zu groß.', 'e.tooMany': 'Zu viele Bilder – höchstens {max}.',
    'e.read': 'Die Datei ließ sich nicht lesen.', 'e.picture': 'Bild {n} ließ sich nicht lesen.', 'e.pdfLib': 'Das PDF-Modul ließ sich nicht laden – bitte mit Internet neu laden.',
    'e.lost': 'Die Bilder dieser Geschichte fehlen auf dem Gerät – bitte die ZIP-Datei neu öffnen.',
    pdfBusy: 'PDF wird erstellt … {p} %', pdfDone: 'PDF gespeichert', zipDone: 'ZIP gespeichert', exportBusy: 'Es wird gerade gespeichert …',
    'mcp.show': 'Bild gezeigt', 'mcp.text': 'Text geändert', textChanged: 'Text von Bild {i} geändert',
  },
  en: {
    title: 'Kamishibai', 'setup.h': 'Open a story',
    'setup.intro': 'Kamishibai is Japanese paper theatre: a story is shown picture by picture and told along with it. Open a ZIP file with your pictures and texts – or just pick several pictures and write the texts afterwards.',
    drop: 'Choose a ZIP or pictures', dropHint: 'or drop them here',
    fmt1: 'Pictures (JPG, PNG, WebP, GIF, AVIF) in the order of their names: <code>01.jpg</code>, <code>02.jpg</code> …',
    fmt2: 'The text of a picture in a text file with the same name: <code>01.txt</code>',
    fmt3: 'Title in <code>title.txt</code> (first line, below it e.g. the picture credit) – more in the help.',
    prev: 'Back', prevL: 'Back to the previous picture', next: 'Next', nextL: 'Next picture', read: 'Read aloud', readL: 'Read aloud this page',
    text: 'Text', textL: 'Show text',
    'lib.h': 'Stories', openMore: 'Open another story', 'edit.h': 'Edit story', edTitle: 'Title', edCredit: 'Picture credit, source',
    edLang: 'Language for reading aloud', langDe: 'German', langEn: 'English', edPages: 'Pictures and texts', addPics: 'Add pictures',
    pdf: 'Save as PDF', zip: 'Save as ZIP', settings: 'Settings', size: 'Text size', sizeS: 'Small', sizeM: 'Medium', sizeL: 'Large',
    auto: 'Turn pages automatically when reading aloud',
    untitled: 'My story', counter: 'Picture {i} of {n}', picLabel: 'Picture {i} of {n}: {title}', noText: 'There is no text for this picture.',
    stop: 'Stop', stopL: 'Stop reading', pagesN: '{n} pictures', page1: '1 picture', current: 'showing',
    none: 'No stories yet.', del: 'Delete: {name}', deleted: '“{name}” deleted', pageDeleted: 'Picture {i} removed', up: 'Move forward: picture {i}', down: 'Move back: picture {i}',
    removePage: 'Remove: picture {i}', pageLabel: 'Text of picture {i}', pageN: 'Picture {i}',
    loading: 'Loading the story …', saving: 'Saving the pictures …', opened: '“{name}” opened – {pages}',
    added: '{n} pictures added', added1: '1 picture added', notKept: 'The pictures could not be stored on this device – they are gone once the app is closed.',
    skipped: '{n} pictures are not listed in story.json and were left out.', skipped1: 'One picture is not listed in story.json and was left out.',
    'e.noZip': 'This is not a ZIP file.', 'e.zip64': 'This ZIP file is too large (ZIP64) – please pack it without ZIP64 or smaller.',
    'e.badZip': 'The ZIP file is damaged.', 'e.zipMethod': 'The ZIP file uses an unknown compression – please pack it normally (“Deflate”).',
    'e.encrypted': 'The ZIP file is protected by a password – that does not work here.', 'e.noInflate': 'This browser cannot unpack compressed ZIP files – please update the browser.',
    'e.noPictures': 'No pictures found (JPG, PNG, WebP, GIF or AVIF).', 'e.badJson': 'story.json is not valid JSON with “pages” – see the help.',
    'e.missing': 'story.json lists the picture “{n}”, but it is missing from the ZIP file.', 'e.tooBig': 'The file is too large.', 'e.tooMany': 'Too many pictures – at most {max}.',
    'e.read': 'The file could not be read.', 'e.picture': 'Picture {n} could not be read.', 'e.pdfLib': 'The PDF module could not be loaded – please reload with internet.',
    'e.lost': 'The pictures of this story are missing on the device – please open the ZIP file again.',
    pdfBusy: 'Creating the PDF … {p} %', pdfDone: 'PDF saved', zipDone: 'ZIP saved', exportBusy: 'Saving is in progress …',
    'mcp.show': 'picture shown', 'mcp.text': 'text changed', textChanged: 'Text of picture {i} changed',
  },
});

/* ---------- State ---------- */
const LS = 'kamishibai.settings.v1', INDEX = 'stories.json', SIZES = ['s', 'm', 'l'];
const settings = Object.assign({ current: '', pages: {}, auto: true, text: true, size: 'm' }, Tools.load(LS, {}));
if (!settings.pages || typeof settings.pages !== 'object') settings.pages = {};
if (!SIZES.includes(settings.size)) settings.size = 'm';
const saveSettings = () => Tools.save(LS, settings);
let stories = [];            // index (see top); the story shown also carries page.file / page.url
let cur = null, idx = 0;
const imgKey = (s, p) => `img/${s.id}/${p.id}`;
const meta = s => ({ id: s.id, title: s.title, credit: s.credit, lang: s.lang, added: s.added, pages: s.pages.map(p => ({ id: p.id, text: p.text })) });
let persistTimer = 0;
function persist(now) {
  clearTimeout(persistTimer);
  const run = () => Tools.keep.putJson(INDEX, stories.map(meta));
  if (now) return run();
  persistTimer = setTimeout(run, 400);
}
window.addEventListener('pagehide', () => { if (persistTimer) persist(true); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// File names in plain ASCII: some browsers drop a download name with umlauts and save "download" instead
const fileName = s => (String(s.title || '').replace(/[äÄöÖüÜß]/g, c => ({ ä: 'ae', Ä: 'Ae', ö: 'oe', Ö: 'Oe', ü: 'ue', Ü: 'Ue', ß: 'ss' })[c])
  .normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'kamishibai');
const pagesText = n => (n === 1 ? t('page1') : t('pagesN', { n: Tools.fmt(n, 0) }));
const pageUrl = p => p.url || (p.url = URL.createObjectURL(p.file));
function dropUrls(s) { if (s) for (const p of s.pages) if (p.url) { URL.revokeObjectURL(p.url); p.url = null; } }

/* ---------- Rendering ---------- */
let partNow = -1;
// The text of a page as paragraphs of read-aloud parts (Speech.splitText): what is read is what is highlighted
function partsOf(text) {
  const paras = [];
  let n = 0;
  for (const para of String(text || '').split(/\n\s*\n/)) {
    const parts = Speech.splitText(para).map(p => Object.assign(p, { i: n++ }));
    if (parts.length) paras.push(parts);
  }
  return paras;
}
function renderText() {
  const box = $('txt'), p = cur && cur.pages[idx];
  box.textContent = '';
  const paras = p ? partsOf(p.text) : [];
  box.classList.toggle('empty', !paras.length);
  if (!paras.length) { box.textContent = t('noText'); return; }
  for (const parts of paras) {
    const el = document.createElement('p');
    parts.forEach((q, k) => {
      if (k) el.append(' ');
      const s = document.createElement('span');
      s.className = 'part' + (q.i === partNow ? ' now' : '');
      s.textContent = q.text;
      el.append(s);
    });
    box.append(el);
  }
  const now = box.querySelector('.part.now');
  if (now && now.scrollIntoView) now.scrollIntoView({ block: 'nearest' });
}
function render() {
  $('setup').hidden = !!cur;
  $('show').hidden = !cur;
  document.body.dataset.size = settings.size;
  for (const b of document.querySelectorAll('#sizeSeg button')) b.setAttribute('aria-pressed', String(b.dataset.size === settings.size));
  $('optAuto').checked = !!settings.auto;
  $('btnText').setAttribute('aria-pressed', String(!!settings.text));
  for (const id of ['edit', 'saveMenu']) { const el = $(id); if (el) el.hidden = !cur; }
  renderLibrary();
  if (!cur) { setPresenting(); return; }
  const n = cur.pages.length, p = cur.pages[idx];
  const pic = $('pic'), url = pageUrl(p);
  if (pic.getAttribute('src') !== url) pic.src = url;
  const lab = t('picLabel', { i: idx + 1, n, title: cur.title });
  $('theater').setAttribute('aria-label', lab);
  $('pageNo').textContent = String(idx + 1);
  $('meta').textContent = [cur.title, t('counter', { i: idx + 1, n })].join(' · ');
  $('textBox').hidden = !settings.text;
  $('btnPrev').disabled = idx <= 0;
  $('btnNext').disabled = idx >= n - 1;
  const rl = reading ? 'stopL' : 'readL';
  $('btnRead').setAttribute('aria-label', t(rl)); $('btnRead').title = t(rl);
  $('btnRead').querySelector('use').setAttribute('href', '../assets/icons.svg#' + (reading ? 'player-stop' : 'volume'));
  $('readLabel').textContent = t(reading ? 'stop' : 'read');
  renderText();
  setPresenting();
}
function renderLibrary() {
  const ul = $('storyList');
  ul.textContent = '';
  if (!stories.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = t('none'); ul.append(li); }
  for (const s of stories) {
    const li = document.createElement('li');
    if (cur && s.id === cur.id) li.className = 'current';
    const img = document.createElement('img');
    img.className = 'thumb'; img.alt = '';
    thumb(s).then(u => { if (u) img.src = u; });
    const open = document.createElement('button');
    open.type = 'button'; open.className = 'open';
    if (cur && s.id === cur.id) open.setAttribute('aria-current', 'true');
    const name = document.createElement('span'); name.className = 'name'; name.textContent = s.title;
    const m = document.createElement('span'); m.className = 'meta';
    m.textContent = pagesText(s.pages.length) + (cur && s.id === cur.id ? ' · ' + t('current') : '');
    open.append(name, m);
    open.addEventListener('click', async () => { await openStory(s.id); Tools.menu.close(); });
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn icon';
    del.setAttribute('aria-label', t('del', { name: s.title })); del.title = t('del', { name: s.title });
    del.innerHTML = Tools.icon('trash');
    del.addEventListener('click', () => removeStory(s.id));
    li.append(img, open, del);
    ul.append(li);
  }
}
const thumbs = new Map();
async function thumb(s) {
  const p = s.pages[0];
  if (!p) return null;
  if (cur && s.id === cur.id && p.file) return pageUrl(p);
  const k = imgKey(s, p);
  if (!thumbs.has(k)) thumbs.set(k, Tools.keep.get(k).then(f => (f ? URL.createObjectURL(f) : null)));
  return thumbs.get(k);
}

/* ---------- Turning pages: the shown card is pulled out sideways, the next one is behind it ---------- */
let turning = Promise.resolve();
function go(i, o = {}) {
  if (!cur) return Promise.resolve();
  i = Tools.clamp(i, 0, cur.pages.length - 1);
  if (i === idx) return Promise.resolve();
  if (!o.keepReading) stopReading();
  const dir = i > idx ? 1 : -1, pic = $('pic');
  let old = null;
  if (!Tools.reducedMotion() && pic.getAttribute('src') && pic.animate) {
    old = pic.cloneNode(); old.removeAttribute('id'); old.setAttribute('aria-hidden', 'true');
    pic.after(old);
  }
  idx = i; settings.pages[cur.id] = idx; saveSettings();
  partNow = -1;
  render();
  log('page', { page: idx + 1 });
  if (!old) return Promise.resolve();
  turning = (pic.decode ? pic.decode().catch(() => {}) : Promise.resolve()).then(() => {
    const a = old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dir > 0 ? -105 : 105}%)` }], { duration: 450, easing: 'ease-in' });
    return a.finished.catch(() => {});
  }).then(() => old.remove());
  return turning;
}
$('btnPrev').addEventListener('click', () => go(idx - 1));
$('btnNext').addEventListener('click', () => go(idx + 1));
$('btnText').addEventListener('click', () => { settings.text = !settings.text; saveSettings(); render(); });
// on the picture: swipe to turn, tap (left edge back, elsewhere next); with hidden bars a tap only brings them back
let down = null;
// (a mouse brings the bars back as it moves to the click: a tap right after that counts as bringing them back)
$('theater').addEventListener('pointerdown', e => {
  if (e.button) return;
  down = { x: e.clientX, y: e.clientY, shows: barsHidden() || performance.now() - shownAt < 400 };
});
$('theater').addEventListener('pointercancel', () => { down = null; });
$('theater').addEventListener('pointerup', e => {
  const d = down; down = null;
  if (!d || !cur) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { go(idx + (dx < 0 ? 1 : -1)); return; }
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12 || d.shows) return;
  const r = $('theater').getBoundingClientRect();
  go(idx + (e.clientX - r.left < r.width * 0.3 ? -1 : 1));
});
document.addEventListener('keydown', e => {
  if (!cur || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest('input, textarea, select, [contenteditable], dialog, .menu, nav')) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); go(idx + 1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(idx - 1); }
  else if (k === 'Home') { e.preventDefault(); go(0); }
  else if (k === 'End') { e.preventDefault(); go(cur.pages.length - 1); }
  else if (k === ' ' && !e.target.closest('button, a')) { e.preventDefault(); $('btnRead').click(); }
});

/* ---------- Reading aloud (assets/shared/speech-ui.js: voice and speed shared by all apps) ---------- */
const speech = SpeechUI.reader({ worker: 'tts-worker.js', log });
SpeechUI.settings($('speechSet'), { ai: 'tts-worker.js' });
let reading = false, run = 0;
async function startReading() {
  if (!cur || reading) return;
  reading = true;
  const my = ++run;
  Tools.wakeLock.hold('read');
  log('read', { from: idx + 1, auto: !!settings.auto });
  render();
  for (;;) {
    const parts = partsOf(cur.pages[idx].text).flat();
    if (parts.length) {
      const how = await speech.speak(parts.map(p => ({ text: p.text, pause: p.pause })), {
        lang: cur.lang || 'de', onPart: i => { if (my === run) { partNow = i; renderText(); } },
      });
      if (my !== run) return;
      partNow = -1; renderText();
      if (how !== 'done') { log('read stopped', { how }); break; }
    }
    if (!settings.auto || idx >= cur.pages.length - 1) break;
    await sleep(parts.length ? 1200 : 3000);
    if (my !== run) return;
    await go(idx + 1, { keepReading: true });
    await sleep(500);
    if (my !== run) return;
  }
  if (my === run) stopReading();
}
function stopReading() {
  if (!reading) return;
  reading = false; run++;
  speech.stop();
  partNow = -1;
  Tools.wakeLock.release('read');
  if (cur) render();
}
$('btnRead').addEventListener('click', () => { if (reading) stopReading(); else { Speech.audioContext(); startReading(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopReading(); });

/* ---------- Presentation: full screen (header button of common.js) – header and bar slide away after 3 s ---------- */
const pageFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const presenting = () => document.body.classList.contains('presenting');
const barsHidden = () => document.body.classList.contains('bars-hidden');
let hideTimer = 0;
function armHide() {
  clearTimeout(hideTimer);
  if (!presenting()) return;
  hideTimer = setTimeout(() => {
    const m = Tools.menu.element(), a = document.activeElement;
    if ((m && m.open) || (a && a.closest('body>header, #bar') && a.matches(':focus-visible'))) { armHide(); return; }
    document.body.classList.add('bars-hidden');
    if (a && a.closest('body>header, #bar')) a.blur();
  }, 3000);
}
let shownAt = -1e9;
function showBars() {
  if (barsHidden()) shownAt = performance.now();
  document.body.classList.remove('bars-hidden'); armHide();
}
function setPresenting() {
  const on = pageFull() && !!cur;
  if (on === presenting()) return;
  document.body.classList.toggle('presenting', on);
  if (on) { armHide(); Tools.wakeLock.hold('present'); }
  else { clearTimeout(hideTimer); document.body.classList.remove('bars-hidden'); Tools.wakeLock.release('present'); }
  log('presentation mode', { on });
}
Tools.fullscreen.onChange(setPresenting);
document.addEventListener('pointerdown', () => { if (presenting()) showBars(); });
document.addEventListener('pointermove', e => { if (presenting() && e.pointerType === 'mouse') showBars(); });
document.addEventListener('keydown', e => { if (presenting() && !/^(Arrow(Left|Right)|Page(Up|Down)| |Home|End)$/.test(e.key)) showBars(); });

/* ---------- Opening stories ---------- */
let loadingNow = false;
function errText(e) {
  const code = e && e.code;
  if (code === 'tooMany') return t('e.tooMany', { max: Kami.LIMITS.pages });
  if (code && t('e.' + code) !== 'e.' + code) return t('e.' + code, { n: e.n || '' });
  return t('e.read');
}
function busy(on, text) {
  $('busy').hidden = !on;
  $('busyText').textContent = on ? text : '';
}
const isZip = f => /\.zip$/i.test(f.name) || /zip/.test(f.type);
async function parseFiles(files) {
  const zip = files.find(isZip);
  if (zip) return Kami.read(await zip.arrayBuffer(), zip.name);
  return Kami.read(files, files.length === 1 ? files[0].name : '');
}
async function openFiles(list, how) {
  const files = [...(list || [])];
  if (!files.length || loadingNow) return;
  loadingNow = true;
  $('err').textContent = '';
  busy(true, t('loading'));
  log('open', { how, files: files.length, zip: files.some(isZip), size: files.reduce((s, f) => s + f.size, 0) });
  try {
    const parsed = await parseFiles(files);
    if (!parsed.title) parsed.title = t('untitled');
    busy(true, t('saving'));
    await addStory(parsed);
    if (parsed.skipped) Tools.toast(parsed.skipped === 1 ? t('skipped1') : t('skipped', { n: parsed.skipped }));
    else Tools.toast(t('opened', { name: cur.title, pages: pagesText(cur.pages.length) }));
    Tools.menu.close();
  } catch (e) {
    log('open failed', { code: e.code || String(e && e.name) });
    const msg = errText(e);
    if (!$('setup').hidden) $('err').textContent = msg; else Tools.toast(msg);
  } finally {
    busy(false);
    loadingNow = false;
  }
}
async function addStory(parsed) {
  const s = { id: Tools.uid('s'), title: parsed.title, credit: parsed.credit || '', lang: parsed.lang || (Tools.lang() === 'en' ? 'en' : 'de'),
    added: Date.now(), pages: parsed.pages.map(p => ({ id: Tools.uid('p'), text: p.text || '', file: p.file })) };
  let kept = true;
  for (const p of s.pages) if (!(await Tools.keep.put(imgKey(s, p), p.file))) kept = false;
  if (!kept) Tools.toast(t('notKept'));
  stories.unshift(s);
  await persist(true);
  show(s, 0);
  log('story added', { pages: s.pages.length, kept });
}
function show(s, i) {
  stopReading();
  if (cur && cur !== s) dropUrls(cur);
  cur = s; idx = Tools.clamp(i || 0, 0, s.pages.length - 1);
  settings.current = s.id; settings.pages[s.id] = idx; saveSettings();
  partNow = -1;
  render(); renderEdit();
}
async function openStory(id) {
  const s = stories.find(x => x.id === id);
  if (!s) return false;
  if (s !== cur || s.pages.some(p => !p.file)) {
    for (const p of s.pages) if (!p.file) p.file = await Tools.keep.get(imgKey(s, p));
    const lost = s.pages.filter(p => !p.file).length;
    if (lost) log('pictures missing', { lost, pages: s.pages.length });
    s.pages = s.pages.filter(p => p.file);
    if (!s.pages.length) {
      stories = stories.filter(x => x !== s); persist(true);
      Tools.toast(t('e.lost'));
      if (cur === s) { cur = null; render(); }
      return false;
    }
    if (lost) persist();
  }
  show(s, settings.pages[s.id] || 0);
  return true;
}
async function removeStory(id) {
  const at = stories.findIndex(x => x.id === id);
  if (at < 0) return;
  const s = stories[at];
  for (const p of s.pages) if (!p.file) p.file = await Tools.keep.get(imgKey(s, p));
  stories.splice(at, 1);
  for (const p of s.pages) await Tools.keep.remove(imgKey(s, p));
  await persist(true);
  log('story deleted', { pages: s.pages.length });
  if (cur === s) {
    stopReading(); dropUrls(cur); cur = null;
    if (stories.length) await openStory(stories[0].id); else { settings.current = ''; saveSettings(); render(); renderEdit(); }
  } else renderLibrary();
  Tools.undo(t('deleted', { name: s.title }), async () => {
    const back = s.pages.filter(p => p.file);
    s.pages = back;
    for (const p of back) await Tools.keep.put(imgKey(s, p), p.file);
    stories.splice(Math.min(at, stories.length), 0, s);
    await persist(true);
    show(s, settings.pages[s.id] || 0);
  });
}
$('file').addEventListener('change', () => { const f = [...$('file').files]; $('file').value = ''; openFiles(f, 'pick'); });
$('btnOpen').addEventListener('click', () => { $('file').value = ''; $('file').click(); });
// drag and drop: on the drop zone and, while a story is shown, on the whole page
const drop = $('drop');
for (const [el, cls] of [[drop, true], [document, false]]) {
  el.addEventListener('dragover', e => {
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault(); if (cls) drop.classList.add('over');
  });
  el.addEventListener('dragleave', () => { if (cls) drop.classList.remove('over'); });
  el.addEventListener('drop', e => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); e.stopPropagation(); drop.classList.remove('over');
    openFiles(e.dataTransfer.files, 'drop');
  });
}

/* ---------- Editing (menu) ---------- */
function renderEdit() {
  const ol = $('edPages');
  if (!cur) { ol.textContent = ''; return; }
  if (document.activeElement !== $('edTitle')) $('edTitle').value = cur.title;
  if (document.activeElement !== $('edCredit')) $('edCredit').value = cur.credit;
  for (const b of document.querySelectorAll('#edLang button')) b.setAttribute('aria-pressed', String(b.dataset.langV === (cur.lang || 'de')));
  ol.textContent = '';
  const n = cur.pages.length;
  cur.pages.forEach((p, i) => {
    const li = document.createElement('li');
    const img = document.createElement('img'); img.alt = ''; img.src = pageUrl(p);
    const head = document.createElement('div'); head.className = 'ep-head';
    const num = document.createElement('strong'); num.textContent = t('pageN', { i: i + 1 });
    const acts = document.createElement('div'); acts.className = 'ep-actions';
    const btn = (icon, label, dis, fn, act) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn icon'; b.innerHTML = Tools.icon(icon); b.dataset.act = act;
      b.setAttribute('aria-label', label); b.title = label; b.disabled = dis;
      b.addEventListener('click', fn);
      acts.append(b);
    };
    btn('arrow-up', t('up', { i: i + 1 }), i === 0, () => move(p, -1), 'up');
    btn('arrow-down', t('down', { i: i + 1 }), i === n - 1, () => move(p, 1), 'down');
    btn('trash', t('removePage', { i: i + 1 }), n < 2, () => removePage(p), 'remove');
    head.append(num, acts);
    const field = document.createElement('div'); field.className = 'form-field';
    const id = 'edText-' + p.id;
    const lab = document.createElement('label'); lab.htmlFor = id; lab.textContent = t('pageLabel', { i: i + 1 });
    const ta = document.createElement('textarea'); ta.id = id; ta.value = p.text; ta.maxLength = Kami.LIMITS.text;
    ta.addEventListener('input', () => { p.text = ta.value; persist(); if (cur.pages[idx] === p) { partNow = -1; renderText(); } });
    ta.addEventListener('focus', () => { if (cur.pages[idx] !== p) go(cur.pages.indexOf(p)); });
    field.append(lab, ta);
    li.append(img, head, field);
    ol.append(li);
  });
}
$('edTitle').addEventListener('input', () => { if (!cur) return; cur.title = $('edTitle').value.slice(0, Kami.LIMITS.title); persist(); render(); });
$('edTitle').addEventListener('change', () => { if (cur && !cur.title.trim()) { cur.title = t('untitled'); $('edTitle').value = cur.title; persist(); render(); } });
$('edCredit').addEventListener('input', () => { if (!cur) return; cur.credit = $('edCredit').value.slice(0, Kami.LIMITS.credit); persist(); });
for (const b of document.querySelectorAll('#edLang button')) b.addEventListener('click', () => { if (!cur) return; cur.lang = b.dataset.langV; persist(); renderEdit(); });
function move(p, d) {
  const i = cur.pages.indexOf(p), j = i + d;
  if (i < 0 || j < 0 || j >= cur.pages.length) return;
  const shown = cur.pages[idx];
  [cur.pages[i], cur.pages[j]] = [cur.pages[j], cur.pages[i]];
  idx = cur.pages.indexOf(shown); settings.pages[cur.id] = idx; saveSettings();
  persist(); render(); renderEdit();
  // keep the focus on the same button of the moved picture (or the other one at the ends)
  const li = $('edPages').children[j];
  const b = li && (li.querySelector(`[data-act="${d < 0 ? 'up' : 'down'}"]:not(:disabled)`) || li.querySelector(`[data-act="${d < 0 ? 'down' : 'up'}"]`));
  if (b) b.focus();
}
async function removePage(p) {
  if (cur.pages.length < 2) return;
  const s = cur, i = s.pages.indexOf(p), shown = s.pages[idx];
  s.pages.splice(i, 1);
  await Tools.keep.remove(imgKey(s, p));
  idx = shown === p ? Math.min(i, s.pages.length - 1) : s.pages.indexOf(shown);
  settings.pages[s.id] = idx; saveSettings();
  persist(); stopReading(); render(); renderEdit();
  Tools.undo(t('pageDeleted', { i: i + 1 }), async () => {
    if (!stories.includes(s)) return;
    s.pages.splice(Math.min(i, s.pages.length), 0, p);
    await Tools.keep.put(imgKey(s, p), p.file);
    persist();
    if (cur === s) { idx = s.pages.indexOf(p); settings.pages[s.id] = idx; saveSettings(); render(); renderEdit(); }
  });
}
$('btnAddPics').addEventListener('click', () => { $('addFile').value = ''; $('addFile').click(); });
$('addFile').addEventListener('change', async () => {
  const files = [...$('addFile').files]; $('addFile').value = '';
  if (!files.length || !cur) return;
  try {
    const parsed = await Kami.read(files, '');
    const room = Kami.LIMITS.pages - cur.pages.length;
    if (parsed.pages.length > room) throw Object.assign(new Error('tooMany'), { code: 'tooMany' });
    const s = cur;
    for (const q of parsed.pages) {
      const p = { id: Tools.uid('p'), text: q.text || '', file: q.file };
      await Tools.keep.put(imgKey(s, p), p.file);
      s.pages.push(p);
    }
    persist(); render(); renderEdit();
    Tools.toast(parsed.pages.length === 1 ? t('added1') : t('added', { n: parsed.pages.length }));
    log('pictures added', { n: parsed.pages.length });
  } catch (e) { Tools.toast(errText(e)); }
});

/* ---------- Saving: PDF and ZIP ---------- */
let exporting = false;
async function exportPdf() {
  if (!cur || exporting) { if (exporting) Tools.toast(t('exportBusy')); return; }
  exporting = true; Tools.menu.close();
  const s = cur;
  log('pdf start', { pages: s.pages.length });
  Tools.toast(t('pdfBusy', { p: 0 }), { ms: 60000 });
  try {
    const file = await KamiExport.pdf({ story: s, name: fileName(s), onProgress: f => Tools.toast(t('pdfBusy', { p: Math.round(f * 100) }), { ms: 60000 }) });
    Tools.download(file);
    Tools.toast(t('pdfDone'));
    log('pdf done', { kb: Math.round(file.size / 1024) });
  } catch (e) {
    log('pdf failed', { code: e.code || String(e && e.name) });
    Tools.toast(e.code === 'pdfLib' ? t('e.pdfLib') : e.code === 'picture' ? t('e.picture', { n: e.n }) : t('e.read'));
  } finally { exporting = false; }
}
async function exportZip() {
  if (!cur || exporting) { if (exporting) Tools.toast(t('exportBusy')); return; }
  exporting = true; Tools.menu.close();
  try {
    const blob = await Kami.zip(cur);
    Tools.download(new File([blob], fileName(cur) + '.zip', { type: 'application/zip' }));
    Tools.toast(t('zipDone'));
    log('zip done', { kb: Math.round(blob.size / 1024) });
  } catch (e) { log('zip failed', e); Tools.toast(t('e.read')); }
  finally { exporting = false; }
}
$('btnPdf').addEventListener('click', exportPdf);
$('btnZip').addEventListener('click', exportZip);

/* ---------- Settings ---------- */
for (const b of document.querySelectorAll('#sizeSeg button')) b.addEventListener('click', () => { settings.size = b.dataset.size; saveSettings(); render(); });
$('optAuto').addEventListener('change', () => { settings.auto = $('optAuto').checked; saveSettings(); });

/* ---------- Start: kept stories, then files shared to the app ---------- */
async function start() {
  const list = await Tools.keep.json(INDEX, []);
  stories = Array.isArray(list) ? list.filter(s => s && s.id && Array.isArray(s.pages)).map(s => ({
    id: String(s.id), title: Kami.clean(s.title, Kami.LIMITS.title) || t('untitled'), credit: Kami.clean(s.credit, Kami.LIMITS.credit),
    lang: s.lang === 'en' ? 'en' : 'de', added: +s.added || 0,
    pages: s.pages.filter(p => p && p.id).map(p => ({ id: String(p.id), text: Kami.clean(p.text, Kami.LIMITS.text) })),
  })) : [];
  const want = stories.find(s => s.id === settings.current) || stories[0];
  if (want) await openStory(want.id);
  if (!cur) render();
  const shared = await Tools.takeSharedFiles();
  if (shared.length) await openFiles(shared, 'shared');
  log('start', { stories: stories.length, shown: !!cur });
}
render();
start();
Tools.onLang(() => { render(); renderEdit(); });
Tools.diag.info(() => ({
  stories: stories.length, pages: cur ? cur.pages.length : 0, page: cur ? idx + 1 : 0, reading, presenting: presenting(),
  auto: !!settings.auto, text: !!settings.text, size: settings.size, keep: Tools.keep.supported(),
  decompress: typeof DecompressionStream !== 'undefined', speech: Speech.parse(SpeechUI.get()[cur && cur.lang === 'en' ? 'en' : 'de']).engine,
}));

/* ---------- WebMCP (AGENTS.md): read, turn, change a text – never open files, read aloud or export ---------- */
const summary = () => ({
  loaded: true, title: cur.title, credit: cur.credit, lang: cur.lang, page: idx + 1, pages: cur.pages.length,
  texts: cur.pages.map((p, i) => ({ page: i + 1, text: p.text })),
});
Tools.mcp.register({
  name: 'get_story', title: 'Read the story', readOnly: true, untrusted: true,
  description: 'Reads the story shown in the app: title, picture credit, language, the picture shown now (1-based), the number of pictures and the text of every picture. Returns { loaded: false } if no story is open.',
  execute: () => (cur ? summary() : { loaded: false }),
});
Tools.mcp.register({
  name: 'show_page', title: 'Show a picture', label: 'mcp.show',
  description: 'Turns to one picture of the story in the app (stops reading aloud). Returns its number and text.',
  inputSchema: { type: 'object', properties: {
    page: { type: 'integer', minimum: 1, maximum: Kami.LIMITS.pages, description: 'Picture number, starting at 1.' },
  }, required: ['page'], additionalProperties: false },
  execute: async ({ page }) => {
    if (!cur) throw new Error('No story is open.');
    if (page > cur.pages.length) throw new Error(`The story has only ${cur.pages.length} pictures.`);
    stopReading(); await go(page - 1);
    return { page: idx + 1, pages: cur.pages.length, text: cur.pages[idx].text };
  },
});
Tools.mcp.register({
  name: 'set_page_text', title: 'Change the text of a picture',   // no label: the undo toast says what happened
  description: 'Replaces the text read for one picture of the story, as if the user edited it, and shows that picture. The user can undo it. Returns the new text.',
  inputSchema: { type: 'object', properties: {
    page: { type: 'integer', minimum: 1, maximum: Kami.LIMITS.pages, description: 'Picture number, starting at 1.' },
    text: { type: 'string', maxLength: Kami.LIMITS.text, description: 'The new text (paragraphs separated by an empty line).' },
  }, required: ['page', 'text'], additionalProperties: false },
  execute: async ({ page, text }) => {
    if (!cur) throw new Error('No story is open.');
    if (page > cur.pages.length) throw new Error(`The story has only ${cur.pages.length} pictures.`);
    stopReading();
    const s = cur, p = s.pages[page - 1], before = p.text;
    p.text = Kami.clean(text, Kami.LIMITS.text);
    persist();
    await go(page - 1);
    render(); renderEdit();
    Tools.undo(t('textChanged', { i: page }), () => { p.text = before; persist(); if (cur === s) { render(); renderEdit(); } });
    return { page, text: p.text };
  },
});
})();
