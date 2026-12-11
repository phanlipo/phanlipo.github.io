// Gesicht altern lassen: runs the three SAM models (see aging.js) off the page. The ONNX runtime comes from
// this site and is loaded only when it is needed; the models come from Hugging Face once and stay in the
// Cache Storage "face-aging-models".
//
// Messages in:  { type: 'run', id, key, image (f32 planar [3,256,256] buffer), age (years) }
//                 key names the face: the first encoder runs only when it changes
// Messages out: { type: 'progress', id, loaded, total }        download of all models together (bytes)
//               { type: 'status', id, status: 'loading' | 'working' }
//               { type: 'done', id, pixels (RGBA 512 × 512 buffer), device, ms, kept }
//                 kept = false: the storage could not keep the models (they are downloaded again next time)
//               { type: 'error', id, code: 'download' | 'engine' | 'memory' | 'run', detail }
//               { type: 'log', msg, data }                      diagnostics (no picture content)
'use strict';
importScripts('aging.js');
/* global ort */

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });
const fail = (code, e) => Object.assign(new Error(String(e && e.message || e)), { code });

let ortReady = false;
function loadRuntime() {
  if (ortReady) return;
  importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
  ort.env.wasm.wasmPaths = {
    mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href,
    wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', self.location.href).href,
  };
  ort.env.wasm.proxy = false;
  ort.env.logLevel = 'error';
  // Threads need cross-origin isolation (not available on GitHub Pages) – otherwise one thread
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ortReady = true;
}

/* ---------- Downloads: all three models first (one progress bar), kept in the cache ---------- */
async function openCache() { try { return await caches.open(Aging.CACHE); } catch (_) { return null; } }
async function fromCache(cache, url) {
  if (!cache) return null;
  const hit = await cache.match(url);
  return hit ? new Uint8Array(await hit.arrayBuffer()) : null;
}
// One model into a buffer of its known size (no second copy of 270 MB while downloading)
async function download(name, onBytes) {
  const M = Aging.MODELS[name];
  let res;
  try { res = await fetch(M.url, { credentials: 'omit' }); } catch (e) { throw fail('download', e); }
  if (!res.ok) throw fail('download', 'HTTP ' + res.status);
  const size = Number(res.headers.get('Content-Length')) || 0;
  let buf = new Uint8Array(size || M.bytes), n = 0;
  try {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (n + value.length > buf.length) { const b = new Uint8Array(Math.max(buf.length * 2, n + value.length)); b.set(buf.subarray(0, n)); buf = b; }
      buf.set(value, n); n += value.length; onBytes(value.length);
    }
  } catch (e) { throw fail('download', e); }
  if (!n || (size && n !== size)) throw fail('download', `incomplete ${name}: ${n}/${size}`);
  return buf.length === n ? buf : buf.slice(0, n);
}
// Makes sure every model is in the cache; downloads what is missing. Returns false if the cache could not keep them.
async function ensureModels(id) {
  const cache = await openCache();
  const missing = [];
  for (const name of Object.keys(Aging.MODELS)) if (!cache || !await cache.match(Aging.MODELS[name].url)) missing.push(name);
  if (!missing.length) return true;
  const total = missing.reduce((n, k) => n + Aging.MODELS[k].bytes, 0);
  let loaded = 0, last = 0;
  self.postMessage({ type: 'progress', id, loaded: 0, total });
  const t0 = performance.now();
  for (const name of missing) {
    const buf = await download(name, k => {
      loaded += k;
      if (loaded - last > 1048576 || loaded === total) { last = loaded; self.postMessage({ type: 'progress', id, loaded, total }); }
    });
    if (!cache) { memory[name] = buf; continue; }
    try { await cache.put(Aging.MODELS[name].url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) } })); }
    catch (e) { log('cache put failed', { name, error: String(e && e.name || e) }); memory[name] = buf; }
  }
  log('models downloaded', { mb: Math.round(total / 1048576), s: Math.round((performance.now() - t0) / 1000) });
  return !Object.keys(memory).length;
}
// Models the cache could not keep (storage full) – used for this visit only
const memory = {};
async function bytes(name) {
  if (memory[name]) return memory[name];
  const b = await fromCache(await openCache(), Aging.MODELS[name].url);
  if (!b) throw fail('download', 'not cached: ' + name);
  return b;
}

