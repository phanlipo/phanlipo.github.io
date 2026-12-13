// Audio-KI-Test: runs Stable Audio 3 Small Music (4-bit ONNX by lsb) off the page and measures every stage.
// The ONNX runtime comes from this site; the model files come from Hugging Face once and stay in the
// Cache Storage "audio-ai-bench-models".
//
// Pipeline (same as Stability's own on-device ports, optimized/tflite and optimized/mlx in Stability-AI/stable-audio-3):
//   token ids (page) → T5Gemma encoder (learned padding in the graph) → [hidden ; seconds embedding] = cross_attn,
//   seconds embedding = global → DiT, rectified-flow "pingpong" sampler (LogSNR schedule) → SAME-S decoder → stereo 44.1 kHz
//
// Messages in:  { type: 'prepare', id }                    download what is missing, then send the tokenizer files
//                 (run downloads missing files too, but sends no tokenizer)
//               { type: 'run', id, ids, seconds, steps, seed, device: 'webgpu' | 'wasm' }
//               { type: 'free' }                           release all sessions (memory)
// Messages out: { type: 'progress', id, loaded, total }   download (bytes)
//               { type: 'tokenizer', id, json, config }   tokenizer.json / tokenizer_config.json as text
//               { type: 'status', id, status: 'te' | 'dit' | 'dec' }   the stage that starts now (may load first)
//               { type: 'stage', id, stage, ms, device }  a stage finished: load-te, te, load-dit, step, load-dec, dec
//               { type: 'step', id, index, total, ms }
//               { type: 'done', id, left, right, sampleRate, timings }
//               { type: 'error', id, code: 'download' | 'engine' | 'memory' | 'run' | 'space', detail }
//               { type: 'log', msg, data }                diagnostics (never the prompt)
'use strict';
/* global ort */

const REPO = 'https://huggingface.co/lsb/stable-audio-3-small-music-onnx/resolve/d523962dc41a9c632a4928ff9e02538bb11f1806/';
const CACHE = 'audio-ai-bench-models';
const SAMPLE_RATE = 44100, SAMPLES_PER_LATENT = 4096, CHANNELS = 256, TOKENS = 256;
// Files with their sizes (bytes, from the Hugging Face API at that revision)
const FILES = {
  'tokenizer/tokenizer.json': 34362428,
  'tokenizer/tokenizer_config.json': 469,
  'onnx/number_conditioner.onnx': 798844,
  'onnx/text_encoder_q4.onnx': 2232988,
  'onnx/text_encoder_q4_chunk_0.data': 98304000,
  'onnx/text_encoder_q4_chunk_1.data': 99418112,
  'onnx/text_encoder_q4_chunk_2.data': 14811136,
  'onnx/dit_q4.onnx': 5929366,
  'onnx/dit_q4_chunk_0.data': 96468992,
  'onnx/dit_q4_chunk_1.data': 99614720,
  'onnx/dit_q4_chunk_2.data': 99614720,
  'onnx/dit_q4_chunk_3.data': 84451328,
  'onnx/decoder_q4.onnx': 1653261,
  'onnx/decoder_q4_chunk_0.data': 44894208,
};
const GRAPHS = {
  nc: { model: 'onnx/number_conditioner.onnx', data: [] },
  te: { model: 'onnx/text_encoder_q4.onnx', data: ['onnx/text_encoder_q4_chunk_0.data', 'onnx/text_encoder_q4_chunk_1.data', 'onnx/text_encoder_q4_chunk_2.data'] },
  dit: { model: 'onnx/dit_q4.onnx', data: ['onnx/dit_q4_chunk_0.data', 'onnx/dit_q4_chunk_1.data', 'onnx/dit_q4_chunk_2.data', 'onnx/dit_q4_chunk_3.data'] },
  dec: { model: 'onnx/decoder_q4.onnx', data: ['onnx/decoder_q4_chunk_0.data'] },
};

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });
const fail = (code, e) => Object.assign(new Error(String(e && e.message || e)), { code });
const isMemory = e => /memory|alloc|OOM|out of|Aborted/i.test(String(e && e.message || e));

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

