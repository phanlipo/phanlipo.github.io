// Alter & Geschlecht: runs the age/gender model (see estimate.js) off the page. The ONNX runtime comes from this
// site and is loaded only when needed; the model comes from Hugging Face once and stays in the Cache Storage
// "age-gender-models".
//
// Messages in:  { type: 'load' }                               download (if missing) and start the model
//               { type: 'run', id, pixels (f32 [n,3,224,224] buffer), n }
// Messages out: { type: 'progress', loaded, total }            download (bytes)
//               { type: 'loaded', device, kept }               kept = false: the storage could not keep the model
//               { type: 'result', id, out: [[age, pFemale], …], ms }
//               { type: 'error', id?, code: 'download' | 'engine' | 'memory' | 'run', detail }
//               { type: 'log', msg, data }                     diagnostics (no picture content)
'use strict';
importScripts('estimate.js');
/* global ort */

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });
const fail = (code, e) => Object.assign(new Error(String(e && e.message || e)), { code });
const isMemory = e => /memory|alloc|OOM|out of/i.test(String(e && e.message || e));

function loadRuntime() {
  if (self.ort) return;
  importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
  ort.env.wasm.wasmPaths = {
    mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href,
    wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', self.location.href).href,
  };
  ort.env.wasm.proxy = false;
  ort.env.logLevel = 'error';
  // Threads need cross-origin isolation (not available on GitHub Pages) – otherwise one thread
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
}

/* ---------- Download: once, kept in the cache ---------- */
async function openCache() { try { return await caches.open(AgeGender.CACHE); } catch (_) { return null; } }
// Into a buffer of the known size (no second copy of 345 MB while downloading)
async function download() {
  const M = AgeGender.MODEL;
  let res;
  try { res = await fetch(M.url, { credentials: 'omit' }); } catch (e) { throw fail('download', e); }
  if (!res.ok) throw fail('download', 'HTTP ' + res.status);
  const size = Number(res.headers.get('Content-Length')) || 0;
  const total = size || M.bytes;
  let buf = new Uint8Array(total), n = 0, last = 0;
  self.postMessage({ type: 'progress', loaded: 0, total });
  try {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (n + value.length > buf.length) { const b = new Uint8Array(Math.max(buf.length * 2, n + value.length)); b.set(buf.subarray(0, n)); buf = b; }
      buf.set(value, n); n += value.length;
      if (n - last > 1048576) { last = n; self.postMessage({ type: 'progress', loaded: n, total }); }
    }
  } catch (e) { throw fail('download', e); }
  if (!n || (size && n !== size)) throw fail('download', `incomplete: ${n}/${size}`);
  self.postMessage({ type: 'progress', loaded: n, total: n });
  return buf.length === n ? buf : buf.slice(0, n);
}
async function modelBytes() {
  const cache = await openCache();
  const hit = cache && await cache.match(AgeGender.MODEL.url);
  if (hit) return { bytes: new Uint8Array(await hit.arrayBuffer()), kept: true };
  const t0 = performance.now();
  const bytes = await download();
  log('model downloaded', { mb: Math.round(bytes.length / 1048576), s: Math.round((performance.now() - t0) / 1000) });
  let kept = false;
  if (cache) {
    try { await cache.put(AgeGender.MODEL.url, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bytes.length) } })); kept = true; }
    catch (e) { log('cache put failed', { error: String(e && e.name || e) }); }
  }
  return { bytes, kept };
}

/* ---------- Session: graphics chip when the browser has WebGPU, otherwise the processor ---------- */
let session = null, device = 'wasm', bytes = null;
async function hasWebGPU() {
  try { return !!(self.navigator.gpu && await self.navigator.gpu.requestAdapter()); } catch (_) { return false; }
}
const create = providers => ort.InferenceSession.create(bytes, { executionProviders: providers, graphOptimizationLevel: 'all', logSeverityLevel: 3 });
async function load() {
  const m = await modelBytes();
  bytes = m.bytes;
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }
  const t0 = performance.now();
  if (await hasWebGPU()) {
    try { session = await create(['webgpu']); device = 'webgpu'; }
    catch (e) { log('webgpu failed, using wasm', { error: String(e && e.message || e).slice(0, 200) }); }
  }
  if (!session) {
    try { session = await create(['wasm']); device = 'wasm'; }
    catch (e) { throw fail(isMemory(e) ? 'memory' : 'engine', e); }
  }
  log('model ready', { device, ms: Math.round(performance.now() - t0) });
  // The bytes are needed again only to fall back from the graphics chip to the processor
  if (device === 'wasm') bytes = null;
  return m.kept;
}

async function run(pixels, n) {
  const feeds = { pixel_values: new ort.Tensor('float32', pixels, [n, 3, AgeGender.SIZE, AgeGender.SIZE]) };
  let out;
  try { out = await session.run(feeds); }
  catch (e) {
    if (device !== 'webgpu') throw fail(isMemory(e) ? 'memory' : 'run', e);
    // Some graphics chips fail only when running – the processor is slower but works
    log('webgpu run failed, using wasm', { error: String(e && e.message || e).slice(0, 200) });
    try { await session.release(); } catch (_) {}
    session = await create(['wasm']); device = 'wasm';
    try { out = await session.run(feeds); } catch (e2) { throw fail('run', e2); }
  }
  const d = out.logits.data, r = [];
  for (let i = 0; i < n; i++) r.push([d[2 * i], d[2 * i + 1]]);
  return r;
}

let loading = null, queue = Promise.resolve();
self.onmessage = ({ data }) => {
  if (data.type === 'load') {
    loading ??= load().then(kept => self.postMessage({ type: 'loaded', device, kept }))
      .catch(e => { loading = null; self.postMessage({ type: 'error', code: e.code || 'engine', detail: String(e && e.message || e).slice(0, 300) }); });
  } else if (data.type === 'run') {
    const { id, n } = data;
    queue = queue.then(async () => {
      try {
        if (!session) throw fail('engine', 'not loaded');
        const t0 = performance.now();
        const out = await run(new Float32Array(data.pixels), n);
        self.postMessage({ type: 'result', id, out, ms: Math.round(performance.now() - t0) });
      } catch (e) {
        self.postMessage({ type: 'error', id, code: e.code || 'run', detail: String(e && e.message || e).slice(0, 300) });
      }
    });
  }
};
