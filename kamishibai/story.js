/* Kamishibai – reading a story from a ZIP file (or picked files) and writing one back – window.Kami. No DOM.

   A story: { title, credit, lang ('de' | 'en'), pages: [{ file: File (picture), text }] }

   ZIP / files (rules in the help of the app):
     story.json (or geschichte.json)  { "title": "…", "credit": "…", "lang": "de",
                                        "pages": [ { "image": "01.jpg", "text": "…" }, … ] } – order and texts;
                                      without it:
     pictures (JPG, PNG, WebP, GIF, AVIF) in the natural order of their names (2 before 10), the text of a picture
     in a .txt of the same name (01.jpg → 01.txt), title in titel.txt / title.txt (first line; the lines after it
     become the credit, e.g. who drew the pictures). Without a title: the name of the ZIP file.
   One folder around everything (a zipped folder) is ignored, as are __MACOSX and hidden files.
   ZIP: stored (0) and deflate (8), no encryption, no ZIP64; deflate via DecompressionStream('deflate-raw').
   Text files: UTF-8 (with or without BOM), otherwise Windows-1252.

   Kami.read(input, name) → { title, credit, lang, pages, skipped }   input: ArrayBuffer (ZIP) or [File]
       skipped = pictures that story.json does not list. Errors: Error with .code
       'noZip' | 'zip64' | 'badZip' | 'zipMethod' | 'encrypted' | 'noInflate' | 'noPictures' | 'badJson' | 'missing'
       (.n = file name) | 'tooBig' | 'tooMany'
   Kami.zip(story) → Blob   story.json + pictures 01.jpg … (stored, UTF-8 names) – reads back with Kami.read
   Kami.clean(text, max) · Kami.LIMITS · Kami.natCmp(a, b) · Kami.crc32(bytes) */
