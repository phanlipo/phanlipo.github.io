// Voice cloning with Pocket TTS (Kyutai, CC-BY-4.0; ONNX export KevinAHM/pocket-tts-onnx) – classic worker.
// Pipeline (follows pocket_tts_onnx.py of the export, Apache-2.0):
//   voice:  recording (24 kHz mono) → mimi_encoder → [bos, frames] → flow_lm_main (prefill) → KV state of the voice
//   speak:  text → SentencePiece ids → text_conditioner → flow_lm_main (prefill, on top of the voice state)
//           → per frame (80 ms): flow_lm_main → conditioning + end-of-speech logit → flow_lm_flow (1 step from noise)
//           → latent; afterwards mimi_decoder → audio (24 kHz)
// Models come from Hugging Face (pinned revision), only after the user agreed, and stay in the Cache Storage
// "text-to-speech-models" that all apps of the site share. Nothing of the user (recording, text) leaves the device.
//
// Messages in:  { type: 'load', id, lang: 'de' | 'en', voice?, audio?: Float32Array }   models (+ voice state)
//               { type: 'speak', id, lang, voice, text, temperature }                  needs the voice loaded before
//               { type: 'forget', id, voice }                                           drop a cached voice state
// Messages out: { type: 'progress', id, loaded, total } · { type: 'status', id, status }
//               { type: 'loaded', id, device: 'wasm', seconds, frames? }
//               { type: 'audio', id, samples, sampleRate, seconds, frames, tokens }
//               { type: 'error', id, stage: 'load' | 'speak', message }  message is a code where the page explains it
//               { type: 'log', msg, data }   diagnostics – never text or audio content
'use strict';

importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
importScripts('tokenizer.js');
/* global ort */

ort.env.wasm.wasmPaths = {
  mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href,
  wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', self.location.href).href,
};
ort.env.wasm.proxy = false;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

const CACHE = 'text-to-speech-models';
const BASE = 'https://huggingface.co/KevinAHM/pocket-tts-onnx/resolve/58a6d00cf13d239b6748cb0769f35c580a8f606c/onnx/';
const BUNDLES = { de: 'german/', en: 'english_2026-04/' };
const MODELS = ['mimi_encoder_int8', 'text_conditioner_int8', 'flow_lm_main_int8', 'flow_lm_flow_int8', 'mimi_decoder_int8'];
const MAX_VOICES = 2;       // cached voice states (about 50 MB each)

const log = (msg, data) => self.postMessage({ type: 'log', msg, data });
const fail = code => { const e = new Error(code); e.code = code; return e; };

/* ---------- Download with progress, cached ---------- */
const progress = { id: 0, files: new Map() };
function reportProgress() {
  let loaded = 0, total = 0;
  for (const f of progress.files.values()) { loaded += f.loaded; total += f.total; }
  self.postMessage({ type: 'progress', id: progress.id, loaded, total });
}
async function getFile(url) {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (_) {}
  if (cache) {
    const hit = await cache.match(url);
    if (hit) return new Uint8Array(await hit.arrayBuffer());
  }
  let res;
  try { res = await fetch(url, { credentials: 'omit' }); } catch (e) { throw fail('network'); }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const entry = { loaded: 0, total: Number(res.headers.get('Content-Length')) || 0 };
  progress.files.set(url, entry);
  const parts = [];
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      entry.loaded += value.length;
      if (entry.total < entry.loaded) entry.total = entry.loaded;
      reportProgress();
    }
  } else parts.push(new Uint8Array(await res.arrayBuffer()));
  const buf = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  entry.loaded = entry.total = buf.length;
  reportProgress();
  if (cache) {
    try { await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) } })); }
    catch (e) { log('cache put failed', { file: url.split('/').pop(), error: String(e && e.message || e) }); }
  }
  return buf;
}

// .npy (float32, little endian) → { data, shape }
function parseNpy(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const major = bytes[6];
  const hlen = major >= 2 ? v.getUint32(8, true) : v.getUint16(8, true);
  const start = (major >= 2 ? 12 : 10) + hlen;
  const header = new TextDecoder().decode(bytes.subarray(major >= 2 ? 12 : 10, start));
  if (!/'descr':\s*'<f4'/.test(header)) throw new Error('npy: not float32');
  const shape = (/'shape':\s*\(([^)]*)\)/.exec(header)[1]).split(',').map(s => s.trim()).filter(Boolean).map(Number);
  const data = new Float32Array(bytes.slice(start).buffer);
  return { data, shape };
}

/* ---------- Models of one language ---------- */
let pocket = null;           // { lang, cfg, tok, bos, enc, cond, main, flow, dec }
const voices = new Map();   // `${lang}:${voice}` → { state, frames }

