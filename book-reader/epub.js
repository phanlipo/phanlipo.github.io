/* Bücher lesen – EPUB without a library: ZIP read/write, OPF/navigation, safe chapter DOM, EPUB writer.
   window.Epub; no page DOM except a target document for the sanitised nodes. See README.md.
   Errors the page translates are thrown as Error with .code ('corrupt', 'notEpub', 'drm', 'tooBig', 'oldBrowser'). */
(function () {
'use strict';
const Epub = window.Epub = {};
const err = (code, msg) => Object.assign(new Error(msg || code), { code });
Epub.err = err;

/* ---------- Limits (protect phones from zip bombs) ---------- */
Epub.LIMITS = { entry: 80 * 1024 * 1024, total: 300 * 1024 * 1024, entries: 20000 };

/* ---------- ZIP reader (central directory; deflate via DecompressionStream('deflate-raw')) ---------- */
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
Epub.isZip = b => b.length > 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04;

async function inflate(data, max) {
  if (typeof DecompressionStream === 'undefined') throw err('oldBrowser', 'no DecompressionStream');
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(data).catch(() => {});
  writer.close().catch(() => {});
  const reader = ds.readable.getReader();
  const parts = []; let len = 0;
  for (;;) {
    let r;
    try { r = await reader.read(); } catch (e) { if (len) break; throw err('corrupt', 'inflate: ' + e.message); }
    if (r.done) break;
    parts.push(r.value); len += r.value.length;
    if (len > max) { reader.cancel().catch(() => {}); throw err('tooBig', 'inflated entry too big'); }
  }
  return concat(parts, len);
}
function concat(parts, len) {
  const out = new Uint8Array(len ?? parts.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

Epub.openZip = function (b) {
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4B && b[i + 2] === 0x05 && b[i + 3] === 0x06) { eocd = i; break; }
  }
  if (eocd < 0) throw err('corrupt', 'zip: no end of central directory');
  const count = Math.min(u16(b, eocd + 10), Epub.LIMITS.entries);
  let p = u32(b, eocd + 16);
  const entries = new Map();
  const utf8 = new TextDecoder('utf-8');
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10), csize = u32(b, p + 20), size = u32(b, p + 24);
    const nlen = u16(b, p + 28), xlen = u16(b, p + 30), clen = u16(b, p + 32), off = u32(b, p + 42);
    const name = utf8.decode(b.subarray(p + 46, p + 46 + nlen)).replace(/^\/+/, '');
    entries.set(name, { name, method, csize, size, off });
    p += 46 + nlen + xlen + clen;
  }
  const lower = new Map([...entries.keys()].map(k => [k.toLowerCase(), k]));
  const find = name => entries.get(name) || entries.get(lower.get(String(name).toLowerCase()));
  let total = 0;
  async function bytes(name) {
    const e = find(name);
    if (!e) return null;
    if (e.size > Epub.LIMITS.entry) throw err('tooBig', 'zip entry too big');
    const lo = e.off;
    if (u32(b, lo) !== 0x04034b50) throw err('corrupt', 'zip: bad local header');
    const start = lo + 30 + u16(b, lo + 26) + u16(b, lo + 28);
    const data = b.subarray(start, start + e.csize);
    let out;
    if (e.method === 0) out = data;
    else if (e.method === 8) out = await inflate(data, Epub.LIMITS.entry);
    else throw err('corrupt', 'zip: method ' + e.method);
    total += out.length;
    if (total > Epub.LIMITS.total) throw err('tooBig', 'zip total too big');
    return out;
  }
  return {
    names: () => [...entries.keys()],
    has: name => !!find(name),
    size: name => (find(name) || {}).size || 0,
    bytes,
    async text(name) { const d = await bytes(name); return d ? decodeText(d) : null; },
  };
};