/* ---------- Downloads: one file after the other, each straight into the cache ---------- */
let cacheOpen = null;
const openCache = () => (cacheOpen ??= caches.open(CACHE).catch(() => null));
const memory = {};   // files the cache could not keep (storage full) – this visit only
async function download(path, onBytes) {
  const size = FILES[path];
  let res;
  try { res = await fetch(REPO + path, { credentials: 'omit' }); } catch (e) { throw fail('download', e); }
  if (!res.ok) throw fail('download', 'HTTP ' + res.status + ' ' + path);
  let buf = new Uint8Array(size), n = 0;
  try {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (n + value.length > buf.length) { const b = new Uint8Array(Math.max(buf.length * 2, n + value.length)); b.set(buf.subarray(0, n)); buf = b; }
      buf.set(value, n); n += value.length; onBytes(value.length);
    }
  } catch (e) { throw fail('download', e); }
  if (n !== size) throw fail('download', `incomplete ${path}: ${n}/${size}`);
  return buf;
}
async function ensureFiles(id) {
  const cache = await openCache();
  const missing = [];
  for (const p of Object.keys(FILES)) if (!memory[p] && (!cache || !await cache.match(REPO + p))) missing.push(p);
  if (missing.length) {
    const total = missing.reduce((n, p) => n + FILES[p], 0);
    try {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      if (quota && quota - usage < total * 1.05) throw fail('space', `free ${Math.round((quota - usage) / 1e6)} MB, need ${Math.round(total / 1e6)} MB`);
    } catch (e) { if (e.code === 'space') throw e; }
    let loaded = 0, last = 0;
    self.postMessage({ type: 'progress', id, loaded: 0, total });
    const t0 = performance.now();
    for (const p of missing) {
      const buf = await download(p, k => {
        loaded += k;
        if (loaded - last > 1048576 || loaded === total) { last = loaded; self.postMessage({ type: 'progress', id, loaded, total }); }
      });
      if (!cache) { memory[p] = buf; continue; }
      try { await cache.put(REPO + p, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) } })); }
      catch (e) { log('cache put failed', { path: p, error: String(e && e.name || e) }); memory[p] = buf; }
    }
    log('models downloaded', { mb: Math.round(total / 1e6), s: Math.round((performance.now() - t0) / 1000) });
  }
}
async function prepare(id) {
  await ensureFiles(id);
  const dec = new TextDecoder();
  self.postMessage({ type: 'tokenizer', id, json: dec.decode(await bytes('tokenizer/tokenizer.json')), config: dec.decode(await bytes('tokenizer/tokenizer_config.json')) });
}
async function bytes(path) {
  if (memory[path]) return memory[path];
  const cache = await openCache();
  const hit = cache && await cache.match(REPO + path);
  if (!hit) throw fail('download', 'not cached: ' + path);
  return new Uint8Array(await hit.arrayBuffer());
}

