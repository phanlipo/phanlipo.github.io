// Body pose for MovePlay (MediaPipe Pose Landmarker lite).
// Messages from the page:
//   { type: 'load', gpu, parts }           load engine + model once → { type: 'loaded', delegate }
//                                          gpu: try the graphics chip first (falls back to the CPU if it fails);
//                                          the first pictures are timed – if the GPU is slow (e.g. a simulated one),
//                                          the CPU is timed too and the faster one is kept
//   { type: 'options', parts }             1: one person in the whole picture; 2: one person in each half (two players)
//   { type: 'frame', bitmap }              → { type: 'result', poses: [Float32Array x,y,z,visibility × 33 (x, y: 0…1 of the picture)],
//                                               halves: [left half, right half of the picture] (parts 2, each a pose or null), ms, delegate }
// Two players: MediaPipe's own search for several people found only one of them in tests (or none). Each half of
// the picture gets its own detector instead (with its own tracking) – the players each stay on their side.
// Loading, network guard and the other messages: assets/shared/mediapipe-worker.mjs
import { serve, create, post, timestamp } from '../assets/shared/mediapipe-worker.mjs';

let landmarkers = [], delegate = 'CPU', parts = 1;
async function start(d) {
  const list = [];
  for (let i = 0; i < parts; i++) list.push(await create('PoseLandmarker', 'pose', {
    runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  }, d));
  for (const lm of landmarkers) lm.close?.();
  landmarkers = list; delegate = d;
}
const ready = () => landmarkers.length > 0;
// The GPU can also fail only when the first picture is processed (driver problems): then the CPU takes over
let switching = null;
function use(d) {
  switching = start(d).catch(err => post({ type: 'log', msg: d.toLowerCase() + ' failed', data: { e: String(err?.message || err).slice(0, 200) } }))
    .finally(() => { switching = null; });
}
function toCpu(e) {
  post({ type: 'log', msg: 'gpu failed', data: { e: String(e?.message || e).slice(0, 200), on: 'frame' } });
  bench = null; use('CPU');
}
// Timing: the first frames after starting (and after a switch) warm up, the next ones are measured
const WARM = 3, TIMED = 8, FAST = 40;   // ms per picture that is fast enough
let bench = null;   // { GPU: [ms…], CPU: [ms…] } while choosing
function timed(ms) {
  if (!bench) return;
  const list = bench[delegate];
  list.push(ms);
  // Clearly too slow already after the first pictures (e.g. a simulated GPU): no need to wait for more
  const slow = delegate === 'GPU' && list.length >= 2 && ms > 4 * FAST;
  if (list.length < WARM + TIMED && !slow) return;
  const avg = d => { const l = bench[d].length > WARM ? bench[d].slice(WARM) : bench[d].slice(1); return Math.round(l.reduce((a, b) => a + b, 0) / l.length); };
  if (delegate === 'GPU' && avg('GPU') <= FAST) { post({ type: 'log', msg: 'delegate chosen', data: { gpu: avg('GPU'), use: 'GPU' } }); bench = null; return; }
  if (delegate === 'GPU') { use('CPU'); return; }
  const g = avg('GPU'), c = avg('CPU');
  post({ type: 'log', msg: 'delegate chosen', data: { gpu: g, cpu: c, use: g < c ? 'GPU' : 'CPU' } });
  bench = null;
  if (g < c) use('GPU');
}

// One person in a picture (or part of it: x0, w = its left edge and width as part of the whole picture)
function detect(lm, img, ts, x0, w) {
  const r = lm.detectForVideo(img, ts);
  const p = r.landmarks && r.landmarks[0];
  let f = null;
  if (p) {
    f = new Float32Array(33 * 4);
    p.forEach((q, i) => { f[4 * i] = x0 + q.x * w; f[4 * i + 1] = q.y; f[4 * i + 2] = q.z; f[4 * i + 3] = q.visibility ?? 1; });
  }
  r.close?.();
  return f;
}
const OVERLAP = 0.05;   // each half reaches this far past the middle
async function frame({ bitmap }) {
  const t0 = performance.now();
  const ts = timestamp();
  let halves = null, poses = [];
  try {
    if (landmarkers.length === 1) { const f = detect(landmarkers[0], bitmap, ts, 0, 1); if (f) poses.push(f); }
    else {
      const W = bitmap.width, H = bitmap.height, cw = Math.round(W * (0.5 + OVERLAP));
      halves = [];
      for (const [i, sx] of [[0, 0], [1, W - cw]]) {
        const part = await createImageBitmap(bitmap, sx, 0, cw, H);
        try { halves.push(detect(landmarkers[i], part, ts, sx / W, cw / W)); } finally { part.close(); }
      }
      poses = halves.filter(Boolean);
    }
  } finally { bitmap.close(); }
  const ms = Math.round(performance.now() - t0);
  post({ type: 'result', poses, halves, ms, delegate }, poses.map(p => p.buffer));
  timed(ms);
}

serve({
  app: 'MovePlay', models: ['pose'],
  async load(data) {
    if (data.parts) parts = data.parts;
    // Graphics chip first (usually several times faster on phones), the CPU if that does not work
    if (data.gpu && self.OffscreenCanvas) {
      try { await start('GPU'); }
      catch (e) {
        if (e?.code === 'download') throw e;
        post({ type: 'log', msg: 'gpu failed', data: { e: String(e?.message || e).slice(0, 200) } });
      }
    }
    if (!ready()) await start('CPU');
    else bench = { GPU: [], CPU: [] };
    return { delegate };
  },
  run: {
    options(data) { if (data.parts !== parts) { parts = data.parts; if (ready()) use(delegate); } },
    async frame(data) {
      if (!ready() || switching) { post({ type: 'result', poses: [], ms: 0, delegate }); return; }
      try { await frame(data); }
      catch (e) { if (delegate === 'GPU') toCpu(e); throw e; }
    },
  },
  failed: () => ({ type: 'result', poses: [], delegate }),
});
