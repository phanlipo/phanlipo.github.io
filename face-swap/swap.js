// Logic of Gesichtertausch without DOM (pages and workers: self.FaceSwap). Needs mesh.js (self.FaceMesh).
// A face = Float32Array x0,y0,x1,y1 … of the 478 MediaPipe landmarks, 0…1 of the picture (not mirrored).
// Drawing: every triangle of the mesh is taken from the source face (texture coordinates = its landmarks)
// and drawn where the same triangle lies in the target face. Edge points get a lower opacity (soft edge),
// and the colours are scaled so the mean colour of the skin matches the target (light, skin tone).
(function () {
'use strict';
const N = 468;   // mesh points (478 with the irises, which the mesh does not use)
// Skin points for the colour (cheeks, forehead, nose, chin) – away from eyes, brows, lips and hair
const SKIN = [50, 280, 101, 330, 205, 425, 151, 9, 108, 337, 4, 195, 199, 18, 117, 346];

// Opacity per mesh point: 0 on the outline, rising over `soft` rings of neighbours to 1 (0 = hard edge)
function alphas(soft) {
  const { TRI, OVAL } = self.FaceMesh;
  const nb = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < TRI.length; i += 3) {
    const [a, b, c] = [TRI[i], TRI[i + 1], TRI[i + 2]];
    nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b);
  }
  const ring = new Int16Array(N).fill(-1);
  let front = [...OVAL];
  for (const i of front) ring[i] = 0;
  for (let r = 1; front.length; r++) {
    const next = [];
    for (const i of front) for (const j of nb[i]) if (ring[j] < 0) { ring[j] = r; next.push(j); }
    front = next;
  }
  const a = new Float32Array(N);
  for (let i = 0; i < N; i++) a[i] = soft <= 0 ? 1 : Math.min(1, Math.max(0, ring[i]) / (soft + 1)) ** 0.8;
  return a;
}

// Vertex data for one face pair: x, y (target, 0…1), u, v (source, 0…1), opacity – 5 floats per point
function vertices(target, source, alpha, out) {
  const v = out || new Float32Array(N * 5);
  for (let i = 0; i < N; i++) {
    v[5 * i] = target[2 * i]; v[5 * i + 1] = target[2 * i + 1];
    v[5 * i + 2] = source[2 * i]; v[5 * i + 3] = source[2 * i + 1];
    v[5 * i + 4] = alpha[i];
  }
  return v;
}

// Box around a face in 0…1: x, y, w, h and centre
function box(f) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < N; i++) {
    const x = f[2 * i], y = f[2 * i + 1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// Faces from left to right in the camera picture, so the same people keep swapping with each other
const sortFaces = faces => faces.map(f => [box(f).cx, f]).sort((a, b) => a[0] - b[0]).map(p => p[1]);

// Calms the jitter: each face is moved part of the way to its new position; big jumps are taken at once
function smooth(prev, next, k = 0.6) {
  if (!prev || prev.length !== next.length) return next;
  return next.map((f, i) => {
    const p = prev[i];
    if (!p || p.length !== f.length || Math.hypot(p[2] - f[2], p[3] - f[3]) > 0.12) return f;
    const o = new Float32Array(f.length);
    for (let j = 0; j < f.length; j++) o[j] = p[j] + (f[j] - p[j]) * k;
    return o;
  });
}

// Which face goes onto which: swap mode → every face gets the next one (two faces: they trade places);
// photo mode → every face gets the saved face. Returns [target index, source index or -1 = saved face].
function pairs(n, mode) {
  if (mode !== 'swap') return Array.from({ length: n }, (_, i) => [i, -1]);
  return n < 2 ? [] : Array.from({ length: n }, (_, i) => [i, (i + 1) % n]);
}

// Crop for saving a face: its box plus margin, in pixels of a W×H picture, and the landmarks relative to the crop
function crop(f, W, H, margin = 0.25) {
  const b = box(f);
  const m = Math.max(b.w * W, b.h * H) * margin;
  const x = Math.max(0, Math.floor(b.x * W - m)), y = Math.max(0, Math.floor(b.y * H - m));
  const w = Math.min(W, Math.ceil((b.x + b.w) * W + m)) - x, h = Math.min(H, Math.ceil((b.y + b.h) * H + m)) - y;
  const lm = new Float32Array(f.length);
  for (let i = 0; i < f.length / 2; i++) { lm[2 * i] = (f[2 * i] * W - x) / w; lm[2 * i + 1] = (f[2 * i + 1] * H - y) / h; }
  return { x, y, w, h, lm };
}

// Mean colour of the skin of a face in RGBA pixels (w×h), averaged over a small patch at every skin point
function meanColor(px, w, h, f) {
  let r = 0, g = 0, b = 0, n = 0;
  for (const i of SKIN) {
    const cx = Math.round(f[2 * i] * w), cy = Math.round(f[2 * i + 1] * h);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const o = 4 * (y * w + x);
      r += px[o]; g += px[o + 1]; b += px[o + 2]; n++;
    }
  }
  return n ? [r / n, g / n, b / n] : null;
}

// Factor per colour channel that turns the source skin into the target skin (limited, so a dark or
// one-coloured spot does not make the face glow)
function gain(src, dst) {
  if (!src || !dst) return [1, 1, 1];
  return [0, 1, 2].map(i => Math.min(1.8, Math.max(0.55, (dst[i] + 8) / (src[i] + 8))));
}

// Landmarks to store (4 decimals are well below one pixel) and back
const pack = f => Array.from(f, x => Math.round(x * 10000) / 10000);
function unpack(a) {
  if (!Array.isArray(a) || a.length < N * 2 || a.some(x => typeof x !== 'number' || !isFinite(x))) return null;
  return Float32Array.from(a);
}

self.FaceSwap = { N, SKIN, alphas, vertices, box, sortFaces, smooth, pairs, crop, meanColor, gain, pack, unpack };
})();
