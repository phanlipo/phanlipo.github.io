// Stand-ins for the Musik-Generator tests: a graphics card (WebGPU adapter), the model worker and a tiny tokenizer.
// The real Stable Audio download (680 MB) is far too big for `npm test`.
//
//   await fakeComposer(page, { gpu: true | false })
//   then in the page: window.__music.reply = { delay, error: { code, message }, hang, download, tone }
//                       download: true – the worker reports downloading two files before the tokenizer
//                     window.__music.posted   all messages the page sent to the worker
//
// The tokenizer has only the 4 special tokens and the 256 byte tokens (<0x00> = 4 …), so every text becomes its
// UTF-8 bytes + 4 – with spaces as "▁" like Gemma (see tokenIds).

export const BASE = 'https://huggingface.co/lsb/stable-audio-3-small-music-onnx/resolve/d523962dc41a9c632a4928ff9e02538bb11f1806/';
export const SFX_BASE = 'https://huggingface.co/phanlipo/stable-audio-3-small-sfx-onnx/resolve/85b401e37e787255413313d866076314b2c5dac9/';
export const FILES = ['tokenizer/tokenizer.json', 'tokenizer/tokenizer_config.json', 'onnx/number_conditioner.onnx',
  'onnx/text_encoder_q4.onnx', 'onnx/text_encoder_q4_chunk_0.data', 'onnx/text_encoder_q4_chunk_1.data', 'onnx/text_encoder_q4_chunk_2.data',
  'onnx/dit_q4.onnx', 'onnx/dit_q4_chunk_0.data', 'onnx/dit_q4_chunk_1.data', 'onnx/dit_q4_chunk_2.data', 'onnx/dit_q4_chunk_3.data',
  'onnx/decoder_q4.onnx', 'onnx/decoder_q4_chunk_0.data'];
// The sound effects model has its own graphs and DiT weights; tokenizer, text encoder weights and decoder come from the music repository
export const SFX_OWN = ['onnx/number_conditioner.onnx', 'onnx/text_encoder_q4.onnx', 'onnx/dit_q4.onnx',
  'onnx/dit_q4_chunk_0.data', 'onnx/dit_q4_chunk_1.data', 'onnx/dit_q4_chunk_2.data', 'onnx/dit_q4_chunk_3.data'];
/** Download addresses of a model ('music' | 'sfx') */
export const urls = (kind = 'music') => FILES.map(f => (kind === 'sfx' && SFX_OWN.includes(f) ? SFX_BASE : BASE) + f);
export const TAGS = 'TrackType: Music, VocalType: Instrumental.';
export const SFX_TAGS = 'TrackType: SFX.';
/** Token ids the tiny tokenizer gives for a description (with the style tags the app puts in front) */
export const tokenIds = (text, tags = TAGS) => [...new TextEncoder().encode(`${tags} ${text}`.replace(/ /g, '▁'))].map(b => b + 4).slice(0, 256);

function tinyTokenizer() {
  const vocab = { '<pad>': 0, '<eos>': 1, '<bos>': 2, '<unk>': 3 };
  for (let b = 0; b < 256; b++) vocab['<0x' + b.toString(16).toUpperCase().padStart(2, '0') + '>'] = 4 + b;
  return {
    json: JSON.stringify({ version: '1.0', truncation: null, padding: null,
      added_tokens: ['<pad>', '<eos>', '<bos>', '<unk>'].map((c, id) => ({ id, content: c, single_word: false, lstrip: false, rstrip: false, normalized: false, special: true })),
      normalizer: { type: 'Replace', pattern: { String: ' ' }, content: '▁' },
      pre_tokenizer: { type: 'Split', pattern: { String: ' ' }, behavior: 'MergedWithPrevious', invert: false },
      post_processor: { type: 'TemplateProcessing', single: [{ Sequence: { id: 'A', type_id: 0 } }], pair: [], special_tokens: {} },
      decoder: { type: 'Sequence', decoders: [{ type: 'Replace', pattern: { String: '▁' }, content: ' ' }, { type: 'ByteFallback' }, { type: 'Fuse' }] },
      model: { type: 'BPE', dropout: null, unk_token: '<unk>', continuing_subword_prefix: null, end_of_word_suffix: null, fuse_unk: true, byte_fallback: true, ignore_merges: false, vocab, merges: [] } }),
    config: JSON.stringify({ tokenizer_class: 'GemmaTokenizer', bos_token: '<bos>', eos_token: '<eos>', pad_token: '<pad>', unk_token: '<unk>', clean_up_tokenization_spaces: false }),
  };
}

export async function fakeComposer(page, { gpu = true } = {}) {
  await page.addInitScript(({ gpu, tok }) => {
    Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => gpu ? { requestAdapter: async () => ({ features: new Set(), limits: {} }) } : undefined });
    const music = window.__music = { posted: [], reply: { delay: 10 }, terminated: 0 };
    const RealWorker = window.Worker;
    window.Worker = class {
      constructor(url, opts) {
        if (!String(url).endsWith('worker.js')) return new RealWorker(url, opts);
        this.stop = false;
      }
      postMessage(m) {
        music.posted.push(JSON.parse(JSON.stringify(m)));
        if (m.type === 'stop') { this.stop = true; return; }
        const send = data => setTimeout(() => this.onmessage && this.onmessage({ data: { id: m.id, ...data } }), 0);
        const r = music.reply, d = r.delay ?? 10;
        const wait = ms => new Promise(res => setTimeout(res, ms));
        (async () => {
          if (m.type === 'tokenizer') {
            if (r.download) {
              send({ type: 'stage', stage: 'download', index: 1, count: 2 }); await wait(d);
              send({ type: 'progress', loaded: 3.4e8, total: 6.8e8 }); await wait(r.downloadDelay ?? d);
            }
            if (r.error && r.error.code === 'download') { send({ type: 'error', ...r.error }); return; }
            send({ type: 'tokenizer', ...tok });
            return;
          }
          if (m.type !== 'generate') return;
          this.stop = false;
          send({ type: 'status', status: 'prepare' }); await wait(d);
          send({ type: 'status', status: 'text' }); await wait(d);
          send({ type: 'status', status: 'compose' }); await wait(d);
          if (r.hang) return;
          for (let i = 1; i <= m.steps; i++) {
            send({ type: 'step', count: i, total: m.steps }); await wait(d);
            if (this.stop) { send({ type: 'stopped' }); return; }
          }
          if (r.error) { send({ type: 'error', ...r.error }); return; }
          send({ type: 'status', status: 'decode' }); await wait(d);
          // A quiet tone of the asked length (440 Hz unless reply.tone), right channel half as loud
          const n = Math.round(m.seconds * 44100), hz = r.tone || 440, left = new Float32Array(n), right = new Float32Array(n);
          for (let i = 0; i < n; i++) { left[i] = 0.5 * Math.sin(2 * Math.PI * hz * i / 44100); right[i] = left[i] / 2; }
          send({ type: 'done', left, right, sampleRate: 44100, seconds: 12.5, device: m.device, timings: { compose: 10000 } });
        })();
      }
      terminate() { music.terminated++; }
    };
  }, { gpu, tok: tinyTokenizer() });
}

/** Marks a model as downloaded (first `only` files) in the app's cache – or in `cache` (e.g. the old test page's) */
export async function markDownloaded(page, { only, cache = 'music-generator-models', kind = 'music' } = {}) {
  const list = urls(kind).slice(0, only || undefined);
  await page.evaluate(async ({ urls, cache }) => {
    const c = await caches.open(cache);
    for (const u of urls) await c.put(u, new Response('x'));
  }, { urls: list, cache });
}