'use strict';
window.Kami = (() => {
  const LIMITS = { zip: 500 * 1024 * 1024, picture: 40 * 1024 * 1024, pages: 200, text: 20000, title: 200, credit: 1000 };
  const IMG = /\.(jpe?g|png|webp|gif|avif)$/i;
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
  const fail = (code, extra) => Object.assign(new Error(code), { code }, extra);
  const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const natCmp = (a, b) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);
  /** Text without control characters, at most max characters, line ends as \n */
  const clean = (s, max) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);

  /* ---------- ZIP reading (central directory) ---------- */
  const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';
  function decodeName(bytes, utf8) {
    if (utf8) return new TextDecoder().decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (_) { return [...bytes].map(b => (b < 128 ? String.fromCharCode(b) : CP437[b - 128])).join(''); }  // old Windows ZIPs
  }
  function zipEntries(buf) {
    const dv = new DataView(buf), n = buf.byteLength;
    let eocd = -1;
    for (let i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw fail('noZip');
    const count = dv.getUint16(eocd + 10, true), start = dv.getUint32(eocd + 16, true);
    if (start === 0xffffffff || count === 0xffff) throw fail('zip64');
    const out = [];
    let p = start;
    for (let k = 0; k < count; k++) {
      if (p + 46 > n || dv.getUint32(p, true) !== 0x02014b50) throw fail('badZip');
      const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true), size = dv.getUint32(p + 24, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      const offset = dv.getUint32(p + 42, true);
      const name = decodeName(new Uint8Array(buf, p + 46, nl), !!(flags & 0x800)).replace(/\\/g, '/');
      if (!name.endsWith('/')) out.push({ name, method, size, csize, offset, encrypted: !!(flags & 1) });
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function zipRead(buf, e) {
    if (e.encrypted) throw fail('encrypted');
    const dv = new DataView(buf);
    if (e.offset + 30 > buf.byteLength || dv.getUint32(e.offset, true) !== 0x04034b50) throw fail('badZip');
    const start = e.offset + 30 + dv.getUint16(e.offset + 26, true) + dv.getUint16(e.offset + 28, true);
    if (start + e.csize > buf.byteLength) throw fail('badZip');
    const raw = new Uint8Array(buf, start, e.csize);
    if (e.method === 0) return raw.slice();
    if (e.method !== 8) throw fail('zipMethod');
    if (typeof DecompressionStream !== 'function') throw fail('noInflate');
    try {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (_) { throw fail('badZip'); }
  }

  /* ---------- Text files ---------- */
  function decodeText(bytes) {
    let b = bytes;
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) b = b.subarray(3);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch (_) { return new TextDecoder('windows-1252').decode(b); }
  }
  const lower = s => s.toLowerCase();
  const stemOf = path => path.replace(/\.[^./]+$/, '');
  const baseOf = path => path.split('/').pop();
  const titleFromName = name => clean(String(name || '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' '), LIMITS.title);

  /** Entries as { path, size, read() → Uint8Array } – from a ZIP or from picked files */
  function entriesOf(input) {
    if (input instanceof ArrayBuffer) {
      if (input.byteLength > LIMITS.zip) throw fail('tooBig');
      return zipEntries(input).map(e => ({ path: e.name, size: e.size, read: () => zipRead(input, e) }));
    }
    return [...input].map(f => ({ path: f.name, size: f.size, read: async () => new Uint8Array(await f.arrayBuffer()) }));
  }

  async function read(input, name = '') {
    let list = entriesOf(input).filter(e => !/(^|\/)(__MACOSX|\.[^/]*|Thumbs\.db|desktop\.ini)(\/|$)/i.test(e.path));
    // one folder around everything (a zipped folder): drop it
    const tops = new Set(list.map(e => (e.path.includes('/') ? e.path.split('/')[0] : '')));
    if (tops.size === 1 && !tops.has('')) { const cut = [...tops][0].length + 1; list = list.map(e => Object.assign({}, e, { path: e.path.slice(cut) })); }
    const byPath = new Map(list.map(e => [lower(e.path), e]));
    const pictures = list.filter(e => IMG.test(e.path)).sort((a, b) => natCmp(a.path, b.path));
    const readText = async e => decodeText(await e.read());
    const picture = async e => {
      if (e.size > LIMITS.picture) throw fail('tooBig', { n: baseOf(e.path) });
      const ext = lower(e.path.split('.').pop());
      return new File([await e.read()], baseOf(e.path), { type: MIME[ext] || 'application/octet-stream' });
    };
    const story = { title: '', credit: '', lang: '', pages: [], skipped: 0 };
    const json = byPath.get('story.json') || byPath.get('geschichte.json');
    if (json) {
      let data;
      try { data = JSON.parse(await readText(json)); } catch (_) { throw fail('badJson'); }
      if (!data || typeof data !== 'object' || !Array.isArray(data.pages)) throw fail('badJson');
      story.title = clean(data.title, LIMITS.title);
      story.credit = clean(data.credit ?? data.source ?? data.copyright, LIMITS.credit);
      story.lang = data.lang === 'en' || data.lang === 'de' ? data.lang : '';
      if (data.pages.length > LIMITS.pages) throw fail('tooMany');
      const used = new Set();
      for (const p of data.pages) {
        const ref = typeof p === 'string' ? p : p && (p.image ?? p.img ?? p.file);
        if (typeof ref !== 'string' || !ref.trim()) throw fail('badJson');
        const key = lower(ref.trim().replace(/\\/g, '/').replace(/^\.?\//, ''));
        const e = byPath.get(key) || pictures.find(x => lower(baseOf(x.path)) === lower(baseOf(key)));
        if (!e || !IMG.test(e.path)) throw fail('missing', { n: baseOf(ref) });
        used.add(e);
        story.pages.push({ file: await picture(e), text: clean(p && typeof p === 'object' ? p.text : '', LIMITS.text) });
      }
      story.skipped = pictures.filter(e => !used.has(e)).length;
    } else {
      if (pictures.length > LIMITS.pages) throw fail('tooMany');
      for (const e of pictures) {
        const txt = byPath.get(lower(stemOf(e.path)) + '.txt');
        story.pages.push({ file: await picture(e), text: txt ? clean(await readText(txt), LIMITS.text) : '' });
      }
      const head = byPath.get('titel.txt') || byPath.get('title.txt');
      if (head) {
        const lines = (await readText(head)).replace(/\r\n?/g, '\n').split('\n');
        const i = lines.findIndex(l => l.trim());
        if (i >= 0) { story.title = clean(lines[i], LIMITS.title); story.credit = clean(lines.slice(i + 1).join('\n'), LIMITS.credit); }
      }
    }
    if (!story.pages.length) throw fail('noPictures');
    if (!story.title) story.title = titleFromName(name);
    return story;
  }

  /* ---------- ZIP writing (stored, UTF-8 names) ---------- */
  let crcTable = null;
  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    }
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function zipBlob(files, date = new Date()) {
    const enc = new TextEncoder(), parts = [], central = [];
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data, crc = crc32(data);
      const head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x800, true); head.setUint16(8, 0, true);
      head.setUint16(10, time, true); head.setUint16(12, day, true); head.setUint32(14, crc, true);
      head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, name.length, true);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x800, true);
      cen.setUint16(12, time, true); cen.setUint16(14, day, true); cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, name.length, true);
      cen.setUint32(42, offset, true);
      parts.push(head, name, data);
      central.push(cen, name);
      offset += 30 + name.length + data.length;
    }
    const size = central.reduce((s, x) => s + x.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  async function zip(story) {
    const w = String(story.pages.length).length < 2 ? 2 : String(story.pages.length).length;
    const files = [], pages = [];
    for (let i = 0; i < story.pages.length; i++) {
      const p = story.pages[i];
      const name = String(i + 1).padStart(w, '0') + '.' + (EXT[p.file.type] || lower(p.file.name.split('.').pop() || 'jpg'));
      files.push({ name, data: new Uint8Array(await p.file.arrayBuffer()) });
      pages.push({ image: name, text: p.text || '' });
    }
    const json = { title: story.title || '', credit: story.credit || '', lang: story.lang || 'de', pages };
    files.unshift({ name: 'story.json', data: new TextEncoder().encode(JSON.stringify(json, null, 2) + '\n') });
    return zipBlob(files);
  }

  return { read, zip, clean, natCmp, crc32, LIMITS, IMG };
})();
