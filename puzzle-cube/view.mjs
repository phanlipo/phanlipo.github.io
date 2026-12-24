// 3D view of the puzzle cube (three.js): cubies with stickers, turning a layer by dragging it (follows the finger,
// snaps to quarter turns), turning the whole cube by dragging next to it, animated turns and a hint arrow.
// The logical state lives in the page (cube.js); the view only shows it: the meshes stay at their home places and
// are recoloured after each turn. No texts – the page owns them.
import * as THREE from '../assets/vendor/three/three.module.js';

export function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (_) { return false; }
}

// One look per level (colours in the order U R F D L B = white red green yellow orange blue)
export const STYLES = {
  pastel: { body: '#d6d0c6', colors: ['#fdfdfd', '#ff8a8a', '#74d69a', '#ffe27a', '#ffb870', '#7fb3ff'], sticker: 0.84, radius: 0.24, rough: 0.6, arrow: '#6b4bd8' },
  candy: { body: '#1d1d1f', colors: ['#f7f7f7', '#ff2d55', '#30d158', '#ffd60a', '#ff9f0a', '#0a84ff'], sticker: 0.97, radius: 0.1, rough: 0.25, arrow: '#ff2d95' },
  classic: { body: '#111214', colors: ['#ffffff', '#c41e3a', '#009e60', '#ffd500', '#ff5800', '#0051ba'], sticker: 0.88, radius: 0.12, rough: 0.45, arrow: '#ff2d95' },
  carbon: { body: '#3a3f47', colors: ['#e8f1ff', '#ff3b6b', '#2ee59d', '#f9f871', '#ff9a3c', '#3fa7ff'], sticker: 0.82, radius: 0.18, rough: 0.35, emissive: 0.18, arrow: '#ffffff' },
  metal: { body: '#9aa3ad', bodyMetal: 0.85, bodyRough: 0.3, colors: ['#f5f5f5', '#d7263d', '#1b998b', '#f4d35e', '#f46036', '#2e86ab'], sticker: 0.9, radius: 0.06, rough: 0.28, metal: 0.35, arrow: '#ff2d95' },
};

const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const HOME_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.52, -0.62, 0, 'XYZ'));

function roundedRect(s, r) {
  const h = s / 2, shape = new THREE.Shape();
  r = Math.min(r, h);
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h); shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r); shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h); shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r); shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(shape, 4);
}

