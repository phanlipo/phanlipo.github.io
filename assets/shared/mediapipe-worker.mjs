// MediaPipe Tasks Vision in a worker – the common part of all apps that use it (face-worker.mjs, pose-worker.mjs …).
//   serve({ app, models, load, run, failed })
//     app       name for messages
//     models    names from mediapipe.js the worker may download
//     load      async data => info   creates the tasks with create(); runs once (once per data.task), info goes into 'loaded'
//     run       { type: async data => … }   the app's own messages; data.bitmap is closed afterwards
//     failed    data => message      answer when run fails (gets .error)
//   create(kind, model, options, delegate)   a task, e.g. create('FaceLandmarker', 'face', { runningMode: 'IMAGE' })
// Messages every worker knows: { type: 'load', task? } → { type: 'loaded', … } or { type: 'error', code: 'download' | 'engine',
// message }; meanwhile { type: 'progress', loaded, total } (bytes). Notes for the diagnostics: { type: 'log', msg, data }.
// Codes, never texts: the page translates them.
import './mediapipe.js';

const { MODELS, CACHE, ENGINE } = self.MediaPipe;
export function post(msg, transfer) { self.postMessage(msg, transfer || []); }

/* ---------- Network guard ----------
   MediaPipe 1.x sends usage statistics to Google (odml.pa.googleapis.com) without an option to turn it off. The worker
   may only fetch its own files and its model files; everything else fails like a network error (the library then stops
   trying). serve() installs it, and engine() imports the library only after that. */
let guarded = false;
function guard(app, urls) {
  const ownFetch = self.fetch.bind(self), blocked = new Set();
  const allowed = u => { const url = new URL(u, self.location.href); return url.origin === self.location.origin || urls.includes(url.href); };
  const block = u => {
    const host = new URL(u, self.location.href).host;
    if (!blocked.has(host)) { blocked.add(host); post({ type: 'log', msg: 'blocked request', data: { host } }); }
    return new TypeError(`blocked by ${app} (offline-only worker)`);
  };
  self.fetch = (input, init) => {
    const u = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
    return allowed(u) ? ownFetch(input, init) : Promise.reject(block(u));
  };
  if (self.XMLHttpRequest) {
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, u, ...rest) {
      if (!allowed(u)) throw block(u);
      return open.call(this, method, u, ...rest);
    };
  }
  if (self.navigator && 'sendBeacon' in self.navigator) self.navigator.sendBeacon = u => { block(u); return false; };
  if (self.WebSocket) self.WebSocket = class { constructor(u) { throw block(u); } };
  // The engine prints its status lines ("INFO: Created TensorFlow Lite XNNPACK delegate …") as errors – keep them quiet
  const consoleError = console.error.bind(console);
  console.error = (...a) => (/^(INFO|I\d{4}|W\d{4}) ?/.test(String(a[0])) ? console.debug(...a) : consoleError(...a));
  guarded = true;
}

/* ---------- Model file: from the device (any app's cache), otherwise downloaded once and kept ---------- */
async function download(name, tag) {
  const { url, mb } = MODELS[name];
  const hit = await caches.match(url).catch(() => null);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const res = await self.fetch(url, { credentials: 'omit' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const total = Number(res.headers.get('content-length')) || mb * 1e6;
  const reader = res.body.getReader(), parts = [];
  let loaded = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); loaded += value.length;
    if (loaded - last > 200000) { last = loaded; post({ type: 'progress', ...tag, loaded, total }); }
  }
  const buf = new Uint8Array(await new Blob(parts).arrayBuffer());
  try { await (await caches.open(CACHE)).put(url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); }
  catch (e) { post({ type: 'log', msg: 'model not kept', data: { e: String(e?.message || e).slice(0, 200) } }); }
  return buf;
}
const files = {};
let tag = {};   // { task } while a part is loading – for its progress messages
function model(name) {
  return files[name] ??= download(name, tag).catch(e => {
    delete files[name];
    throw Object.assign(new Error(String(e?.message || e)), { code: 'download' });
  });
}

/* ---------- Engine and tasks ---------- */
let engineP = null, queue = Promise.resolve();
function engine() {
  if (!guarded) throw new Error('serve() first');
  return engineP ??= Promise.all([
    import('../vendor/mediapipe/vision_bundle.mjs'),
    import('../vendor/mediapipe/wasm/vision_wasm_module_internal.js'),
  ]).then(([vision, m]) => ({ vision, factory: m.default })).catch(e => { engineP = null; throw e; });
}
const fileset = {
  wasmLoaderPath: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.js', self.location.href).href,
  wasmBinaryPath: ENGINE.url,
};
export async function create(kind, name, options, delegate = 'CPU') {
  const [{ vision, factory }, buf] = await Promise.all([engine(), model(name)]);
  // MediaPipe takes the engine from self.ModuleFactory and clears it after each task (a module runs only on its first
  // import, so a later task would say "ModuleFactory not set"): one task at a time, each with the factory set right before
  const made = queue.then(() => {
    self.ModuleFactory = factory;
    return vision[kind].createFromOptions(fileset, { baseOptions: { modelAssetBuffer: buf, delegate }, ...options });
  });
  queue = made.catch(() => {});
  return made;
}

/* ---------- Helpers for results ---------- */
let lastTs = 0;
// VIDEO mode needs strictly increasing timestamps
export function timestamp() { return lastTs = Math.max(lastTs + 1, Math.round(performance.now())); }
// Face landmarks as [Float32Array x0,y0,x1,y1 … (478 points, 0…1)]; their buffers are added to transfer
export function facePoints(result, transfer) {
  return (result.faceLandmarks || []).map(lm => {
    const f = new Float32Array(lm.length * 2);
    lm.forEach((p, i) => { f[2 * i] = p.x; f[2 * i + 1] = p.y; });
    transfer.push(f.buffer);
    return f;
  });
}

export function serve({ app, models, load, run, failed }) {
  guard(app, models.map(n => MODELS[n].url));
  const loading = {};
  const once = async data => {
    const t0 = performance.now();
    const info = await load(data);
    post({ type: 'log', msg: 'model ready', data: { ...(data.task && { task: data.task }), ms: Math.round(performance.now() - t0), ...info } });
    return info;
  };
  self.onmessage = async ({ data }) => {
    const key = data.task || '', own = data.task ? { task: data.task } : {};
    if (data.type === 'load') {
      tag = own;
      try { post({ type: 'loaded', ...own, ...await (loading[key] ??= once(data)) }); }
      catch (e) {
        delete loading[key];
        const code = e?.code === 'download' || e instanceof TypeError ? 'download' : 'engine';
        post({ type: 'error', ...own, code, message: String(e?.message || e) });
      }
    } else if (run[data.type]) {
      try { await run[data.type](data); }
      catch (e) { post({ ...failed(data), error: String(e?.message || e) }); }
      finally { data.bitmap?.close(); }
    }
  };
}
