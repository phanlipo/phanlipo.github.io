// Fakes for Objekte erkennen (object-finder.spec.mjs, webmcp.spec.mjs): detection worker and a test photo.
import { deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const MEDIAPIPE = JSON.parse(readFileSync(new URL('../scripts/vendor.json', import.meta.url), 'utf8')).mediapipe.version;

export const URL_ = '/object-finder/';
export const LS = 'object-finder.settings.v1';
export const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';

// What the fake detector "finds" (boxes as fractions of the picture):
// a person on the left (sure), a cup bottom right (unsure, 45 %) and a dog at the top (30 %, below the default 40 %)
export const OBJECTS = [
  { label: 'cup', score: 0.45, x: 0.7, y: 0.7, w: 0.2, h: 0.2 },
  { label: 'person', score: 0.91, x: 0.05, y: 0.3, w: 0.2, h: 0.4 },
  { label: 'dog', score: 0.3, x: 0.4, y: 0.05, w: 0.2, h: 0.2 },
];
// Modes: 'ok', 'fail' (download fails), 'engine' (the engine does not start)
const FAKE_WORKER = `
const MODE = %MODE%, OBJECTS = %OBJECTS%;
let ready = false;
self.onmessage = ({ data }) => {
  if (data.type === 'load') {
    if (MODE === 'fail') return setTimeout(() => self.postMessage({ type: 'error', code: 'download', message: 'offline' }), 30);
    if (MODE === 'engine') return setTimeout(() => self.postMessage({ type: 'error', code: 'engine', message: 'no wasm' }), 30);
    self.postMessage({ type: 'progress', loaded: 50, total: 100 });
    setTimeout(() => { ready = true; self.postMessage({ type: 'loaded' }); }, 30);
  } else if (data.type === 'detect') {
    self.__calls = (self.__calls || 0) + 1;
    const size = [data.bitmap.width, data.bitmap.height];
    data.bitmap.close();
    setTimeout(() => self.postMessage({ type: 'result', id: data.id, objects: ready ? OBJECTS : [], ms: 5, size, video: data.video }), 15);
  }
};`;
export async function fakeDetector(page, mode = 'ok') {
  const hits = { n: 0 };
  await page.context().route(/object-finder\/detect-worker\.mjs/, r => {
    hits.n++;
    return r.fulfill({ contentType: 'text/javascript', body: FAKE_WORKER.replace('%MODE%', JSON.stringify(mode)).replace('%OBJECTS%', JSON.stringify(OBJECTS)) });
  });
  return hits;
}
// Marks model and engine as downloaded (then the app asks nothing)
// (the engine in the cache of the library version – the service worker removes other versions)
export const markDownloaded = page => page.evaluate(async ([url, version]) => {
  await (await caches.open('object-finder-models')).put(url, new Response('x'));
  await (await caches.open('vendor:mediapipe@' + version)).put(new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.wasm', location.href).href, new Response('x'));
}, [MODEL_URL, MEDIAPIPE]);

// A plain PNG (RGB, one colour) as a file for setInputFiles
export function png(w = 64, h = 48, rgb = [200, 120, 40]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const buffer = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return { name: 'test.png', mimeType: 'image/png', buffer };
}
