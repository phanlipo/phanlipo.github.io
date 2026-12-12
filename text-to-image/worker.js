// Text-to-image worker: runs Janus-Pro-1B (transformers.js) off the main thread.
// Messages in:  { type: 'generate', id, model: { id, revision, dtypes, devices, files, bytes }, prompt, guidance }
//                 files: { session: file name without .onnx } – the file each session is loaded from (see ALIASES)
//               { type: 'stop' }    ends the running picture early (no picture)
// Messages out: { type: 'stage', id, stage: 'download', index, count } | { type: 'stage', id, stage: 'prepare' }
//               { type: 'progress', id, loaded, total }   model download (bytes)
//               { type: 'status', id, status: 'generating' }
//               { type: 'step', id, count, total }        picture tokens done so far
//               { type: 'status', id, status: 'decoding' } all tokens done, the decoder makes the picture
//               { type: 'done', id, width, height, pixels (RGBA Uint8ClampedArray buffer), seconds }
//               { type: 'stopped', id }
//               { type: 'error', id, message, stage }    message 'NO_SPACE' = not enough storage for the download
// The page never sends the prompt to the log; the worker reports only sizes and times.
import { AutoProcessor, MultiModalityCausalLM, BaseStreamer, InterruptableStoppingCriteria, env, ones_like } from '../assets/vendor/transformers/transformers.min.js';

// Models come from the Hugging Face Hub and are kept by transformers.js in the
// browser's Cache Storage ("transformers-cache") – after the first download they work offline.
env.allowLocalModels = false;
// The ONNX runtime is served from this site instead of a CDN
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href,
};
env.backends.onnx.wasm.proxy = false;

const CACHE = 'transformers-cache';
const HUB = 'https://huggingface.co/';
// File name suffix transformers.js uses for each dtype
const SUFFIX = { fp32: '', fp16: '_fp16', q8: '_quantized', q4: '_q4', q4f16: '_q4f16' };
const stopper = new InterruptableStoppingCriteria();

/* Two sessions are loaded from smaller files than transformers.js would choose, to save about 400 MB of memory
   (and download) – on phones with 8 GB the page was closed halfway through a picture:
   - prepare_inputs_embeds also holds the image encoder (SigLIP), which only text answers about a picture need.
     For a text prompt it does nothing but look up the token embeddings – exactly what embed_tokens does
     (same input input_ids, same output inputs_embeds; transformers.js passes only the inputs a session has).
   - lm_head makes text answers and never runs for pictures, but transformers.js loads it. gen_head has the same
     input and output, its 4-bit file is the smallest one that fits.
   transformers.js asks its cache and the network for the usual file name; both are redirected here, so the
   cache holds the files under their real names. */
const ALIASES = new Map();   // URL transformers.js asks for → URL of the file actually used
const aliased = req => { const u = typeof req === 'string' ? req : req && req.url ? req.url : String(req); return ALIASES.get(u) || u; };
let cacheOpen = null;
const cache = () => (cacheOpen ??= caches.open(CACHE));
env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = {
  match: async req => (await cache()).match(aliased(req)),
  put: async (req, res) => (await cache()).put(aliased(req), res),
};
const plainFetch = env.fetch;
env.fetch = (url, opts) => plainFetch(aliased(url), opts);
let loaded = { key: null, processor: null, model: null };

// Counts the picture tokens as they are made (the first call carries the prompt)
class Steps extends BaseStreamer {
  constructor(total, onStep) { super(); this.total = total; this.onStep = onStep; this.count = -1; }
  put() { if (++this.count > 0) this.onStep(this.count, this.total); }
  end() {}
}

