// Fakes for Alter & Geschlecht (age-gender.spec.mjs, webmcp.spec.mjs): the tiny stand-in model from Hugging Face and
// a face worker that reports fixed face boxes. The camera picture comes from camera-fakes.mjs (320 × 240, top left
// red, top right green, bottom left blue, bottom right white).
import { readFileSync } from 'node:fs';
export { fakeCamera } from './camera-fakes.mjs';

export const URL_ = '/age-gender/';
export const LS = 'age-gender.settings.v1';
export const HF = /huggingface\.co\/onnx-community\/age-gender-prediction-ONNX\//;
export const FACE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
export const PROBLEMS = /huggingface\.co|storage\.googleapis\.com|Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch/;
const TINY = readFileSync(new URL('fixtures/tiny-age-gender.onnx', import.meta.url));

/** Hugging Face stand-in with the tiny model; returns the number of requests */
export async function fakeModel(context, { fail = false } = {}) {
  const asked = { n: 0 };
  await context.route(HF, r => {
    asked.n++;
    if (fail) return r.abort();
    return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body: TINY });
  });
  return asked;
}

// Two faces in the fake camera picture (fractions): RED in the red quarter, GREEN in the green one. Each box is 40 px;
// the crop (1.6 × box, centre 2 px higher) is 64 px and stays inside its colour.
export const RED = { x: 60 / 320, y: 40 / 240, w: 40 / 320, h: 40 / 240, score: 0.9 };
export const GREEN = { x: 220 / 320, y: 40 / 240, w: 40 / 320, h: 40 / 240, score: 0.9 };
// What the tiny model says for a crop of one colour (computed by hand from the ImageNet mean/std of the app):
//   red   (255, 0, 0): R = (1 − 0.485) / 0.229 = 2.2489, G = −0.456 / 0.224 = −2.0357
//         → age 2.2489 · 8 + 40 = 57.99, P(female) = sigmoid(−2.0357) = 0.1155 → male 88 %
//   green (0, 255, 0): R = −0.485 / 0.229 = −2.1179, G = (1 − 0.456) / 0.224 = 2.4286
//         → age −2.1179 · 8 + 40 = 23.06, P(female) = sigmoid(2.4286) = 0.919 → female 92 %
export const EXPECT = { red: { age: 58, male: 88 }, green: { age: 23, female: 92 } };

// Fake face worker: answers "load" (keeps the face model in the cache like the real one) and every "detect" with
// the boxes in window-wide FACES of the worker. Mode 'fail': loading fails like a broken download.
const FAKE_WORKER = `
let FACES = %FACES%;
const MODE = %MODE%;
self.onmessage = ({ data }) => {
  if (data.type === 'load') {
    if (MODE === 'fail') return setTimeout(() => self.postMessage({ type: 'error', code: 'download', message: 'offline' }), 20);
    self.postMessage({ type: 'progress', loaded: 50, total: 100 });
    caches.open('age-gender-models').then(c => c.put(%MODEL%, new Response('model')))
      .then(() => self.postMessage({ type: 'loaded' }));
  } else if (data.type === 'detect') {
    data.bitmap.close();
    setTimeout(() => self.postMessage({ type: 'faces', id: data.id, faces: FACES, ms: 2 }), 10);
  } else if (data.type === 'set') FACES = data.faces;
};`;
export async function fakeFaces(context, faces, mode = 'ok') {
  const hits = { n: 0 };
  await context.route(/age-gender\/face-worker\.mjs/, r => {
    hits.n++;
    return r.fulfill({ contentType: 'text/javascript', body: FAKE_WORKER.replace('%FACES%', JSON.stringify(faces)).replace('%MODE%', JSON.stringify(mode)).replace('%MODEL%', JSON.stringify(FACE_MODEL_URL)) });
  });
  return hits;
}

/** Rows of the estimate list as { n, age, sex, pct } (numbers from the text) */
export const rows = page => page.locator('#faces li:not(.empty)').evaluateAll(lis => lis.map(li => {
  const no = Number(li.querySelector('.no').textContent);
  const age = li.querySelector('.age').textContent.match(/\d+/);
  const sx = li.querySelector('.sex')?.textContent || '';
  const pct = sx.match(/(\d+)\s*%/);
  return { n: no, age: age ? Number(age[0]) : null, sex: sx.replace(/\s*\(.*$/, ''), pct: pct ? Number(pct[1]) : null };
}));
