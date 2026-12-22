// Face landmarks for Gesichtertausch (MediaPipe Tasks Vision, face landmarker, runs on the CPU).
// Built like face-aging/face-worker.mjs (network guard, model cache) with a second landmarker for the live picture.
// Messages from the page:
//   { type: 'load' }                    load engine + model once → { type: 'loaded' } or { type: 'error', code: 'download' | 'engine' }
//   { type: 'frame', bitmap }           live picture → { type: 'result', faces: [Float32Array x0,y0,x1,y1 … (478 points, 0…1)], ms }
//   { type: 'image', id, bitmap }       a photo → { type: 'image', id, faces } (or faces: [] and error)
// While loading: { type: 'progress', loaded, total } (bytes). Notes for the diagnostics: { type: 'log', msg, data }.

// Network guard – installed before the library is imported. MediaPipe 1.x sends usage statistics to Google
// (odml.pa.googleapis.com) without an option to turn it off. This worker may only fetch its own files and
// the model file; everything else fails like a network error (the library then stops trying).
const MODEL = { url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', size: 3758596 };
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
  return Promise.reject(new TypeError('blocked by Gesichtertausch (offline-only worker)'));
};
if (self.XMLHttpRequest) {
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, u, ...rest) {
    if (!allowed(u)) { block(u); throw new TypeError('blocked by Gesichtertausch'); }
    return open.call(this, method, u, ...rest);
  };
}
if (self.navigator && 'sendBeacon' in self.navigator) self.navigator.sendBeacon = u => { block(u); return false; };
if (self.WebSocket) self.WebSocket = class { constructor(u) { block(u); throw new TypeError('blocked by Gesichtertausch'); } };

// The engine prints its status lines ("INFO: Created TensorFlow Lite XNNPACK delegate …") as errors – keep them quiet
const consoleError = console.error.bind(console);
console.error = (...a) => (/^(INFO|I\d{4}|W\d{4}) ?/.test(String(a[0])) ? console.debug(...a) : consoleError(...a));

function post(msg, transfer) { self.postMessage(msg, transfer || []); }

const CACHE = 'face-swap-models';
// Model file from the cache, otherwise downloaded once (with progress) and kept for offline use
async function model() {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(MODEL.url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const res = await self.fetch(MODEL.url, { credentials: 'omit' });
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

// Two landmarkers on the same model: VIDEO for the live picture (follows the faces from frame to frame),
// IMAGE for a photo that becomes the saved face (made on first use).
let vision = null, factory = null, fileset = null, buf = null, live = null, still = null, creating = Promise.resolve();
async function create(mode) {
  const made = creating.then(() => {
    // MediaPipe takes the engine from self.ModuleFactory and clears it after each task (see camera-effects/vision-worker.mjs)
    self.ModuleFactory = factory;
    return vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer: buf, delegate: 'CPU' },
      runningMode: mode, numFaces: mode === 'VIDEO' ? 3 : 4, minFaceDetectionConfidence: 0.5, minTrackingConfidence: 0.5,
    });
  });
  creating = made.catch(() => {});
  return made;
}
async function load() {
  const t0 = performance.now();
  [vision, factory, buf] = await Promise.all([
    import('../assets/vendor/mediapipe/vision_bundle.mjs'),
    import('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.js').then(m => m.default),
    model().catch(e => { throw Object.assign(e, { code: e.code || 'download' }); }),
  ]);
  fileset = {
    wasmLoaderPath: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.js', self.location.href).href,
    wasmBinaryPath: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.wasm', self.location.href).href,
  };
  live = await create('VIDEO');
  post({ type: 'log', msg: 'model ready', data: { ms: Math.round(performance.now() - t0) } });
}

const points = (r, transfer) => (r.faceLandmarks || []).map(lm => {
  const f = new Float32Array(lm.length * 2);
  lm.forEach((p, i) => { f[2 * i] = p.x; f[2 * i + 1] = p.y; });
  transfer.push(f.buffer);
  return f;
});

let lastTs = 0;
function frame({ bitmap }) {
  const t0 = performance.now(), transfer = [];
  // VIDEO mode needs strictly increasing timestamps
  const ts = lastTs = Math.max(lastTs + 1, Math.round(performance.now()));
  let faces;
  try { faces = points(live.detectForVideo(bitmap, ts), transfer); } finally { bitmap.close(); }
  post({ type: 'result', faces, ms: Math.round(performance.now() - t0) }, transfer);
}
async function image({ id, bitmap }) {
  const transfer = [];
  let faces;
  try {
    still ??= await create('IMAGE');
    faces = points(still.detect(bitmap), transfer);
  } finally { bitmap.close(); }
  post({ type: 'image', id, faces }, transfer);
}

let loading = null;
self.onmessage = async ({ data }) => {
  if (data.type === 'frame') {
    try { frame(data); }
    catch (e) { post({ type: 'result', faces: [], error: String(e?.message || e) }); }
  } else if (data.type === 'image') {
    try { await image(data); }
    catch (e) { post({ type: 'image', id: data.id, faces: [], error: String(e?.message || e) }); }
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
