// Musik-Generator: the parts of the model run that need no page and no engine, shared by worker.js (importScripts)
// and the page (<script>). Everything here is plain arithmetic on arrays, so tests can check it directly.
//
//   MusicGen.latents(seconds)          latent length for a clip (4096 samples each at 44.1 kHz)
//   MusicGen.schedule(steps)           noise levels of the "pingpong" sampler, steps + 1 values from 1 to 0
//   MusicGen.noise(seed)               seeded normal noise: n => Float32Array(n)
//   MusicGen.step(x, v, tc, tn, eps)   one sampler step (rectified flow)
//   MusicGen.embed(ids, q4, scales)    token embeddings from the 4-bit table (see "Token embeddings")
//   MusicGen.patchTextEncoder(model)   the text encoder graph with "embedding" as input instead of "input_ids"
//   MusicGen.wav(left, right, rate)    16-bit stereo WAV as a Blob
//   MusicGen.prompt(text, kind)        the text the model gets (style tags in front)
//   MusicGen.files(kind)               model files of 'music' or 'sfx': [{ path, url, size }]
(function (root) {
'use strict';
const SAMPLE_RATE = 44100, SAMPLES_PER_LATENT = 4096, TOKENS = 256, DIM = 768, BLOCK = 16;

// Same length rule as Stability's on-device ports (optimized/tflite, optimized/mlx): natural ceiling, no headroom
const latents = seconds => Math.max(1, Math.ceil(seconds * SAMPLE_RATE / SAMPLES_PER_LATENT));

// LogSNR schedule of Stable Audio 3 (rate 0, anchor −6.2, end 2.0): t from 1 to 0, warped through log-SNR
function schedule(steps) {
  const s = [];
  for (let i = 0; i <= steps; i++) {
    const t = 1 - i / steps, logsnr = 2.0 - t * (2.0 + 6.2);
    s.push(i === 0 ? 1 : i === steps ? 0 : 1 / (1 + Math.exp(logsnr)));
  }
  return s;
}

// mulberry32 + Box–Muller – the same seed gives the same noise on every device
function noise(seed) {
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

// denoised = x − tc·v; next = (1 − tn)·denoised + tn·noise (the last step returns denoised)
function step(x, v, tc, tn, eps) {
  const out = new Float32Array(x.length);
  for (let k = 0; k < x.length; k++) {
    const d = x[k] - tc * v[k];
    out[k] = eps ? (1 - tn) * d + tn * eps[k] : d;
  }
  return out;
}

/* Token embeddings: the text encoder starts with a GatherBlockQuantized node (int4 table 256000 × 768, blocks of
   16 with float scales, int64 ids). The WebAssembly build of onnxruntime-web has no kernel for these types, so the
   worker removes the node (patchTextEncoder) and looks the 256 rows up here – the same numbers as onnxruntime
   (checked in Python). q4: the table, two signed 4-bit values per byte, the first in the low nibble.
   scales: Float32Array(256000 × 48). */
function embed(ids, q4, scales) {
  const perBlock = DIM / BLOCK, out = new Float32Array(TOKENS * DIM);
  for (let p = 0; p < TOKENS; p++) {
    const id = ids[p] || 0, row = id * DIM / 2, o = p * DIM, sr = id * perBlock;
    for (let j = 0; j < DIM; j += 2) {
      const b = q4[row + j / 2];
      let lo = b & 15, hi = b >> 4;
      if (lo >= 8) lo -= 16;
      if (hi >= 8) hi -= 16;
      const sc = scales[sr + (j >> 4)];
      out[o + j] = lo * sc; out[o + j + 1] = hi * sc;
    }
  }
  return out;
}

/* Minimal protobuf rewrite of the ONNX model: ModelProto.graph = 7; GraphProto: node 1 (NodeProto.op_type 4),
   initializer 5 (TensorProto.name 8), input 11 (ValueInfoProto.name 1). Drops the GatherBlockQuantized node and its
   two initializers and replaces the graph input "input_ids" with "embedding" float [1, 256, 768]. */
function varint(buf, pos) {
  let v = 0, mul = 1, b;
  do { b = buf[pos++]; v += (b & 127) * mul; mul *= 128; } while (b & 128);
  return [v, pos];
}
function fields(buf) {
  const out = [];
  let pos = 0;
  while (pos < buf.length) {
    const start = pos;
    let tag; [tag, pos] = varint(buf, pos);
    const f = Math.floor(tag / 8), wt = tag & 7;
    let body = null;
    if (wt === 0) [, pos] = varint(buf, pos);
    else if (wt === 1) pos += 8;
    else if (wt === 5) pos += 4;
    else if (wt === 2) { let len; [len, pos] = varint(buf, pos); body = buf.subarray(pos, pos + len); pos += len; }
    else throw new Error('protobuf wire type ' + wt);
    out.push({ f, body, raw: buf.subarray(start, pos) });
  }
  return out;
}
const utf8Enc = new TextEncoder(), utf8Dec = new TextDecoder();
function encVarint(v) { const b = []; while (v > 127) { b.push((v % 128) | 128); v = Math.floor(v / 128); } b.push(v); return b; }
function concat(parts) { const o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }
const lenField = (f, body) => concat([new Uint8Array([...encVarint(f * 8 + 2), ...encVarint(body.length)]), body]);
const strField = (f, s) => lenField(f, utf8Enc.encode(s));
const intField = (f, v) => new Uint8Array([...encVarint(f * 8), ...encVarint(v)]);
const text = (msg, f) => { const x = fields(msg).find(e => e.f === f && e.body); return x ? utf8Dec.decode(x.body) : ''; };
function embeddingInput() {
  const shape = concat([1, TOKENS, DIM].map(d => lenField(1, intField(1, d))));
  return lenField(11, concat([strField(1, 'embedding'), lenField(2, lenField(1, concat([intField(1, 1), lenField(2, shape)])))]));
}
function patchTextEncoder(model) {
  let dropped = 0;
  const parts = fields(model).map(top => {
    if (top.f !== 7) return top.raw;
    const graph = fields(top.body).map(e => {
      if (e.f === 1 && text(e.body, 4) === 'GatherBlockQuantized') { dropped++; return null; }
      if (e.f === 5 && text(e.body, 8).startsWith('encoder.encoder.embed_tokens.weight_')) return null;
      if (e.f === 11 && text(e.body, 1) === 'input_ids') return embeddingInput();
      return e.raw;
    }).filter(Boolean);
    return lenField(7, concat(graph));
  });
  if (dropped !== 1) throw new Error('text encoder layout changed');
  return concat(parts);
}

// 16-bit stereo PCM, rounded, clipped to −1…1
function wav(l, r, rate = SAMPLE_RATE) {
  const n = l.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) {
    v.setInt16(o, Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), true);
    v.setInt16(o + 2, Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

// The models were trained with AudioSparx-style tags; Stability's prompting guide puts these in front
// (docs/guides/prompting.md in Stability-AI/stable-audio-3). Users write only the description.
const TAGS = { music: 'TrackType: Music, VocalType: Instrumental.', sfx: 'TrackType: SFX.' };
const prompt = (s, kind = 'music') => /TrackType\s*:/i.test(s) ? s.trim() : `${TAGS[kind]} ${s.trim()}`;

/* ---------- Model files (fixed revisions, sizes in bytes from the Hugging Face API) ----------
   Music: 4-bit ONNX of Stable Audio 3 Small Music by lsb. Sound effects (Stable Audio 3 Small SFX): the same
   graphs with the SFX weights, converted for this app (phanlipo/stable-audio-3-small-sfx-onnx, README there).
   Both models share the tokenizer, the text encoder weights and the decoder bit for bit – these come from the
   music repository, so they are downloaded once for both. */
const MUSIC_REPO = 'https://huggingface.co/lsb/stable-audio-3-small-music-onnx/resolve/d523962dc41a9c632a4928ff9e02538bb11f1806/';
const SFX_REPO = 'https://huggingface.co/phanlipo/stable-audio-3-small-sfx-onnx/resolve/85b401e37e787255413313d866076314b2c5dac9/';
const SHARED = {
  'tokenizer/tokenizer.json': 34362428,
  'tokenizer/tokenizer_config.json': 469,
  'onnx/text_encoder_q4_chunk_0.data': 98304000,
  'onnx/text_encoder_q4_chunk_1.data': 99418112,
  'onnx/text_encoder_q4_chunk_2.data': 14811136,
  'onnx/decoder_q4.onnx': 1653261,
  'onnx/decoder_q4_chunk_0.data': 44894208,
};
const DIT_CHUNKS = { 'onnx/dit_q4_chunk_0.data': 96468992, 'onnx/dit_q4_chunk_1.data': 99614720, 'onnx/dit_q4_chunk_2.data': 99614720, 'onnx/dit_q4_chunk_3.data': 84451328 };
const OWN = {
  music: { repo: MUSIC_REPO, files: { 'onnx/number_conditioner.onnx': 798844, 'onnx/text_encoder_q4.onnx': 2232988, 'onnx/dit_q4.onnx': 5929366, ...DIT_CHUNKS } },
  sfx: { repo: SFX_REPO, files: { 'onnx/number_conditioner.onnx': 798844, 'onnx/text_encoder_q4.onnx': 3019351, 'onnx/dit_q4.onnx': 5929366, ...DIT_CHUNKS } },
};
function files(kind) {
  const own = OWN[kind];
  if (!own) throw new Error('unknown kind ' + kind);
  return [
    ...Object.entries(SHARED).map(([path, size]) => ({ path, url: MUSIC_REPO + path, size })),
    ...Object.entries(own.files).map(([path, size]) => ({ path, url: own.repo + path, size })),
  ];
}

root.MusicGen = { SAMPLE_RATE, TOKENS, DIM, KINDS: ['music', 'sfx'], latents, schedule, noise, step, embed, patchTextEncoder, wav, prompt, files };
})(self);
