// Musik-Generator: runs Stable Audio 3 Small Music or Small SFX (4-bit ONNX) off the page.
// The ONNX runtime comes from this site; the model files (list in music.js) come from Hugging Face once and
// stay in the Cache Storage "music-generator-models" – about 680 MB for one model, 1.07 GB for both, because
// tokenizer, text encoder weights and decoder are shared.
//
// Pipeline (as in Stability's own on-device ports, optimized/tflite and optimized/mlx in Stability-AI/stable-audio-3):
//   token ids (page) → token embeddings (music.js) → T5Gemma encoder (learned padding inside the graph)
//   → cross_attn = [hidden ; seconds embedding], global = seconds embedding → DiT with the rectified-flow
//   "pingpong" sampler → SAME-S decoder → stereo 44.1 kHz
//
// Messages in:  { type: 'tokenizer', id, kind }   download what kind ('music' | 'sfx') still needs, then send the tokenizer files
//               { type: 'generate', id, kind, ids, seconds, steps, seed, device: 'webgpu' | 'wasm' }
//               { type: 'stop' }              ends the running clip after the current step (no sound)
// Messages out: { type: 'stage', id, stage: 'download', index, count }   file index of count
//               { type: 'progress', id, loaded, total }                  download (bytes)
//               { type: 'tokenizer', id, json, config }                  tokenizer.json / tokenizer_config.json
//               { type: 'status', id, status: 'prepare' | 'text' | 'compose' | 'decode' }
//               { type: 'step', id, count, total }
//               { type: 'done', id, left, right, sampleRate, seconds, device, timings }
//               { type: 'stopped', id }
//               { type: 'error', id, code: 'download' | 'space' | 'engine' | 'memory' | 'run', message }
//               { type: 'log', msg, data }   diagnostics (never the description)
'use strict';
importScripts('music.js');
/* global ort */

const CACHE = 'music-generator-models';
const OLD_CACHE = 'audio-ai-bench-models';   // the hidden test page that came first held the music files
const FILES = {};   // kind -> { path -> { url, size } }
for (const k of MusicGen.KINDS) FILES[k] = Object.fromEntries(MusicGen.files(k).map(f => [f.path, f]));
// chunk_0 of the text encoder holds only the token table – looked up in music.js, never given to the engine
const GRAPHS = {
  nc: { model: 'onnx/number_conditioner.onnx', data: [] },
  te: { model: 'onnx/text_encoder_q4.onnx', data: ['onnx/text_encoder_q4_chunk_1.data', 'onnx/text_encoder_q4_chunk_2.data'] },
  dit: { model: 'onnx/dit_q4.onnx', data: ['onnx/dit_q4_chunk_0.data', 'onnx/dit_q4_chunk_1.data', 'onnx/dit_q4_chunk_2.data', 'onnx/dit_q4_chunk_3.data'] },
  dec: { model: 'onnx/decoder_q4.onnx', data: ['onnx/decoder_q4_chunk_0.data'] },
};
const TABLE = 'onnx/text_encoder_q4_chunk_0.data', SCALES = 'onnx/text_encoder_q4_chunk_1.data', SCALES_AT = 1310720;
const CHANNELS = 256, TOKENS = MusicGen.TOKENS;

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });
const fail = (code, e) => Object.assign(new Error(String(e && e.message || e)), { code });
const isMemory = e => /memory|alloc|OOM|out of|Aborted|device.*lost/i.test(String(e && e.message || e));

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
const memory = {};   // url -> bytes the cache could not keep (storage full) – this visit only
// Files of the hidden test page (audio-ai-bench, same model) move over instead of being downloaded again
async function adoptOld(cache) {
  try {
    if (!cache || !await caches.has(OLD_CACHE)) return;
    const old = await caches.open(OLD_CACHE);
    let n = 0;
    const urls = new Set(Object.values(FILES.music).map(f => f.url));
    for (const req of await old.keys()) {
      if (!urls.has(req.url) || await cache.match(req.url)) continue;
      const res = await old.match(req);
      if (res) { await cache.put(req.url, res); n++; }
    }
    await caches.delete(OLD_CACHE);
    log('files of the test page taken over', { files: n });
  } catch (e) { log('taking over the test page files failed', { error: String(e && e.name || e) }); }
}
async function download({ url, size }, onBytes) {
  let res;
  try { res = await fetch(url, { credentials: 'omit' }); } catch (e) { throw fail('download', e); }
  if (!res.ok) throw fail('download', 'HTTP ' + res.status);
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
  if (n !== size) throw fail('download', `incomplete: ${n}/${size}`);
  return buf;
}
async function ensureFiles(id, kind) {
  const cache = await openCache();
  await adoptOld(cache);
  const missing = [];
  for (const f of Object.values(FILES[kind])) if (!memory[f.url] && (!cache || !await cache.match(f.url))) missing.push(f);
  if (!missing.length) return;
  const total = missing.reduce((n, f) => n + f.size, 0);
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    if (quota && quota - usage < total * 1.05) throw fail('space', 'NO_SPACE');
  } catch (e) { if (e.code === 'space') throw e; }
  let loaded = 0, last = 0;
  const t0 = performance.now();
  for (const [i, f] of missing.entries()) {
    self.postMessage({ type: 'stage', id, stage: 'download', index: i + 1, count: missing.length });
    self.postMessage({ type: 'progress', id, loaded, total });
    const buf = await download(f, k => {
      loaded += k;
      if (loaded - last > 1048576 || loaded === total) { last = loaded; self.postMessage({ type: 'progress', id, loaded, total }); }
    });
    if (!cache) { memory[f.url] = buf; continue; }
    try { await cache.put(f.url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) } })); }
    catch (e) { log('cache put failed', { error: String(e && e.name || e) }); memory[f.url] = buf; }
  }
  log('model downloaded', { kind, mb: Math.round(total / 1e6), s: Math.round((performance.now() - t0) / 1000) });
}
async function bytes(kind, path) {
  const url = FILES[kind][path].url;
  if (memory[url]) return memory[url];
  const cache = await openCache();
  const hit = cache && await cache.match(url);
  if (!hit) throw fail('download', 'not cached');
  return new Uint8Array(await hit.arrayBuffer());
}
async function sendTokenizer(id, kind) {
  await ensureFiles(id, kind);
  const dec = new TextDecoder();
  self.postMessage({ type: 'tokenizer', id, json: dec.decode(await bytes(kind, 'tokenizer/tokenizer.json')), config: dec.decode(await bytes(kind, 'tokenizer/tokenizer_config.json')) });
}

