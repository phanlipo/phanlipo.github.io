/* Shared map on a canvas (no library) – window.MapView. Used by every app with a map (map-measure, weather,
   fuel-prices, treasure-hunt); the app modules (MeasureMap, RadarMap, StationMap, HuntMap) only add their layers.
   Needs assets/shared/map-tiles.js before it (tiles, offline cache, attribution).

   What is shared here, so that every map behaves the same:
   - Web Mercator: MapView.project / unproject / metersPerPixel, view.toScreen / toLatLon / bounds (with rotation and
     the nearer copy of the world across the date line)
   - the view: setView, zoomAt, zoom, pan, fit; fractional zoom (tiles of the nearest level, scaled)
   - gestures: one finger / mouse pans, two fingers pinch, mouse wheel zooms around the pointer, a tap (moved less
     than 8 px, 4 px with a mouse) goes to onTap; keyboard on the canvas: arrows pan, +/- zoom, more keys via keys
   - drawing in layers, in order: each layer is { id, on?: () => bool, draw(env) }; env = { ctx, w, h, dark, col(name),
     view, tilesDrawn }. MapView.tileLayer(tiles) draws a MapTiles instance (dark mode: inverted, if wanted)
   - helpers for layers: MapView.placer (labels without overlap), scale (scale bar), pin, me (own position),
     ringsPath (areas from lat/lon rings), roundRect, nearest (which label a tap hit)

   const view = new MapView.View(canvas, {
     z, center, minZ, maxZ,                       // start view and limits
     dark: () => bool,                            // dark mode (Tools.theme.dark)
     onView({ user }),                            // after the view changed; user = by gesture, wheel or key
     onTap(p, { x, y, touch }),                   // a tap: p = { lat, lon }, x/y on the canvas
     grab(p, { touch }) → null | { move(p), end(p, moved), cancel() },  // the app takes a drag (e.g. a point)
     keys: { Enter(view), Delete(view), … },      // more keys on the canvas
   });
   view.use(MapView.tileLayer(tiles, { invertDark: true })).use({ id: 'radar', draw(env) { … } });
   view.rotation = 30;  // degrees: the map turned so that this heading is up (0 = north up) */
