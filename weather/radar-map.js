/* Rain radar map (no library) – window.RadarMap.
   OpenStreetMap tiles (assets/shared/map-tiles.js, cache "weather:tiles", only after the user switched the map on)
   on a canvas in Web Mercator, the radar frame on top (Radar grid → screen per pixel, see overlay()), the edge of the
   radar area dashed and the chosen place as a pin. In dark mode the tiles are drawn inverted (dark map), the radar
   colours stay. Gestures: one finger / mouse pans, two fingers pinch, mouse wheel zooms around the pointer; keyboard on
   the canvas: arrows pan, +/- zoom.
   new RadarMap(canvas, { frame: () => frame | null, grid: () => ({ bbox, step }) | null, place: () => { lat, lon } | null,
     dark: () => bool, onView() }) */
window.RadarMap = (function () {
  'use strict';
  const TILE = 256, MIN_Z = 5, MAX_Z = 13, MAX_TILE_Z = MapTiles.MAX_TILE_Z, CACHE = 'weather:tiles';
  let onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });

  function project(lat, lon, z) {
    const n = TILE * 2 ** z, s = Math.min(0.9999, Math.max(-0.9999, Math.sin(lat * Math.PI / 180)));
    return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  }
  function unproject(x, y, z) {
    const n = TILE * 2 ** z, k = Math.PI - 2 * Math.PI * y / n;
    return { lat: 180 / Math.PI * Math.atan(Math.sinh(k)), lon: x / n * 360 - 180 };
  }
  // RGBA (little endian as Uint32) of the colour levels, slightly transparent so the map shows through
  const PALETTE = new Uint32Array(Radar.COLORS.length + 1);
  Radar.COLORS.forEach((c, i) => {
    const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    PALETTE[i + 1] = ((i < 2 ? 170 : 205) << 24 | b << 16 | g << 8 | r) >>> 0;
  });
  // Edge of the radar grid as geographic points (dashed line on the map)
  const EDGE = (() => {
    const pts = [], C = Radar.COLS - 0.5, R = Radar.ROWS - 0.5;
    for (let x = -0.5; x < C; x += 50) pts.push(Radar.toLatLon(x, -0.5));
    for (let y = -0.5; y < R; y += 50) pts.push(Radar.toLatLon(C, y));
    for (let x = C; x > -0.5; x -= 50) pts.push(Radar.toLatLon(x, R));
    for (let y = R; y > -0.5; y -= 50) pts.push(Radar.toLatLon(-0.5, y));
    return pts;
  })();

  class RadarMap {
    constructor(canvas, app) {
      this.cv = canvas; this.app = app; this.ctx = canvas.getContext('2d');
      this.z = 7; this.center = { lat: 51.2, lon: 10.4 };
      this.ptrs = new Map(); this.g = null; this.map = null; this.key = '';
      this.off = document.createElement('canvas');
      canvas.addEventListener('pointerdown', e => this.down(e));
      canvas.addEventListener('pointermove', e => this.moveP(e));
      canvas.addEventListener('pointerup', e => this.up(e));
      canvas.addEventListener('pointercancel', e => { this.ptrs.delete(e.pointerId); this.g = null; this.changed(); });
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const dz = e.deltaMode ? -Math.sign(e.deltaY) * 0.5 : Math.max(-1, Math.min(1, -e.deltaY / 200));
        this.zoomAt(this.z + dz, e.clientX - r.left, e.clientY - r.top);
        this.changed();
      }, { passive: false });
      canvas.addEventListener('keydown', e => this.key_(e));
      if ('ResizeObserver' in window) new ResizeObserver(() => this.draw()).observe(canvas);
    }
    size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
    toScreen(p) {
      const { w, h } = this.size(), c = project(this.center.lat, this.center.lon, this.z), q = project(p.lat, p.lon, this.z);
      return { x: w / 2 + q.x - c.x, y: h / 2 + q.y - c.y };
    }
    toLatLon(x, y) {
      const { w, h } = this.size(), c = project(this.center.lat, this.center.lon, this.z);
      return unproject(c.x + x - w / 2, c.y + y - h / 2, this.z);
    }
    // Geographic corners of the view (for the radar request)
    bounds() { const { w, h } = this.size(); return [this.toLatLon(0, 0), this.toLatLon(w, 0), this.toLatLon(0, h), this.toLatLon(w, h)]; }
    setView(p, z) {
      if (p) this.center = { lat: Math.max(-80, Math.min(80, p.lat)), lon: p.lon };
      if (z != null) this.z = Math.max(MIN_Z, Math.min(MAX_Z, z));
      this.draw();
    }
    zoomAt(z, x, y) {
      z = Math.max(MIN_Z, Math.min(MAX_Z, z));
      const p = this.toLatLon(x, y), { w, h } = this.size();
      this.z = z;
      const q = project(p.lat, p.lon, z);
      this.center = unproject(q.x - (x - w / 2), q.y - (y - h / 2), z);
      this.draw();
    }
    zoom(dz) { const { w, h } = this.size(); this.zoomAt(Math.round(this.z + dz), w / 2, h / 2); this.changed(); }
    pan(dx, dy) {
      const c = project(this.center.lat, this.center.lon, this.z);
      this.center = unproject(c.x - dx, c.y - dy, this.z);
      this.center.lat = Math.max(-80, Math.min(80, this.center.lat));
      this.draw();
    }
    changed() { this.app.onView && this.app.onView(); }
    local(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.cv.focus({ preventScroll: true });
      const p = this.local(e);
      this.ptrs.set(e.pointerId, p);
      try { this.cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()];
        this.g = { kind: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.z, anchor: this.toLatLon((a.x + b.x) / 2, (a.y + b.y) / 2) };
      } else if (this.ptrs.size === 1) this.g = { kind: 'pan', last: p };
    }
    moveP(e) {
      if (!this.ptrs.has(e.pointerId) || !this.g) return;
      const p = this.local(e);
      this.ptrs.set(e.pointerId, p);
      const g = this.g;
      if (g.kind === 'pinch') {
        if (this.ptrs.size < 2) return;
        const [a, b] = [...this.ptrs.values()];
        const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        this.z = Math.max(MIN_Z, Math.min(MAX_Z, g.z0 + Math.log2(d / g.d0)));
        const q = project(g.anchor.lat, g.anchor.lon, this.z), { w, h } = this.size();
        this.center = unproject(q.x - (mx - w / 2), q.y - (my - h / 2), this.z);
        this.draw();
      } else { this.pan(p.x - g.last.x, p.y - g.last.y); g.last = p; }
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.delete(e.pointerId);
      if (this.ptrs.size === 1) { this.g = { kind: 'pan', last: [...this.ptrs.values()][0] }; return; }
      if (!this.ptrs.size) { this.g = null; this.changed(); }
    }
    key_(e) {
      const k = e.key, step = 80;
      if (k === 'ArrowLeft') this.pan(step, 0);
      else if (k === 'ArrowRight') this.pan(-step, 0);
      else if (k === 'ArrowUp') this.pan(0, step);
      else if (k === 'ArrowDown') this.pan(0, -step);
      else if (k === '+' || k === '=') { this.zoom(1); e.preventDefault(); return; }
      else if (k === '-' || k === '_') { this.zoom(-1); e.preventDefault(); return; }
      else return;
      e.preventDefault(); this.changed();
    }

    /* Index of the radar cell under every pixel of the (half resolution) overlay; -1 outside the loaded box.
       The projection is smooth, so grid coordinates are computed on a lattice every 8 pixels and interpolated. */
    overlayMap(ow, oh, grid) {
      const key = [ow, oh, this.z.toFixed(4), this.center.lat.toFixed(6), this.center.lon.toFixed(6), grid.bbox.join(','), grid.step].join('|');
      if (key === this.key && this.map) return this.map;
      const [t, l, b, r] = grid.bbox, st = grid.step, W = Math.ceil((r - l + 1) / st), H = Math.ceil((b - t + 1) / st);
      const L = 8, lw = Math.ceil(ow / L) + 1, lh = Math.ceil(oh / L) + 1, gx = new Float64Array(lw * lh), gy = new Float64Array(lw * lh);
      const sx = this.size().w / ow, sy = this.size().h / oh;
      for (let v = 0; v < lh; v++) for (let u = 0; u < lw; u++) {
        const p = this.toLatLon((u * L + 0.5) * sx, (v * L + 0.5) * sy), g = Radar.toGrid(p.lat, p.lon);
        gx[v * lw + u] = g.x; gy[v * lw + u] = g.y;
      }
      const map = new Int32Array(ow * oh);
      for (let y = 0; y < oh; y++) {
        const v = Math.floor(y / L), fy = (y - v * L) / L;
        for (let x = 0; x < ow; x++) {
          const u = Math.floor(x / L), fx = (x - u * L) / L, i = v * lw + u;
          const X = (gx[i] * (1 - fx) + gx[i + 1] * fx) * (1 - fy) + (gx[i + lw] * (1 - fx) + gx[i + lw + 1] * fx) * fy;
          const Y = (gy[i] * (1 - fx) + gy[i + 1] * fx) * (1 - fy) + (gy[i + lw] * (1 - fx) + gy[i + lw + 1] * fx) * fy;
          const col = Math.round(X) - l, row = Math.round(Y) - t;
          map[y * ow + x] = col < 0 || row < 0 || col > r - l || row > b - t ? -1 : ((row / st) | 0) * W + ((col / st) | 0);
        }
      }
      this.key = key; this.map = map; this.mapH = H;
      return map;
    }
    overlay(ctx, w, h) {
      const frame = this.app.frame(), grid = this.app.grid();
      if (!frame || !grid) return;
      const ow = Math.max(1, Math.ceil(w / 2)), oh = Math.max(1, Math.ceil(h / 2));
      const map = this.overlayMap(ow, oh, grid);
      if (this.off.width !== ow || this.off.height !== oh) { this.off.width = ow; this.off.height = oh; this.img = null; }
      const octx = this.off.getContext('2d');
      if (!this.img) this.img = octx.createImageData(ow, oh);
      const px = new Uint32Array(this.img.data.buffer), lv = frame.levels;
      for (let i = 0; i < px.length; i++) { const k = map[i]; px[i] = k < 0 ? 0 : PALETTE[lv[k]]; }
      octx.putImageData(this.img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, 0, 0, w, h);
    }
    draw() {
      const cv = this.cv, dpr = window.devicePixelRatio || 1, { w, h } = this.size();
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const ctx = this.ctx, css = getComputedStyle(cv), col = n => css.getPropertyValue(n).trim() || '#888';
      const dark = this.app.dark && this.app.dark();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col('--surface-2'); ctx.fillRect(0, 0, w, h);
      if (tiles.layer()) {
        if (dark && 'filter' in ctx) ctx.filter = 'invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.9)';
        this.drawTiles(ctx, w, h);
        if ('filter' in ctx) ctx.filter = 'none';
      }
      this.overlay(ctx, w, h);
      // Edge of the radar area
      ctx.save();
      ctx.setLineDash([6, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5;
      ctx.beginPath(); EDGE.forEach((p, i) => { const s = this.toScreen(p); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); ctx.stroke();
      ctx.restore();
      const place = this.app.place();
      if (place) {
        const s = this.toScreen(place);
        ctx.fillStyle = dark ? '#ffffff' : '#111827'; ctx.strokeStyle = dark ? '#111827' : '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s.x, s.y - 14, 7, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(s.x, s.y); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.fillStyle = dark ? '#111827' : '#ffffff'; ctx.beginPath(); ctx.arc(s.x, s.y - 14, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawTiles(ctx, w, h) {
      const tz = Math.max(0, Math.min(MAX_TILE_Z, Math.round(this.z))), s = 2 ** (this.z - tz), n = 2 ** tz, size = TILE * s;
      const c = project(this.center.lat, this.center.lon, tz);
      const x0 = Math.floor((c.x - w / 2 / s) / TILE), x1 = Math.floor((c.x + w / 2 / s) / TILE);
      const y0 = Math.max(0, Math.floor((c.y - h / 2 / s) / TILE)), y1 = Math.min(n - 1, Math.floor((c.y + h / 2 / s) / TILE));
      const redraw = () => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this.draw()); };
      const wanted = (z, x, y) => {
        const tz2 = Math.max(0, Math.min(MAX_TILE_Z, Math.round(this.z)));
        if (z !== tz2) return false;
        const s2 = 2 ** (this.z - tz2), c2 = project(this.center.lat, this.center.lon, tz2), { w: W, h: H } = this.size();
        return x >= Math.floor((c2.x - W / 2 / s2) / TILE) && x <= Math.floor((c2.x + W / 2 / s2) / TILE) &&
          y >= Math.floor((c2.y - H / 2 / s2) / TILE) && y <= Math.floor((c2.y + H / 2 / s2) / TILE);
      };
      for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
        const wx = ((tx % n) + n) % n;
        tiles.draw(ctx, tz, wx, ty, w / 2 + (tx * TILE - c.x) * s, h / 2 + (ty * TILE - c.y) * s, size, redraw, wanted);
      }
    }
  }

  return {
    Map: RadarMap, CACHE, project, unproject,
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
