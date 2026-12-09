// Removing people and things (see inpaint.js): runs the fast fill and the AI models off the page.
// The ONNX runtime comes from this site and is loaded only when a model is used.
//
// Messages in:  { type: 'erase', id, method: 'fast' | 'small' | 'large', w, h, pixels (RGBA buffer), mask (buffer) }
//               { type: 'load', id, method }                          download/prepare the model only
// Messages out: { type: 'progress', id, loaded, total }              model download (bytes)
//               { type: 'status', id, status: 'loading' | 'working' }
//               { type: 'done', id, pixels, device, ms }               pixels: the whole photo, RGBA buffer
//               { type: 'loaded', id, device }
//               { type: 'error', id, code: 'download' | 'engine' | 'run', detail }
//               { type: 'log', msg, data }                            diagnostics (no picture content)
'use strict';
importScripts('inpaint.js');
/* global ort */

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });

let ortReady = false;
function loadRuntime() {
  if (ortReady) return;
  importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
  // Never from a CDN: the same files as the other apps use (cached once for all of them)
  ort.env.wasm.wasmPaths = {
    mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href,
    wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', self.location.href).href,
  };
  ort.env.wasm.proxy = false;
  ort.env.logLevel = 'error';     // the models trigger harmless warnings about unused weights
  // Threads need cross-origin isolation (not available on GitHub Pages) – otherwise one thread
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ortReady = true;
}

/* ---------- Download with progress, cached ---------- */
async function getModel(id, url) {
  let cache = null;
  try { cache = await caches.open(Inpaint.CACHE); } catch (_) {}
  if (cache) {
    const hit = await cache.match(url);
    if (hit) return new Uint8Array(await hit.arrayBuffer());
  }
  let res;
  try { res = await fetch(url, { credentials: 'omit' }); }
  catch (e) { throw Object.assign(new Error(String(e && e.message || e)), { code: 'download' }); }
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { code: 'download' });
  const total = Number(res.headers.get('Content-Length')) || 0, parts = [];
  let loaded = 0;
  try {
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); loaded += value.length;
        self.postMessage({ type: 'progress', id, loaded, total: Math.max(total, loaded) });
      }
    } else parts.push(new Uint8Array(await res.arrayBuffer()));
  } catch (e) { throw Object.assign(new Error(String(e && e.message || e)), { code: 'download' }); }
  const buf = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  if (total && buf.length !== total) throw Object.assign(new Error(`incomplete: ${buf.length}/${total}`), { code: 'download' });
  self.postMessage({ type: 'progress', id, loaded: buf.length, total: buf.length });
  if (cache) {
    try { await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) } })); }
    catch (e) { log('cache put failed', { error: String(e && e.message || e) }); }
  }
  return buf;
}

/* ---------- Sessions: WebGPU if there is one, else the processor ---------- */
const sessions = {};   // method -> { session, device }
async function hasWebGPU() {
  try { return !!(self.navigator.gpu && await self.navigator.gpu.requestAdapter()); } catch (_) { return false; }
}
async function session(id, method) {
  if (sessions[method]) return sessions[method];
  const M = Inpaint.MODELS[method];
  self.postMessage({ type: 'status', id, status: 'loading' });
  const bytes = await getModel(id, M.url);
  try { loadRuntime(); }
  catch (e) { throw Object.assign(new Error('runtime: ' + String(e && e.message || e)), { code: 'engine' }); }
  const t0 = performance.now();
  const create = providers => ort.InferenceSession.create(bytes, { executionProviders: providers, graphOptimizationLevel: 'all', logSeverityLevel: 3 });
  let s = null, device = 'wasm';
  if (await hasWebGPU()) {
    try { s = await create(['webgpu']); device = 'webgpu'; }
    catch (e) { log('webgpu failed, using wasm', { method, error: String(e && e.message || e).slice(0, 200) }); }
  }
  if (!s) {
    try { s = await create(['wasm']); }
    catch (e) { throw Object.assign(new Error(String(e && e.message || e)), { code: 'engine' }); }
  }
  log('model ready', { method, device, mb: Math.round(bytes.length / 1048576), ms: Math.round(performance.now() - t0) });
  return (sessions[method] = { session: s, device });
}

async function runModel(id, method, prep) {
  const s = await session(id, method);
  self.postMessage({ type: 'status', id, status: 'working' });
  const { iw, ih } = prep;
  // Output [1,3,h,w] → RGBA at the input size (both models give back the size they were given)
  const planar = r => {
    const ow = r.dims[3], oh = r.dims[2], px = Inpaint.fromPlanar(r.data, ow, oh);
    return ow === iw && oh === ih ? px : Inpaint.resize(px, ow, oh, iw, ih);
  };
  const run = async sess => {
    if (method === 'small') {
      const { img, mask } = Inpaint.miganInput(prep);
      const out = await sess.run({ image: new ort.Tensor('uint8', img, [1, 3, ih, iw]), mask: new ort.Tensor('uint8', mask, [1, 1, ih, iw]) });
      return planar(out[sess.outputNames[0]]);
    }
    const { img, mask } = Inpaint.lamaInput(prep);
    const out = await sess.run({ image: new ort.Tensor('float32', img, [1, 3, ih, iw]), mask: new ort.Tensor('float32', mask, [1, 1, ih, iw]) });
    return planar(out[sess.outputNames[0]]);
  };
  try { return { output: await run(s.session), device: s.device }; }
  catch (e) {
    if (s.device !== 'webgpu') throw Object.assign(new Error(String(e && e.message || e)), { code: 'run' });
    // Some graphics chips fail only when running – the processor is slower but works
    log('webgpu run failed, using wasm', { method, error: String(e && e.message || e).slice(0, 200) });
    delete sessions[method];
    const created = await ort.InferenceSession.create(await getModel(id, Inpaint.MODELS[method].url), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
    sessions[method] = { session: created, device: 'wasm' };
    try { return { output: await run(created), device: 'wasm' }; }
    catch (e2) { throw Object.assign(new Error(String(e2 && e2.message || e2)), { code: 'run' }); }
  }
}

self.onmessage = async ({ data }) => {
  const { id } = data;
  const t0 = performance.now();
  try {
    if (data.type === 'load') {
      const s = await session(id, data.method);
      self.postMessage({ type: 'loaded', id, device: s.device });
      return;
    }
    if (data.type !== 'erase') return;
    const px = new Uint8ClampedArray(data.pixels), mask = new Uint8Array(data.mask), { w, h, method } = data;
    let out, device = 'js';
    if (method === 'fast') {
      self.postMessage({ type: 'status', id, status: 'working' });
      out = Inpaint.fast(px, mask, w, h);
    } else {
      const prep = Inpaint.prepare(px, mask, w, h, method);
      if (!prep) out = px;
      else {
        const r = await runModel(id, method, prep);
        out = Inpaint.compose(px, w, prep, r.output);
        device = r.device;
        log('removed', { method, device, part: prep.rect.w + 'x' + prep.rect.h, input: prep.iw + 'x' + prep.ih });
      }
    }
    self.postMessage({ type: 'done', id, pixels: out.buffer, device, ms: Math.round(performance.now() - t0) }, [out.buffer]);
  } catch (e) {
    self.postMessage({ type: 'error', id, code: e.code || 'run', detail: String(e && e.message || e).slice(0, 300) });
  }
};
