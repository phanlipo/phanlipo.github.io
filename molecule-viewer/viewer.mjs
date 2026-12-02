// 3D view of the molecule viewer (three.js): atoms and bonds as instanced meshes (one draw call each, also for
// proteins with thousands of atoms), free turning like a trackball, pinch zoom, pan, tapping atoms, highlighting the
// chosen atoms and dashed measuring lines. No texts – the page (index.html) owns them. Architecture: README.md.
import * as THREE from '../assets/vendor/three/three.module.js';
import { element } from './elements.mjs';

export function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (_) { return false; }
}

const BALL = 0.27;          // ball-and-stick: atom radius = this × van der Waals radius
const BOND_R = 0.1;         // single bond in ball-and-stick
const MULTI_R = 0.06, MULTI_GAP = 0.16;
const STICK_R = 0.17;       // sticks: bonds and atoms
const MAX_MULTI = 2000;     // above this many atoms double bonds are drawn as one stick
const Y = new THREE.Vector3(0, 1, 0);

export class MolView {
  /** @param opts { onTap(atom|-1), onRender(), onLost() } */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x666677, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(0.5, 0.7, 1);
    this.camera.add(sun);
    this.scene.add(this.camera);
    this.root = new THREE.Group();            // turned by the user (quaternion), moved by panning
    this.scene.add(this.root);
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05 });
    this.selMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false });
    this.lineMat = new THREE.LineDashedMaterial({ dashSize: 0.18, gapSize: 0.12, depthTest: false, transparent: true });
    this.style = { mode: 'ball', hydrogens: true, multiple: true };
    this.model = null;
    this.sel = [];
    this.dist = 10; this.fitDist = 10;
    this.autoRotate = false;
    this.dirty = true;
    this.pointers = new Map();
    this.bindInput();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);
    this.resize();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; opts.onLost?.(); });
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /* ---------- Model ---------- */
  setModel(model) {
    this.model = model;
    this.sel = [];
    this.neighbours = model.z.map(() => []);
    for (const [a, b] of model.bonds) { this.neighbours[a].push(b); this.neighbours[b].push(a); }
    this.build();
    this.reset(false);
  }

  setStyle(s) {
    const old = JSON.stringify(this.style);
    Object.assign(this.style, s);
    if (this.model && JSON.stringify(this.style) !== old) { this.build(); this.fit(); }
  }

  visible(i) { return this.style.hydrogens || this.model.z[i] !== 1; }
  radius(i) {
    const m = this.style.mode;
    return m === 'space' ? element(this.model.z[i]).vdw : m === 'stick' ? STICK_R : BALL * element(this.model.z[i]).vdw;
  }
  atomPos(i, v = new THREE.Vector3()) { const p = this.model.pos; return v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); }

  build() {
    for (const m of [this.atoms, this.bonds]) if (m) { this.root.remove(m); m.geometry.dispose(); m.dispose?.(); }
    this.atoms = this.bonds = null;
    const { z, bonds } = this.model, n = z.length;
    const big = n > 3000, huge = n > 8000;
    const sphere = new THREE.SphereGeometry(1, huge ? 8 : big ? 12 : 28, huge ? 6 : big ? 9 : 20);
    this.atoms = new THREE.InstancedMesh(sphere, this.mat, n);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = this.visible(i) ? this.radius(i) : 0;
      mtx.compose(this.atomPos(i, v), q.identity(), s.set(r, r, r));
      this.atoms.setMatrixAt(i, mtx);
      this.atoms.setColorAt(i, c.setHex(element(z[i]).color));
    }
    this.atoms.computeBoundingSphere();
    this.root.add(this.atoms);

    if (this.style.mode !== 'space') {
      const multi = this.style.mode === 'ball' && this.style.multiple && n <= MAX_MULTI;
      const segs = [];   // [from atom, ax,ay,az, bx,by,bz, radius]
      const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), off = new THREE.Vector3();
      for (const [i, j, order] of bonds) {
        if (!this.visible(i) || !this.visible(j)) continue;
        this.atomPos(i, a); this.atomPos(j, b);
        const k = multi ? order : 1;
        if (k === 1) { segs.push([i, j, a.clone(), b.clone(), this.style.mode === 'stick' ? STICK_R : BOND_R]); continue; }
        this.offsetDir(i, j, a, b, off);
        const shifts = k === 2 ? [-0.5, 0.5] : [-1, 0, 1];
        for (const t of shifts) {
          d.copy(off).multiplyScalar(t * MULTI_GAP * (k === 2 ? 1 : 1.15));
          segs.push([i, j, a.clone().add(d), b.clone().add(d), MULTI_R]);
        }
      }
      const cyl = new THREE.CylinderGeometry(1, 1, 1, huge ? 5 : big ? 8 : 14, 1, true);
      this.bonds = new THREE.InstancedMesh(cyl, this.mat, Math.max(1, segs.length * 2));
      this.bonds.count = segs.length * 2;
      let k = 0;
      for (const [i, j, p, r2, rad] of segs) {
        const mid = p.clone().add(r2).multiplyScalar(0.5);
        for (const [from, to, atom] of [[p, mid, i], [mid, r2, j]]) {
          d.subVectors(to, from);
          const len = d.length();
          q.setFromUnitVectors(Y, d.normalize());
          mtx.compose(v.addVectors(from, to).multiplyScalar(0.5), q, s.set(rad, len, rad));
          this.bonds.setMatrixAt(k, mtx);
          this.bonds.setColorAt(k, c.setHex(element(z[atom]).color));
          k++;
        }
      }
      this.bonds.computeBoundingSphere();
      this.root.add(this.bonds);
    }
    this.updateSelection();
    this.dirty = true;
  }

  // Direction to shift the lines of a double/triple bond: in the plane of a neighbouring atom (rings, C=O groups)
  offsetDir(i, j, a, b, out) {
    const d = new THREE.Vector3().subVectors(b, a).normalize();
    const ref = this.neighbours[i].find(x => x !== j) ?? this.neighbours[j].find(x => x !== i);
    if (ref != null) {
      this.atomPos(ref, out).sub(this.neighbours[i].includes(ref) ? a : b);
      out.addScaledVector(d, -out.dot(d));
      if (out.lengthSq() > 1e-6) return out.normalize();
    }
    out.set(0, 0, 1).cross(d);
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0).cross(d);
    return out.normalize();
  }

  /* ---------- Selection and measuring lines ---------- */
  setSelection(list, color) {
    this.sel = list.slice();
    if (color != null) { this.selMat.color.set(color); this.lineMat.color.set(color); }
    this.updateSelection();
  }
  updateSelection() {
    if (this.selMesh) { this.root.remove(this.selMesh); this.selMesh.geometry.dispose(); this.selMesh = null; }
    if (this.line) { this.root.remove(this.line); this.line.geometry.dispose(); this.line = null; }
    if (!this.model || !this.sel.length) { this.dirty = true; return; }
    this.selMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), this.selMat, this.sel.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    this.sel.forEach((i, k) => {
      const r = Math.max(this.radius(i), 0.2) * 1.25 + 0.12;
      this.selMesh.setMatrixAt(k, mtx.compose(this.atomPos(i, v), q, s.set(r, r, r)));
    });
    this.selMesh.renderOrder = 2;
    this.root.add(this.selMesh);
    if (this.sel.length > 1) {
      const pts = this.sel.map(i => this.atomPos(i));
      this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.lineMat);
      this.line.computeLineDistances();
      this.line.renderOrder = 3;
      this.root.add(this.line);
    }
    this.dirty = true;
  }

  /* ---------- Camera ---------- */
  radiusOfModel() {
    let r = 0.5;
    const v = new THREE.Vector3();
    for (let i = 0; i < this.model.z.length; i++) if (this.visible(i)) r = Math.max(r, this.atomPos(i, v).length() + this.radius(i));
    return r;
  }
  fit() {
    if (!this.model) return;
    const r = this.radiusOfModel(), aspect = this.camera.aspect || 1;
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const fovMin = aspect < 1 ? Math.atan(Math.tan(half) * aspect) : half;
    this.fitDist = r / Math.sin(fovMin) * 1.08;
  }
  reset(animate = true) {
    this.fit();
    this.goal = { q: new THREE.Quaternion(), dist: this.fitDist, pan: new THREE.Vector3() };
    if (!animate || !this.model) { this.root.quaternion.identity(); this.root.position.set(0, 0, 0); this.dist = this.fitDist; this.goal = null; }
    this.dirty = true;
  }
  zoom(f) { this.goal = null; this.dist = THREE.MathUtils.clamp(this.dist * f, this.fitDist * 0.08, this.fitDist * 4); this.dirty = true; }
  rotate(dx, dy) {
    const len = Math.hypot(dx, dy);
    if (!len) return;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy / len, dx / len, 0), len);
    this.root.quaternion.premultiply(q);
    this.goal = null; this.dirty = true;
  }
  pan(dx, dy) {
    // pixels → world units at the distance of the molecule
    const h = 2 * this.dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const k = h / (this.canvas.clientHeight || 1);
    this.root.position.x += dx * k; this.root.position.y -= dy * k;
    this.goal = null; this.dirty = true;
  }

  /** Screen position of an atom (CSS pixels in the canvas) and whether it is in front of the camera */
  project(i) {
    const v = this.atomPos(i).applyMatrix4(this.root.matrixWorld).project(this.camera);
    return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight, z: v.z, front: v.z < 1 };
  }

  /** The atom under a point (CSS pixels in the canvas), or -1 */
  pick(x, y) {
    if (!this.model || !this.atoms) return -1;
    const ndc = new THREE.Vector2(x / this.canvas.clientWidth * 2 - 1, -(y / this.canvas.clientHeight) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    this.root.updateMatrixWorld();
    const hit = ray.intersectObject(this.atoms, false).find(h => this.visible(h.instanceId));
    if (hit) return hit.instanceId;
    // A little tolerance for small atoms (sticks, hydrogens): the nearest atom within 16 px
    let best = -1, bestD = 16 * 16;
    for (let i = 0; i < this.model.z.length; i++) {
      if (!this.visible(i)) continue;
      const p = this.project(i);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (p.front && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  /* ---------- Input: one finger turns, two fingers zoom and move, mouse wheel zooms, right button moves ---------- */
  bindInput() {
    const cv = this.canvas;
    let last = null, start = null, moved = false, pinch = null;
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture?.(e.pointerId);
      this.pointers.set(e.pointerId, pt(e));
      if (this.pointers.size === 1) { start = last = pt(e); moved = false; this.panMode = e.button === 2 || e.shiftKey; }
      else { pinch = null; moved = true; }
    });
    cv.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = pt(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 1 && last) {
        if (Math.hypot(p.x - start.x, p.y - start.y) > 6) moved = true;
        if (moved) {
          if (this.panMode) this.pan(p.x - last.x, p.y - last.y);
          else this.rotate((p.x - last.x) * 0.009, (p.y - last.y) * 0.009);
        }
        last = p;
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (pinch) { this.zoom(pinch.d / Math.max(d, 1)); this.pan(c.x - pinch.c.x, c.y - pinch.c.y); }
        pinch = { d, c };
      }
    });
    const up = e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (!this.pointers.size) {
        if (!moved && start) this.opts.onTap?.(this.pick(start.x, start.y));
        last = start = pinch = null;
      } else { pinch = null; const p = [...this.pointers.values()][0]; last = start = p; }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', e => { moved = true; up(e); });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
      if (k) { this.rotate(k[0], k[1]); e.preventDefault(); }
      else if (e.key === '+' || e.key === '=') { this.zoom(0.85); e.preventDefault(); }
      else if (e.key === '-') { this.zoom(1 / 0.85); e.preventDefault(); }
    });
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const old = this.fitDist;
    this.fit();
    if (old && this.fitDist) this.dist *= this.fitDist / old;
    this.dirty = true;
  }

  loop(t) {
    requestAnimationFrame(this.loop);
    if (this.lost || !this.model) return;
    const dt = Math.min(0.05, (t - (this.lastT || t)) / 1000);
    this.lastT = t;
    if (this.goal) {
      const k = 1 - Math.pow(0.0005, dt);
      this.root.quaternion.slerp(this.goal.q, k);
      this.root.position.lerp(this.goal.pan, k);
      this.dist += (this.goal.dist - this.dist) * k;
      if (this.root.quaternion.angleTo(this.goal.q) < 1e-3 && Math.abs(this.goal.dist - this.dist) < 1e-3 * this.goal.dist) {
        this.root.quaternion.copy(this.goal.q); this.dist = this.goal.dist; this.root.position.copy(this.goal.pan); this.goal = null;
      }
      this.dirty = true;
    }
    if (this.autoRotate && !this.pointers.size) {
      this.root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, dt * 0.6));
      this.dirty = true;
    }
    if (this.dirty) this.render();
  }

  render() {
    this.dirty = false;
    this.camera.position.set(0, 0, this.dist);
    this.camera.near = Math.max(0.05, this.dist / 200);
    this.camera.far = this.dist * 4 + 100;
    this.camera.updateProjectionMatrix();
    this.root.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
    this.opts.onRender?.();
  }

  /** Picture of the view on a background colour (2D canvas, drawn at once while the WebGL picture is still there) */
  snapshot(background) {
    this.render();
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d');
    g.fillStyle = background; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(this.canvas, 0, 0);
    return c;
  }
}
