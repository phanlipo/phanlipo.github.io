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
   ZIP: assets/shared/zip.js.
   Text files: UTF-8 (with or without BOM), otherwise Windows-1252.

   Kami.read(input, name) → { title, credit, lang, pages, skipped }   input: ZIP (File/Blob) or [File]
       skipped = pictures that story.json does not list. Errors: Error with .code
       'noZip' | 'zip64' | 'badZip' | 'zipMethod' | 'encrypted' | 'noInflate' | 'noPictures' | 'badJson' | 'missing'
       (.n = file name) | 'tooBig' | 'tooMany'
   Kami.zip(story) → Blob   story.json + pictures 01.jpg … (stored, UTF-8 names) – reads back with Kami.read
   Kami.clean(text, max) · Kami.LIMITS · Kami.natCmp(a, b) */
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

  /** Entries as { path, size, read() → Blob } – from a ZIP or from picked files */
  async function entriesOf(input) {
    if (Array.isArray(input)) return input.map(f => ({ path: f.name, size: f.size, read: async () => f }));
    if (input.size > LIMITS.zip) throw fail('tooBig');
    return (await Zip.list(input)).map(e => ({ path: e.name, size: e.size, read: () => Zip.read(input, e) }));
  }

  async function read(input, name = '') {
    let list = (await entriesOf(input)).filter(e => !/(^|\/)(__MACOSX|\.[^/]*|Thumbs\.db|desktop\.ini)(\/|$)/i.test(e.path));
    // one folder around everything (a zipped folder): drop it
    const tops = new Set(list.map(e => (e.path.includes('/') ? e.path.split('/')[0] : '')));
    if (tops.size === 1 && !tops.has('')) { const cut = [...tops][0].length + 1; list = list.map(e => Object.assign({}, e, { path: e.path.slice(cut) })); }
    const byPath = new Map(list.map(e => [lower(e.path), e]));
    const pictures = list.filter(e => IMG.test(e.path)).sort((a, b) => natCmp(a.path, b.path));
    const readText = async e => decodeText(new Uint8Array(await (await e.read()).arrayBuffer()));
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

  async function zip(story) {
    const w = String(story.pages.length).length < 2 ? 2 : String(story.pages.length).length;
    const files = [], pages = [];
    for (let i = 0; i < story.pages.length; i++) {
      const p = story.pages[i];
      const name = String(i + 1).padStart(w, '0') + '.' + (EXT[p.file.type] || lower(p.file.name.split('.').pop() || 'jpg'));
      files.push({ name, data: p.file });
      pages.push({ image: name, text: p.text || '' });
    }
    const json = { title: story.title || '', credit: story.credit || '', lang: story.lang || 'de', pages };
    files.unshift({ name: 'story.json', data: JSON.stringify(json, null, 2) + '\n' });
    return Zip.write(files);
  }

  return { read, zip, clean, natCmp, LIMITS, IMG };
})();
