// Face landmarks for Gesichtertausch (MediaPipe face landmarker, CPU) – two landmarkers on the same model.
//   { type: 'frame', bitmap }       live picture → { type: 'result', faces: [Float32Array x0,y0,x1,y1 … (478 points, 0…1)], ms }
//   { type: 'image', id, bitmap }   a photo → { type: 'image', id, faces } (or faces: [] and error)
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post, facePoints, timestamp } from '../assets/shared/mediapipe-worker.mjs';

// VIDEO for the live picture (follows the faces from frame to frame), IMAGE for a photo that becomes the saved face
// (made on first use)
const landmarker = mode => create('FaceLandmarker', 'face',
  { runningMode: mode, numFaces: mode === 'VIDEO' ? 3 : 4, minFaceDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
let live = null, still = null;
serve({
  app: 'Gesichtertausch', models: ['face'],
  async load() { live = await landmarker('VIDEO'); },
  run: {
    frame({ bitmap }) {
      const t0 = performance.now(), transfer = [];
      const faces = facePoints(live.detectForVideo(bitmap, timestamp()), transfer);
      post({ type: 'result', faces, ms: Math.round(performance.now() - t0) }, transfer);
    },
    async image({ id, bitmap }) {
      const transfer = [];
      still ??= await landmarker('IMAGE');
      post({ type: 'image', id, faces: facePoints(still.detect(bitmap), transfer) }, transfer);
    },
  },
  failed: ({ type, id }) => (type === 'image' ? { type: 'image', id, faces: [] } : { type: 'result', faces: [] }),
});
