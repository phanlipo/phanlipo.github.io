/* Bücher lesen – public-domain books from Wikisource (MediaWiki API, anonymous CORS with origin=*).
   window.Wikisource: search(lang, query) and fetchBook(lang, title, onProgress) → book model for Epub.build.
   Only called after a tap by the user (never by an AI agent); sends nothing but the search words / the title.
   Errors carry .code: 'offline', 'http', 'busy' (too many requests), 'notFound', 'empty', 'aborted'. See README.md. */
(function () {
'use strict';
const WS = window.Wikisource = {};
const err = (code, msg) => Object.assign(new Error(msg || code), { code });
WS.LANGS = ['de', 'en'];
WS.MAX_CHAPTERS = 150;
const host = lang => `https://${WS.LANGS.includes(lang) ? lang : 'de'}.wikisource.org`;
WS.pageUrl = (lang, title) => `${host(lang)}/wiki/${encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/')}`;

const wait = (ms, signal) => new Promise((res, rej) => {
  const id = setTimeout(res, ms);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(id); rej(err('aborted')); }, { once: true });
});
// "Too many requests" (429) and busy servers (503): wait as asked (Retry-After) and try again, three times at most
async function api(lang, params, signal) {
  const q = new URLSearchParams({ ...params, format: 'json', formatversion: '2', origin: '*' });
  let res;
  for (let attempt = 0; ; attempt++) {
    try { res = await fetch(`${host(lang)}/w/api.php?${q}`, { signal, credentials: 'omit' }); }
    catch (e) { if (e.name === 'AbortError') throw err('aborted'); throw err('offline', e.message); }
    if ((res.status !== 429 && res.status !== 503) || attempt >= 3) break;
    const after = parseInt(res.headers.get('Retry-After'), 10);
    await wait(Math.min(30, after > 0 ? after : 2 ** (attempt + 1)) * 1000, signal);
  }
  if (res.status === 429) throw err('busy', 'HTTP 429');
  if (!res.ok) throw err('http', 'HTTP ' + res.status);
  const j = await res.json().catch(() => null);
  if (!j) throw err('http', 'no JSON');
  if (j.error) throw err(j.error.code === 'missingtitle' ? 'notFound' : 'http', j.error.code);
  return j;
}