/* ---------- Sessions ---------- */
const sessions = {};   // name -> { session, device }
async function release(name) {
  const s = sessions[name];
  if (!s) return;
  delete sessions[name];
  try { await s.session.release(); } catch (_) {}
}
async function create(name, device) {
  const g = GRAPHS[name];
  const model = await bytes(g.model);
  const externalData = [];
  for (const p of g.data) externalData.push({ path: p.slice(p.lastIndexOf('/') + 1), data: await bytes(p) });
  return ort.InferenceSession.create(model, {
    executionProviders: [device], graphOptimizationLevel: 'all', logSeverityLevel: 3,
    ...(externalData.length ? { externalData } : {}),
  });
}
// Session on the wanted device; WebGPU falls back to the processor, a memory error frees the other sessions once
async function session(name, want, info) {
  const have = sessions[name];
  if (have && (have.device === want || have.fallback === want)) return have;
  if (have) await release(name);
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }
  const t0 = performance.now();
  let s = null, device = want, note = null;
  const attempt = async dev => {
    try { return await create(name, dev); }
    catch (e) {
      const others = Object.keys(sessions);
      if (!isMemory(e) || !others.length) throw e;
      log('session failed, freeing the others', { name, others });
      for (const o of others) await release(o);
      return create(name, dev);
    }
  };
  if (want === 'webgpu') {
    try { s = await attempt('webgpu'); }
    catch (e) { note = String(e && e.message || e).slice(0, 300); log('webgpu failed, using wasm', { name, error: note }); device = 'wasm'; }
  }
  if (!s) {
    try { s = await attempt('wasm'); } catch (e) { throw fail(isMemory(e) ? 'memory' : 'engine', e); }
  }
  const ms = performance.now() - t0;
  log('model ready', { name, device, ms: Math.round(ms) });
  if (info) info.push({ stage: 'load-' + name, ms, device, note });
  return (sessions[name] = { session: s, device, fallback: want });
}
async function run(name, want, feeds, info) {
  const s = await session(name, want, info);
  try { return await s.session.run(feeds); }
  catch (e) {
    if (s.device !== 'webgpu') throw fail(isMemory(e) ? 'memory' : 'run', e);
    // Some graphics chips fail only when running – the processor is slower but works
    const note = String(e && e.message || e).slice(0, 300);
    log('webgpu run failed, using wasm', { name, error: note });
    await release(name);
    const t0 = performance.now();
    const w = { session: await create(name, 'wasm'), device: 'wasm', fallback: want };
    sessions[name] = w;
    if (info) info.push({ stage: 'load-' + name, ms: performance.now() - t0, device: 'wasm', note });
    return w.session.run(feeds);
  }
}

/* ---------- Sampler ---------- */
// Seeded normal noise (mulberry32 + Box–Muller) – the same seed gives the same sound on one device
function rng(seed) {
  let a = seed >>> 0;
  const uni = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return n => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i += 2) {
      const u = Math.max(uni(), 1e-12), v = uni(), r = Math.sqrt(-2 * Math.log(u));
      out[i] = r * Math.cos(2 * Math.PI * v);
      if (i + 1 < n) out[i + 1] = r * Math.sin(2 * Math.PI * v);
    }
    return out;
  };
}
// LogSNR schedule (rate 0, anchor −6.2, end 2.0): steps+1 points from 1 down to 0
function schedule(steps) {
  const s = [];
  for (let i = 0; i <= steps; i++) {
    const t = 1 - i / steps, logsnr = 2.0 - t * (2.0 - -6.2);
    s.push(i === 0 ? 1 : i === steps ? 0 : 1 / (1 + Math.exp(logsnr)));
  }
  return s;
}

