// assets/shared/zip.js – reading and writing ZIP files (used by EPUB, Office, image and catalogue readers).
// The files are checked with node:zlib and the bytes written down in the ZIP specification, not with the module itself.
import { inflateRawSync, deflateRawSync, crc32 } from 'node:zlib';
import { test, expect } from './helpers.mjs';

// A ZIP built by hand: [{ name (Buffer or string), data, method, flags, csize, junk }]
function build(files) {
  const locals = [], dir = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name), data = Buffer.from(f.data || ''), method = f.method ?? 0;
    const body = f.body || (method === 8 ? deflateRawSync(data) : data), csize = f.csize ?? body.length;
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); common.writeUInt16LE(f.flags ?? 0x800, 2); common.writeUInt16LE(method, 4);
    common.writeUInt32LE(crc32(data), 10); common.writeUInt32LE(csize, 14); common.writeUInt32LE(f.size ?? data.length, 18); common.writeUInt16LE(name.length, 22);
    const rest = Buffer.alloc(14); rest.writeUInt32LE(off, 10);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, name, body]);
    locals.push(local); off += local.length;
    dir.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, rest, name]));
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}
// Every entry as text, or the error code
const readAll = (page, buf) => page.evaluate(async b => {
  const blob = new Blob([new Uint8Array(b)]);
  try {
    const out = {};
    for (const e of await Zip.list(blob)) out[e.name] = await Zip.read(blob, e).then(x => x.text(), x => 'error ' + x.code);
    return out;
  } catch (e) { return 'error ' + e.code; }
}, [...buf]);

test.beforeEach(async ({ page }) => {
  await page.goto('/template/');
  await page.addScriptTag({ url: '/assets/shared/zip.js' });
});

test('reads stored and compressed entries, old and new names; folders are left out', async ({ page }) => {
  const long = 'Hallo Welt. '.repeat(500);
  expect(await readAll(page, build([
    { name: 'a.txt', data: 'eins' }, { name: 'ordner/' }, { name: 'ordner/ü.txt', data: long, method: 8 },
    { name: Buffer.from([0x81, 0x2e, 0x74]), data: 'cp437', flags: 0 }, { name: 'ä.t', data: 'utf8 ohne Kennung', flags: 0 }, { name: 'x\\y.t', data: 'win' },
  ]))).toEqual({ 'a.txt': 'eins', 'ordner/ü.txt': long, 'ü.t': 'cp437', 'ä.t': 'utf8 ohne Kennung', 'x/y.t': 'win' });
});

test('errors as codes', async ({ page }) => {
  expect(await readAll(page, Buffer.from('kein ZIP, nur ein Text der lang genug ist'))).toBe('error noZip');
  expect(await readAll(page, build([
    { name: 'pw', data: 'x', flags: 1 }, { name: 'lzma', data: 'x', method: 14 }, { name: 'kaputt', data: 'x', method: 8, body: Buffer.from([0xff, 0xff, 0xff]) }, { name: 'kurz', data: 'x', csize: 5000 },
  ]))).toEqual({ pw: 'error encrypted', lzma: 'error zipMethod', kaputt: 'error badZip', kurz: 'error badZip' });
  const zip64 = build([{ name: 'a', data: 'x' }]); zip64.writeUInt32LE(0xffffffff, zip64.length - 6);
  expect(await readAll(page, zip64)).toBe('error zip64');
  const dir = build([{ name: 'a', data: 'x' }]); dir[dir.length - 22 - 47] = 0;   // signature of the directory entry
  expect(await readAll(page, dir)).toBe('error badZip');
});

test('documents: names in any case, limits against zip bombs', async ({ page }) => {
  const buf = build([{ name: '/Word/Document.xml', data: '<a/>', method: 8 }, { name: 'bombe', data: Buffer.alloc(300000), method: 8, size: 10 }, { name: 'b', data: 'y'.repeat(900) }]);
  expect(await page.evaluate(async b => {
    const z = await Zip.open(new Uint8Array(b), { entry: 1000, total: 1800 });
    const code = p => p.then(() => 'ok', e => e.code);
    return { names: z.names(), has: z.has('word/document.XML'), size: z.size('b'), text: await z.text('word/document.xml'), none: await z.text('fehlt'),
      bomb: await code(z.bytes('bombe')), once: await code(z.bytes('b')), twice: await code(z.bytes('b')) };
  }, [...buf])).toEqual({ names: ['Word/Document.xml', 'bombe', 'b'], has: true, size: 900, text: '<a/>', none: null, bomb: 'tooBig', once: 'ok', twice: 'tooBig' });
  expect(await page.evaluate(() => Zip.open(new Uint8Array(50), { entry: 1, total: 1 }).catch(e => e.code))).toBe('corrupt');
});

test('writes files other programs can read', async ({ page }) => {
  const text = 'Übung '.repeat(100);
  const b = Buffer.from(await page.evaluate(async s => [...new Uint8Array(await (await Zip.write([
    { name: 'mimetype', data: 'x'.repeat(100), store: true }, { name: 'ü.txt', data: s }, { name: 'b.bin', data: new Blob([new Uint8Array([1, 2, 3])]) },
  ], { deflate: true })).arrayBuffer())], text));
  const end = b.length - 22;
  expect([b.toString('latin1', end, end + 4), b.readUInt16LE(end + 10)]).toEqual(['PK\x05\x06', 3]);
  const files = {};
  let p = b.readUInt32LE(end + 16);
  expect(p + b.readUInt32LE(end + 12)).toBe(end);
  for (let i = 0; i < 3; i++) {
    expect(b.toString('latin1', p, p + 4)).toBe('PK\x01\x02');
    const n = b.readUInt16LE(p + 28), name = b.toString('utf8', p + 46, p + 46 + n), off = b.readUInt32LE(p + 42);
    // the local header says the same as the directory
    expect(b.toString('latin1', off, off + 4)).toBe('PK\x03\x04');
    expect(b.subarray(off + 4, off + 30)).toEqual(b.subarray(p + 6, p + 32));
    const method = b.readUInt16LE(p + 10), body = b.subarray(off + 30 + n, off + 30 + n + b.readUInt32LE(p + 20));
    const data = method ? inflateRawSync(body) : body;
    expect([data.length, crc32(data)]).toEqual([b.readUInt32LE(p + 24), b.readUInt32LE(p + 16)]);
    files[name] = [method, data.toString('utf8')];
    p += 46 + n;
  }
  expect(files).toEqual({ mimetype: [0, 'x'.repeat(100)], 'ü.txt': [8, text], 'b.bin': [0, '\x01\x02\x03'] });
});
