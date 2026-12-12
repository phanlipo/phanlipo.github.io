// Stand-ins for the Text-zu-Bild tests: a graphics card (WebGPU adapter) and the model worker.
// The real Janus-Pro download (1.5 GB) is far too big for `npm test`.
//
//   await fakePainter(page, { gpu: 'f16' | 'f32' | 'none' })
//   then in the page: window.__paint.reply = { delay, size, color: [r, g, b], error: { stage, message }, hang, steps, decodeDelay }
//                     window.__paint.posted   all messages the page sent to the worker

export const MODEL = { id: 'onnx-community/Janus-Pro-1B-ONNX', revision: '04efdf2e36cb07a034b0d94f7322356b292f0418' };
export const FILES = {
  f16: ['prepare_inputs_embeds_quantized', 'language_model_q4f16', 'lm_head_q4f16', 'gen_head_fp16', 'gen_img_embeds_fp16', 'image_decode_quantized'],
  f32: ['prepare_inputs_embeds_quantized', 'language_model_q4', 'lm_head_q4', 'gen_head', 'gen_img_embeds', 'image_decode_quantized'],
};
export const fileUrl = f => `https://huggingface.co/${MODEL.id}/resolve/${MODEL.revision}/onnx/${f}.onnx`;

export async function fakePainter(page, { gpu = 'f16', worker = true } = {}) {
  await page.addInitScript(({ gpu, worker }) => {
    const adapter = gpu === 'none' ? null : { features: new Set(gpu === 'f16' ? ['shader-f16'] : []), limits: {} };
    Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => gpu === 'none' ? undefined : { requestAdapter: async () => adapter } });
    const paint = window.__paint = { posted: [], reply: { delay: 10, size: 8, color: [200, 30, 60] } };
    if (!worker) return;
    const RealWorker = window.Worker;
    window.Worker = class {
      constructor(url, opts) {
        if (!String(url).endsWith('worker.js')) return new RealWorker(url, opts);
        this.stop = false;
      }
      postMessage(m) {
        paint.posted.push(JSON.parse(JSON.stringify(m)));
        if (m.type === 'stop') { this.stop = true; return; }
        if (m.type !== 'generate') return;
        this.stop = false;
        const send = data => setTimeout(() => this.onmessage && this.onmessage({ data: { id: m.id, ...data } }), 0);
        const r = paint.reply, d = r.delay ?? 10;
        (async () => {
          const wait = ms => new Promise(res => setTimeout(res, ms));
          send({ type: 'stage', stage: 'download', index: 1, count: 2 }); await wait(d);
          send({ type: 'progress', loaded: 8e8, total: 1.6e9 }); await wait(d);
          if (r.error && r.error.stage === 'load') { send({ type: 'error', ...r.error }); return; }
          send({ type: 'stage', stage: 'prepare' }); await wait(d);
          send({ type: 'status', status: 'generating' }); await wait(d);
          if (r.hang) return;
          for (let i = 1; i <= (r.steps ?? 4); i++) {
            if (this.stop) { send({ type: 'stopped' }); return; }
            send({ type: 'step', count: i * 144, total: 576 }); await wait(d);
          }
          send({ type: 'status', status: 'decoding' }); await wait(r.decodeDelay ?? d);
          if (this.stop) { send({ type: 'stopped' }); return; }
          if (r.error) { send({ type: 'error', ...r.error }); return; }
          const n = r.size || 8, px = new Uint8ClampedArray(n * n * 4);
          for (let i = 0; i < n * n; i++) px.set([...(r.color || [200, 30, 60]), 255], i * 4);
          send({ type: 'done', width: n, height: n, pixels: px.buffer, seconds: 2.5 });
        })();
      }
      terminate() { paint.terminated = (paint.terminated || 0) + 1; }
    };
  }, { gpu, worker });
}

/** Marks the model files of a variant as downloaded (first `only` files) in the transformers.js cache */
export async function markDownloaded(page, variant = 'f16', { only } = {}) {
  const urls = FILES[variant].map(fileUrl).slice(0, only || undefined);
  await page.evaluate(async urls => {
    const c = await caches.open('transformers-cache');
    for (const u of urls) await c.put(u, new Response('x'));
  }, urls);
}