/* ---------- Sessions ---------- */
// The encoders hold int8 weights (ConvInteger) – only the processor runs them. The generator uses the
// graphics chip when the browser has WebGPU.
const sessions = {};   // name -> { session, device }
async function hasWebGPU() {
  try { return !!(self.navigator.gpu && await self.navigator.gpu.requestAdapter()); } catch (_) { return false; }
}
async function release(name) {
  const s = sessions[name];
  if (!s) return;
  delete sessions[name];
  try { await s.session.release(); } catch (_) {}
}
async function create(name, providers) {
  return ort.InferenceSession.create(await bytes(name), { executionProviders: providers, graphOptimizationLevel: 'all', logSeverityLevel: 3 });
}
async function session(name) {
  if (sessions[name]) return sessions[name];
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }
  const t0 = performance.now();
  let s = null, device = 'wasm';
  if (name === 'dec' && await hasWebGPU()) {
    try { s = await create(name, ['webgpu']); device = 'webgpu'; }
    catch (e) { log('webgpu failed, using wasm', { error: String(e && e.message || e).slice(0, 200) }); }
  }
  if (!s) {
    try { s = await create(name, ['wasm']); }
    catch (e) {
      // Not enough memory for all models at once (phones): free the others and try once more
      const others = Object.keys(sessions);
      if (!others.length) throw fail(/memory|alloc|OOM|out of/i.test(String(e && e.message || e)) ? 'memory' : 'engine', e);
      log('session failed, freeing the others', { name, others });
      for (const o of others) await release(o);
      try { s = await create(name, ['wasm']); } catch (e2) { throw fail(/memory|alloc|OOM|out of/i.test(String(e2 && e2.message || e2)) ? 'memory' : 'engine', e2); }
    }
  }
  log('model ready', { name, device, ms: Math.round(performance.now() - t0) });
  return (sessions[name] = { session: s, device });
}
async function run(name, feeds) {
  const s = await session(name);
  try { return { out: await s.session.run(feeds), device: s.device }; }
  catch (e) {
    if (s.device !== 'webgpu') throw fail(/memory|alloc|OOM/i.test(String(e && e.message || e)) ? 'memory' : 'run', e);
    // Some graphics chips fail only when running – the processor is slower but works
    log('webgpu run failed, using wasm', { name, error: String(e && e.message || e).slice(0, 200) });
    await release(name);
    sessions[name] = { session: await create(name, ['wasm']), device: 'wasm' };
    try { return { out: await sessions[name].session.run(feeds), device: 'wasm' }; } catch (e2) { throw fail('run', e2); }
  }
}

/* ---------- One picture ---------- */
let face = null;   // { key, w (Float32Array 18 × 512) } of the last face
async function age(id, key, image, years) {
  const t0 = performance.now();
  self.postMessage({ type: 'status', id, status: 'loading' });
  const kept = await ensureModels(id);
  self.postMessage({ type: 'status', id, status: 'working' });
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }
  const img = new ort.Tensor('float32', image, [1, 3, Aging.SIZE, Aging.SIZE]);
  if (!face || face.key !== key) {
    const r = await run('psp', { image: img });
    face = { key, w: Float32Array.from(r.out.w.data) };
    await release('psp');     // needed again only for another face
  }
  const r = await run('age', { image: img, age: new ort.Tensor('float32', new Float32Array([years / 100]), [1]) });
  const w = new Float32Array(face.w.length), d = r.out.delta.data;
  for (let i = 0; i < w.length; i++) w[i] = face.w[i] + d[i];
  const g = await run('dec', { w: new ort.Tensor('float32', w, [1, 18, 512]) });
  const px = Aging.fromOutput(g.out.image.data, Aging.OUT);
  return { px, device: g.device, ms: Math.round(performance.now() - t0), kept };
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  if (data.type !== 'run') return;
  const { id } = data;
  queue = queue.then(async () => {
    try {
      const r = await age(id, data.key, new Float32Array(data.image), data.age);
      self.postMessage({ type: 'done', id, pixels: r.px.buffer, device: r.device, ms: r.ms, kept: r.kept }, [r.px.buffer]);
    } catch (e) {
      self.postMessage({ type: 'error', id, code: e.code || 'run', detail: String(e && e.message || e).slice(0, 300) });
    }
  });
};