window.MapView = (function () {
  'use strict';
  const TILE = 256;
  const DARK_FILTER = 'invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.9)';

  function project(lat, lon, z) {
    const n = TILE * 2 ** z, s = Math.min(0.9999, Math.max(-0.9999, Math.sin(lat * Math.PI / 180)));
    return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  }
  function unproject(x, y, z) {
    const n = TILE * 2 ** z, k = Math.PI - 2 * Math.PI * y / n;
    const lon = ((x / n * 360 - 180 + 540) % 360) - 180;
    return { lat: 180 / Math.PI * Math.atan(Math.sinh(k)), lon };
  }
  const metersPerPixel = (lat, z) => 156543.03392 * Math.cos(lat * Math.PI / 180) / 2 ** z;
  // Turns a vector by deg degrees (clockwise on screen, y points down)
  function turn(x, y, deg) {
    if (!deg) return { x, y };
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { x: x * c - y * s, y: x * s + y * c };
  }
  const clampLat = lat => Math.max(-85, Math.min(85, lat));

  class View {
    constructor(canvas, o = {}) {
      this.cv = canvas; this.o = o; this.ctx = canvas.getContext('2d');
      this.minZ = o.minZ != null ? o.minZ : 2; this.maxZ = o.maxZ != null ? o.maxZ : 19;
      this.z = o.z != null ? o.z : 7; this.center = o.center || { lat: 51.2, lon: 10.4 };
      this.rotation = 0; this.layers = [];
      this.ptrs = new Map(); this.g = null;
      canvas.addEventListener('pointerdown', e => this.down(e));
      canvas.addEventListener('pointermove', e => this.moveP(e));
      canvas.addEventListener('pointerup', e => this.up(e));
      canvas.addEventListener('pointercancel', e => {
        this.ptrs.delete(e.pointerId);
        const g = this.g; this.g = null;
        if (g && g.grab) g.grab.cancel && g.grab.cancel();
        else if (g && g.moved) this.changed(true);
      });
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const dz = e.deltaMode ? -Math.sign(e.deltaY) * 0.5 : Math.max(-1, Math.min(1, -e.deltaY / 200));
        this.zoomAt(this.z + dz, e.clientX - r.left, e.clientY - r.top);
        this.changed(true);
      }, { passive: false });
      canvas.addEventListener('keydown', e => this.key(e));
      if ('ResizeObserver' in window) new ResizeObserver(() => this.draw()).observe(canvas);
    }
    /** Adds a layer on top of the others (returns the view, so calls can be chained) */
    use(layer) { this.layers.push(layer); return this; }
    layer(id) { return this.layers.find(l => l.id === id) || null; }

    /* ---------- coordinates ---------- */
    size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
    // Offset of a point from the centre in world pixels (the nearer copy of the world)
    delta(p, z = this.z) {
      const c = project(this.center.lat, this.center.lon, z), q = project(p.lat, p.lon, z), n = TILE * 2 ** z;
      let dx = q.x - c.x;
      if (dx > n / 2) dx -= n; else if (dx < -n / 2) dx += n;
      return { x: dx, y: q.y - c.y };
    }
    toScreen(p) {
      const { w, h } = this.size(), d = this.delta(p), v = turn(d.x, d.y, -this.rotation);
      return { x: w / 2 + v.x, y: h / 2 + v.y };
    }
    toLatLon(x, y) {
      const { w, h } = this.size(), c = project(this.center.lat, this.center.lon, this.z), v = turn(x - w / 2, y - h / 2, this.rotation);
      const p = unproject(c.x + v.x, c.y + v.y, this.z);
      return { lat: clampLat(p.lat), lon: p.lon };
    }
    /** Geographic corners of the view (margin in px beyond the edge) */
    bounds(margin = 0) {
      const { w, h } = this.size(), m = margin;
      return [this.toLatLon(-m, -m), this.toLatLon(w + m, -m), this.toLatLon(-m, h + m), this.toLatLon(w + m, h + m)];
    }
    /** Whether a lat/lon box [south, west, north, east] can be on screen (cheap test before drawing a shape) */
    sees(box, margin = 20) {
      const b = this.bounds(margin), lats = b.map(p => p.lat), lons = b.map(p => p.lon);
      return !(box[2] < Math.min(...lats) || box[0] > Math.max(...lats) || box[3] < Math.min(...lons) || box[1] > Math.max(...lons));
    }
    metersPerPixel() { return metersPerPixel(this.center.lat, this.z); }

    /* ---------- view ---------- */
    clampZ(z) { return Math.max(this.minZ, Math.min(this.maxZ, z)); }
    setView(p, z) {
      if (p) this.center = { lat: clampLat(p.lat), lon: p.lon };
      if (z != null) this.z = this.clampZ(z);
      this.draw(); this.changed(false);
    }
    // Zoom so that the point under (x, y) stays there
    zoomAt(z, x, y) {
      const p = this.toLatLon(x, y), { w, h } = this.size();
      this.z = this.clampZ(z);
      this.keepAt(p, x - w / 2, y - h / 2);
      this.draw();
    }
    keepAt(p, sx, sy) {
      const q = project(p.lat, p.lon, this.z), v = turn(sx, sy, this.rotation), c = unproject(q.x - v.x, q.y - v.y, this.z);
      this.center = { lat: clampLat(c.lat), lon: c.lon };
    }
    zoom(dz) { const { w, h } = this.size(); this.zoomAt(Math.round(this.z + dz), w / 2, h / 2); this.changed(true); }
    pan(dx, dy) {
      const c = project(this.center.lat, this.center.lon, this.z), v = turn(dx, dy, this.rotation), p = unproject(c.x - v.x, c.y - v.y, this.z);
      this.center = { lat: clampLat(p.lat), lon: p.lon };
      this.draw();
    }
    /** Shows all points with a margin (px), at most zoom maxZ; one point is centred at maxZ. whole: only whole zoom
        levels (sharp tiles). Returns false without points. */
    fit(points, { maxZ = this.maxZ, margin = 50, whole = false } = {}) {
      points = (points || []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon));
      if (!points.length) return false;
      const { w, h } = this.size(), mw = Math.max(40, w - 2 * margin), mh = Math.max(40, h - 2 * margin), r = -this.rotation;
      const ext = z => {
        const ps = points.map(p => { const q = project(p.lat, p.lon, z); return turn(q.x, q.y, r); });
        const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
        return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      };
      // fractional zoom: from the extent at zoom 0
      const e0 = ext(0), fz = Math.log2(Math.min(mw / Math.max(1e-9, e0.x1 - e0.x0), mh / Math.max(1e-9, e0.y1 - e0.y0)));
      const z = this.clampZ(whole ? Math.floor(Math.min(maxZ, fz)) : Math.min(maxZ, Math.floor(fz * 100) / 100)), e = ext(z);
      const m = turn((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, -r), c = unproject(m.x, m.y, z);
      this.z = z; this.center = { lat: clampLat(c.lat), lon: c.lon };
      this.draw(); this.changed(false);
      return true;
    }
    changed(user) { this.o.onView && this.o.onView({ user }); }

    /* ---------- gestures ---------- */
    local(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.cv.focus({ preventScroll: true });
      const p = this.local(e), touch = e.pointerType !== 'mouse';
      this.ptrs.set(e.pointerId, p);
      try { this.cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.ptrs.size === 2) { // second finger: pinch (a drag of the app is given up)
        if (this.g && this.g.grab) this.g.grab.cancel && this.g.grab.cancel();
        const [a, b] = [...this.ptrs.values()];
        this.g = { kind: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.z, moved: true,
          anchor: this.toLatLon((a.x + b.x) / 2, (a.y + b.y) / 2) };
        return;
      }
      if (this.ptrs.size > 2) return;
      const grab = this.o.grab ? this.o.grab(this.toLatLon(p.x, p.y), { x: p.x, y: p.y, touch }) : null;
      this.g = { kind: grab ? 'grab' : 'pan', grab, start: p, last: p, moved: false, slop: touch ? 8 : 4, touch };
    }
    moveP(e) {
      if (!this.ptrs.has(e.pointerId) || !this.g) return;
      const p = this.local(e), g = this.g;
      this.ptrs.set(e.pointerId, p);
      if (g.kind === 'pinch') {
        if (this.ptrs.size < 2) return;
        const [a, b] = [...this.ptrs.values()], { w, h } = this.size();
        const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
        this.z = this.clampZ(g.z0 + Math.log2(d / g.d0));
        this.keepAt(g.anchor, (a.x + b.x) / 2 - w / 2, (a.y + b.y) / 2 - h / 2);
        this.draw();
        return;
      }
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) < g.slop) return;
      g.moved = true;
      if (g.grab) g.grab.move(this.toLatLon(p.x, p.y), p);
      else this.pan(p.x - g.last.x, p.y - g.last.y);
      g.last = p;
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      const p = this.local(e), g = this.g;
      this.ptrs.delete(e.pointerId);
      if (!g) return;
      if (g.kind === 'pinch') {
        if (this.ptrs.size === 1) { const q = [...this.ptrs.values()][0]; this.g = { kind: 'pan', start: q, last: q, moved: true, slop: 0 }; }
        else if (!this.ptrs.size) { this.g = null; this.changed(true); }
        return;
      }
      if (this.ptrs.size) return;
      this.g = null;
      if (g.grab) { g.grab.end(this.toLatLon(p.x, p.y), g.moved, p); return; }
      if (g.moved) { this.changed(true); return; }
      this.tapAt(p.x, p.y, g.touch);
    }
    tapAt(x, y, touch = false) { if (this.o.onTap) this.o.onTap(this.toLatLon(x, y), { x, y, touch }); }
    key(e) {
      const k = e.key, step = 80, extra = this.o.keys && this.o.keys[k];
      if (k === 'ArrowLeft') this.pan(step, 0);
      else if (k === 'ArrowRight') this.pan(-step, 0);
      else if (k === 'ArrowUp') this.pan(0, step);
      else if (k === 'ArrowDown') this.pan(0, -step);
      else if (k === '+' || k === '=') { e.preventDefault(); this.zoom(1); return; }
      else if (k === '-' || k === '_') { e.preventDefault(); this.zoom(-1); return; }
      else if (extra) { e.preventDefault(); extra(this, e); return; }
      else return;
      e.preventDefault(); this.changed(true);
    }

    /* ---------- drawing ---------- */
    /** Draws on the next animation frame (several calls → one drawing) */
    redraw() { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this.draw()); }
    draw() {
      const cv = this.cv, dpr = window.devicePixelRatio || 1, { w, h } = this.size();
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const ctx = this.ctx, css = getComputedStyle(cv);
      const env = { ctx, w, h, dpr, view: this, dark: !!(this.o.dark && this.o.dark()), tilesDrawn: 0,
        col: n => css.getPropertyValue(n).trim() || '#888' };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = env.col('--surface-2'); ctx.fillRect(0, 0, w, h);
      for (const l of this.layers) {
        if (l.on && !l.on()) continue;
        ctx.save();
        try { l.draw(env); } finally { ctx.restore(); }
      }
    }
    /** Tiles of a MapTiles instance between the screen columns xa and xb (for a split view); → tiles drawn or coming */
    drawTiles(ctx, tiles, xa = 0, xb = this.size().w) {
      if (!tiles || !tiles.layer()) return 0;
      const range = () => {
        const { w, h } = this.size(), tz = Math.max(0, Math.min(MapTiles.MAX_TILE_Z, Math.round(this.z))), s = 2 ** (this.z - tz), n = 2 ** tz;
        const c = project(this.center.lat, this.center.lon, tz), R = this.rotation ? Math.hypot(w, h) / 2 : 0;
        const left = R ? -R : xa - w / 2, right = R ? R : xb - w / 2, top = R ? -R : -h / 2, bottom = R ? R : h / 2;
        return { w, h, tz, s, n, c, x0: Math.floor((c.x + left / s) / TILE), x1: Math.floor((c.x + right / s) / TILE),
          y0: Math.max(0, Math.floor((c.y + top / s) / TILE)), y1: Math.min(n - 1, Math.floor((c.y + bottom / s) / TILE)) };
      };
      const v = range(), size = TILE * v.s;
      const wanted = (z, x, y) => {
        const o = range();
        if (z !== o.tz || y < o.y0 || y > o.y1) return false;
        for (let tx = o.x0; tx <= o.x1; tx++) if (((tx % o.n) + o.n) % o.n === x) return true;
        return false;
      };
      ctx.save();
      if (this.rotation) { ctx.translate(v.w / 2, v.h / 2); ctx.rotate(-this.rotation * Math.PI / 180); ctx.translate(-v.w / 2, -v.h / 2); }
      let n = 0;
      for (let tx = v.x0; tx <= v.x1; tx++) for (let ty = v.y0; ty <= v.y1; ty++) {
        const st = tiles.draw(ctx, v.tz, ((tx % v.n) + v.n) % v.n, ty, v.w / 2 + (tx * TILE - v.c.x) * v.s, v.h / 2 + (ty * TILE - v.c.y) * v.s, size, () => this.redraw(), wanted);
        if (st !== 'none') n++;
      }
      ctx.restore();
      return n;
    }
  }

  /** Layer: the tiles of a MapTiles instance (tiles may be a function, for apps that switch instances).
      invertDark: dark map in dark mode (not for satellite images). Sets env.tilesDrawn. */
  function tileLayer(tiles, { invertDark = false, id = 'tiles' } = {}) {
    return {
      id,
      draw(env) {
        const t = typeof tiles === 'function' ? tiles() : tiles;
        if (!t || !t.layer()) return;
        if (invertDark && env.dark && 'filter' in env.ctx) env.ctx.filter = DARK_FILTER;
        env.tilesDrawn += env.view.drawTiles(env.ctx, t);
      },
    };
  }

  /* ---------- helpers for layers ---------- */
  /** Places labels without overlap: free(box) / take(box) / tryTake(box) with box = { x0, y0, x1, y1 } */
  function placer(pad = 2) {
    const taken = [];
    const free = b => !taken.some(o => b.x0 < o.x1 + pad && b.x1 > o.x0 - pad && b.y0 < o.y1 + pad && b.y1 > o.y0 - pad);
    return { free, take(b) { taken.push(b); return b; }, tryTake(b) { if (!free(b)) return false; taken.push(b); return true; }, boxes: taken };
  }
  /** Box nearest to (x, y) within max px (boxes = [{ x0, y0, x1, y1, … }]); null if none */
  function nearest(boxes, x, y, max = 12) {
    let best = null, bd = max + 1e-9;
    for (const b of boxes) {
      const d = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  /** Step of a scale bar at least minPx long: { m, px, label } */
  function scale(mpp, minPx = 70) {
    const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
    const m = steps.find(s => s / mpp >= minPx) || steps[steps.length - 1];
    return { m, px: m / mpp, label: m >= 1000 ? m / 1000 + ' km' : m + ' m' };
  }
  /** Scale bar with a light backing in the lower left corner; bottom = y of its lower edge */
  function drawScale(env, { bottom = env.h, minPx = 70, backing = true } = {}) {
    const { ctx, col } = env, s = scale(env.view.metersPerPixel(), minPx), b = bottom;
    ctx.font = '600 12px system-ui, sans-serif';
    if (backing) {
      const tw = Math.max(s.px, ctx.measureText(s.label).width) + 12;
      ctx.fillStyle = col('--surface'); ctx.globalAlpha = 0.85; ctx.fillRect(4, b - 32, tw, 28); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = col('--text'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, b - 14); ctx.lineTo(10, b - 10); ctx.lineTo(10 + s.px, b - 10); ctx.lineTo(10 + s.px, b - 14); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s.label, 10, b - 17);
    return s;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  /** Map pin with its point at (x, y): coloured drop with a dot */
  function pin(ctx, x, y, { fill = '#111827', stroke = '#ffffff', dot = stroke, size = 1 } = {}) {
    const cy = y - 14 * size;
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, cy, 7 * size, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(x, y); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(x, cy, 2.6 * size, 0, Math.PI * 2); ctx.fill();
  }
  /** Own position: blue dot (or arrow pointing up when the map is turned to the heading), accuracy circle in px */
  function me(ctx, x, y, { accPx = 0, arrow = false } = {}) {
    if (accPx) { ctx.fillStyle = 'rgba(37,99,235,.15)'; ctx.beginPath(); ctx.arc(x, y, Math.min(600, accPx), 0, 2 * Math.PI); ctx.fill(); }
    ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (arrow) { ctx.moveTo(x, y - 16); ctx.lineTo(x + 11, y + 11); ctx.lineTo(x, y + 5); ctx.lineTo(x - 11, y + 11); ctx.closePath(); ctx.lineJoin = 'round'; }
    else ctx.arc(x, y, 8, 0, 2 * Math.PI);
    ctx.stroke(); ctx.fill();
  }
  /** Path of rings on the view: each ring a flat array [lat, lon, lat, lon, …] (e.g. Float64Array) */
  function ringsPath(ctx, view, rings) {
    ctx.beginPath();
    for (const r of rings) for (let k = 0; k < r.length; k += 2) {
      const s = view.toScreen({ lat: r[k], lon: r[k + 1] });
      k ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y);
    }
  }

  return { View, TILE, DARK_FILTER, project, unproject, metersPerPixel, turn, tileLayer, placer, nearest, scale, drawScale, roundRect, pin, me, ringsPath };
})();
