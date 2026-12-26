// Handschrift zu Text: finds the text lines in a picture and reads them (reader.js), off the page. The ONNX runtime
// comes from this site and is loaded only when needed; the two models come from Hugging Face once and stay in the
// Cache Storage "handwriting-models". The picture never leaves the device.
//
// Messages in:  { type: 'load' }                                    download (if missing) and start the models
//               { type: 'read', id, pixels (RGBA buffer), w, h }
// Messages out: { type: 'progress', loaded, total }                 download (bytes, both models)
//               { type: 'loaded', kept }                            kept = false: the storage could not keep the models
//               { type: 'step', id, done, total }                   lines read so far
//               { type: 'result', id, rows: [[{ box, words }]], ms }
//               { type: 'error', id?, code: 'download' | 'engine' | 'memory' | 'run', detail }
//               { type: 'log', msg, data }                          diagnostics (no content)
'use strict';
importScripts('reader.js');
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

/* ---------- Models: downloaded once, kept in the cache ---------- */
const TOTAL = Reader.MODELS.det.bytes + Reader.MODELS.rec.bytes;
let kept = true;
async function modelBytes(M, before) {
  let cache = null;
  try { cache = await caches.open(Reader.CACHE); } catch (_) {}
  const hit = cache && await cache.match(M.url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  let bytes;
  try {
    const res = await fetch(M.url, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const size = Number(res.headers.get('Content-Length')) || 0, parts = [], reader = res.body.getReader();
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); n += value.length;
      self.postMessage({ type: 'progress', loaded: Math.min(TOTAL, before + n), total: TOTAL });
    }
    if (!n || (size && n !== size)) throw new Error(`incomplete: ${n}/${size}`);
    bytes = new Uint8Array(n);
    let o = 0;
    for (const p of parts) { bytes.set(p, o); o += p.length; }
  } catch (e) { throw fail('download', e); }
  try {
    if (!cache) throw new Error('no cache');
    await cache.put(M.url, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bytes.length) } }));
  } catch (e) { kept = false; log('cache put failed', { error: String(e && e.name || e) }); }
  return bytes;
}

let sessions = null, loading = null;
// The processor only: the models are small, and a graphics chip would compile anew for every line width
const load = () => loading ||= (async () => {
  const det = await modelBytes(Reader.MODELS.det, 0), rec = await modelBytes(Reader.MODELS.rec, Reader.MODELS.det.bytes);
  try {
    loadRuntime();
    const create = b => ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
    sessions = { det: await create(det), rec: await create(rec) };
  } catch (e) { throw fail(isMemory(e) ? 'memory' : 'engine', e); }
})().catch(e => { loading = null; throw e; });

async function run(session, data, h, w) {
  const input = new ort.Tensor('float32', data, [1, 3, h, w]);
  const out = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
  return { data: out.data, dims: out.dims };
}

async function read({ id, pixels, w, h }) {
  const t0 = performance.now(), src = new Uint8ClampedArray(pixels), d = Reader.detSize(w, h);
  const map = await run(sessions.det, Reader.detInput(src, w, h, d.w, d.h), d.h, d.w);
  const rows = Reader.rows(Reader.findLines(map.data, d.w, d.h, w, h)), total = rows.flat().length, out = [];
  let done = 0;
  for (const row of rows) {
    const parts = [];
    for (const box of row) {
      self.postMessage({ type: 'step', id, done: done++, total });
      const line = Reader.lineInput(src, w, h, box), r = await run(sessions.rec, line.data, line.h, line.w);
      const words = Reader.decode(r.data, r.dims[1], r.dims[2]);
      if (words.length) parts.push({ box, words });
    }
    if (parts.length) out.push(parts);
  }
  self.postMessage({ type: 'result', id, rows: out, ms: Math.round(performance.now() - t0) });
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try {
      await load();
      if (data.type === 'load') self.postMessage({ type: 'loaded', kept });
      else if (data.type === 'read') await read(data);
    } catch (e) {
      self.postMessage({ type: 'error', id: data.id, code: e.code || (isMemory(e) ? 'memory' : 'run'), detail: String(e && e.message || e).slice(0, 200) });
    }
  });
};
