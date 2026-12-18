// Springreiten – 3D view (three.js): meadow with a sand track, fences, trees, the horse with its rider.
// Everything is built from simple shapes (no model files). The engine's x (right positive) is drawn as −x, because
// the camera looks along +z and three.js then has +x on the left of the screen. See README.md.
import * as THREE from '../assets/vendor/three/three.module.js';

export function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (_) { return false; }
}

const LOOKS = {
  day: { sky: 0x9fd3f2, fog: 0xcfe8f5, grass: 0x6fae4f, sand: 0xdcc59a, hemiSky: 0xdff1ff, hemiGround: 0x5d7f3c, hemi: 1.15, sun: 1.6, sunColor: 0xfff4dc },
  dusk: { sky: 0x1d2a45, fog: 0x2c3856, grass: 0x3b6236, sand: 0x9c8a68, hemiSky: 0x8fa3d6, hemiGround: 0x2c3a22, hemi: 0.75, sun: 0.9, sunColor: 0xffc58a },
};
const POLE = { red: 0xd2353b, blue: 0x2b66c4, yellow: 0xf2c230, green: 0x2f9a57, white: 0xe7e2d8 };

const lam = c => new THREE.MeshLambertMaterial({ color: c });

/* ---------- Horse and rider ----------
   The horse stands with its hooves at y = 0 and looks along +z. Legs are two-part (upper and lower) with pivots at
   the shoulder/hip and the knee/hock, so the gallop and the tucked legs over a fence can be animated. */
function buildHorse() {
  const coat = lam(0x8a5530), dark = lam(0x2f1d12), hoofM = lam(0x1d1a18), white = lam(0xf1ece2);
  const horse = new THREE.Group();
  const body = new THREE.Group();            // everything above the legs: pitches and bobs
  body.position.y = 1.32;
  horse.add(body);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 1.15, 6, 14), coat);
  trunk.rotation.x = Math.PI / 2; trunk.scale.set(1, 1, 1.12);
  body.add(trunk);
  // Neck and head
  const neckPivot = new THREE.Group(); neckPivot.position.set(0, 0.12, 0.72); body.add(neckPivot);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.28, 0.9, 12), coat);
  neck.position.set(0, 0.36, 0.18); neck.rotation.x = 0.62; neckPivot.add(neck);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.82, 0.16), dark);
  mane.position.set(0, 0.42, 0.04); mane.rotation.x = 0.62; neckPivot.add(mane);
  const head = new THREE.Group(); head.position.set(0, 0.76, 0.42); neckPivot.add(head);
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 4, 10), coat);
  skull.rotation.x = 1.95; skull.position.set(0, -0.06, 0.2); head.add(skull);
  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.34), white);
  blaze.position.set(0, 0.05, 0.27); blaze.rotation.x = 0.38; head.add(blaze);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), coat);
    ear.position.set(0.07 * s, 0.13, 0.02); ear.rotation.x = -0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), hoofM);
    eye.position.set(0.12 * s, 0.03, 0.14); head.add(eye);
  }
  // Tail: hangs down, lifts in the jump
  const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0.16, -0.94); body.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.04, 0.8, 8), dark);
  tail.position.set(0, -0.36, -0.06); tail.rotation.x = 0.15; tailPivot.add(tail);
  // Legs
  const legs = [];
  const legDefs = [
    { x: 0.19, z: 0.6, front: true, off: 0.5 }, { x: -0.19, z: 0.6, front: true, off: 0.62 },
    { x: 0.19, z: -0.62, front: false, off: 0.0 }, { x: -0.19, z: -0.62, front: false, off: 0.12 },
  ];
  for (const d of legDefs) {
    const hip = new THREE.Group(); hip.position.set(d.x, -0.12, d.z); body.add(hip);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.62, 8), coat);
    upper.position.y = -0.31; hip.add(upper);
    const knee = new THREE.Group(); knee.position.y = -0.6; hip.add(knee);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.5, 8), d.front ? white : coat);
    lower.position.y = -0.25; knee.add(lower);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), hoofM);
    hoof.position.y = -0.53; knee.add(hoof);
    legs.push({ hip, knee, ...d });
  }
  // Saddle and saddle cloth
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.62), lam(0x1f3f7a));
  cloth.position.set(0, 0.37, 0.05); body.add(cloth);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.5), lam(0x3a2414));
  saddle.position.set(0, 0.41, 0.05); body.add(saddle);

  /* Rider (Reiterin): sits on the saddle; helmet, ponytail, jacket, white breeches, black boots, reins to the mouth */
  const skin = lam(0xf0c6a0), jacket = lam(0x2d3e63), breeches = lam(0xf3f0ea), boots = lam(0x141414), helmetM = lam(0x1b2233), hair = lam(0xa8682f);
  const rider = new THREE.Group(); rider.position.set(0, 0.45, 0.02); body.add(rider);
  const torsoPivot = new THREE.Group(); rider.add(torsoPivot);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.36, 4, 10), jacket);
  torso.position.y = 0.36; torso.scale.set(1, 1, 0.8); torsoPivot.add(torso);
  const neckR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skin);
  neckR.position.y = 0.66; torsoPivot.add(neckR);
  const headR = new THREE.Group(); headR.position.y = 0.8; torsoPivot.add(headR);
  headR.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), skin));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), helmetM);
  helmet.position.y = 0.025; headR.add(helmet);
  const peak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.09), helmetM);
  peak.position.set(0, 0.03, 0.13); peak.rotation.x = 0.2; headR.add(peak);
  const tailHair = new THREE.Group(); tailHair.position.set(0, 0.0, -0.12); headR.add(tailHair);
  const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), hair);
  pony.position.y = -0.12; tailHair.add(pony);
  for (const s of [-1, 1]) {
    // Arms from the shoulder towards the hands above the withers
    const sh = new THREE.Group(); sh.position.set(0.19 * s, 0.56, 0); torsoPivot.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.36, 4, 8), jacket);
    arm.position.set(0, -0.12, 0.16); arm.rotation.x = 1.05; arm.rotation.z = -0.12 * s; sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lam(0x3a2a20));
    hand.position.set(-0.06 * s, -0.24, 0.34); sh.add(hand);
    // Legs along the horse's side
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), breeches);
    thigh.position.set(0.28 * s, 0.05, 0.14); thigh.rotation.x = 1.9; rider.add(thigh);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), boots);
    shin.position.set(0.4 * s, -0.2, 0.3); shin.rotation.x = 0.25; rider.add(shin);
  }
  // Reins: a line from the hands to the mouth, updated every frame (the head moves)
  const reinGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const reins = new THREE.Line(reinGeo, new THREE.LineBasicMaterial({ color: 0x2a1a10 }));
  reins.frustumCulled = false;
  body.add(reins);
  // Soft shadow on the ground
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.55, 1.3, 1); shadow.position.y = 0.03;
  return { horse, body, legs, neckPivot, head, tailPivot, rider, torsoPivot, tailHair, reins, shadow };
}