const stripTags = s => new DOMParser().parseFromString(`<p>${s || ''}</p>`, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

// Search in the main namespace. Subpages ("Work/Chapter 3") are folded into their work.
WS.search = async function (lang, query, { signal, limit = 20 } = {}) {
  const j = await api(lang, { action: 'query', list: 'search', srsearch: query, srnamespace: '0', srlimit: String(limit),
    srprop: 'snippet|wordcount' }, signal);
  const out = []; const seen = new Set();
  for (const r of (j.query && j.query.search) || []) {
    const root = r.title.split('/')[0];
    if (seen.has(root)) continue;
    seen.add(root);
    out.push({ title: root, snippet: root === r.title ? stripTags(r.snippet) : '', words: root === r.title ? r.wordcount : 0, part: root !== r.title });
  }
  return out;
};

async function parsePage(lang, title, signal) {
  const j = await api(lang, { action: 'parse', page: title, prop: 'text|displaytitle', redirects: '1', disableeditsection: '1', disabletoc: '1' }, signal);
  const p = j.parse;
  if (!p || typeof p.text !== 'string') throw err('notFound');
  const doc = new DOMParser().parseFromString(p.text, 'text/html');
  return { title: p.title, doc };
}

// Everything that is not the text: data box, page numbers of the scans, navigation, audio, pictures
const JUNK = ['.ws-noexport', '.noprint', '#textdaten', '.PageNumber', '.pagenum', '.ws-pagenum', '.mw-editsection', 'style', 'link',
  '.mw-empty-elt', 'audio', 'video', '.hiddenStructure', '#toc', '.toc', '#headertemplate', '.wst-header', '.ws-header', '.navigation-not-searchable',
  '[typeof^="mw:File"]', 'figure', 'img', '.mw-kartographer-maplink', '.metadata', '.catlinks', '.prp-pages-output > .prp-page-qualities', '.mw-cite-backlink'];

function meta(doc, id) { const e = doc.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }

const CONTAINER = new Set(['div', 'section', 'article', 'center', 'main', 'span']);
// Flattens nested wrappers into a list of block elements; loose text and inline elements become paragraphs
function flatten(node, out) {
  let inline = null;
  for (const c of [...node.childNodes]) {
    if (c.nodeType === 1) {
      const tag = c.localName;
      const hasBlock = [...c.children].some(k => window.Epub.BLOCKS.has(k.localName));
      if (CONTAINER.has(tag) && hasBlock) { inline = null; flatten(c, out); continue; }
      if (window.Epub.BLOCKS.has(tag)) { inline = null; out.push(c); continue; }
    } else if (c.nodeType === 3) {
      if (!c.data.trim() && !inline) continue;
    } else continue;
    if (!inline) { inline = node.ownerDocument.createElement('p'); out.push(inline); }
    inline.appendChild(c);
  }
}

const MARKER = /^(?:[IVXLC]{1,7}|\d{1,3})\.?$|^(?:kapitel|chapter|teil|buch|book|part|abschnitt|akt|act|szene|scene)\s+\S{1,12}\.?$|^(?:erstes|zweites|drittes|viertes|fünftes|sechstes|siebentes|siebtes|achtes|neuntes|zehntes)\s+(?:kapitel|buch)\.?$/i;
// Chapter headings: h1–h4, numbers and "Kapitel …" lines, or a short centred line that is all bold ("Die Kinder.")
const isMarker = el => {
  const t = el.textContent.replace(/\s+/g, ' ').trim();
  if (!t || t.length > 60) return false;
  if (/^h[1-4]$/.test(el.localName) || MARKER.test(t)) return true;
  if (window.Epub.alignClass(el) !== 'ta-c' || /[:,;]$/.test(t)) return false;
  const bold = [...el.querySelectorAll('b,strong')].filter(b => !b.parentElement.closest('b,strong')).map(b => b.textContent).join('').replace(/\s+/g, ' ').trim();
  return bold === t;
};

// Safe nodes for one chapter (wrapper element in the page document)
function chapterNodes(blocks, srcDoc) {
  const wrap = srcDoc.createElement('div');
  for (const b of blocks) wrap.appendChild(b);
  const holder = document.createElement('div');
  holder.appendChild(window.Epub.sanitize(wrap, { doc: document, section: 0, path: '' }));
  // Tidy: line breaks at the start/end of paragraphs (Wikisource pages begin with <br>), empty paragraphs
  for (const p of holder.querySelectorAll('p,div')) {
    while (p.firstChild && (p.firstChild.nodeName === 'BR' || (p.firstChild.nodeType === 3 && !p.firstChild.data.trim()))) p.firstChild.remove();
    while (p.lastChild && (p.lastChild.nodeName === 'BR' || (p.lastChild.nodeType === 3 && !p.lastChild.data.trim()))) p.lastChild.remove();
    if (!p.textContent.trim() && !p.querySelector('hr')) p.remove();
  }
  for (const s of holder.querySelectorAll('span')) if (!s.attributes.length) s.replaceWith(...s.childNodes);
  return holder;
}

function textBlocks(doc) {
  // Notes "other editions of this title" (a table with the disambiguation picture)
  for (const tb of doc.querySelectorAll('table')) if (tb.querySelector('img[src*="Disambig"],img[alt="Begriffsklärung"]')) tb.remove();
  for (const sel of JUNK) for (const e of doc.querySelectorAll(sel)) e.remove();
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  const out = [];
  flatten(root, out);
  return out.filter(b => b.textContent.trim() || b.localName === 'hr');
}

// One page split at chapter markers ("I.", "Kapitel 2", headings) when there are at least two
function splitChapters(blocks, srcDoc, fallbackTitle) {
  // A heading right before another one (title line, then "Der Alte.") stays text of the beginning
  const idx = blocks.map((b, i) => isMarker(b) ? i : -1).filter(i => i >= 0).filter((i, k, a) => a[k + 1] !== i + 1);
  if (idx.length < 2) return [{ title: fallbackTitle, nodes: chapterNodes(blocks, srcDoc) }];
  const chapters = [];
  const head = blocks.slice(0, idx[0]);
  const headLen = head.reduce((n, b) => n + b.textContent.trim().length, 0);
  idx.forEach((start, k) => {
    const end = k + 1 < idx.length ? idx[k + 1] : blocks.length;
    const marker = blocks[start];
    const h = srcDoc.createElement('h2');
    // "Der Alte." → "Der Alte" (numbers keep their dot: "II.")
    const title = marker.textContent.replace(/\s+/g, ' ').trim();
    h.textContent = /^[IVXLC\d]+\.$/.test(title) ? title : title.replace(/\.$/, '');
    const part = [h, ...blocks.slice(start + 1, end)];
    // A short beginning (author and title lines) goes with the first chapter
    if (k === 0 && headLen && headLen < 400) part.unshift(...head);
    chapters.push({ title: h.textContent, nodes: chapterNodes(part, srcDoc), hasHeading: true });
  });
  if (headLen >= 400) chapters.unshift({ title: fallbackTitle, nodes: chapterNodes(head, srcDoc) });
  return chapters;
}

// Links of the main page to its own subpages, in reading order
function subpages(doc, title) {
  const out = []; const seen = new Set();
  const prefix = title + '/';
  for (const a of doc.querySelectorAll('a[href^="/wiki/"]')) {
    let t;
    try { t = decodeURIComponent(a.getAttribute('href').slice(6).split('#')[0]).replace(/_/g, ' '); } catch (_) { continue; }
    if (!t.startsWith(prefix) || seen.has(t)) continue;
    seen.add(t); out.push({ title: t, label: a.textContent.replace(/\s+/g, ' ').trim() });
  }
  return out;
}

// → { title, authors, language, source, rights, chapters: [{ title, nodes, hasHeading }] }
WS.fetchBook = async function (lang, title, { signal, onProgress } = {}) {
  const main = await parsePage(lang, title, signal);
  const doc = main.doc;
  const name = meta(doc, 'ws-title') || main.title.replace(/\s*\([^)]*\)\s*$/, '');
  const author = meta(doc, 'ws-author');
  const year = meta(doc, 'ws-year');
  const subs = subpages(doc, main.title).slice(0, WS.MAX_CHAPTERS);
  let chapters = [];
  if (subs.length) {
    for (let i = 0; i < subs.length; i++) {
      if (onProgress) onProgress(i, subs.length);
      if (i) await wait(200, signal);   // one page after the other, with a short pause (Wikimedia API etiquette)
      const page = await parsePage(lang, subs[i].title, signal);
      const blocks = textBlocks(page.doc);
      if (!blocks.length) continue;
      const label = subs[i].label && subs[i].label.length <= 80 ? subs[i].label : subs[i].title.slice(main.title.length + 1);
      const first = blocks[0];
      const hasHeading = /^h[1-4]$/.test(first.localName);
      chapters.push({ title: hasHeading ? first.textContent.replace(/\s+/g, ' ').trim() : label, nodes: chapterNodes(blocks, page.doc), hasHeading });
    }
  } else {
    if (onProgress) onProgress(0, 1);
    chapters = splitChapters(textBlocks(doc), doc, name);
  }
  chapters = chapters.filter(c => c.nodes.textContent.trim());
  if (!chapters.length) throw err('empty');
  if (onProgress) onProgress(1, 1);
  return {
    title: name, authors: author ? [author] : [], language: lang, year,
    identifier: 'urn:wikisource:' + lang + ':' + main.title,
    source: WS.pageUrl(lang, main.title), rights: 'Public domain (Wikisource)', chapters,
  };
};
})();
