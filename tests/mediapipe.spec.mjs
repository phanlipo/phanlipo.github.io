// Shared MediaPipe part (assets/shared/mediapipe.js, mediapipe-worker.mjs): a model that one app downloaded is used
// by the others – no second download, no download without asking – and deleting it removes every copy.
import { readFileSync } from 'node:fs';
import { test, expect, onDialog } from './helpers.mjs';

const MODEL = readFileSync(new URL('fixtures/selfie_segmenter.tflite', import.meta.url));   // stand-in: loads, but is no face model
const FACE = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const keep = (page, cache, url, body) => page.evaluate(async ([c, u, b]) => (await caches.open(c)).put(u, new Response(new Uint8Array(b))), [cache, url, body]);
const cachesWith = (page, url) => page.evaluate(async u => {
  const out = [];
  for (const k of await caches.keys()) if (await (await caches.open(k)).match(u)) out.push(k);
  return out.sort();
}, url);
const loadWorker = page => page.evaluate(() => new Promise(res => {
  const w = new Worker('face-worker.mjs', { type: 'module' });
  w.onmessage = ({ data }) => { if (data.type === 'loaded' || data.type === 'error') { w.terminate(); res(data); } };
  w.postMessage({ type: 'load' });
}));

test.describe('model shared between apps', () => {
  test.use({ allowedProblems: /storage\.googleapis\.com|Failed to load resource|INVALID_ARGUMENT|StartGraph failed|face_landmarker/ });

  test('found in the cache of another app (also from before the common cache): no request', async ({ page, context }) => {
    const external = [];
    await context.route(/^https:\/\//, r => { external.push(r.request().url()); return r.abort(); });
    await page.goto('/face-swap/');
    await keep(page, 'camera-effects-models', FACE, [...MODEL]);
    expect(await page.evaluate(() => MediaPipe.missing(['face'], { engine: false }))).toBe(0);
    // The stand-in is no face model, so the engine refuses it – but it was taken from the device
    expect((await loadWorker(page)).code).toBe('engine');
    expect(external).toEqual([]);
    expect(await cachesWith(page, FACE)).toEqual(['camera-effects-models']);
  });

  test('downloaded once into the common cache, used by the next app', async ({ page, context }) => {
    const external = [];
    await context.route(/^https:\/\//, r => {
      external.push(r.request().url());
      return r.fulfill({ body: MODEL, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.goto('/face-swap/');
    expect((await loadWorker(page)).code).toBe('engine');
    expect(await cachesWith(page, FACE)).toEqual(['mediapipe-models']);
    await page.goto('/face-timelapse/');
    expect((await loadWorker(page)).code).toBe('engine');
    expect(external).toEqual([FACE]);
  });
});

test('deleting removes every copy, other models stay', async ({ page }) => {
  await page.goto('/face-swap/');
  const other = 'https://huggingface.co/x/model.onnx';
  await keep(page, 'mediapipe-models', FACE, [1]);
  await keep(page, 'face-aging-models', FACE, [1]);
  await keep(page, 'face-aging-models', other, [1]);
  await page.evaluate(() => MediaPipe.remove(['face']));
  expect(await cachesWith(page, FACE)).toEqual([]);
  expect(await cachesWith(page, other)).toEqual(['face-aging-models']);
  expect(await page.evaluate(() => caches.has('mediapipe-models'))).toBe(false);
  expect(await page.evaluate(() => MediaPipe.missing(['face']))).toBeCloseTo(18.3, 5);
});

test('after a confirmed download the browser is asked to keep the storage', async ({ page }) => {
  await page.addInitScript(() => { window.persistCalls = 0; navigator.storage.persist = async () => { window.persistCalls++; return true; }; });
  await page.goto('/template/');
  const answers = [false, true, true, true];
  await onDialog(page, d => (answers.shift() ? d.accept() : d.dismiss()));
  const ask = o => page.evaluate(async x => { await Tools.confirm('?', x); return window.persistCalls; }, o);
  expect(await ask({ action: 'download' })).toBe(0);                // declined
  expect(await ask({ action: 'delete' })).toBe(0);
  expect(await ask({ action: 'download', keep: false })).toBe(0);   // an ordinary file
  expect(await ask({ action: 'download' })).toBe(1);
});