/* ---------- Fences ---------- */
function stripedPole(len, color, white) {
  const g = new THREE.Group(), parts = 5, l = len / parts;
  for (let i = 0; i < parts; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, l, 10), i % 2 ? white : color);
    m.rotation.z = Math.PI / 2; m.position.x = -len / 2 + l * (i + 0.5); g.add(m);
  }
  return g;
}
function buildFence(f, mats) {
  const g = new THREE.Group(), color = mats.pole[f.color];
  g.position.set(-f.x, 0, f.z);
  const tops = [];
  const standards = (z, h) => {
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.35, 0.14), mats.post);
      post.position.set(s * (f.w / 2 + 0.1), (h + 0.35) / 2, z); g.add(post);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.06), color);
      wing.position.set(s * (f.w / 2 + 0.45), 0.5, z); g.add(wing);
    }
  };
  const rails = (z, h) => {
    standards(z, h);
    for (const [k, y] of [h * 0.45, h].entries()) {
      const p = stripedPole(f.w, color, mats.pole.white); p.position.set(0, y, z); g.add(p);
      if (k === 1) tops.push(p);
    }
  };
  if (f.kind === 'vertical') rails(0, f.h);
  else if (f.kind === 'oxer') { rails(-f.depth / 2, f.h - 0.1); rails(f.depth / 2, f.h); }
  else if (f.kind === 'wall') {
    standards(0, f.h);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h - 0.12, f.depth), mats.brick);
    wall.position.y = (f.h - 0.12) / 2; g.add(wall);
    // Loose blocks on top: they fall when the wall is touched
    const n = 4, bw = f.w / n, top = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.04, 0.12, f.depth + 0.04), mats.coping);
      b.position.set(-f.w / 2 + bw * (i + 0.5), 0, 0); top.add(b);
    }
    top.position.y = f.h - 0.06; g.add(top); tops.push(top);
  } else if (f.kind === 'water') {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.depth), mats.water);
    water.rotation.x = -Math.PI / 2; water.position.y = 0.03; g.add(water);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(f.w, 0.06, 0.12), mats.post);
    rim.position.set(0, 0.04, f.depth / 2); g.add(rim);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(f.w, 0.35, 0.4), mats.hedge);
    hedge.position.set(0, 0.175, -f.depth / 2 - 0.15); g.add(hedge);
    for (const s of [-1, 1]) {
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), mats.post);
      flag.position.set(s * (f.w / 2 + 0.2), 0.6, -f.depth / 2); g.add(flag);
    }
  }
  g.userData = { tops, fall: 0, splash: null };
  return g;
}

