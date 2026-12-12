// Alter & Geschlecht: logic without DOM, shared by the page (index.html) and age-worker.js.
//   - model addresses and sizes (fixed revisions)
//   - face box (from the face detector) → square crop like the training photos
//   - crop pixels (RGBA 224 × 224) → input tensor (planar, ImageNet mean/std)
//   - model output → age in years and probability "female"
//   - tracking: the same face across frames keeps its number; estimates are smoothed
(function (root) {
  'use strict';
  const SIZE = 224;
  // ViT age/gender model (abhilash88/age-gender-prediction, Apache-2.0) as ONNX from onnx-community, fixed revision.
  // Input pixel_values f32 [n,3,224,224]; output logits f32 [n,2] = [age in years, P(female)] (sigmoid in the model).
  const MODEL = {
    url: 'https://huggingface.co/onnx-community/age-gender-prediction-ONNX/resolve/6c138f6454d37dd55e5d4648e23e1ec23844e705/onnx/model.onnx',
    bytes: 344969849,
  };
  // MediaPipe face detector (BlazeFace short range, Apache-2.0)
  const FACE_MODEL = {
    url: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    bytes: 229746,
  };
  const CACHE = 'age-gender-models';
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  // The detector's box runs from the brows to the chin. The training photos (UTKFace) show the whole head:
  // the crop is a square 1.6 × the box, its centre a little above the box centre (tried on sample photos:
  // tighter crops make people a few years younger).
  const GROW = 1.6, LIFT = 0.05;
  const MAX_FACES = 4;

  /** Square crop for a face box { x, y, w, h } (pixels) → { x, y, side } (pixels, may reach past the picture) */
  function crop(box) {
    const side = Math.max(box.w, box.h) * GROW;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2 - LIFT * box.h;
    return { x: cx - side / 2, y: cy - side / 2, side };
  }

  /** RGBA pixels of n crops (SIZE × SIZE each, one after another) → Float32Array [n,3,SIZE,SIZE] */
  function toTensor(rgba, n) {
    const px = SIZE * SIZE, out = new Float32Array(n * 3 * px);
    for (let f = 0; f < n; f++) {
      const src = f * px * 4, dst = f * 3 * px;
      for (let i = 0; i < px; i++) {
        for (let c = 0; c < 3; c++) out[dst + c * px + i] = (rgba[src + 4 * i + c] / 255 - MEAN[c]) / STD[c];
      }
    }
    return out;
  }

  /** Model output [age, pFemale] → { age (years, 0…100, unrounded), female (0…1) } */
  function read(age, pFemale) {
    const a = Number.isFinite(age) ? Math.min(100, Math.max(0, age)) : 0;
    const p = Number.isFinite(pFemale) ? Math.min(1, Math.max(0, pFemale)) : 0.5;
    return { age: a, female: p };
  }

  /* ---------- Tracking ---------- */
  function iou(a, b) {
    const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y);
    const x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h);
    const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
    const u = a.w * a.h + b.w * b.h - i;
    return u > 0 ? i / u : 0;
  }
  // Weight of a new estimate: the first ones count fully, later ones are mixed in (a face does not age in a second)
  const SMOOTH = 0.3;
  /**
   * Matches the boxes of a new frame (fractions of the picture, { x, y, w, h, score }) with the faces seen before.
   * Returns the new list of tracks { id, box, age, female, n } – unmatched old faces are dropped, new ones get the next id.
   */
  function track(tracks, boxes, nextId) {
    const left = tracks.slice(), out = [];
    let id = nextId;
    const sorted = boxes.slice().sort((a, b) => b.w * b.h - a.w * a.h).slice(0, MAX_FACES);
    for (const box of sorted) {
      let best = -1, bestIou = 0.2;
      left.forEach((t, i) => { const v = iou(t.box, box); if (v > bestIou) { bestIou = v; best = i; } });
      if (best >= 0) { const t = left.splice(best, 1)[0]; out.push({ ...t, box }); }
      else out.push({ id: id++, box, age: null, female: null, n: 0 });
    }
    return { tracks: out, nextId: id };
  }
  /** Mixes a new estimate into a track (returns a new track) */
  function update(t, est) {
    const n = t.n + 1, k = Math.max(SMOOTH, 1 / n);
    return {
      ...t, n,
      age: t.age == null ? est.age : t.age + k * (est.age - t.age),
      female: t.female == null ? est.female : t.female + k * (est.female - t.female),
    };
  }

  root.AgeGender = { SIZE, MODEL, FACE_MODEL, CACHE, MAX_FACES, GROW, LIFT, crop, toTensor, read, iou, track, update };
})(typeof self !== 'undefined' ? self : globalThis);