// UTF-8 unless the XML declaration or a BOM says otherwise (UTF-16 EPUBs exist)
function decodeText(d) {
  if (d[0] === 0xFF && d[1] === 0xFE) return new TextDecoder('utf-16le').decode(d);
  if (d[0] === 0xFE && d[1] === 0xFF) return new TextDecoder('utf-16be').decode(d);
  const head = new TextDecoder('latin1').decode(d.subarray(0, 200));
  const m = /encoding=["']([\w-]+)["']/i.exec(head);
  try { return new TextDecoder(m ? m[1] : 'utf-8').decode(d); } catch (_) { return new TextDecoder('utf-8').decode(d); }
}

/* ---------- ZIP writer (EPUB: "mimetype" first and stored) ---------- */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(d) { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
Epub.crc32 = crc32;

async function deflate(data) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(data).catch(() => {}); w.close().catch(() => {});
    const parts = []; const r = cs.readable.getReader();
    for (;;) { const x = await r.read(); if (x.done) break; parts.push(x.value); }
    return concat(parts);
  } catch (_) { return null; }
}

// files: [{ name, data: Uint8Array | string, store?: true }] → Uint8Array of the ZIP
Epub.writeZip = async function (files) {
  const enc = new TextEncoder();
  const locals = [], centrals = []; let offset = 0;
  // DOS date/time of "now" (readers show it; content does not depend on it)
  const d = new Date();
  const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const name = enc.encode(f.name);
    const crc = crc32(raw);
    let body = raw, method = 0;
    if (!f.store && raw.length > 64) { const z = await deflate(raw); if (z && z.length < raw.length) { body = z; method = 8; } }
    const lh = new Uint8Array(30 + name.length); const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, method, true);
    lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, body.length, true); lv.setUint32(22, raw.length, true);
    lv.setUint16(26, name.length, true); lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length); const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true);
    cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, body.length, true); cv.setUint32(24, raw.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); ch.set(name, 46);
    locals.push(lh, body); centrals.push(ch);
    offset += lh.length + body.length;
  }
  const cdSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  return concat([...locals, ...centrals, end]);
};

/* ---------- Paths inside the EPUB ---------- */
// Resolves href (URL-encoded, maybe with #fragment) against the file it appears in → [path, fragment]
function resolve(fromFile, href) {
  const [h, frag = ''] = String(href || '').split('#');
  if (!h) return [fromFile, safeDecode(frag)];
  try {
    const u = new URL(h, 'https://epub.invalid/' + fromFile.split('/').map(encodeURIComponent).join('/'));
    if (u.host !== 'epub.invalid') return [null, ''];
    return [safeDecode(u.pathname.slice(1)), safeDecode(frag)];
  } catch (_) { return [null, '']; }
}
function safeDecode(s) { try { return decodeURIComponent(s); } catch (_) { return s; } }
Epub.resolve = resolve;

