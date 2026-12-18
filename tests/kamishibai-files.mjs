// Test files for Kamishibai: single-colour PNG pictures and ZIP files built here, independent of the app's own ZIP code.
import { deflateSync, deflateRawSync, crc32 } from 'node:zlib';

/** PNG of w × h pixels in one colour [r, g, b] */
export function png(w, h, [r, g, b]) {
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) row.set([r, g, b], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** ZIP of [{ name, data (Buffer | string), store?, utf8? = true }] – deflate unless store, names UTF-8 (flag 11) unless utf8: false (then CP437 bytes) */
export function zip(files) {
  const locals = [], central = [];
  let offset = 0;
  for (const f of files) {
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8');
    const name = f.utf8 === false ? Buffer.from(f.name.replace(/ä/g, '\x84').replace(/ö/g, '\x94').replace(/ü/g, '\x81').replace(/Ü/g, '\x9a'), 'latin1') : Buffer.from(f.name, 'utf8');
    const body = f.store ? data : deflateRawSync(data);
    const flags = f.utf8 === false ? 0 : 0x800, method = f.store ? 0 : 8, crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, name, body); central.push(ch, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// Pictures told apart by size and colour
export const RED = [220, 30, 30], BLUE = [30, 60, 220], GREEN = [30, 170, 60], YELLOW = [240, 200, 20];
export const PICS = {
  red: png(60, 40, RED),      // wide
  blue: png(40, 60, BLUE),    // tall
  green: png(50, 50, GREEN),  // square
  yellow: png(64, 32, YELLOW),
};

/** The test story: a zipped folder, names sorted naturally (2 before 10), texts as .txt (one in Windows-1252), title file, junk */
export const STORY_ZIP = zip([
  { name: 'Der Bär/10.png', data: PICS.green },
  { name: 'Der Bär/2.png', data: PICS.blue, store: true },
  { name: 'Der Bär/1.png', data: PICS.red },
  { name: 'Der Bär/1.txt', data: '\ufeffEs war einmal ein Bär. Er hatte Hunger.' },
  { name: 'Der Bär/2.txt', data: Buffer.from('Der Bär fand Honig.\r\n\r\nDann schlief er.', 'latin1') },
  { name: 'Der Bär/titel.txt', data: 'Der Bär im Wald\nBilder: Anna Muster\n' },
  { name: '__MACOSX/Der Bär/._1.png', data: 'junk' },
  { name: 'Der Bär/.DS_Store', data: 'junk' },
]);
export const zipFile = (name, buffer) => ({ name, mimeType: 'application/zip', buffer });