async function loadModel(lang) {
  if (pocket && pocket.lang === lang) return pocket;
  const base = BASE + (BUNDLES[lang] || BUNDLES.de);
  const cfg = JSON.parse(new TextDecoder().decode(await getFile(base + 'bundle.json')));
  const tok = SpmTokenizer.create(await getFile(base + 'tokenizer.model'));
  const bos = cfg.insert_bos_before_voice ? parseNpy(await getFile(base + 'bos_before_voice.npy')) : null;
  const buffers = [];
  for (const name of MODELS) buffers.push(await getFile(base + name + '.onnx'));
  // Before creating new sessions: free the other language (several hundred MB in memory)
  if (pocket) for (const k of ['enc', 'cond', 'main', 'flow', 'dec']) { try { await pocket[k].release(); } catch (_) {} }
  pocket = null;
  voices.clear();
  const opts = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  const sessions = [];
  for (const b of buffers) sessions.push(await ort.InferenceSession.create(b, opts));
  const [enc, cond, main, flow, dec] = sessions;
  pocket = { lang, cfg, tok, bos, enc, cond, main, flow, dec };
  log('model ready', { lang, tokens: tok.size, flowState: cfg.flow_lm_state_manifest.length, mimiState: cfg.mimi_state_manifest.length });
  return pocket;
}

/* ---------- State tensors (KV caches, convolution buffers) as listed in bundle.json ---------- */
function initState(manifest) {
  const state = {};
  for (const e of manifest) {
    const n = e.shape.reduce((a, b) => a * b, 1);
    let data;
    if (e.dtype === 'int64') data = new BigInt64Array(n).fill(e.fill === 'ones' ? 1n : 0n);
    else if (e.dtype === 'bool') data = new Uint8Array(n).fill(e.fill === 'ones' ? 1 : 0);
    else data = new Float32Array(n).fill(e.fill === 'nan' ? NaN : e.fill === 'ones' ? 1 : 0);
    state[e.input_name] = new ort.Tensor(e.dtype, data, e.shape);
  }
  return state;
}
// Sessions never change their inputs, so a state object can be reused as the start of every sentence
function nextState(manifest, out) {
  const state = {};
  for (const e of manifest) state[e.input_name] = out[e.output_name];
  return state;
}
const empty = (dim) => new ort.Tensor('float32', new Float32Array(0), [1, 0, dim]);

/* ---------- Voice: recording → state ---------- */
async function loadVoice(m, key, audio) {
  const id = m.lang + ':' + key;
  if (voices.has(id)) { const v = voices.get(id); voices.delete(id); voices.set(id, v); return v; }
  if (!audio || !audio.length) throw fail('no-voice');
  const spf = m.cfg.samples_per_frame;
  const n = Math.floor(audio.length / spf) * spf;     // whole frames (80 ms)
  if (n < spf * 12) throw fail('voice-short');          // under one second
  const { [m.enc.outputNames[0]]: lat } = await m.enc.run({ audio: new ort.Tensor('float32', audio.slice(0, n), [1, 1, n]) });
  const dim = m.cfg.conditioning_dim;
  const frames = lat.data.length / dim;
  let emb = lat.data, len = frames;
  if (m.bos) {
    emb = new Float32Array(m.bos.data.length + lat.data.length);
    emb.set(m.bos.data, 0); emb.set(lat.data, m.bos.data.length);
    len += m.bos.data.length / dim;
  }
  const out = await m.main.run({
    sequence: empty(m.cfg.latent_dim), text_embeddings: new ort.Tensor('float32', emb, [1, len, dim]),
    ...initState(m.cfg.flow_lm_state_manifest),
  });
  const v = { state: nextState(m.cfg.flow_lm_state_manifest, out), frames };
  voices.set(id, v);
  while (voices.size > MAX_VOICES) voices.delete(voices.keys().next().value);
  log('voice ready', { frames });
  return v;
}

/* ---------- Text ---------- */
// Like _prepare_text_prompt: one line, capital first letter, a period at the end; fewer words = a longer tail
function prepareText(text, cfg) {
  let s = String(text).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (cfg.remove_semicolons) s = s.replaceAll(';', ',');
  if (!s) return null;
  const words = s.split(' ').length;
  s = s[0].toLocaleUpperCase() + s.slice(1);
  if (/[\p{L}\p{N}]$/u.test(s)) s += '.';
  if (cfg.pad_with_spaces_for_short_inputs && words < 5) s = ' '.repeat(8) + s;
  return { text: s, afterEos: (words <= 4 ? 3 : 1) + 2 };
}