// Downloads the model files one after the other and streams each straight into the cache of
// transformers.js, which then finds them there. transformers.js itself would keep every file whole in
// memory while downloading (and copy it once more for the cache) – with files of 700 MB that makes
// Chrome on phones end the tab. Files already in the cache are skipped, so an interrupted download
// continues with the next missing file. The cache key is the URL transformers.js uses.
async function prefetch(id, m) {
  if (typeof caches === 'undefined') return;
  const store = await cache();
  const base = `${HUB}${m.id}/resolve/${m.revision}/`;
  const files = Object.values(m.files).map(f => `onnx/${f}.onnx`);
  const missing = [];
  for (const f of files) if (!(await store.match(base + f))) missing.push(f);
  if (!missing.length) return;
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    if (quota && quota - usage < m.bytes * 1.05) throw new Error('NO_SPACE');
  } catch (e) { if (e.message === 'NO_SPACE') throw e; }
  let done = 0;
  for (const [i, f] of missing.entries()) {
    self.postMessage({ type: 'stage', id, stage: 'download', index: i + 1, count: missing.length });
    const res = await fetch(base + f, { credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${f}`);
    let got = 0, last = 0;
    const count = new TransformStream({
      transform(chunk, ctl) {
        got += chunk.byteLength;
        const now = performance.now();
        if (now - last > 250) { last = now; self.postMessage({ type: 'progress', id, loaded: done + got, total: Math.max(m.bytes, done + got) }); }
        ctl.enqueue(chunk);
      },
    });
    await store.put(base + f, new Response(res.body.pipeThrough(count), { status: 200, headers: new Headers(res.headers) }));
    done += got;
  }
  self.postMessage({ type: 'progress', id, loaded: done, total: Math.max(m.bytes, done) });
}

async function load(id, m) {
  const key = `${m.id}@${m.revision}|${JSON.stringify(m.dtypes)}|${JSON.stringify(m.devices)}|${JSON.stringify(m.files)}`;
  const base = `${HUB}${m.id}/resolve/${m.revision}/onnx/`;
  ALIASES.clear();
  for (const [s, d] of Object.entries(m.dtypes)) if (m.files[s] !== s + SUFFIX[d]) ALIASES.set(`${base}${s}${SUFFIX[d]}.onnx`, `${base}${m.files[s]}.onnx`);
  if (loaded.key === key) return loaded;
  if (loaded.model) { try { await loaded.model.dispose(); } catch { /* ignore */ } }
  loaded = { key: null, processor: null, model: null };
  await prefetch(id, m);
  self.postMessage({ type: 'stage', id, stage: 'prepare' });
  const opts = { revision: m.revision };
  const processor = await AutoProcessor.from_pretrained(m.id, opts);
  const model = await MultiModalityCausalLM.from_pretrained(m.id, { ...opts, dtype: m.dtypes, device: m.devices });
  // Classifier-free guidance runs the prompt twice: as written and as an "empty" prompt for comparison.
  // transformers.js makes the empty row of padding only, including the first and last token, and masks it out
  // completely (attention mask 0). The attention of this model rejects that ("seqlens_k = -1"), and with the
  // mask set to 1 but no start token the comparison row is meaningless – the pictures come out as stripes.
  // So the empty row is built as in DeepSeek's Janus code: first token (begin of sentence) and last token
  // (begin of image) kept, everything between them padding, attention mask 1 everywhere.
  const prepare = model.prepare_inputs_for_generation.bind(model);
  model.prepare_inputs_for_generation = (ids, inputs, config) => {
    const first = !inputs.past_key_values;
    const r = prepare(ids, inputs, config);
    if (r.attention_mask) r.attention_mask = ones_like(r.attention_mask);
    if (first && r.input_ids && r.input_ids.dims[0] === 2) {
      const L = r.input_ids.dims[1], d = r.input_ids.data, pad = BigInt(config.pad_token_id);
      for (let i = 0; i < L; i++) d[L + i] = i === 0 || i === L - 1 ? d[i] : pad;
    }
    return r;
  };
  loaded = { key, processor, model };
  return loaded;
}

self.onmessage = async ({ data }) => {
  if (data.type === 'stop') { stopper.interrupt(); return; }
  if (data.type !== 'generate') return;
  const { id } = data;
  let stage = 'load';
  try {
    const { processor, model } = await load(id, data.model);
    stage = 'generate';
    stopper.reset();
    self.postMessage({ type: 'status', id, status: 'generating' });
    const started = performance.now();
    const inputs = await processor([{ role: '<|User|>', content: data.prompt }], { chat_template: 'text_to_image' });
    const n = processor.num_image_tokens;
    let images;
    try {
      images = await model.generate_images({
        ...inputs,
        min_new_tokens: n,
        max_new_tokens: n,
        do_sample: true,
        // Classifier-free guidance: how closely the picture follows the text (1 = off)
        guidance_scale: data.guidance > 1 ? data.guidance : null,
        streamer: new Steps(n, (count, total) => {
          self.postMessage({ type: 'step', id, count, total });
          if (count === total) self.postMessage({ type: 'status', id, status: 'decoding' });
        }),
        stopping_criteria: stopper,
      });
    } catch (e) {
      // Stopped early: too few tokens for a picture, the decoder fails – that is expected
      if (stopper.interrupted) { self.postMessage({ type: 'stopped', id }); return; }
      throw e;
    }
    if (stopper.interrupted) { self.postMessage({ type: 'stopped', id }); return; }
    // RawImage (RGB) → RGBA for the page's canvas
    const img = images[0].rgba();
    const pixels = new Uint8ClampedArray(img.data);
    self.postMessage({ type: 'done', id, width: img.width, height: img.height, pixels: pixels.buffer, seconds: (performance.now() - started) / 1000 }, [pixels.buffer]);
  } catch (e) {
    self.postMessage({ type: 'error', id, stage, message: String(e && e.message || e) });
  }
};