/* ---------- XML ---------- */
function parseXml(s) {
  const doc = new DOMParser().parseFromString(s.replace(/^\uFEFF/, ''), 'application/xml');
  return doc.getElementsByTagName('parsererror').length ? null : doc;
}
// Chapters: strict XHTML first; files with HTML entities or sloppy markup fall back to the HTML parser
// Event-handler attributes (onclick=…) are removed from the markup first: nothing would run in a parsed document,
// but Chrome reports each one as a CSP violation while parsing.
const HANDLER = /(<[a-zA-Z][^>]*?)\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/g;
function stripHandlers(s) {
  for (let i = 0; i < 20; i++) { const t = s.replace(HANDLER, '$1'); if (t === s) break; s = t; }
  return s;
}
function parseXhtml(s) {
  s = stripHandlers(s.replace(/^\uFEFF/, ''));
  const x = new DOMParser().parseFromString(s, 'application/xhtml+xml');
  if (!x.getElementsByTagName('parsererror').length && x.documentElement && x.documentElement.localName === 'html') return x;
  return new DOMParser().parseFromString(s, 'text/html');
}
// The OPF description may hold escaped HTML: keep only its text (parsed inertly, never put into the page)
const plainText = s => !/[<&]/.test(s) ? s : (new DOMParser().parseFromString(stripHandlers(s), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
const byLocal = (root, name) => [...root.getElementsByTagNameNS('*', name)];
const firstText = (root, name) => { const e = byLocal(root, name)[0]; return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };

/* ---------- Opening an EPUB ----------
   Returns { meta: { title, authors[], language, identifier, description }, spine: [{ path, type, linear }],
   toc: [{ title, path, frag, level, index }], cover: path | null, zip, opfPath }.
   index in toc = position in the spine (−1 if the target is not in the spine). */
Epub.open = async function (bytes) {
  if (!Epub.isZip(bytes)) throw err('notEpub', 'not a zip');
  const zip = Epub.openZip(bytes);
  if (zip.has('META-INF/encryption.xml')) {
    // Font obfuscation is harmless; any other encrypted resource means DRM
    const enc = parseXml(await zip.text('META-INF/encryption.xml') || '');
    const algos = enc ? byLocal(enc, 'EncryptionMethod').map(e => e.getAttribute('Algorithm') || '') : [];
    if (algos.some(a => !/obfuscation|font/i.test(a) && !/http:\/\/www\.idpf\.org\/2008\/embedding/.test(a))) throw err('drm', 'encrypted epub');
  }
  const container = parseXml(await zip.text('META-INF/container.xml') || '');
  let opfPath = container && byLocal(container, 'rootfile').map(r => r.getAttribute('full-path')).find(Boolean);
  if (!opfPath) opfPath = zip.names().find(n => /\.opf$/i.test(n));
  if (!opfPath) throw err('notEpub', 'no package document');
  const opf = parseXml(await zip.text(opfPath) || '');
  if (!opf) throw err('corrupt', 'package document unreadable');
  const md = byLocal(opf, 'metadata')[0] || opf;
  const meta = {
    title: firstText(md, 'title'),
    authors: byLocal(md, 'creator').map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean),
    language: firstText(md, 'language'),
    identifier: firstText(md, 'identifier'),
    description: plainText(firstText(md, 'description')),
  };
  const manifest = new Map();
  for (const it of byLocal(opf, 'item')) {
    const [path] = resolve(opfPath, it.getAttribute('href'));
    if (path) manifest.set(it.getAttribute('id'), { path, type: it.getAttribute('media-type') || '', props: (it.getAttribute('properties') || '').split(/\s+/) });
  }
  const spineEl = byLocal(opf, 'spine')[0];
  const spine = byLocal(opf, 'itemref').map(r => ({ item: manifest.get(r.getAttribute('idref')), linear: r.getAttribute('linear') !== 'no' }))
    .filter(s => s.item && /x?html|xml/i.test(s.item.type) && zip.has(s.item.path))
    .map(s => ({ path: s.item.path, type: s.item.type, linear: s.linear }));
  if (!spine.length) throw err('notEpub', 'empty spine');
  // Cover: EPUB 3 property, EPUB 2 <meta name="cover">, or an image item called "cover"
  let cover = [...manifest.values()].find(i => i.props.includes('cover-image'));
  if (!cover) {
    const m = byLocal(md, 'meta').find(e => e.getAttribute('name') === 'cover');
    if (m) cover = manifest.get(m.getAttribute('content'));
  }
  if (!cover) cover = [...manifest.entries()].find(([id, i]) => /^image\//.test(i.type) && /cover/i.test(id + i.path))?.[1];
  // Table of contents: EPUB 3 nav document, else NCX
  let toc = [];
  const nav = [...manifest.values()].find(i => i.props.includes('nav'));
  if (nav) toc = await navToc(zip, nav.path);
  if (!toc.length) {
    const ncx = manifest.get(spineEl && spineEl.getAttribute('toc')) || [...manifest.values()].find(i => /ncx/.test(i.type));
    if (ncx) toc = await ncxToc(zip, ncx.path);
  }
  const indexOf = new Map(spine.map((s, i) => [s.path, i]));
  toc = toc.map(e => ({ ...e, index: indexOf.has(e.path) ? indexOf.get(e.path) : -1 })).filter(e => e.title);
  return { meta, spine, toc, cover: cover && /^image\//.test(cover.type) && zip.has(cover.path) ? cover.path : null, zip, opfPath };
};

async function navToc(zip, path) {
  const doc = parseXhtml(await zip.text(path) || '');
  const navs = [...doc.getElementsByTagName('nav')];
  const nav = navs.find(n => /\btoc\b/.test(n.getAttribute('epub:type') || n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || '')) || navs[0];
  if (!nav) return [];
  const out = [];
  const walk = (ol, level) => {
    for (const li of ol.children) {
      if (li.localName !== 'li') continue;
      const a = [...li.children].find(c => c.localName === 'a' || c.localName === 'span');
      if (a) {
        const [p, frag] = a.getAttribute('href') ? resolve(path, a.getAttribute('href')) : [null, ''];
        if (p) out.push({ title: a.textContent.replace(/\s+/g, ' ').trim(), path: p, frag, level });
      }
      const sub = [...li.children].find(c => c.localName === 'ol' || c.localName === 'ul');
      if (sub && level < 6) walk(sub, level + 1);
    }
  };
  const top = [...nav.children].find(c => c.localName === 'ol' || c.localName === 'ul');
  if (top) walk(top, 0);
  return out;
}

async function ncxToc(zip, path) {
  const doc = parseXml(await zip.text(path) || '');
  if (!doc) return [];
  const out = [];
  const walk = (el, level) => {
    for (const np of el.children) {
      if (np.localName !== 'navPoint') continue;
      const label = [...np.children].find(c => c.localName === 'navLabel');
      const content = [...np.children].find(c => c.localName === 'content');
      const [p, frag] = content ? resolve(path, content.getAttribute('src')) : [null, ''];
      if (p) out.push({ title: label ? label.textContent.replace(/\s+/g, ' ').trim() : '', path: p, frag, level });
      if (level < 6) walk(np, level + 1);
    }
  };
  const map = byLocal(doc, 'navMap')[0];
  if (map) walk(map, 0);
  return out;
}

/* ---------- Safe chapter DOM ----------
   Never HTML from the file: an allow-list of elements is rebuilt in the target document, text via text nodes.
   Unknown elements are unwrapped (their content stays), dangerous ones dropped with their content. No style or
   class from the book (the app's typography rules), only alignment as a class. Ids get a prefix per section so
   links between sections work. Images through opts.image(path) → URL (blob:). */
const KEEP = new Set(('p div span h1 h2 h3 h4 h5 h6 em i b strong u s sub sup small big br hr blockquote pre code ul ol li dl dt dd ' +
  'table thead tbody tfoot tr td th caption figure figcaption img a section article header footer aside cite q abbr ruby rt rp mark del ins var kbd samp center').split(' '));
const DROP = new Set('script style head title link meta iframe object embed form input button select textarea audio video source track noscript template canvas math map area frame frameset applet base'.split(' '));
const BLOCKS = new Set('p div h1 h2 h3 h4 h5 h6 blockquote pre ul ol li dl dt dd table figure section article header footer aside hr center'.split(' '));
Epub.BLOCKS = BLOCKS;

Epub.alignClass = alignClass;
function alignClass(el) {
  const st = (el.getAttribute && el.getAttribute('style')) || '';
  const al = (el.getAttribute && el.getAttribute('align')) || '';
  const cls = (el.getAttribute && el.getAttribute('class')) || '';
  const m = /text-align\s*:\s*(center|right|end)/i.exec(st);
  const v = m ? m[1].toLowerCase() : al.toLowerCase() || (/\b(center|centered|centre|zentriert)\b/i.test(cls) ? 'center' : (/\bright\b/i.test(cls) ? 'right' : ''));
  return v === 'center' ? 'ta-c' : v === 'right' || v === 'end' ? 'ta-r' : '';
}

// opts: { doc (target document), section (index for id prefixes), path (file of the source), image(path) → url|null,
//         link(path, frag) → { section, id } | null (internal targets) }
Epub.sanitize = function (srcRoot, opts) {
  const doc = opts.doc || document;
  const frag = doc.createDocumentFragment();
  const pre = `s${opts.section}-`;
  const walk = (src, dst, depth) => {
    for (const n of [...src.childNodes]) {
      if (n.nodeType === 3) { dst.appendChild(doc.createTextNode(n.data)); continue; }
      if (n.nodeType !== 1) continue;
      let name = n.localName.toLowerCase();
      if (DROP.has(name)) continue;
      if (name === 'svg') {
        // Cover pages often wrap the picture in SVG: keep only the image
        const im = byLocal(n, 'image')[0];
        const href = im && (im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href'));
        if (href) appendImg(dst, href, n.textContent.trim());
        continue;
      }
      if (depth > 60) { dst.appendChild(doc.createTextNode(n.textContent)); continue; }
      if (name === 'img') { appendImg(dst, n.getAttribute('src'), n.getAttribute('alt') || ''); continue; }
      if (!KEEP.has(name)) { walk(n, dst, depth + 1); continue; }
      if (name === 'a' && !anchorUseful(n)) { walk(n, dst, depth + 1); continue; }
      if (name === 'center') name = 'div';
      if (name === 'big') name = 'span';
      const el = doc.createElement(name);
      const id = n.getAttribute('id') || (name === 'a' && n.getAttribute('name'));
      if (id) el.id = pre + id;
      const lang = n.getAttribute('lang') || n.getAttribute('xml:lang') || n.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'lang');
      if (lang && /^[a-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(lang)) el.lang = lang;
      const dir = n.getAttribute('dir');
      if (dir === 'rtl' || dir === 'ltr') el.dir = dir;
      const ac = n.localName.toLowerCase() === 'center' ? 'ta-c' : alignClass(n);
      if (ac) el.className = ac;
      if (name === 'td' || name === 'th') for (const a of ['colspan', 'rowspan']) { const v = parseInt(n.getAttribute(a), 10); if (v > 1 && v < 100) el.setAttribute(a, String(v)); }
      if (name === 'ol') { const st = parseInt(n.getAttribute('start'), 10); if (st) el.setAttribute('start', String(st)); }
      if (name === 'a') {
        const href = n.getAttribute('href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
        if (/^(https?:|mailto:)/i.test(href)) { el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; }
        else if (href && opts.link) {
          const [p, f] = resolve(opts.path, href);
          const target = p && opts.link(p, f);
          if (target) { el.href = '#'; el.dataset.section = String(target.section); if (target.id) el.dataset.target = target.id; }
        }
        const et = n.getAttribute('epub:type') || n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || '';
        if (/noteref/.test(et)) el.classList.add('noteref');
      }
      dst.appendChild(el);
      walk(n, el, depth + 1);
    }
  };
  // Links that lead nowhere (other wiki pages, missing files) only keep their text
  function anchorUseful(n) {
    if (n.getAttribute('id') || n.getAttribute('name')) return true;
    const href = n.getAttribute('href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
    if (/^(https?:|mailto:)/i.test(href)) return true;
    if (!href || !opts.link) return false;
    const [p, f] = resolve(opts.path, href);
    return !!(p && opts.link(p, f));
  }
  function appendImg(dst, src, alt) {
    if (!src || !opts.image) { if (alt) dst.appendChild(doc.createTextNode(alt)); return; }
    const [p] = resolve(opts.path, src);
    const url = p && opts.image(p);
    if (!url) { if (alt) dst.appendChild(doc.createTextNode(alt)); return; }
    const img = doc.createElement('img');
    img.src = url; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async';
    dst.appendChild(img);
  }
  walk(srcRoot, frag, 0);
  return frag;
};

// Loads one spine section: { body (Element of the parsed file), path }
Epub.section = async function (book, i) {
  const s = book.spine[i];
  if (!s) return null;
  const text = await book.zip.text(s.path);
  const doc = parseXhtml(text || '');
  return { body: doc.body || doc.getElementsByTagName('body')[0] || doc.documentElement, path: s.path };
};

// Plain text of a section (search, agents): block elements end a line
Epub.textOf = function (root) {
  const out = [];
  const walk = n => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) out.push(c.data);
      else if (c.nodeType === 1) {
        const name = c.localName.toLowerCase();
        if (DROP.has(name)) continue;
        if (name === 'br') { out.push('\n'); continue; }
        walk(c);
        if (BLOCKS.has(name)) out.push('\n');
      }
    }
  };
  walk(root);
  return out.join('').replace(/[ \t\r\f\v ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
};

/* ---------- Writing an EPUB 3 (with NCX for older readers) ----------
   book: { title, authors[], language, identifier, source, description, chapters: [{ title, nodes, hasHeading, sub: [{ title, id }] }] } where nodes is
   an Element whose children are already safe (from Epub.sanitize or built by the app). */
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
Epub.build = async function (book) {
  const ser = new XMLSerializer();
  const lang = xmlEsc(book.language || 'de');
  const id = xmlEsc(book.identifier || ('urn:uuid:' + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()))));
  const title = xmlEsc(book.title || 'Untitled');
  const css = 'body{font-family:serif;line-height:1.5;margin:0 4%}h1,h2,h3{text-align:center;line-height:1.25}p{margin:0 0 .6em;text-align:justify}.ta-c{text-align:center}.ta-r{text-align:right}blockquote{margin:1em 1.5em}\n';
  const files = [
    { name: 'mimetype', data: 'application/epub+zip', store: true },
    { name: 'META-INF/container.xml', data: '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n' },
    { name: 'OEBPS/style.css', data: css },
  ];
  const items = [], spine = [], navLis = [], ncxPoints = [];
  let order = 0;
  book.chapters.forEach((ch, i) => {
    const name = `chapter-${String(i + 1).padStart(3, '0')}.xhtml`;
    // XHTML: serialise each safe child in the XHTML namespace
    const holder = document.implementation.createDocument('http://www.w3.org/1999/xhtml', 'body', null);
    const body = holder.documentElement;
    if (ch.title && !ch.hasHeading) { const h = holder.createElementNS('http://www.w3.org/1999/xhtml', 'h2'); h.textContent = ch.title; body.appendChild(h); }
    for (const n of ch.nodes.childNodes) body.appendChild(holder.importNode(n, true));
    const inner = ser.serializeToString(body).replace(/^<body[^>]*>/, '').replace(/<\/body>$/, '').replace(/^<body[^>]*\/>$/, '');
    const chTitle = xmlEsc(ch.title || `${i + 1}`);
    files.push({ name: 'OEBPS/' + name, data: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">\n<head><meta charset="UTF-8"/><title>${chTitle}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>\n<body>${inner}</body>\n</html>\n` });
    items.push(`<item id="c${i + 1}" href="${name}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="c${i + 1}"/>`);
    // Entries inside the chapter (ch.sub: [{ title, id }], the id of an element in ch.nodes) nest below it
    const sub = (ch.sub || []).map(e => ({ title: xmlEsc(e.title), href: `${name}#${xmlEsc(e.id)}` }));
    navLis.push(`<li><a href="${name}">${chTitle}</a>${sub.length ? `<ol>${sub.map(e => `<li><a href="${e.href}">${e.title}</a></li>`).join('')}</ol>` : ''}</li>`);
    const point = (label, src) => `<navPoint id="n${++order}" playOrder="${order}"><navLabel><text>${label}</text></navLabel><content src="${src}"/>`;
    ncxPoints.push(point(chTitle, name) + sub.map(e => point(e.title, e.href) + '</navPoint>').join('') + '</navPoint>');
  });
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const authors = (book.authors || []).map((a, i) => `<dc:creator id="a${i + 1}">${xmlEsc(a)}</dc:creator>`).join('');
  files.push({ name: 'OEBPS/nav.xhtml', data: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">\n<head><meta charset="UTF-8"/><title>${title}</title></head>\n<body><nav epub:type="toc" id="toc"><h1>${title}</h1><ol>${navLis.join('')}</ol></nav></body>\n</html>\n` });
  files.push({ name: 'OEBPS/toc.ncx', data: `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${title}</text></docTitle><navMap>${ncxPoints.join('')}</navMap></ncx>\n` });
  files.push({ name: 'OEBPS/content.opf', data: `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="${lang}">\n<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title>${title}</dc:title>${authors}<dc:language>${lang}</dc:language>${book.source ? `<dc:source>${xmlEsc(book.source)}</dc:source>` : ''}${book.rights ? `<dc:rights>${xmlEsc(book.rights)}</dc:rights>` : ''}${book.description ? `<dc:description>${xmlEsc(book.description)}</dc:description>` : ''}<meta property="dcterms:modified">${modified}</meta></metadata>\n<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/>${items.join('')}</manifest>\n<spine toc="ncx">${spine.join('')}</spine>\n</package>\n` });
  return Epub.writeZip(files);
};
})();
