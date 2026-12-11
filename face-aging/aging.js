// Gesicht altern lassen: everything except the models and the page. No DOM – used by age-worker.js
// (importScripts) and by the page.
//
// Model: SAM, "Only a Matter of Style" (Alaluf et al. 2021), converted to ONNX for the browser (see README.md):
//   psp  image f32 [1,3,256,256] in -1…1           → w [1,18,512]       once per face
//   age  image, age f32 [1] (= years / 100)         → delta [1,18,512]   once per target age
//   dec  w + delta                                  → image [1,3,512,512] in -1…1
// The face has to be cut out like in the training photos (FFHQ): align() computes that square from the
// face landmarks of MediaPipe (478 points).
'use strict';
(function (root) {
  const REV = 'eaeaa262796637390db8f5d0bd45e43777609b64';
  const BASE = 'https://huggingface.co/phanlipo/sam-aging-onnx/resolve/' + REV + '/';
  // Sizes in bytes (checked after the download)
  const MODELS = {
    psp: { url: BASE + 'psp_int8.onnx', bytes: 267972026 },
    age: { url: BASE + 'age_int8.onnx', bytes: 267937405 },
    dec: { url: BASE + 'dec.onnx', bytes: 168739633 },
  };
  const FACE_MODEL = { url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', bytes: 3758596 };
  const CACHE = 'face-aging-models';
  const SIZE = 256;          // model input
  const OUT = 512;           // model output
  const AGE_MIN = 0, AGE_MAX = 100, AGE_STEP = 5;

  // Landmark numbers of the MediaPipe face mesh: outline of each eye (like the 6 points per eye of dlib, which
  // FFHQ used) and the corners of the mouth
  const EYE_A = [33, 160, 158, 133, 153, 144], EYE_B = [362, 385, 387, 263, 373, 380];
  const MOUTH_A = 61, MOUTH_B = 291;

  function mean(f, idx, W, H) {
    let x = 0, y = 0;
    for (const i of idx) { x += f[2 * i] * W; y += f[2 * i + 1] * H; }
    return [x / idx.length, y / idx.length];
  }
  // The square the model expects, in pixels of the photo (FFHQ alignment): centre c, half axes x (to the right
  // of the face) and y (downwards). Corners: c − x − y (top left) … c + x + y (bottom right).
  function align(f, W, H) {
    let ea = mean(f, EYE_A, W, H), eb = mean(f, EYE_B, W, H);
    let ma = [f[2 * MOUTH_A] * W, f[2 * MOUTH_A + 1] * H], mb = [f[2 * MOUTH_B] * W, f[2 * MOUTH_B + 1] * H];
    if (ea[0] > eb[0]) { [ea, eb] = [eb, ea]; [ma, mb] = [mb, ma]; }    // left eye = left in the picture
    const eyeAvg = [(ea[0] + eb[0]) / 2, (ea[1] + eb[1]) / 2];
    const eyeToEye = [eb[0] - ea[0], eb[1] - ea[1]];
    const mouthAvg = [(ma[0] + mb[0]) / 2, (ma[1] + mb[1]) / 2];
    const eyeToMouth = [mouthAvg[0] - eyeAvg[0], mouthAvg[1] - eyeAvg[1]];
    // x = eye_to_eye − flipud(eye_to_mouth) · [−1, 1]
    let x = [eyeToEye[0] + eyeToMouth[1], eyeToEye[1] - eyeToMouth[0]];
    const len = Math.hypot(x[0], x[1]) || 1;
    const s = Math.max(Math.hypot(eyeToEye[0], eyeToEye[1]) * 2, Math.hypot(eyeToMouth[0], eyeToMouth[1]) * 1.8);
    x = [x[0] / len * s, x[1] / len * s];
    const y = [-x[1], x[0]];
    const c = [eyeAvg[0] + eyeToMouth[0] * 0.1, eyeAvg[1] + eyeToMouth[1] * 0.1];
    return { c, x, y, size: 2 * s };
  }
  // Canvas transform that draws the photo so the square fills an n × n canvas: [a, b, c, d, e, f] of
  // setTransform, the inverse of out → photo: p = tl + u · 2x/n + v · 2y/n
  function cropTransform(q, n) {
    const a = 2 * q.x[0] / n, b = 2 * q.x[1] / n, c = 2 * q.y[0] / n, d = 2 * q.y[1] / n;
    const e = q.c[0] - q.x[0] - q.y[0], f = q.c[1] - q.x[1] - q.y[1];
    const det = a * d - b * c;
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
  }
  // Size of a face for choosing the biggest (eye distance and eye-mouth distance, in pixels)
  function faceSize(f, W, H) { return align(f, W, H).size; }

  /* ---------- Tensors ---------- */
  // RGBA n × n → planar f32 [3, n, n] in −1…1
  function toInput(px, n) {
    const m = n * n, out = new Float32Array(3 * m);
    for (let i = 0; i < m; i++) {
      out[i] = px[i * 4] / 127.5 - 1; out[m + i] = px[i * 4 + 1] / 127.5 - 1; out[2 * m + i] = px[i * 4 + 2] / 127.5 - 1;
    }
    return out;
  }
  // Planar f32 [3, n, n] in −1…1 → RGBA
  function fromOutput(data, n) {
    const m = n * n, out = new Uint8ClampedArray(4 * m);
    for (let i = 0; i < m; i++) {
      out[i * 4] = (data[i] + 1) * 127.5; out[i * 4 + 1] = (data[m + i] + 1) * 127.5; out[i * 4 + 2] = (data[2 * m + i] + 1) * 127.5; out[i * 4 + 3] = 255;
    }
    return out;
  }
  const clampAge = a => Math.min(AGE_MAX, Math.max(AGE_MIN, Math.round(a / AGE_STEP) * AGE_STEP));
  const totalBytes = () => Object.values(MODELS).reduce((n, m) => n + m.bytes, 0);

  root.Aging = { MODELS, FACE_MODEL, CACHE, SIZE, OUT, AGE_MIN, AGE_MAX, AGE_STEP, align, cropTransform, faceSize, toInput, fromOutput, clampAge, totalBytes };
})(typeof self !== 'undefined' ? self : globalThis);