export class CubeView {
  /** @param opts { onMove({a,l,q}) after a turn by dragging, onLost() } */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x777788, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(0.4, 0.8, 1);
    this.camera.add(sun);
    this.scene.add(this.camera);
    this.root = new THREE.Group();
    this.root.quaternion.copy(HOME_TILT);
    this.scene.add(this.root);
    this.ray = new THREE.Raycaster();
    this.anim = null;          // running turn: { m, from, to, t0, ms, done }
    this.drag = null;
    this.dirty = true;
    this.n = 0;
    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; opts.onLost?.(); });
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /* ---------- Model ---------- */
  setCube(n, geo, state, style) {
    this.finish();
    for (const c of this.cubies || []) this.root.remove(c);
    this.disposeAll();
    this.n = n; this.geo = geo; this.style = style;
    this.root.scale.setScalar(3 / n);
    const mk = (color, rough, metal, em) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal || 0,
      emissive: em ? color : 0x000000, emissiveIntensity: em || 0 });
    this.bodyMat = mk(style.body, style.bodyRough ?? 0.5, style.bodyMetal);
    this.mats = style.colors.map(c => mk(c, style.rough, style.metal, style.emissive));
    this.bodyGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    this.stickerGeo = roundedRect(style.sticker, style.radius);
    const half = (n - 1) / 2, byKey = new Map();
    this.cubies = []; this.stickers = [];
    const cubie = (i, j, k) => {
      const key = i + ',' + j + ',' + k;
      if (byKey.has(key)) return byKey.get(key);
      const g = new THREE.Group();
      g.position.set(i - half, j - half, k - half);
      g.userData = { c: [i, j, k], home: g.position.clone() };
      const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
      g.add(body);
      this.root.add(g); this.cubies.push(g); byKey.set(key, g);
      return g;
    };
    for (let s = 0; s < geo.count; s++) {
      const c = [0, 1, 2].map(a => geo.coord(s, a)), nn = geo.nor[s];
      const g = cubie(c[0], c[1], c[2]);
      const m = new THREE.Mesh(this.stickerGeo, this.mats[state[s]]);
      const nv = new THREE.Vector3(...nn);
      m.position.copy(nv).multiplyScalar(0.492);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nv);
      m.userData.s = s;
      g.add(m); this.stickers.push(m);
    }
    this.pickables = this.cubies.flatMap(g => g.children);
    this.setHint(null);
    this.resize();
    this.dirty = true;
  }
  setState(state) {
    for (const m of this.stickers) m.material = this.mats[state[m.userData.s]];
    this.dirty = true;
  }
  disposeAll() {
    for (const x of [this.bodyGeo, this.stickerGeo, this.bodyMat, ...(this.mats || [])]) x?.dispose();
  }

  /* ---------- Turning a layer ---------- */
  layer(a, l) { return this.cubies.filter(g => g.userData.c[a] === l); }
  setLayerAngle(a, l, angle) {
    const q = new THREE.Quaternion().setFromAxisAngle(AX[a], angle);
    for (const g of this.cubies) {
      if (g.userData.c[a] === l) { g.position.copy(g.userData.home).applyQuaternion(q); g.quaternion.copy(q); }
    }
    this.dirty = true;
  }
  resetLayers() {
    for (const g of this.cubies) { g.position.copy(g.userData.home); g.quaternion.identity(); }
    this.dirty = true;
  }
  // Animates a turn; done() runs synchronously at the end (before that frame is drawn) so the page can recolour
  animate(m, ms, done) {
    this.finish();
    this.setHint(null);
    this.anim = { m, from: 0, to: m.q * Math.PI / 2, t0: performance.now(), ms: Math.max(1, ms), done };
    this.dirty = true;
  }
  finish() {
    const a = this.anim;
    if (!a) return;
    this.anim = null;
    this.resetLayers();
    a.done?.();
  }
  get busy() { return !!this.anim || !!(this.drag && this.drag.turn); }

  /* ---------- Hint arrow ---------- */
  setHint(m) {
    if (this.arrow) { this.root.remove(this.arrow); this.arrow.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.arrow = null; }
    this.hint = m;
    if (!m || !this.n) { this.dirty = true; return; }
    const n = this.n, R = n / 2 + 0.3, tube = 0.05 + 0.02 * n, arc = Math.PI * 0.6;
    const mat = new THREE.MeshBasicMaterial({ color: this.style.arrow, depthTest: false, transparent: true, opacity: 0.95 });
    const g = new THREE.Group();
    // local z = turning axis
    if (m.a === 0) g.rotation.y = Math.PI / 2; else if (m.a === 1) g.rotation.x = -Math.PI / 2;
    g.position.copy(AX[m.a]).multiplyScalar(m.l - (n - 1) / 2);
    this.root.add(g);
    // centre the arc on the side that faces the camera
    this.scene.updateMatrixWorld(true);
    const cam = g.worldToLocal(this.camera.position.clone());
    const mid = Math.atan2(cam.y, cam.x), start = mid - arc / 2, end = mid + arc / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 40, arc), mat);
    ring.rotation.z = start;
    const sign = m.q < 0 ? -1 : 1, at = sign > 0 ? end : start;
    const head = new THREE.Mesh(new THREE.ConeGeometry(tube * 3, tube * 7, 16), mat);
    head.position.set(Math.cos(at) * R, Math.sin(at) * R, 0);
    const tangent = new THREE.Vector3(-Math.sin(at), Math.cos(at), 0).multiplyScalar(sign);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    head.position.addScaledVector(tangent, tube * 2.5);
    for (const o of [ring, head]) { o.renderOrder = 10; g.add(o); }
    if (Math.abs(m.q) === 2) { // half turn: a second head at the other end, pointing the same way round
      const h2 = head.clone(); const at2 = sign > 0 ? start + arc * 0.02 : end - arc * 0.02;
      h2.position.set(Math.cos(at2) * R, Math.sin(at2) * R, 0);
      const t2 = new THREE.Vector3(-Math.sin(at2), Math.cos(at2), 0).multiplyScalar(sign);
      h2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t2);
      h2.position.addScaledVector(t2, tube * 2.5);
      g.add(h2);
    }
    this.arrow = g;
    this.dirty = true;
  }

  /* ---------- View ---------- */
  resetView() { this.root.quaternion.copy(HOME_TILT); if (this.hint) this.setHint(this.hint); this.dirty = true; }
  turnView(dx, dy) {
    const qy = new THREE.Quaternion().setFromAxisAngle(AX[1], dx);
    const qx = new THREE.Quaternion().setFromAxisAngle(AX[0], dy);
    this.root.quaternion.premultiply(qy).premultiply(qx).normalize();
    this.dirty = true;
  }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // the cube (3 units) and the arrow ring must fit in both directions
    const fit = 3.05, t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.position.set(0, 0, fit / (t * Math.min(1, w / h)));
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  loop(now) {
    requestAnimationFrame(this.loop);
    const a = this.anim;
    if (a) {
      const k = Math.min(1, (now - a.t0) / a.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (k >= 1) this.finish();
      else this.setLayerAngle(a.m.a, a.m.l, a.from + (a.to - a.from) * e);
    }
    if (!this.dirty || this.lost) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }
  render() { this.renderer.render(this.scene, this.camera); }

  /* ---------- Input ---------- */
  toScreen(v) {
    const p = v.clone().project(this.camera), r = this.canvas.getBoundingClientRect();
    return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height };
  }
  // Screen position (CSS pixels in the canvas) of a sticker's centre – used by the tests
  stickerPoint(s) {
    this.scene.updateMatrixWorld(true);
    const m = this.stickers.find(x => x.userData.s === s);
    return this.toScreen(m.getWorldPosition(new THREE.Vector3()));
  }
  pick(x, y) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(x / r.width * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.pickables, false)[0];
    if (!hit) return null;
    const p = this.root.worldToLocal(hit.point.clone()), n = this.n;
    const arr = [p.x, p.y, p.z];
    const na = [0, 1, 2].reduce((b, k) => Math.abs(arr[k]) > Math.abs(arr[b]) ? k : b, 0);
    const idx = arr.map(v => Math.max(0, Math.min(n - 1, Math.floor(v + n / 2))));
    return { p, na, idx };
  }
  bindInput() {
    const cv = this.canvas;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      if (this.drag || !this.n || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const at = pos(e);
      const hit = this.anim ? null : this.pick(at.x, at.y);
      this.drag = { id: e.pointerId, start: at, last: at, hit, turn: null, t: performance.now() };
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
    });
    cv.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const at = pos(e), dx = at.x - d.start.x, dy = at.y - d.start.y;
      if (!d.hit) { this.turnView((at.x - d.last.x) * 0.009, (at.y - d.last.y) * 0.009); d.last = at; return; }
      if (!d.turn) {
        if (Math.hypot(dx, dy) < 8) return;
        if (this.anim) { d.hit = null; d.last = at; return; }
        d.turn = this.chooseTurn(d.hit, dx, dy);
        this.setHint(null);
      }
      const s = d.turn.s;
      d.turn.angle = (dx * s.x + dy * s.y) / (s.x * s.x + s.y * s.y);
      d.turn.v = { x: dx, y: dy, t: performance.now() };
      this.setLayerAngle(d.turn.a, d.turn.l, d.turn.angle);
    });
    const end = e => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      const tr = d.turn;
      if (!tr) return;
      let q = Math.round(tr.angle / (Math.PI / 2));
      // a quick flick counts as a quarter turn
      const ms = performance.now() - d.t;
      if (!q && Math.abs(tr.angle) > 0.3 && ms < 300) q = Math.sign(tr.angle);
      q = ((q % 4) + 4) % 4; if (q === 3) q = -1;
      const to = q === 2 ? (tr.angle < 0 ? -Math.PI : Math.PI) : q * Math.PI / 2;
      const m = { a: tr.a, l: tr.l, q };
      this.anim = { m, from: tr.angle, to, t0: performance.now(), ms: 140, done: () => { if (q) this.opts.onMove?.(m); } };
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', e => {
      const d = this.drag;
      if (d && d.turn) { this.drag = null; this.anim = { m: { a: d.turn.a, l: d.turn.l, q: 0 }, from: d.turn.angle, to: 0, t0: performance.now(), ms: 120 }; }
      else end(e);
    });
  }
  // Which layer a drag from a sticker turns: of the two axes along the face, the one whose motion best matches
  chooseTurn(hit, dx, dy) {
    this.scene.updateMatrixWorld(true);
    const P = this.root.localToWorld(hit.p.clone()), base = this.toScreen(P), len = Math.hypot(dx, dy);
    let best = null;
    for (let a = 0; a < 3; a++) {
      if (a === hit.na) continue;
      const t = new THREE.Vector3().crossVectors(AX[a], hit.p);
      const p2 = this.toScreen(this.root.localToWorld(hit.p.clone().addScaledVector(t, 0.01)));
      const s = { x: (p2.x - base.x) / 0.01, y: (p2.y - base.y) / 0.01 };
      const sl = Math.hypot(s.x, s.y) || 1, score = Math.abs((dx * s.x + dy * s.y) / (sl * len));
      if (!best || score > best.score) best = { a, l: hit.idx[a], s, score, angle: 0 };
    }
    return best;
  }
}
