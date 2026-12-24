// Face landmarks for Gesicht altern lassen (MediaPipe face landmarker, CPU).
//   { type: 'detect', id, bitmap }   → { type: 'faces', id, faces: [Float32Array x0,y0,x1,y1 … (478 points, 0…1)], ms } or { …, faces: [], error }
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post, facePoints } from '../assets/shared/mediapipe-worker.mjs';

let landmarker = null;
serve({
  app: 'Gesicht altern lassen', models: ['face'],
  async load() {
    landmarker = await create('FaceLandmarker', 'face',
      { runningMode: 'IMAGE', numFaces: 4, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4 });
  },
  run: {
    detect({ id, bitmap }) {
      const t0 = performance.now(), transfer = [];
      const faces = facePoints(landmarker.detect(bitmap), transfer);
      post({ type: 'faces', id, faces, ms: Math.round(performance.now() - t0) }, transfer);
    },
  },
  failed: ({ id }) => ({ type: 'faces', id, faces: [] }),
});
