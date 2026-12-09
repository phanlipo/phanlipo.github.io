// Removing people and things from a photo ("inpainting"): everything except the AI model itself.
// No DOM – used by inpaint-worker.js (importScripts) and by the page (model list, fallback without worker).
//
// Pixels are RGBA (Uint8ClampedArray, like ImageData), masks one byte per pixel (0 = keep, > 0 = remove).
// Steps for one removal (Inpaint.prepare → model or Inpaint.fill → Inpaint.compose):
//   1. bounding box of the marked pixels, widened so the model sees enough surroundings (cropRect)
//   2. this part of the photo is scaled to the size the method works at (model input / fast fill)
//   3. the method fills the marked pixels
//   4. the result is scaled back and blended in only where marked (slightly widened, soft edge) –
//      everything else stays exactly as it was, at full resolution.
//
// Methods:
//   fast  – no download: the gap is filled from its edges (push-pull: averages over ever coarser grids, then
//           smoothed). Good for small things (a sign, a stain, a cable), blurry for large areas.
//   small – MI-GAN (Picsart, MIT), 28 MB, takes any size, mask 255 = keep.
//   large – LaMa (Samsung, Apache-2.0; quantised ONNX from the OpenCV model zoo), 93 MB, fixed 512 × 512,
//           mask 1 = remove, output 0…255. Best on large areas and patterns.
// Models are pinned to a revision on Hugging Face and kept in the Cache Storage "photo-editor-models".
'use strict';
(function (root) {
  const MODELS = {
    small: {
      url: 'https://huggingface.co/andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx',
      mb: 28.1, size: 1024, name: 'MI-GAN',
    },
    large: {
      url: 'https://huggingface.co/opencv/inpainting_lama/resolve/aee6d22f0a13e5e35af1c9a1c3afd62841fc6f3f/inpainting_lama_2025jan.onnx',
      mb: 92.6, size: 512, name: 'LaMa',
    },
  };
  const CACHE = 'photo-editor-models';
  const METHODS = ['fast', 'small', 'large'];
  const FAST_SIZE = 640;     // the fast fill works at most at this size (blurry anyway)

  /* ---------- Mask helpers ---------- */
  // Smallest box around all marked pixels, or null
  function bbox(mask, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) if (mask[row + x]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  // Part of the photo the method looks at: a square around the box, twice its size (at least 256 px, so a
  // small mark still gets surroundings), moved inside the photo; smaller photos give a narrower part.
  function cropRect(box, w, h) {
    const side = Math.max(256, 2 * Math.max(box.w, box.h));
    const cw = Math.min(w, side), ch = Math.min(h, side);
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const x = Math.round(Math.min(w - cw, Math.max(0, cx - cw / 2)));
    const y = Math.round(Math.min(h - ch, Math.max(0, cy - ch / 2)));
    return { x, y, w: cw, h: ch };
  }
  // Square max filter: every pixel within r of a marked one becomes marked (two passes, rows then columns)
  function dilate(mask, w, h, r) {
    if (r < 1) return Uint8Array.from(mask, v => v ? 255 : 0);
    const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let last = -1e9;                              // last marked x to the left
      for (let x = 0; x < w; x++) { if (mask[row + x]) last = x; if (x - last <= r) tmp[row + x] = 255; }
      last = 1e9;
      for (let x = w - 1; x >= 0; x--) { if (mask[row + x]) last = x; if (last - x <= r) tmp[row + x] = 255; }
    }
    for (let x = 0; x < w; x++) {
      let last = -1e9;
      for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 255; }
      last = 1e9;
      for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 255; }
    }
    return out;
  }
  // Box blur (radius r) of a 0/255 mask → weights 0…1. Applied to a mask widened by r, the weight is 1 on
  // every marked pixel and fades to 0 over r pixels outside.
  function soften(mask, w, h, r) {
    const out = new Float32Array(w * h);
    if (r < 1) { for (let i = 0; i < out.length; i++) out[i] = mask[i] ? 1 : 0; return out; }
    const tmp = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let s = 0;
      for (let x = -r - 1; x < w; x++) {
        const add = x + r, sub = x - r - 1;
        if (add >= 0 && add < w) s += mask[row + add] ? 1 : 0;
        if (sub >= 0 && sub < w) s -= mask[row + sub] ? 1 : 0;
        if (x >= 0) tmp[row + x] = s / n;
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r - 1; y < h; y++) {
        const add = y + r, sub = y - r - 1;
        if (add >= 0 && add < h) s += tmp[add * w + x];
        if (sub >= 0 && sub < h) s -= tmp[sub * w + x];
        if (y >= 0) out[y * w + x] = Math.min(1, s / n);
      }
    }
    return out;
  }

  /* ---------- Pixels ---------- */
  function cut(px, w, rect) {
    const out = new Uint8ClampedArray(rect.w * rect.h * 4);
    for (let y = 0; y < rect.h; y++) {
      const s = ((rect.y + y) * w + rect.x) * 4;
      out.set(px.subarray(s, s + rect.w * 4), y * rect.w * 4);
    }
    return out;
  }
  function cutMask(mask, w, rect) {
    const out = new Uint8Array(rect.w * rect.h);
    for (let y = 0; y < rect.h; y++) {
      const s = (rect.y + y) * w + rect.x;
      out.set(mask.subarray(s, s + rect.w), y * rect.w);
    }
    return out;
  }
  // Halves an RGBA image (2 × 2 average) – used before bilinear scaling to avoid jagged downscaling
  function half(px, w, h) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), out = new Uint8ClampedArray(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1);
      for (let c = 0; c < 4; c++)
        out[(y * nw + x) * 4 + c] = (px[(y0 * w + x0) * 4 + c] + px[(y0 * w + x1) * 4 + c] + px[(y1 * w + x0) * 4 + c] + px[(y1 * w + x1) * 4 + c] + 2) >> 2;
    }
    return { px: out, w: nw, h: nh };
  }
  // Bilinear scaling of RGBA pixels (pixel centres aligned)
  function resize(px, w, h, nw, nh) {
    if (nw === w && nh === h) return new Uint8ClampedArray(px);
    while (w >= 2 * nw && h >= 2 * nh) ({ px, w, h } = half(px, w, h));
    const out = new Uint8ClampedArray(nw * nh * 4), sx = w / nw, sy = h / nh;
    for (let y = 0; y < nh; y++) {
      const fy = Math.min(h - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < nw; x++) {
        const fx = Math.min(w - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
        const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4, o = (y * nw + x) * 4;
        for (let k = 0; k < 4; k++)
          out[o + k] = (px[a + k] * (1 - tx) + px[b + k] * tx) * (1 - ty) + (px[c + k] * (1 - tx) + px[d + k] * tx) * ty;
      }
    }
    return out;
  }
  // Nearest-neighbour scaling of a mask, keeping every mark (a pixel is marked if any source pixel under it is)
  function resizeMask(mask, w, h, nw, nh) {
    const out = new Uint8Array(nw * nh);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
      const ax = Math.floor(x * nw / w), bx = Math.max(ax, Math.ceil((x + 1) * nw / w) - 1);
      const ay = Math.floor(y * nh / h), by = Math.max(ay, Math.ceil((y + 1) * nh / h) - 1);
      for (let yy = ay; yy <= by && yy < nh; yy++) for (let xx = ax; xx <= bx && xx < nw; xx++) out[yy * nw + xx] = 255;
    }
    return out;
  }

  /* ---------- Fast fill without a model (push-pull) ----------
     Pull: average the known pixels over ever coarser grids until every cell has some. Push: from coarse to fine,
     every unknown pixel takes the (bilinear) value of the coarser grid. Then a few smoothing passes over the gap
     so it meets its edges without steps. Changes only marked pixels. */
  function fill(px, mask, w, h) {
    const levels = [];
    let cw = w, ch = h, col = new Float32Array(w * h * 3), wt = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) if (!mask[i]) {
      wt[i] = 1; col[i * 3] = px[i * 4]; col[i * 3 + 1] = px[i * 4 + 1]; col[i * 3 + 2] = px[i * 4 + 2];
    }
    levels.push({ w: cw, h: ch, col, wt });
    while (cw > 1 || ch > 1) {
      const nw = Math.max(1, Math.ceil(cw / 2)), nh = Math.max(1, Math.ceil(ch / 2));
      const ncol = new Float32Array(nw * nh * 3), nwt = new Float32Array(nw * nh);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = y * cw + x, j = (y >> 1) * nw + (x >> 1), v = wt[i];
        if (!v) continue;
        nwt[j] += v; ncol[j * 3] += col[i * 3] * v; ncol[j * 3 + 1] += col[i * 3 + 1] * v; ncol[j * 3 + 2] += col[i * 3 + 2] * v;
      }
      for (let j = 0; j < nw * nh; j++) if (nwt[j]) { ncol[j * 3] /= nwt[j]; ncol[j * 3 + 1] /= nwt[j]; ncol[j * 3 + 2] /= nwt[j]; nwt[j] = Math.min(1, nwt[j]); }
      cw = nw; ch = nh; col = ncol; wt = nwt;
      levels.push({ w: cw, h: ch, col, wt });
      if (wt.every(v => v > 0)) break;
    }
    // Push: fill the unknown cells of each level from the next coarser one
    for (let l = levels.length - 2; l >= 0; l--) {
      const f = levels[l], c = levels[l + 1];
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const i = y * f.w + x;
        if (f.wt[i] >= 1) continue;
        const fx = Math.min(c.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(c.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(c.w - 1, x0 + 1), y1 = Math.min(c.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
        const a = f.wt[i];
        for (let k = 0; k < 3; k++) {
          const v = (c.col[(y0 * c.w + x0) * 3 + k] * (1 - tx) + c.col[(y0 * c.w + x1) * 3 + k] * tx) * (1 - ty)
                  + (c.col[(y1 * c.w + x0) * 3 + k] * (1 - tx) + c.col[(y1 * c.w + x1) * 3 + k] * tx) * ty;
          f.col[i * 3 + k] = a * f.col[i * 3 + k] + (1 - a) * v;
        }
        f.wt[i] = 1;
      }
    }
    // Smoothing (Gauss-Seidel on the gap only): removes the blocky look of the coarse grids
    const top = levels[0].col, holes = [];
    for (let i = 0; i < w * h; i++) if (mask[i]) holes.push(i);
    for (let it = 0; it < 40; it++) for (const i of holes) {
      const x = i % w, y = (i - x) / w;
      const l = x > 0 ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y > 0 ? i - w : i, d = y < h - 1 ? i + w : i;
      for (let k = 0; k < 3; k++) top[i * 3 + k] = (top[l * 3 + k] + top[r * 3 + k] + top[u * 3 + k] + top[d * 3 + k]) / 4;
    }
    const out = new Uint8ClampedArray(px);
    for (const i of holes) { out[i * 4] = top[i * 3]; out[i * 4 + 1] = top[i * 3 + 1]; out[i * 4 + 2] = top[i * 3 + 2]; out[i * 4 + 3] = 255; }
    return out;
  }

  /* ---------- One removal ---------- */
  // Everything the method needs: the part of the photo (rect), scaled to the method's size, and its mask.
  // grow: how far the mark is widened (px of the full photo) – models leave a faint outline otherwise.
  function prepare(px, mask, w, h, method) {
    const box = bbox(mask, w, h);
    if (!box) return null;
    const rect = cropRect(box, w, h);
    const grow = Math.max(2, Math.round(Math.max(rect.w, rect.h) / 128));
    const part = cut(px, w, rect), partMask = dilate(cutMask(mask, w, rect), rect.w, rect.h, grow);
    let iw, ih;
    if (method === 'large') { iw = ih = MODELS.large.size; }
    else {
      const max = method === 'small' ? MODELS.small.size : FAST_SIZE, k = Math.min(1, max / Math.max(rect.w, rect.h));
      iw = Math.max(1, Math.round(rect.w * k)); ih = Math.max(1, Math.round(rect.h * k));
    }
    return {
      box, rect, grow, iw, ih,
      input: resize(part, rect.w, rect.h, iw, ih),
      inputMask: resizeMask(partMask, rect.w, rect.h, iw, ih),
      mask: partMask,
    };
  }
  // Puts the method's output (iw × ih RGBA) back into the photo: only the marked part, with a soft edge
  function compose(px, w, prep, output) {
    const { rect, iw, ih, mask } = prep;
    const back = resize(output, iw, ih, rect.w, rect.h);
    const feather = Math.max(1, Math.round(prep.grow / 2));
    const weight = soften(dilate(mask, rect.w, rect.h, feather), rect.w, rect.h, feather);
    const out = new Uint8ClampedArray(px);
    for (let y = 0; y < rect.h; y++) for (let x = 0; x < rect.w; x++) {
      const a = weight[y * rect.w + x];
      if (!a) continue;
      const o = ((rect.y + y) * w + rect.x + x) * 4, s = (y * rect.w + x) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = px[o + k] * (1 - a) + back[s + k] * a;
      out[o + 3] = 255;
    }
    return out;
  }
  // The whole removal without a model
  function fast(px, mask, w, h) {
    const p = prepare(px, mask, w, h, 'fast');
    if (!p) return new Uint8ClampedArray(px);
    return compose(px, w, p, fill(p.input, p.inputMask, p.iw, p.ih));
  }

  /* ---------- Model tensors ---------- */
  // MI-GAN: uint8 image [1,3,h,w], uint8 mask [1,1,h,w] with 255 = keep → uint8 [1,3,h,w]
  function miganInput(prep) {
    const n = prep.iw * prep.ih, img = new Uint8Array(3 * n), m = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      img[i] = prep.input[i * 4]; img[n + i] = prep.input[i * 4 + 1]; img[2 * n + i] = prep.input[i * 4 + 2];
      m[i] = prep.inputMask[i] ? 0 : 255;
    }
    return { img, mask: m };
  }
  // LaMa: float image 0…1 [1,3,512,512], float mask [1,1,512,512] with 1 = remove → float 0…255
  function lamaInput(prep) {
    const n = prep.iw * prep.ih, img = new Float32Array(3 * n), m = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      img[i] = prep.input[i * 4] / 255; img[n + i] = prep.input[i * 4 + 1] / 255; img[2 * n + i] = prep.input[i * 4 + 2] / 255;
      m[i] = prep.inputMask[i] ? 1 : 0;
    }
    return { img, mask: m };
  }
  // Planar [3,h,w] output (uint8 or float 0…255) → RGBA
  function fromPlanar(data, w, h) {
    const n = w * h, out = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { out[i * 4] = data[i]; out[i * 4 + 1] = data[n + i]; out[i * 4 + 2] = data[2 * n + i]; out[i * 4 + 3] = 255; }
    return out;
  }

  root.Inpaint = { MODELS, CACHE, METHODS, bbox, cropRect, dilate, soften, resize, resizeMask, fill, prepare, compose, fast, miganInput, lamaInput, fromPlanar };
})(typeof self !== 'undefined' ? self : globalThis);
