/* MediaPipe (faces, people, objects, body pose) for all apps: models, engine and what of it is already on the device.
   Used by the page (<script src="../assets/shared/mediapipe.js">) and by the workers (mediapipe-worker.mjs).
     MediaPipe.MODELS          { face, faceBox, objects, person, pose } → { url, mb }
     MediaPipe.missing(names)  MB still to download for these models (engine included unless { engine: false })
     MediaPipe.have(names)     { names: [models on the device], engine, mb } – for "what is downloaded" in the menu
     MediaPipe.remove(names)   deletes these models (and the engine unless { engine: false }) from the device
     MediaPipe.controlled()    resolves when the service worker controls the page. Wait for it before starting a worker:
                               on the very first visit the engine would bypass its cache and be missing offline.
   Several apps use the same model. New downloads go to one common cache; older ones ("<app>-models") are found and
   deleted there too – so a model is downloaded only once and never without asking. */
(function (root) {
  'use strict';
  const BASE = 'https://storage.googleapis.com/mediapipe-models/';
  const MODELS = {
    face: { url: BASE + 'face_landmarker/face_landmarker/float16/1/face_landmarker.task', mb: 3.8 },
    faceBox: { url: BASE + 'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', mb: 0.23 },
    objects: { url: BASE + 'object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite', mb: 4.6 },
    person: { url: BASE + 'image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite', mb: 0.25 },
    pose: { url: BASE + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', mb: 5.8 },
  };
  const CACHE = 'mediapipe-models';
  const ENGINE = { url: new URL('../assets/vendor/mediapipe/wasm/vision_wasm_module_internal.wasm', root.location.href).href, mb: 14.5 };

  async function cached(url) { try { return !!await caches.match(url); } catch { return false; } }
  async function have(names, { engine = true } = {}) {
    const out = { names: [], engine: engine && await cached(ENGINE.url), mb: 0 };
    for (const n of names) if (await cached(MODELS[n].url)) { out.names.push(n); out.mb += MODELS[n].mb; }
    if (out.engine) out.mb += ENGINE.mb;
    return out;
  }
  async function missing(names, { engine = true } = {}) {
    const h = await have(names, { engine });
    return names.filter(n => !h.names.includes(n)).reduce((mb, n) => mb + MODELS[n].mb, engine && !h.engine ? ENGINE.mb : 0);
  }
  async function remove(names, { engine = true } = {}) {
    try {
      for (const k of await caches.keys()) {
        if (engine && k.startsWith('vendor:mediapipe@')) await caches.delete(k);
        if (!k.endsWith('-models')) continue;
        const c = await caches.open(k);
        let hit = false;
        for (const n of names) hit = await c.delete(MODELS[n].url) || hit;
        if (hit && !(await c.keys()).length) await caches.delete(k);
      }
    } catch { /* no Cache Storage (private mode): nothing kept */ }
  }
  async function controlled() {
    const sw = root.navigator.serviceWorker;
    if (!sw || sw.controller) return;
    // Not forever: there may be no service worker (private mode)
    await Promise.race([new Promise(r => { sw.addEventListener('controllerchange', r, { once: true }); }), new Promise(r => { setTimeout(r, 5000); })]);
    root.Tools.diag.log('service worker', { controls: !!sw.controller });
  }
  root.MediaPipe = { MODELS, ENGINE, CACHE, have, missing, remove, controlled };
})(self);
