// Fakes for Gesicht altern lassen (face-aging.spec.mjs, webmcp.spec.mjs): the tiny stand-in models from Hugging Face,
// a face worker that reports the faces a test sets, and test photos with dots at the eyes and mouth corners.
import { readFileSync } from 'node:fs';
import { expect } from './helpers.mjs';

export const URL_ = '/face-aging/';
export const FACE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
export const HF = /huggingface\.co\/phanlipo\/sam-aging-onnx\//;
export const HF_PROBLEMS = /huggingface\.co|Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch/;
const TINY = {
  'psp_int8.onnx': readFileSync(new URL('fixtures/tiny-sam-psp.onnx', import.meta.url)),
  'age_int8.onnx': readFileSync(new URL('fixtures/tiny-sam-age.onnx', import.meta.url)),
  'dec.onnx': readFileSync(new URL('fixtures/tiny-sam-dec.onnx', import.meta.url)),
};
/** Hugging Face stand-in with the tiny models; returns the list of requested file names */
export async function fakeModels(context, { fail = false } = {}) {
  const asked = [];
  await context.route(HF, r => {
    const name = r.request().url().split('/').pop();
    asked.push(name);
    if (fail) return r.abort();
    if (!TINY[name]) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body: TINY[name] });
  });
  return asked;
}

// Fake face worker: answers "load" at once and every "detect" with the faces in FACES – each
// { eyes: [[x, y], [x, y]], mouth: [[x, y], [x, y]] } in fractions of the photo, put on the landmark numbers the
// app reads (outline of each eye, corners of the mouth). Mode 'fail': loading fails like a broken download.
const FAKE_WORKER = `
const FACES = %FACES%, MODE = %MODE%;
const EYE_A = [33, 160, 158, 133, 153, 144], EYE_B = [362, 385, 387, 263, 373, 380];
self.onmessage = ({ data }) => {
  if (data.type === 'load') {
    if (MODE === 'fail') return setTimeout(() => self.postMessage({ type: 'error', code: 'download', message: 'offline' }), 20);
    self.postMessage({ type: 'progress', loaded: 50, total: 100 });
    // Like the real worker: the face model is kept in the cache (the app asks before the download only while it is missing)
    caches.open('face-aging-models').then(c => c.put(%MODEL%, new Response('model')))
      .then(() => self.postMessage({ type: 'loaded' }));
  } else if (data.type === 'detect') {
    data.bitmap.close();
    const faces = FACES.map(f => {
      const a = new Float32Array(478 * 2);
      const put = (i, p) => { a[2 * i] = p[0]; a[2 * i + 1] = p[1]; };
      for (const i of EYE_A) put(i, f.eyes[0]);
      for (const i of EYE_B) put(i, f.eyes[1]);
      put(61, f.mouth[0]); put(291, f.mouth[1]);
      return a;
    });
    setTimeout(() => self.postMessage({ type: 'faces', id: data.id, faces, ms: 2 }, faces.map(f => f.buffer)), 5);
  }
};`;
export async function fakeFaces(context, faces, mode = 'ok') {
  const hits = { n: 0 };
  await context.route(/face-aging\/face-worker\.mjs/, r => {
    hits.n++;
    return r.fulfill({ contentType: 'text/javascript', body: FAKE_WORKER.replace('%FACES%', JSON.stringify(faces)).replace('%MODE%', JSON.stringify(mode)).replace('%MODEL%', JSON.stringify(FACE_MODEL_URL)) });
  });
  return hits;
}

// A straight face in a 500 × 400 photo: eyes 100 px apart at y = 200, mouth corners 80 px apart 110 px lower
export const W = 500, H = 400;
export const FACE = { eyes: [[200 / W, 200 / H], [300 / W, 200 / H]], mouth: [[210 / W, 310 / H], [290 / W, 310 / H]] };
// The crop, computed by hand (FFHQ): eye_to_eye (100, 0), eye_to_mouth (0, 110) → x = (100 + 110, 0) normalised,
// times max(2 · 100, 1.8 · 110) = 200; centre = eye middle (250, 200) + 0.1 · (0, 110) = (250, 211). So the square
// is 400 px from (50, 11) – in the 512 px crop: eyes at (192, 241.9) and (320, 241.9), mouth corners at
// (204.8, 382.7) and (307.2, 382.7).
export const CROP = { eyes: [[192, 241.9], [320, 241.9]], mouth: [[204.8, 382.7], [307.2, 382.7]] };

/** Photo w×h in grey g, with red dots at the eyes and blue dots at the mouth corners of the faces (in fractions) */
export async function photo(page, { w = W, h = H, g = 64, faces = [], r = 6, type = 'image/png' } = {}) {
  const b64 = await page.evaluate(({ w, h, g, faces, r, type }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, 0, w, h);
    const dot = ([px, py], col) => { x.fillStyle = col; x.beginPath(); x.arc(px * w, py * h, r, 0, Math.PI * 2); x.fill(); };
    for (const f of faces) { f.eyes.forEach(p => dot(p, '#ff0000')); f.mouth.forEach(p => dot(p, '#0000ff')); }
    return c.toDataURL(type, 0.95).split(',')[1];
  }, { w, h, g, faces, r, type });
  return { name: 'foto.png', mimeType: type, buffer: Buffer.from(b64, 'base64') };
}
export const pixel = (page, id, x, y) => page.evaluate(({ id, x, y }) => [...document.getElementById(id).getContext('2d').getImageData(Math.floor(x), Math.floor(y), 1, 1).data.slice(0, 3)], { id, x, y });
export const near = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
// Grey value the stand-in models give for a photo of grey g at an age: (g / 127.5 − 1 + years / 100 + 1) · 127.5
export const grey = (g, years) => Math.min(255, Math.max(0, (g / 127.5 + years / 100) * 127.5));
export async function expectGrey(page, value) {
  await expect.poll(async () => {
    const p = await pixel(page, 'after', 256, 256);
    return near(p, [value, value, value], 1.01) ? 'ok' : JSON.stringify(p);
  }, { message: 'grey of the picture' }).toBe('ok');
}
