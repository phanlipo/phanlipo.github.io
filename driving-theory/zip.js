/* Führerschein-Theorie: reads a ZIP file (catalogue with images and films) – no DOM, window.DrivingZip.
   Reads the central directory, then each entry as a slice of the File (nothing is loaded as a whole).
   Entries "stored" (no compression, as the catalogue fetcher writes them) always work; "deflate" only where the
   browser has DecompressionStream('deflate-raw'). Errors are thrown as codes: zip, zip64, method. */
(function () {
  'use strict';
  const u16 = (v, o) => v.getUint16(o, true), u32 = (v, o) => v.getUint32(o, true);
  const view = async blob => new DataView(await blob.arrayBuffer());

  /** → [{ name, method, size, csize, offset }] */
  async function list(file) {
    // End of central directory: in the last 64 KB + 22 bytes (comment up to 64 KB)
    const tailStart = Math.max(0, file.size - 65557);
    const tail = await view(file.slice(tailStart));
    let eocd = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('zip');
    const count = u16(tail, eocd + 10), cdSize = u32(tail, eocd + 12), cdOffset = u32(tail, eocd + 16);
    if (count === 0xffff || cdOffset === 0xffffffff) throw new Error('zip64');
    if (cdOffset + cdSize > file.size) throw new Error('zip');
    const cd = await view(file.slice(cdOffset, cdOffset + cdSize));
    const dec = new TextDecoder();
    const entries = [];
    let p = 0;
    for (let n = 0; n < count; n++) {
      if (p + 46 > cd.byteLength || u32(cd, p) !== 0x02014b50) throw new Error('zip');
      const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
      const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
      entries.push({ name, method: u16(cd, p + 10), csize: u32(cd, p + 20), size: u32(cd, p + 24), offset: u32(cd, p + 42) });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  /** Contents of one entry as a Blob (type: optional MIME type) */
  async function read(file, entry, type = '') {
    const head = await view(file.slice(entry.offset, entry.offset + 30));
    if (u32(head, 0) !== 0x04034b50) throw new Error('zip');
    const start = entry.offset + 30 + u16(head, 26) + u16(head, 28);
    const raw = file.slice(start, start + entry.csize);
    if (entry.method === 0) return new Blob([raw], { type });
    if (entry.method === 8 && typeof DecompressionStream === 'function') {
      try {
        const stream = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Blob([await new Response(stream).arrayBuffer()], { type });
      } catch { throw new Error('method'); }
    }
    throw new Error('method');
  }

  /** Is this a ZIP file? (first bytes "PK\x03\x04", or an empty archive "PK\x05\x06") */
  async function isZip(file) {
    if (file.size < 22) return false;
    const v = await view(file.slice(0, 4));
    return u32(v, 0) === 0x04034b50 || u32(v, 0) === 0x06054b50;
  }

  window.DrivingZip = { list, read, isZip };
})();
