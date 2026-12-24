// Faces in the camera picture for Alter & Geschlecht (MediaPipe face detector BlazeFace, CPU).
//   { type: 'detect', id, bitmap }   → { type: 'faces', id, faces: [{ x, y, w, h, score }] (fractions of the picture), ms } or { …, faces: [], error }
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post } from '../assets/shared/mediapipe-worker.mjs';

let detector = null;
serve({
  app: 'Alter & Geschlecht', models: ['faceBox'],
  async load() { detector = await create('FaceDetector', 'faceBox', { runningMode: 'IMAGE', minDetectionConfidence: 0.5 }); },
  run: {
    detect({ id, bitmap }) {
      const t0 = performance.now(), W = bitmap.width, H = bitmap.height, faces = [];
      for (const d of detector.detect(bitmap).detections || []) {
        const b = d.boundingBox;
        if (!b || !b.width || !b.height) continue;
        faces.push({ x: b.originX / W, y: b.originY / H, w: b.width / W, h: b.height / H, score: d.categories?.[0]?.score ?? 0 });
      }
      post({ type: 'faces', id, faces, ms: Math.round(performance.now() - t0) });
    },
  },
  failed: ({ id }) => ({ type: 'faces', id, faces: [] }),
});
