// Person detection, person/background mask and faces for Kamera-Effekte (MediaPipe, CPU) – each part loaded on its own.
//   { type: 'load', task: 'detect' | 'segment' | 'face' }   (task is repeated in the answers)
//   { type: 'frame', bitmap, detect, segment, face }
//     → { type: 'result', persons: [{ x, y, w, h, score }] (0…1), mask, maskW, maskH, faces: [Float32Array x0,y0,x1,y1 … (478 points, 0…1)], ms }
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post, facePoints, timestamp } from '../assets/shared/mediapipe-worker.mjs';

const KINDS = {
  detect: ['ObjectDetector', 'objects', { scoreThreshold: 0.45, maxResults: 10, categoryAllowlist: ['person'] }],
  segment: ['ImageSegmenter', 'person', { outputConfidenceMasks: true, outputCategoryMask: false }],
  face: ['FaceLandmarker', 'face', { numFaces: 3, minFaceDetectionConfidence: 0.5, minTrackingConfidence: 0.5 }],
};
const tasks = {};
function frame({ bitmap, detect, segment, face }) {
  const t0 = performance.now(), ts = timestamp();
  const W = bitmap.width, H = bitmap.height;
  const out = { type: 'result', persons: [], mask: null, maskW: 0, maskH: 0, faces: [] };
  const transfer = [];
  if (detect && tasks.detect) {
    const r = tasks.detect.detectForVideo(bitmap, ts);
    out.persons = r.detections.map(d => ({
      x: d.boundingBox.originX / W, y: d.boundingBox.originY / H,
      w: d.boundingBox.width / W, h: d.boundingBox.height / H,
      score: d.categories[0]?.score ?? 0,
    }));
  }
  if (segment && tasks.segment) {
    const r = tasks.segment.segmentForVideo(bitmap, ts);
    const masks = r.confidenceMasks || [];
    // selfie_segmenter: one mask (person probability); two-class models: the last one is the person
    const m = masks[masks.length - 1];
    if (m) {
      const f = m.getAsFloat32Array(), u = new Uint8Array(f.length);
      for (let i = 0; i < f.length; i++) u[i] = f[i] * 255;
      out.mask = u; out.maskW = m.width; out.maskH = m.height; transfer.push(u.buffer);
    }
    r.close?.();
  }
  if (face && tasks.face) out.faces = facePoints(tasks.face.detectForVideo(bitmap, ts), transfer);
  out.ms = Math.round(performance.now() - t0);
  post(out, transfer);
}

serve({
  app: 'Kamera-Effekte', models: ['objects', 'person', 'face'],
  async load({ task }) {
    const [kind, model, options] = KINDS[task];
    tasks[task] = await create(kind, model, { runningMode: 'VIDEO', ...options });
  },
  run: { frame },
  failed: () => ({ type: 'result', persons: [], mask: null }),
});