function gaussian() {
  const u1 = Math.max(1e-7, Math.random()), u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

async function speak(m, voice, text, temperature) {
  const cfg = m.cfg, D = cfg.latent_dim, C = cfg.conditioning_dim;
  const p = prepareText(text, cfg);
  if (!p) return { samples: new Float32Array(0), frames: 0, tokens: 0 };
  const ids = m.tok.encode(p.text);
  const { [m.cond.outputNames[0]]: textEmb } = await m.cond.run({ token_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]) });
  const textT = textEmb.dims.length === 2 ? new ort.Tensor('float32', textEmb.data, [1, ...textEmb.dims]) : textEmb;
  const fm = cfg.flow_lm_state_manifest;
  let state = nextState(fm, await m.main.run({ sequence: empty(D), text_embeddings: textT, ...voice.state }));
  // Upper limit like the reference: about 3 tokens per second plus 2 seconds; the KV cache holds 1000 steps
  const limit = Math.min(Math.ceil((ids.length / 3 + 2) * cfg.frame_rate), 1000 - voice.frames - ids.length - 2);
  const std = Math.sqrt(Math.max(0, temperature));
  const noText = empty(C);
  const s0 = new ort.Tensor('float32', new Float32Array([0]), [1, 1]), t1 = new ort.Tensor('float32', new Float32Array([1]), [1, 1]);
  let curr = new ort.Tensor('float32', new Float32Array(D).fill(NaN), [1, 1, D]);
  const latents = [];
  let eos = -1;
  for (let step = 0; step < limit; step++) {
    const out = await m.main.run({ sequence: curr, text_embeddings: noText, ...state });
    state = nextState(fm, out);
    if (eos < 0 && out.eos_logit.data[0] > -4) eos = step;
    if (eos >= 0 && step >= eos + p.afterEos) break;
    const x = new Float32Array(D);
    for (let i = 0; i < D; i++) x[i] = std ? gaussian() * std : 0;
    const { flow_dir: dir } = await m.flow.run({ c: out.conditioning, s: s0, t: t1, x: new ort.Tensor('float32', x, [1, D]) });
    for (let i = 0; i < D; i++) x[i] += dir.data[i];
    latents.push(x);
    curr = new ort.Tensor('float32', x, [1, 1, D]);
  }
  // Decode in blocks of 15 frames (as the reference), the decoder carries its state across blocks
  const mm = cfg.mimi_state_manifest;
  let ms = initState(mm);
  const chunks = [];
  for (let i = 0; i < latents.length; i += 15) {
    const block = latents.slice(i, i + 15);
    const lat = new Float32Array(block.length * D);
    block.forEach((x, j) => lat.set(x, j * D));
    const out = await m.dec.run({ latent: new ort.Tensor('float32', lat, [1, block.length, D]), ...ms });
    chunks.push(out[m.dec.outputNames[0]].data);
    ms = nextState(mm, out);
  }
  const samples = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { samples.set(c, o); o += c.length; }
  return { samples, frames: latents.length, tokens: ids.length, ended: eos >= 0 };
}

/* ---------- Messages (one at a time, in order) ---------- */
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => handle(data)); };

async function handle(data) {
  const { id } = data;
  let stage = 'load';
  try {
    if (data.type === 'forget') {
      for (const k of [...voices.keys()]) if (k.endsWith(':' + data.voice)) voices.delete(k);
      self.postMessage({ type: 'loaded', id, device: 'wasm', seconds: 0 });
      return;
    }
    const started = performance.now();
    progress.id = id;
    progress.files = new Map();
    self.postMessage({ type: 'status', id, status: 'loading' });
    const m = await loadModel(data.lang === 'en' ? 'en' : 'de');
    if (data.type === 'load') {
      const v = data.voice ? await loadVoice(m, data.voice, data.audio) : null;
      self.postMessage({ type: 'loaded', id, device: 'wasm', seconds: (performance.now() - started) / 1000, frames: v ? v.frames : 0 });
      return;
    }
    if (data.type !== 'speak') return;
    stage = 'speak';
    const voice = voices.get(m.lang + ':' + data.voice);
    if (!voice) throw fail('no-voice');
    self.postMessage({ type: 'status', id, status: 'speaking', device: 'wasm' });
    const t0 = performance.now();
    const temperature = Math.min(1.2, Math.max(0, Number(data.temperature ?? 0.7)));
    const out = await speak(m, voice, data.text, temperature);
    const seconds = (performance.now() - t0) / 1000;
    log('spoken', { tokens: out.tokens, frames: out.frames, ended: out.ended, seconds: Math.round(seconds * 10) / 10 });
    self.postMessage({ type: 'audio', id, device: 'wasm', samples: out.samples, sampleRate: m.cfg.sample_rate, seconds, frames: out.frames, tokens: out.tokens }, [out.samples.buffer]);
  } catch (e) {
    self.postMessage({ type: 'error', id, stage, message: String(e && (e.code || e.message) || e) });
  }
}