async function generate({ id, ids, seconds, steps, seed, device }) {
  const info = [];
  const stage = (name, ms, dev) => { info.push({ stage: name, ms, device: dev }); self.postMessage({ type: 'stage', id, stage: name, ms, device: dev }); };
  const tAll = performance.now();
  const T = n => new ort.Tensor('float32', n.data, n.dims);
  const status = s => self.postMessage({ type: 'status', id, status: s });
  await ensureFiles(id);
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }

  // Text: ids padded to 256 with 0, mask 1 for real tokens
  const inputIds = new BigInt64Array(TOKENS), mask = new BigInt64Array(TOKENS);
  ids.slice(0, TOKENS).forEach((v, i) => { inputIds[i] = BigInt(v); mask[i] = 1n; });
  status('te');
  let t0 = performance.now();
  const te = await run('te', device, { input_ids: new ort.Tensor('int64', inputIds, [1, TOKENS]), attention_mask: new ort.Tensor('int64', mask, [1, TOKENS]) }, info);
  const hidden = te.last_hidden_state.data;
  stage('te', performance.now() - t0 - sumLoad(info, 'te'), sessions.te.device);
  await release('te');   // needed once per prompt – frees about 210 MB

  const nc = await run('nc', 'wasm', { seconds: new ort.Tensor('float32', new Float32Array([seconds]), [1]) });
  const emb = nc.embedding.data;   // [1,1,768]
  const cross = new Float32Array(257 * 768);
  cross.set(hidden.subarray(0, 256 * 768)); cross.set(emb, 256 * 768);

  const L = Math.max(1, Math.ceil(seconds * SAMPLE_RATE / SAMPLES_PER_LATENT));
  const noise = rng(seed);
  let x = noise(CHANNELS * L);
  const feedsBase = {
    cross_attn_cond: T({ data: cross, dims: [1, 257, 768] }),
    global_embed: T({ data: new Float32Array(emb), dims: [1, 768] }),
    local_add_cond: T({ data: new Float32Array(257 * L), dims: [1, 257, L] }),
    padding_mask: new ort.Tensor('bool', new Uint8Array(L).fill(1), [1, L]),
  };
  const sig = schedule(steps);
  status('dit');
  for (let i = 0; i < steps; i++) {
    t0 = performance.now();
    const before = info.length;
    const out = await run('dit', device, { ...feedsBase, x: T({ data: x, dims: [1, CHANNELS, L] }), t: T({ data: new Float32Array([sig[i]]), dims: [1] }) }, info);
    const v = out.out.data, tc = sig[i], tn = sig[i + 1];
    const next = new Float32Array(x.length);
    const eps = i < steps - 1 && tn > 0 ? noise(x.length) : null;
    for (let k = 0; k < x.length; k++) {
      const den = x[k] - tc * v[k];
      next[k] = eps ? (1 - tn) * den + tn * eps[k] : den;
    }
    x = next;
    const loadMs = info.slice(before).reduce((n, e) => n + e.ms, 0);
    const ms = performance.now() - t0 - loadMs;
    info.push({ stage: 'step', ms, device: sessions.dit.device });
    self.postMessage({ type: 'step', id, index: i + 1, total: steps, ms, device: sessions.dit.device });
  }

  // The decoder needs an even length: repeat the last latent, cut the audio afterwards
  const Le = L + (L % 2);
  let lat = x;
  if (Le !== L) {
    lat = new Float32Array(CHANNELS * Le);
    for (let c = 0; c < CHANNELS; c++) { lat.set(x.subarray(c * L, c * L + L), c * Le); lat[c * Le + L] = x[c * L + L - 1]; }
  }
  status('dec');
  t0 = performance.now();
  const before = info.length;
  const dec = await run('dec', device, { latents: T({ data: lat, dims: [1, CHANNELS, Le] }) }, info);
  stage('dec', performance.now() - t0 - info.slice(before).reduce((n, e) => n + e.ms, 0), sessions.dec.device);
  const audio = dec.audio.data, len = dec.audio.dims[2], keep = Math.min(len, Math.round(seconds * SAMPLE_RATE));
  const left = audio.slice(0, keep), right = audio.slice(len, len + keep);
  const total = performance.now() - tAll;
  self.postMessage({ type: 'done', id, left, right, sampleRate: SAMPLE_RATE, total, timings: info, latents: L }, [left.buffer, right.buffer]);
}
const sumLoad = (info, name) => info.filter(e => e.stage === 'load-' + name).reduce((n, e) => n + e.ms, 0);

let busy = Promise.resolve();
self.onmessage = e => {
  const m = e.data;
  busy = busy.then(async () => {
    try {
      if (m.type === 'prepare') await prepare(m.id);
      else if (m.type === 'run') await generate(m);
      else if (m.type === 'free') for (const n of Object.keys(sessions)) await release(n);
    } catch (err) {
      const code = err.code || (isMemory(err) ? 'memory' : 'run');
      log('error', { code, detail: String(err && err.message || err).slice(0, 300) });
      self.postMessage({ type: 'error', id: m.id, code, detail: String(err && err.message || err).slice(0, 500) });
    }
  });
};
