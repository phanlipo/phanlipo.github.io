// Object detection for Objekte erkennen (MediaPipe EfficientDet-Lite0, CPU).
//   { type: 'detect', id, bitmap, video }   video = live camera (VIDEO mode), otherwise a still photo (IMAGE mode)
//     → { type: 'result', id, objects: [{ label, score, x, y, w, h }] (box as fractions 0…1), ms } or { …, error }
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post, timestamp } from '../assets/shared/mediapipe-worker.mjs';

let detector = null, mode = 'IMAGE';
serve({
  app: 'Objekte erkennen', models: ['objects'],
  async load() {
    // A low threshold here: the page filters by the minimum confidence the user chose (no new run when it changes)
    detector = await create('ObjectDetector', 'objects', { runningMode: mode, scoreThreshold: 0.2, maxResults: 30 });
  },
  run: {
    async detect({ id, bitmap, video }) {
      if (!detector) throw new Error('not loaded');
      const t0 = performance.now(), W = bitmap.width, H = bitmap.height, want = video ? 'VIDEO' : 'IMAGE';
      if (mode !== want) { await detector.setOptions({ runningMode: want }); mode = want; }
      const r = video ? detector.detectForVideo(bitmap, timestamp()) : detector.detect(bitmap);
      const objects = r.detections.map(d => ({
        label: d.categories[0]?.categoryName || '',
        score: d.categories[0]?.score ?? 0,
        x: d.boundingBox.originX / W, y: d.boundingBox.originY / H,
        w: d.boundingBox.width / W, h: d.boundingBox.height / H,
      })).filter(o => o.label);
      post({ type: 'result', id, objects, ms: Math.round(performance.now() - t0) });
    },
  },
  failed: ({ id }) => ({ type: 'result', id, objects: [] }),
});
