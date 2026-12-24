// Fakes for Gesichtertausch (face-swap.spec.mjs, webmcp.spec.mjs): face worker without MediaPipe.
// The camera comes from camera-fakes.mjs (320×240: red top left, green top right, blue bottom left, white bottom right).
//
// Fake faces: the real mesh (face-swap/mesh.js) laid out flat (Tutte embedding: outline fixed on an ellipse, every
// other point in the middle of its neighbours), so every triangle has an area and none overlap.
// Live picture: face A centred at (80, 120) in the left half, face B at (240, 120) in the right half, each 120 × 200 px
// (option count = how many, 0–2). Still pictures ("image"): one face filling the middle 60 % of the picture.
// Modes: 'ok', 'fail' (download fails).
export const URL_ = '/face-swap/';
export const LS = 'face-swap.settings.v1';
const FAKE_WORKER = `
const MODE = %MODE%;
const count = %COUNT%;
// The mesh is read on the first message (the handler has to be set right away so no message gets lost)
let P = null, N = 468;
async function layout() {
  await import('/face-swap/mesh.js');
  const { TRI, OVAL } = self.FaceMesh;
  const nb = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < TRI.length; i += 3) { const [a, b, c] = [TRI[i], TRI[i + 1], TRI[i + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  P = new Float64Array(N * 2).fill(0.5); const fixed = new Set(OVAL);
  OVAL.forEach((i, k) => { const a = -Math.PI / 2 + 2 * Math.PI * k / OVAL.length; P[2 * i] = 0.5 + 0.5 * Math.cos(a); P[2 * i + 1] = 0.5 + 0.5 * Math.sin(a); });
  for (let it = 0; it < 600; it++) for (let i = 0; i < N; i++) {
    if (fixed.has(i) || !nb[i].size) continue;
    let x = 0, y = 0; for (const j of nb[i]) { x += P[2 * j]; y += P[2 * j + 1]; }
    P[2 * i] = x / nb[i].size; P[2 * i + 1] = y / nb[i].size;
  }
}
const ready = layout();
// One face: the flat mesh scaled into the box (x, y, w, h) of a W×H picture, 0…1
function face(x, y, w, h, W, H) {
  const f = new Float32Array(478 * 2);
  for (let i = 0; i < 478; i++) { const j = i < N ? i : 1; f[2 * i] = (x + P[2 * j] * w) / W; f[2 * i + 1] = (y + P[2 * j + 1] * h) / H; }
  return f;
}
self.onmessage = async ({ data }) => {
  await ready;
  if (data.type === 'load') {
    if (MODE === 'fail') return setTimeout(() => self.postMessage({ type: 'error', code: 'download', message: 'offline' }), 50);
    self.postMessage({ type: 'progress', loaded: 50, total: 100 });
    setTimeout(() => self.postMessage({ type: 'loaded' }), 50);
  } else if (data.type === 'frame') {
    data.bitmap.close();
    const faces = [face(180, 20, 120, 200, 320, 240), face(20, 20, 120, 200, 320, 240)].slice(0, count);
    setTimeout(() => self.postMessage({ type: 'result', faces, ms: 5 }, faces.map(f => f.buffer)), 20);
  } else if (data.type === 'image') {
    const W = data.bitmap.width, H = data.bitmap.height;
    data.bitmap.close();
    const faces = [face(W * 0.2, H * 0.2, W * 0.6, H * 0.6, W, H)];
    setTimeout(() => self.postMessage({ type: 'image', id: data.id, faces }, faces.map(f => f.buffer)), 20);
  }
};`;
export async function fakeFaceWorker(page, { mode = 'ok', count = 2 } = {}) {
  const hits = { n: 0 };
  await page.context().route(/face-swap\/face-worker\.mjs/, r => {
    hits.n++;
    return r.fulfill({ contentType: 'text/javascript', body: FAKE_WORKER.replace('%MODE%', JSON.stringify(mode)).replace('%COUNT%', String(count)) });
  });
  return hits;
}

// A PNG of one colour (w×h), as a file for an <input type="file">
export function pngFile(page, rgb, w = 200, h = 240) {
  return page.evaluate(async ([rgb, w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = `rgb(${rgb.join(',')})`; x.fillRect(0, 0, w, h);
    const b = await Tools.canvasBlob(c, 'image/png');
    return [...new Uint8Array(await b.arrayBuffer())];
  }, [rgb, w, h]).then(bytes => ({ name: 'face.png', mimeType: 'image/png', buffer: Buffer.from(bytes) }));
}
