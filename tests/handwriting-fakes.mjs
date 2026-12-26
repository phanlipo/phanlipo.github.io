// Fakes for Handschrift zu Text (handwriting.spec.mjs, webmcp.spec.mjs): two tiny models instead of the ones from
// Hugging Face, run by the real worker and the real engine.
//   line finder: dark pixels, widened by 32 px to both sides → a line
//   recognition: every group of dark columns is one "!" with a confidence of 0.65 (below Reader.UNSURE = unsure)
import { readFileSync } from 'node:fs';

export const URL_ = '/handwriting/';
export const LS = 'handwriting.state.v1';
export const PROBLEMS = /huggingface\.co|Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch/;
const tiny = n => readFileSync(new URL(`fixtures/tiny-handwriting-${n}.onnx`, import.meta.url));

/** Hugging Face stand-in; returns the number of requests */
export async function fakeModels(context, { fail = false } = {}) {
  const asked = { n: 0 };
  await context.route(/huggingface\.co\/PaddlePaddle\//, r => {
    asked.n++;
    if (fail) return r.abort();
    const body = tiny(/_det_onnx/.test(r.request().url()) ? 'det' : 'rec');
    return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body });
  });
  return asked;
}

/** PNG (320 × 200, white) with upright bars; bars = list of rows, each the number of bars in it */
export const picture = (page, bars, { w = 320, h = 200 } = {}) => page.evaluate(([rows, w, h]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) g.fillRect(60 + i * 40, 40 + r * 80, 8, 30); });
  return c.toDataURL('image/png').split(',')[1];
}, [bars, w, h]).then(b => Buffer.from(b, 'base64'));
export const file = (buffer, name = 'a.png', mimeType = 'image/png') => ({ name, mimeType, buffer });

/** Upright strokes on the writing area */
export async function write(page, n) {
  const r = await page.locator('#ink').boundingBox();
  for (let i = 0; i < n; i++) {
    await page.mouse.move(r.x + 60 + i * 40, r.y + 60);
    await page.mouse.down();
    await page.mouse.move(r.x + 60 + i * 40, r.y + 110, { steps: 4 });
    await page.mouse.up();
  }
}