/* ---------- Sessions ---------- */
// Keyed 'music:dit', 'sfx:te' …; the decoder is the same for both ('dec')
const sessions = {};   // key -> { session, device, want }
async function release(name) {
  const s = sessions[name];
  if (!s) return;
  delete sessions[name];
  try { await s.session.release(); } catch (_) { /* gone already */ }
}
const graphOf = key => key.slice(key.indexOf(':') + 1);
const kindOf = key => key.includes(':') ? key.slice(0, key.indexOf(':')) : 'music';
async function create(key, device) {
  const name = graphOf(key), kind = kindOf(key), g = GRAPHS[name];
  let model = await bytes(kind, g.model);
  if (name === 'te') model = MusicGen.patchTextEncoder(model);
  const externalData = [];
  for (const p of g.data) externalData.push({ path: p.slice(p.lastIndexOf('/') + 1), data: await bytes(kind, p) });
  return ort.InferenceSession.create(model, {
    executionProviders: [device], graphOptimizationLevel: 'all', logSeverityLevel: 3,
    ...(externalData.length ? { externalData } : {}),
  });
}
// Session on the wanted device. WebGPU falls back to the processor; a memory error frees the other sessions once.
async function session(name, want, timings) {
  const have = sessions[name];
  if (have && have.want === want) return have;
  if (have) await release(name);
  const t0 = performance.now();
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
  let s = null, device = want;
  if (want === 'webgpu') {
    try { s = await attempt('webgpu'); }
    catch (e) { log('webgpu failed, using wasm', { name, error: String(e && e.message || e).slice(0, 200) }); device = 'wasm'; }
  }
  if (!s) {
    try { s = await attempt('wasm'); } catch (e) { throw fail(isMemory(e) ? 'memory' : 'engine', e); }
  }
  timings['load-' + name] = Math.round(performance.now() - t0);
  log('model ready', { name, device, ms: timings['load-' + name] });
  return (sessions[name] = { session: s, device, want });
}
async function run(name, want, feeds, timings) {
  const s = await session(name, want, timings);
  try { return await s.session.run(feeds); }
  catch (e) {
    if (s.device !== 'webgpu') throw fail(isMemory(e) ? 'memory' : 'run', e);
    // Some graphics chips fail only when running – the processor is slower but works
    log('webgpu run failed, using wasm', { name, error: String(e && e.message || e).slice(0, 200) });
    await release(name);
    const w = { session: await create(name, 'wasm'), device: 'wasm', want };
    sessions[name] = w;
    return w.session.run(feeds);
  }
}

