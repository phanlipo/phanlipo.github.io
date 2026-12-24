/* ZIP files without a library – page and worker, no DOM: self.Zip.
     Zip.is(blob)                         starts like a ZIP file?
     Zip.list(blob)                       → [{ name, method, size, csize, offset, encrypted }], folders left out; reads
                                          only the central directory (big files are not loaded as a whole)
     Zip.read(blob, entry, type)          contents of one entry as a Blob
     Zip.open(bytes, { entry, total })    documents that are ZIP files (EPUB, Office): { names(), has(name), size(name),
                                          bytes(name), text(name) }, names in any case, null if missing. Forgiving with damaged files
                                          (what can be read is read) and limited against zip bombs: entry/total = most
                                          unpacked bytes of one file/of all. Codes only: 'corrupt' | 'tooBig' | 'oldBrowser'
     Zip.write([{ name, data, store }], { deflate })  → Blob; data: string, Uint8Array or Blob; deflate: compress what
                                          gets smaller (not entries with store)
   Stored (0) and deflate (8, DecompressionStream), no ZIP64. Errors: Error with .code (= message)
   'noZip' | 'zip64' | 'badZip' | 'zipMethod' | 'encrypted' | 'noInflate' */
(function (root) {
  'use strict';
  const LOCAL = 0x04034b50, CENTRAL = 0x02014b50, END = 0x06054b50;
  const fail = code => Object.assign(new Error(code), { code });
  // A file is a Blob (only the parts needed are read) or, for documents, a Uint8Array that is in memory anyway
  const sizeOf = src => (src instanceof Blob ? src.size : src.length);
  const view = async (src, from, to) => {
    if (src instanceof Blob) return new DataView(await src.slice(from, to).arrayBuffer());
    const b = src.subarray(from, to);
    return new DataView(b.buffer, b.byteOffset, b.length);
  };
  const u16 = (v, o) => v.getUint16(o, true), u32 = (v, o) => v.getUint32(o, true);

  /* ---------- Reading ---------- */
  // Names without the UTF-8 mark: UTF-8 if valid, otherwise the old DOS code page (Windows ZIPs)
  const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';
  function decodeName(bytes, utf8) {
    try { return new TextDecoder('utf-8', { fatal: !utf8 }).decode(bytes); }
    catch (_) { return [...bytes].map(b => (b < 128 ? String.fromCharCode(b) : CP437[b - 128])).join(''); }
  }
  async function is(blob) {
    if (blob.size < 4) return false;
    const sig = u32(await view(blob, 0, 4), 0);
    return sig === LOCAL || sig === END;
  }
  async function list(src, { lenient = false } = {}) {
    // End of the central directory: in the last 22 bytes + comment (up to 64 KB)
    const tail = await view(src, Math.max(0, sizeOf(src) - 65557), sizeOf(src));
    let end = tail.byteLength - 22;
    while (end >= 0 && u32(tail, end) !== END) end--;
    if (end < 0) throw fail('noZip');
    const count = u16(tail, end + 10), size = u32(tail, end + 12), start = u32(tail, end + 16);
    if (count === 0xffff || start === 0xffffffff) throw fail('zip64');
    const dir = await view(src, start, lenient ? sizeOf(src) : start + size), out = [];
    for (let k = 0, p = 0; k < count; k++) {
      if (p + 46 > dir.byteLength || u32(dir, p) !== CENTRAL) { if (lenient) break; throw fail('badZip'); }
      const flags = u16(dir, p + 8), nameLen = u16(dir, p + 28);
      const e = { method: u16(dir, p + 10), csize: u32(dir, p + 20), size: u32(dir, p + 24), offset: u32(dir, p + 42), encrypted: !!(flags & 1) };
      if (e.csize === 0xffffffff || e.offset === 0xffffffff) throw fail('zip64');
      const name = decodeName(new Uint8Array(dir.buffer, dir.byteOffset + p + 46, Math.min(nameLen, dir.byteLength - p - 46)), !!(flags & 0x800)).replace(/\\/g, '/');
      if (!name.endsWith('/')) out.push({ name, ...e });
      p += 46 + nameLen + u16(dir, p + 30) + u16(dir, p + 32);
    }
    return out;
  }
  // The packed bytes of an entry as a slice of the file
  async function packed(src, e, lenient) {
    if (e.encrypted) throw fail('encrypted');
    const head = await view(src, e.offset, e.offset + 30);
    if (head.byteLength < 30 || u32(head, 0) !== LOCAL) throw fail('badZip');
    const start = e.offset + 30 + u16(head, 26) + u16(head, 28);
    if (!lenient && start + e.csize > sizeOf(src)) throw fail('badZip');
    if (e.method !== 0 && e.method !== 8) throw fail('zipMethod');
    if (e.method === 8 && typeof DecompressionStream !== 'function') throw fail('noInflate');
    return src instanceof Blob ? src.slice(start, start + e.csize) : src.subarray(start, start + e.csize);
  }
  const inflated = data => new Response(data).body.pipeThrough(new DecompressionStream('deflate-raw'));
  async function read(blob, e, type = '') {
    const raw = await packed(blob, e);
    if (e.method === 0) return new Blob([raw], { type });
    try { return new Blob([await new Response(inflated(raw)).arrayBuffer()], { type }); }
    catch (_) { throw fail('badZip'); }
  }

  /* ---------- Documents ---------- */
  async function open(bytes, limits) {
    const files = new Map();
    const key = name => String(name).replace(/^\/+/, '').toLowerCase();
    // One kind of message for the reader of a document, whatever is wrong with the ZIP inside
    const doc = e => fail(e.code === 'noInflate' ? 'oldBrowser' : e.code === 'tooBig' ? 'tooBig' : 'corrupt');
    try { for (const e of await list(bytes, { lenient: true })) files.set(key(e.name), { ...e, name: e.name.replace(/^\/+/, '') }); }
    catch (e) { throw doc(e); }
    let total = 0;
    async function unpack(e) {
      if (e.size > limits.entry) throw fail('tooBig');
      const raw = await packed(bytes, e, true);
      if (e.method === 0) return raw;
      const reader = inflated(raw).getReader(), parts = [];
      let len = 0;
      for (;;) {
        let r;
        try { r = await reader.read(); } catch (_) { if (len) break; throw fail('badZip'); }
        if (r.done) break;
        parts.push(r.value); len += r.value.length;
        if (len > limits.entry) { reader.cancel().catch(() => {}); throw fail('tooBig'); }
      }
      const out = new Uint8Array(len);
      parts.reduce((o, p) => { out.set(p, o); return o + p.length; }, 0);
      return out;
    }
    const zip = {
      names: () => [...files.values()].map(e => e.name),
      has: name => files.has(key(name)),
      size: name => (files.get(key(name)) || { size: 0 }).size,
      async bytes(name) {
        const e = files.get(key(name));
        if (!e) return null;
        try {
          const out = await unpack(e);
          total += out.length;
          if (total > limits.total) throw fail('tooBig');
          return out;
        } catch (x) { throw doc(x); }
      },
      async text(name) { const b = await zip.bytes(name); return b && new TextDecoder().decode(b); },
    };
    return zip;
  }

  /* ---------- Writing ---------- */
  let table = null;
  function crc32(bytes) {
    table ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
    let c = ~0;
    for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  async function write(files, { deflate = false } = {}) {
    const d = new Date(), enc = new TextEncoder(), parts = [], central = [];
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
      let body = data, method = 0;
      if (deflate && !f.store && data.length > 64 && typeof CompressionStream === 'function') {
        const small = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
        if (small.length < data.length) { body = small; method = 8; }
      }
      // The same 26 bytes stand in front of the file and in the central directory: version, UTF-8 names, method, time, sizes
      const info = new DataView(new ArrayBuffer(26));
      [20, 0x800, method, time, date].forEach((x, i) => info.setUint16(2 * i, x, true));
      [crc32(data), body.length, data.length].forEach((x, i) => info.setUint32(10 + 4 * i, x, true));
      info.setUint16(22, name.length, true);
      const sig = (n, extra) => { const v = new DataView(new ArrayBuffer(4 + extra)); v.setUint32(0, n, true); if (extra) v.setUint16(4, 20, true); return v; };
      const rest = new DataView(new ArrayBuffer(14));   // comment, disk, attributes: none; where the file starts
      rest.setUint32(10, offset, true);
      parts.push(sig(LOCAL, 0), info, name, body);
      central.push(sig(CENTRAL, 2), info, rest, name);
      offset += 30 + name.length + body.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, END, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, central.reduce((n, x) => n + x.byteLength, 0), true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  root.Zip = { is, list, read, open, write };
})(self);
