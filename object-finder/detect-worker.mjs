// Object detection for Objekte erkennen (MediaPipe Tasks Vision, EfficientDet-Lite0, runs on the CPU).
// Messages from the page:
//   { type: 'load' }                               load engine + model once → { type: 'loaded' } or { type: 'error', code, message }
//   { type: 'detect', id, bitmap, video }          video = live camera (VIDEO mode), otherwise a still photo (IMAGE mode)
//     → { type: 'result', id, objects: [{ label, score, x, y, w, h }] (box as fractions 0…1), ms } or { …, error }
// While loading: { type: 'progress', loaded, total } (bytes). Notes for the diagnostics: { type: 'log', msg, data }.
// Codes, never texts: the page translates them (download = network/HTTP, engine = engine or model would not start).

// Network guard – installed before the library is imported. MediaPipe 1.x sends usage statistics to Google
// (odml.pa.googleapis.com) without an option to turn it off. This worker may only fetch its own files and
// the model file; everything else fails like a network error (the library then stops trying).
const MODEL = { url: 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite', size: 4602795 };
const ownFetch = self.fetch.bind(self);
const allowed = u => { const url = new URL(u, self.location.href); return url.origin === self.location.origin || url.href === MODEL.url; };
const blocked = new Set();
function block(u) {
  const host = new URL(u, self.location.href).host;
  if (!blocked.has(host)) { blocked.add(host); post({ type: 'log', msg: 'blocked request', data: { host } }); }
}
self.fetch = (input, init) => {
  const u = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
  if (allowed(u)) return ownFetch(input, init);
  block(u);
  return Promise.reject(new TypeError('blocked by Objekte erkennen (offline-only worker)'));
};
if (self.XMLHttpRequest) {
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, u, ...rest) {
    if (!allowed(u)) { block(u); throw new TypeError('blocked by Objekte erkennen'); }
    return open.call(this, method, u, ...rest);
  };
}
if (self.navigator && 'sendBeacon' in self.navigator) self.navigator.sendBeacon = u => { block(u); return false; };
if (self.WebSocket) self.WebSocket = class { constructor(u) { block(u); throw new TypeError('blocked by Objekte erkennen'); } };

// The engine prints its status lines ("INFO: Created TensorFlow Lite XNNPACK delegate …") as errors – keep them quiet
const consoleError = console.error.bind(console);
console.error = (...a) => (/^(INFO|I\d{4}|W\d{4}) ?/.test(String(a[0])) ? console.debug(...a) : consoleError(...a));

function post(msg, transfer) { self.postMessage(msg, transfer || []); }

const CACHE = 'object-finder-models';
// Model file from the cache, otherwise downloaded once (with progress) and kept for offline use
async function model() {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(MODEL.url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  let res;
  try { res = await self.fetch(MODEL.url, { credentials: 'omit' }); }
  catch (e) { throw Object.assign(new Error(String(e?.message || e)), { code: 'download' }); }
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { code: 'download' });
  const total = Number(res.headers.get('content-length')) || MODEL.size;
  const reader = res.body.getReader(), parts = [];
  let loaded = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); loaded += value.length;
    if (loaded - last > 200000) { last = loaded; post({ type: 'progress', loaded, total }); }
  }
  const buf = new Uint8Array(loaded);
  let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  await cache.put(MODEL.url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } }));
  return buf;
}

let detector = null, mode = 'IMAGE', loading = null;
async function load() {
  const t0 = performance.now();
  let vision;
  try {
    vision = await import('../assets/vendor/mediapipe/vision_bundle.mjs');
    // MediaPipe takes the engine from self.ModuleFactory (see camera-effects/vision-worker.mjs)
    self.ModuleFactory = (await import('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.js')).default;
  } catch (e) { throw Object.assign(new Error(String(e?.message || e)), { code: 'download' }); }
  const buf = await model();
  const fileset = {
    wasmLoaderPath: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.js', self.location.href).href,
    wasmBinaryPath: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.wasm', self.location.href).href,
  };
  // A low threshold here: the page filters by the minimum confidence the user chose (no new run when it changes)
  detector = await vision.ObjectDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: buf, delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: 0.2, maxResults: 30,
  });
  mode = 'IMAGE';
  post({ type: 'log', msg: 'model ready', data: { ms: Math.round(performance.now() - t0) } });
}

let lastTs = 0;
async function detect({ id, bitmap, video }) {
  const t0 = performance.now();
  const W = bitmap.width, H = bitmap.height;
  try {
    const want = video ? 'VIDEO' : 'IMAGE';
    if (mode !== want) { await detector.setOptions({ runningMode: want }); mode = want; }
    // VIDEO mode needs strictly increasing timestamps
    const r = video ? detector.detectForVideo(bitmap, lastTs = Math.max(lastTs + 1, Math.round(performance.now()))) : detector.detect(bitmap);
    const objects = r.detections.map(d => ({
      label: d.categories[0]?.categoryName || '',
      score: d.categories[0]?.score ?? 0,
      x: d.boundingBox.originX / W, y: d.boundingBox.originY / H,
      w: d.boundingBox.width / W, h: d.boundingBox.height / H,
    })).filter(o => o.label);
    post({ type: 'result', id, objects, ms: Math.round(performance.now() - t0) });
  } finally { bitmap.close(); }
}

self.onmessage = async ({ data }) => {
  if (data.type === 'detect') {
    if (!detector) { data.bitmap?.close(); post({ type: 'result', id: data.id, objects: [], error: 'not loaded' }); return; }
    try { await detect(data); }
    catch (e) { post({ type: 'result', id: data.id, objects: [], error: String(e?.message || e) }); }
  } else if (data.type === 'load') {
    try {
      loading ??= load();
      await loading;
      post({ type: 'loaded' });
    } catch (e) {
      loading = null;
      post({ type: 'error', code: e?.code || (e instanceof TypeError ? 'download' : 'engine'), message: String(e?.message || e) });
    }
  }
};