/* ---------- One clip ---------- */
let stopped = false;
async function generate({ id, kind = 'music', ids, seconds, steps, seed, device }) {
  stopped = false;
  const status = s => self.postMessage({ type: 'status', id, status: s });
  const timings = {}, t0 = performance.now();
  await ensureFiles(id, kind);
  status('prepare');
  try { loadRuntime(); } catch (e) { throw fail('engine', e); }
  // Only one main model in memory: switching between music and sound effects lets the other go
  for (const key of Object.keys(sessions)) if (key.includes(':') && kindOf(key) !== kind) { await release(key); log('other model released', { key }); }
  const T = (data, dims) => new ort.Tensor('float32', data, dims);

  // Text: ids padded to 256 with 0, mask 1 for the real tokens
  status('text');
  let ts = performance.now();
  const idArr = new Int32Array(TOKENS), mask = new BigInt64Array(TOKENS);
  ids.slice(0, TOKENS).forEach((v, i) => { idArr[i] = v; mask[i] = 1n; });
  const table = await bytes(kind, TABLE), sc = await bytes(kind, SCALES);
  const embedding = MusicGen.embed(idArr, table, new Float32Array(sc.buffer, sc.byteOffset + SCALES_AT, 256000 * 48));
  const te = await run(kind + ':te', device, { embedding: T(embedding, [1, TOKENS, MusicGen.DIM]), attention_mask: new ort.Tensor('int64', mask, [1, TOKENS]) }, timings);
  const hidden = te.last_hidden_state.data;
  await release(kind + ':te');   // needed once per clip – frees about 210 MB for the main model
  const nc = await run(kind + ':nc', 'wasm', { seconds: T(new Float32Array([seconds]), [1]) }, timings);
  const emb = nc.embedding.data;   // [1, 1, 768]
  const cross = new Float32Array(257 * 768);
  cross.set(hidden.subarray(0, 256 * 768)); cross.set(emb, 256 * 768);
  timings.text = Math.round(performance.now() - ts);
  if (stopped) return self.postMessage({ type: 'stopped', id });

  // Composing: the DiT removes the noise step by step
  status('compose');
  ts = performance.now();
  const L = MusicGen.latents(seconds), rand = MusicGen.noise(seed), sig = MusicGen.schedule(steps);
  let x = rand(CHANNELS * L);
  const fixed = {
    cross_attn_cond: T(cross, [1, 257, 768]),
    global_embed: T(new Float32Array(emb), [1, 768]),
    local_add_cond: T(new Float32Array(257 * L), [1, 257, L]),
    padding_mask: new ort.Tensor('bool', new Uint8Array(L).fill(1), [1, L]),
  };
  for (let i = 0; i < steps; i++) {
    const out = await run(kind + ':dit', device, { ...fixed, x: T(x, [1, CHANNELS, L]), t: T(new Float32Array([sig[i]]), [1]) }, timings);
    const last = i === steps - 1;
    x = MusicGen.step(x, out.out.data, sig[i], sig[i + 1], last ? null : rand(x.length));
    self.postMessage({ type: 'step', id, count: i + 1, total: steps });
    if (stopped) return self.postMessage({ type: 'stopped', id });
  }
  timings.compose = Math.round(performance.now() - ts);

  // The decoder needs an even length: repeat the last latent, cut the sound afterwards
  status('decode');
  ts = performance.now();
  const Le = L + (L % 2);
  let lat = x;
  if (Le !== L) {
    lat = new Float32Array(CHANNELS * Le);
    for (let c = 0; c < CHANNELS; c++) { lat.set(x.subarray(c * L, c * L + L), c * Le); lat[c * Le + L] = x[c * L + L - 1]; }
  }
  const dec = await run('dec', device, { latents: T(lat, [1, CHANNELS, Le]) }, timings);
  timings.decode = Math.round(performance.now() - ts);
  const audio = dec.audio.data, len = dec.audio.dims[2], keep = Math.min(len, Math.round(seconds * MusicGen.SAMPLE_RATE));
  const left = audio.slice(0, keep), right = audio.slice(len, len + keep);
  const took = (performance.now() - t0) / 1000;
  const ditDevice = sessions[kind + ':dit'] ? sessions[kind + ':dit'].device : device;
  log('clip done', { kind, seconds, steps, device: ditDevice, took: Math.round(took), timings });
  self.postMessage({ type: 'done', id, left, right, sampleRate: MusicGen.SAMPLE_RATE, seconds: took, device: ditDevice, timings }, [left.buffer, right.buffer]);
}

let queue = Promise.resolve();
self.onmessage = e => {
  const m = e.data;
  if (m.type === 'stop') { stopped = true; return; }   // not queued: takes effect after the running step
  queue = queue.then(async () => {
    try {
      if (m.type === 'tokenizer') await sendTokenizer(m.id, m.kind || 'music');
      else if (m.type === 'generate') await generate(m);
    } catch (err) {
      const code = err.code || (isMemory(err) ? 'memory' : 'run');
      const message = String(err && err.message || err).slice(0, 300);
      log('failed', { code, message });
      self.postMessage({ type: 'error', id: m.id, code, message });
    }
  });
};