export class HorseView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 400);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.position.set(-20, 30, -10);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.mats = {
      grass: lam(0x6fae4f), sand: lam(0xdcc59a), post: lam(0xf4f1ea), brick: lam(0xa8553a), coping: lam(0xe9dcc6),
      hedge: lam(0x2f6b33), water: new THREE.MeshLambertMaterial({ color: 0x3f8fd8, transparent: true, opacity: 0.85 }),
      pole: Object.fromEntries(Object.entries(POLE).map(([k, c]) => [k, lam(c)])),
      rail: lam(0xf4f1ea), trunk: lam(0x6b4a2e), crown: lam(0x3f8a3f), help: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }),
    };
    // Ground and track: large flat pieces that move along with the horse (one colour each, so the moving is invisible)
    this.grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 1, 60), this.mats.grass);
    this.grass.rotation.x = -Math.PI / 2;
    this.track = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 600, 1, 120), this.mats.sand);
    this.track.rotation.x = -Math.PI / 2; this.track.position.y = 0.01;
    this.scene.add(this.grass, this.track);
    // Arena rails left and right: posts (instanced, re-placed every frame) and a continuous top rail
    this.posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), this.mats.rail, 2 * 64);
    this.rails = [-1, 1].map(s => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 400), this.mats.rail);
      r.position.set(s * 5.1, 0.85, 0); this.scene.add(r); return r;
    });
    this.scene.add(this.posts);
    // Trees (instanced): trunk + crown
    this.treeN = 2 * 40;
    this.trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1.6, 6), this.mats.trunk, this.treeN);
    this.crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.4, 0), this.mats.crown, this.treeN);
    this.scene.add(this.trunks, this.crowns);
    // Take-off help: a light band on the sand
    this.help = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mats.help);
    this.help.rotation.x = -Math.PI / 2; this.help.position.y = 0.02; this.help.visible = false;
    // …and a fainter lane from there to the fence, so the band reads as belonging to that fence
    this.mats.lane = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mats.lane);
    this.lane.rotation.x = -Math.PI / 2; this.lane.visible = false;
    this.scene.add(this.help, this.lane);
    this.h = buildHorse();
    this.scene.add(this.h.horse, this.h.shadow);
    this.fenceMeshes = new Map();
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v3 = new THREE.Vector3(); this.s3 = new THREE.Vector3();
    this.camPos = null; this.mouth = new THREE.Vector3();
    this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.setLook(false);
  }

  setLook(dark) {
    const L = dark ? LOOKS.dusk : LOOKS.day;
    this.scene.background = new THREE.Color(L.sky);
    this.scene.fog = new THREE.Fog(L.fog, 70, 190);
    this.mats.grass.color.setHex(L.grass); this.mats.sand.color.setHex(L.sand);
    this.hemi.color.setHex(L.hemiSky); this.hemi.groundColor.setHex(L.hemiGround); this.hemi.intensity = L.hemi;
    this.sun.color.setHex(L.sunColor); this.sun.intensity = L.sun;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    const aspect = Math.max(0.2, w / Math.max(1, h));
    // Keep about 13 m of width in view at 12 m distance: narrow (portrait) screens get a taller field of view
    const vfov = 2 * Math.atan(Math.tan(Math.atan(6.5 / 12)) / aspect) * 180 / Math.PI;
    this.camera.fov = Math.max(48, Math.min(88, vfov));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  // Drops meshes of fences that are gone and adds meshes for new ones; knocked fences let their top pole fall
  syncFences(g, dt) {
    // A new game numbers its fences from 1 again: drop every mesh of the previous one first
    if (this.shown !== g) { this.shown = g; this.dropFences(() => true); }
    const alive = new Set();
    for (const f of g.fences) {
      alive.add(f.id);
      let m = this.fenceMeshes.get(f.id);
      if (!m) { m = buildFence(f, this.mats); this.fenceMeshes.set(f.id, m); this.scene.add(m); }
      const u = m.userData;
      if (f.state === 'knocked' && u.fall < 1) {
        u.fall = Math.min(1, u.fall + dt * 2.5);
        const k = u.fall * u.fall;
        for (const [i, p] of u.tops.entries()) {
          if (u.y0 === undefined) u.y0 = p.position.y;
          p.position.y = Math.max(0.08, u.y0 - (u.y0 - 0.08) * k);
          p.position.z = (u.z0 ??= p.position.z) + 0.6 * k;
          p.rotation.y = (i % 2 ? -1 : 1) * 0.25 * k;
        }
      }
      if (f.state === 'water' && !u.splash) {
        u.splash = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.8 }));
        u.splash.position.set(-(g.x - f.x), 0.1, 0); u.splashT = 0; m.add(u.splash);
      }
      if (u.splash && u.splashT < 1) {
        u.splashT = Math.min(1, u.splashT + dt * 2);
        u.splash.scale.setScalar(0.5 + u.splashT * 1.6); u.splash.material.opacity = 0.8 * (1 - u.splashT);
      }
    }
    this.dropFences(id => !alive.has(id));
  }

  dropFences(which) {
    for (const [id, m] of this.fenceMeshes) {
      if (!which(id)) continue;
      this.scene.remove(m);
      m.traverse(o => { if (o.isMesh) o.geometry.dispose(); });   // materials are shared, kept
      if (m.userData.splash) m.userData.splash.material.dispose();
      this.fenceMeshes.delete(id);
    }
  }

  // How many fences of the game are drawn somewhere else than the engine has them, or not at all (diagnostics, tests)
  mismatch(g) {
    let n = 0;
    for (const f of g.fences) {
      const m = this.fenceMeshes.get(f.id);
      if (!m || Math.abs(m.position.x + f.x) > 1e-6 || Math.abs(m.position.z - f.z) > 1e-6) n++;
    }
    return n;
  }

  // Posts every 4 m and trees on both sides, re-placed around the horse each frame (positions fixed per index)
  placeScenery(z) {
    const m4 = this.m4, q = this.q, p = this.v3, s = this.s3;
    q.identity(); s.set(1, 1, 1);
    const first = Math.floor((z - 20) / 4);
    for (let i = 0; i < 64; i++) {
      const pz = (first + i) * 4;
      for (const [k, side] of [-1, 1].entries()) {
        p.set(side * 5.1, 0.45, pz); m4.compose(p, q, s); this.posts.setMatrixAt(i * 2 + k, m4);
      }
    }
    this.posts.instanceMatrix.needsUpdate = true;
    const firstT = Math.floor((z - 30) / 6);
    for (let i = 0; i < this.treeN / 2; i++) {
      const idx = firstT + i;
      for (const [k, side] of [-1, 1].entries()) {
        const r = hash(idx * 2 + k), r2 = hash(idx * 7 + k * 3 + 1), r3 = hash(idx * 13 + k + 5);
        const x = side * (8 + r * 26), tz = idx * 6 + r2 * 4, sc = 0.8 + r3 * 0.9;
        s.set(sc, sc, sc);
        p.set(x, 0.8 * sc, tz); m4.compose(p, q, s); this.trunks.setMatrixAt(i * 2 + k, m4);
        p.set(x, (1.6 + 1.0) * sc, tz); s.set(sc, sc * (1.1 + r2 * 0.5), sc); m4.compose(p, q, s); this.crowns.setMatrixAt(i * 2 + k, m4);
      }
    }
    this.trunks.instanceMatrix.needsUpdate = true; this.crowns.instanceMatrix.needsUpdate = true;
  }

  // Poses horse and rider: gallop on the ground, tucked legs and a forward rider in the air
  poseHorse(g, E) {
    const h = this.h, air = g.air ? Math.min(1, g.air.t / E.JUMP_TIME) : -1;
    h.horse.position.set(-g.x, g.y, g.z);
    h.horse.rotation.y = -g.vx * 0.06;   // turns a little into the steering direction
    h.shadow.position.set(-g.x, 0.03, g.z);
    const sh = 1 / (1 + g.y * 0.5); h.shadow.scale.set(0.55 * sh, 1.3 * sh, 1); h.shadow.material.opacity = 0.35 * sh;
    const T = Math.PI * 2, p = g.stride;
    if (air < 0) {
      h.body.position.y = 1.32 + 0.05 * Math.sin(p * T * 2);
      h.body.rotation.x = 0.04 * Math.sin(p * T);
      for (const L of h.legs) {
        const a = Math.sin((p + L.off) * T);
        L.hip.rotation.x = (L.front ? 0.55 : 0.5) * a;
        const bend = Math.max(0, Math.sin((p + L.off + 0.25) * T));
        L.knee.rotation.x = L.front ? 1.2 * bend : -0.9 * bend;
      }
      h.neckPivot.rotation.x = 0.08 * Math.sin(p * T * 2);
      h.tailPivot.rotation.x = 0.25 + 0.1 * Math.sin(p * T * 2);
      h.torsoPivot.rotation.x = 0.28 + 0.05 * Math.sin(p * T * 2);
      h.tailHair.rotation.x = 0.2 + 0.25 * Math.sin(p * T * 2);
    } else {
      // Nose up at take-off, down for the landing; legs tucked up over the fence
      const up = Math.sin(air * Math.PI);
      h.body.position.y = 1.32;
      h.body.rotation.x = -0.32 * Math.cos(air * Math.PI);
      for (const L of h.legs) {
        if (L.front) { L.hip.rotation.x = -0.9 * up + (air > 0.7 ? -0.5 * (air - 0.7) / 0.3 : 0); L.knee.rotation.x = 1.9 * up; }
        else { L.hip.rotation.x = 0.7 * up - 0.3 * (1 - up); L.knee.rotation.x = -1.3 * up; }
      }
      h.neckPivot.rotation.x = 0.25 * up;
      h.tailPivot.rotation.x = 0.9 * up + 0.25;
      h.torsoPivot.rotation.x = 0.28 + 0.55 * up;    // jumping seat: the rider leans forward
      h.tailHair.rotation.x = 0.9 * up + 0.2;
    }
    // Reins from the rider's hands to the mouth (in body coordinates)
    const pos = h.reins.geometry.attributes.position, a = this.v3, b = this.mouth;
    h.horse.updateMatrixWorld(true);
    const inv = this.m4.copy(h.body.matrixWorld).invert();
    h.head.localToWorld(b.set(0, -0.2, 0.42)); b.applyMatrix4(inv);
    for (const [i, s] of [-1, 1].entries()) {
      h.torsoPivot.localToWorld(a.set(-0.06 * s + 0.19 * s, 0.32, 0.34)); a.applyMatrix4(inv);
      pos.setXYZ(i * 2, a.x, a.y, a.z);
    }
    pos.setXYZ(1, b.x, b.y, b.z);   // a line hand – mouth – hand
    pos.needsUpdate = true;
  }

  render(g, E, dt, opts = {}) {
    if (this.lost) return;
    this.syncFences(g, dt);
    this.poseHorse(g, E);
    this.placeScenery(g.z);
    this.grass.position.set(0, -0.04, g.z + 100);
    this.track.position.set(0, 0.01, g.z + 100);
    for (const r of this.rails) r.position.z = g.z + 150;
    // Take-off help for the next fence
    const f = E.nextFence(g);
    if (opts.help && f && !g.air) {
      const tz = E.takeoffZ(g, f), len = g.v * 0.25;
      this.help.visible = true;
      this.help.scale.set(f.w, len, 1);
      this.help.position.set(-f.x, 0.02, tz);
      const from = tz + len / 2, to = f.z - f.depth / 2;
      this.lane.visible = to > from;
      this.lane.scale.set(f.w, Math.max(0.01, to - from), 1);
      this.lane.position.set(-f.x, 0.02, (from + to) / 2);
    } else { this.help.visible = false; this.lane.visible = false; }
    // Camera: behind and above, follows smoothly; looks a bit ahead
    const want = this.v3.set(-g.x * 0.6, 6.2, g.z - 6);
    if (!this.camPos || opts.snap) this.camPos = want.clone();
    else this.camPos.lerp(want, Math.min(1, dt * 6));
    this.camPos.z = g.z - 6;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(-g.x * 0.85, 0, g.z + 6.5);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() { this.renderer.dispose(); }
}

// Fixed pseudo-random number 0…1 for an integer (tree positions stay the same when re-placed)
function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
