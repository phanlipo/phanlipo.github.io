/* Map view for measuring (no library) – window.MeasureMap.
   Map or satellite tiles on a canvas (Web Mercator), the measured line or area on top, the own position as a dot.
   Tiles come from assets/shared/map-tiles.js and only from the layer the user switched on (setSource('osm' | 'sat' |
   'wb' | null), setRelease for the Wayback version, setRoads for roads and names over the satellite image).
   OpenStreetMap tiles stay in the cache "map-measure:tiles" for offline use, Esri images only in memory. Without
   tiles a grid with the scale step is drawn.
   Compare (setCompare(true) with the layer 'wb'): the earlier image left of a divider, today's satellite image right
   of it. The divider (map.split, 0 … 1 of the width) is dragged on the map; app.onSplit(split) reports it.
   Zoom is fractional: tiles of the nearest zoom level are scaled; while they load, tiles of coarser levels that are
   already in memory fill the gaps.
   Touch: one finger pans; a tap adds a point; dragging a point moves it; a tap on a point selects it; the small
   circle in the middle of an edge inserts a point there (tap or drag). Two fingers pinch-zoom. Mouse wheel zooms
   around the pointer. Keyboard on the canvas: arrows pan, +/- zoom, Enter adds a point at the centre cross.
   The app owns the points: new MeasureMap(canvas, { shape: () => ({ points, closed, selected }), add(p),
   insert(i, p), move(i, p), begin(), commit(), select(i), onView() }).
   Kept places and tracks: app.overlay() → { tracks: [{ id, pts: [[lat, lon, …]], color, selected }],
   places: [{ id, lat, lon, name, selected }] }; a tap that hits no point of the measurement goes to app.tap(p,
   { x, y, touch }) (if given, else app.add(p)); map.itemAt(x, y, touch) says which place or track is there. */
window.MeasureMap = (function () {
  'use strict';

  const TILE = 256, MIN_Z = 2, MAX_Z = 21, MAX_TILE_Z = MapTiles.MAX_TILE_Z;
  const CACHE = 'map-measure:tiles';
  // Tiles (OSM, Esri satellite with roads and names) come from the shared module assets/shared/map-tiles.js
  let onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });
  // right of the divider when comparing: today's satellite image
  const tilesB = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });
  const comparing = () => tiles.layer() === 'wb' && tilesB.layer() === 'sat';

  function project(lat, lon, z) {
    const n = TILE * 2 ** z, s = Math.min(0.9999, Math.max(-0.9999, Math.sin(lat * Math.PI / 180)));
    return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  }
  function unproject(x, y, z) {
    const n = TILE * 2 ** z, k = Math.PI - 2 * Math.PI * y / n;
    let lon = x / n * 360 - 180;
    lon = ((lon + 540) % 360) - 180;
    return { lat: 180 / Math.PI * Math.atan(Math.sinh(k)), lon };
  }
  const metersPerPixel = (lat, z) => 156543.03392 * Math.cos(lat * Math.PI / 180) / 2 ** z;

  class MeasureMap {
    constructor(canvas, app) {
      this.cv = canvas; this.app = app;
      this.ctx = canvas.getContext('2d');
      this.z = 6; this.center = { lat: 51.16, lon: 10.45 };
      this.me = null; this.labels = true; this.color = '#0f766e';
      this.split = 0.5; this.splitLabels = ['', ''];
      this.ptrs = new Map(); this.g = null;
      canvas.addEventListener('pointerdown', e => this.down(e));
      canvas.addEventListener('pointermove', e => this.moveP(e));
      canvas.addEventListener('pointerup', e => this.up(e));
      canvas.addEventListener('pointercancel', e => { this.ptrs.delete(e.pointerId); this.endGesture(); });
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const dz = e.deltaMode ? -Math.sign(e.deltaY) * 0.5 : Math.max(-1, Math.min(1, -e.deltaY / 200));
        this.zoomAt(this.z + dz, e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      canvas.addEventListener('keydown', e => this.key(e));
      if ('ResizeObserver' in window) new ResizeObserver(() => this.draw()).observe(canvas);
    }

    /* ---------- coordinates ---------- */
    size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
    toScreen(p) {
      const { w, h } = this.size(), c = project(this.center.lat, this.center.lon, this.z), q = project(p.lat, p.lon, this.z);
      const n = TILE * 2 ** this.z;
      let dx = q.x - c.x;
      if (dx > n / 2) dx -= n; else if (dx < -n / 2) dx += n; // the nearer copy of the world
      return { x: w / 2 + dx, y: h / 2 + q.y - c.y };
    }
    toLatLon(x, y) {
      const { w, h } = this.size(), c = project(this.center.lat, this.center.lon, this.z);
      const p = unproject(c.x + x - w / 2, c.y + y - h / 2, this.z);
      return { lat: Math.max(-85, Math.min(85, p.lat)), lon: p.lon };
    }
    local(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    /* ---------- view ---------- */
    setView(p, z) {
      if (p) this.center = { lat: Math.max(-85, Math.min(85, p.lat)), lon: p.lon };
      if (z != null) this.z = Math.max(MIN_Z, Math.min(MAX_Z, z));
      this.draw(); this.app.onView && this.app.onView();
    }
    zoomAt(z, x, y) {
      z = Math.max(MIN_Z, Math.min(MAX_Z, z));
      const p = this.toLatLon(x, y);
      this.z = z;
      // keep p under (x, y)
      const q = project(p.lat, p.lon, z), { w, h } = this.size();
      this.center = unproject(q.x - (x - w / 2), q.y - (y - h / 2), z);
      this.draw(); this.app.onView && this.app.onView();
    }
    zoom(dz) { const { w, h } = this.size(); this.zoomAt(Math.round(this.z + dz), w / 2, h / 2); }
    pan(dx, dy) {
      const c = project(this.center.lat, this.center.lon, this.z);
      this.center = unproject(c.x - dx, c.y - dy, this.z);
      this.center.lat = Math.max(-85, Math.min(85, this.center.lat));
      this.draw();
    }
    // Shows all points with a margin (at most zoom maxZ)
    fit(points, maxZ) {
      if (!points.length) return;
      const { w, h } = this.size();
      if (points.length === 1) return this.setView(points[0], Math.max(this.z, Math.min(maxZ || 18, 17)));
      const mw = Math.max(60, w - 100), mh = Math.max(60, h - 100);
      let z = maxZ || 19;
      for (; z > MIN_Z; z--) {
        const ps = points.map(p => project(p.lat, p.lon, z));
        const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
        if (Math.max(...xs) - Math.min(...xs) <= mw && Math.max(...ys) - Math.min(...ys) <= mh) break;
      }
      const ps = points.map(p => project(p.lat, p.lon, z));
      const mx = (Math.max(...ps.map(p => p.x)) + Math.min(...ps.map(p => p.x))) / 2;
      const my = (Math.max(...ps.map(p => p.y)) + Math.min(...ps.map(p => p.y))) / 2;
      this.setView(unproject(mx, my, z), z);
    }

    /* ---------- hit tests ---------- */
    hit(x, y, touch) {
      const s = this.app.shape(), pts = s.points.map(p => this.toScreen(p));
      const rv = touch ? 24 : 12, rm = touch ? 18 : 10;
      let best = null, bd = Infinity;
      pts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d <= rv && d < bd) { bd = d; best = { kind: 'vertex', i }; } });
      if (best) return best;
      for (const m of this.mids(s, pts)) {
        const d = Math.hypot(m.x - x, m.y - y);
        if (d <= rm && d < bd) { bd = d; best = { kind: 'mid', i: m.i, p: m }; }
      }
      return best;
    }
    // Middle of every edge that is long enough on screen to grab (i = index the new point gets)
    mids(s, pts) {
      const out = [], n = pts.length, edges = s.closed && n > 2 ? n : n - 1;
      for (let i = 0; i < edges; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if (Math.hypot(b.x - a.x, b.y - a.y) >= 56) out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, i: i + 1 });
      }
      return out;
    }

    /* ---------- pointer gestures ---------- */
    down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.cv.focus({ preventScroll: true });
      const p = this.local(e);
      this.ptrs.set(e.pointerId, p);
      try { this.cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.ptrs.size === 2) { // second finger: pinch (cancels a drag of a point)
        if (this.g && this.g.dragging) this.app.commit();
        const [a, b] = [...this.ptrs.values()];
        this.g = { kind: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.z, moved: true,
          anchor: this.toLatLon((a.x + b.x) / 2, (a.y + b.y) / 2) };
        return;
      }
      if (this.ptrs.size > 2) return;
      const touch = e.pointerType !== 'mouse', h = this.hit(p.x, p.y, touch);
      const onSplit = !h && comparing() && Math.abs(p.x - this.size().w * this.split) <= (touch ? 24 : 12);
      this.g = { kind: onSplit ? 'split' : h ? h.kind : 'pan', i: h ? h.i : -1, start: p, last: p, moved: false, dragging: false };
    }
    moveP(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      const p = this.local(e);
      this.ptrs.set(e.pointerId, p);
      const g = this.g;
      if (!g) return;
      if (g.kind === 'pinch') {
        if (this.ptrs.size < 2) return;
        const [a, b] = [...this.ptrs.values()];
        const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const z = Math.max(MIN_Z, Math.min(MAX_Z, g.z0 + Math.log2(d / g.d0)));
        this.z = z;
        const q = project(g.anchor.lat, g.anchor.lon, z), { w, h } = this.size();
        this.center = unproject(q.x - (mx - w / 2), q.y - (my - h / 2), z);
        this.draw();
        return;
      }
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) < (e.pointerType === 'mouse' ? 4 : 8)) return;
      if (!g.moved) {
        g.moved = true;
        if (g.kind === 'mid') { this.app.begin(); this.app.insert(g.i, this.toLatLon(p.x, p.y)); g.kind = 'vertex'; g.dragging = true; }
        else if (g.kind === 'vertex') { this.app.begin(); g.dragging = true; }
        if (g.dragging) this.app.select(g.i);
      }
      if (g.kind === 'split') { this.setSplit(p.x / this.size().w); this.app.onSplit && this.app.onSplit(this.split); }
      else if (g.kind === 'vertex') { this.app.move(g.i, this.toLatLon(p.x, p.y)); this.draw(); }
      else { this.pan(p.x - g.last.x, p.y - g.last.y); }
      g.last = p;
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      const p = this.local(e);
      this.ptrs.delete(e.pointerId);
      const g = this.g;
      if (!g) return;
      if (g.kind === 'pinch') { if (!this.ptrs.size) this.endGesture(); else this.g = { kind: 'pan', start: [...this.ptrs.values()][0], last: [...this.ptrs.values()][0], moved: true }; return; }
      if (this.ptrs.size) return;
      this.g = null;
      if (g.dragging) { this.app.commit(); return; }
      if (g.kind === 'split') return;
      if (g.moved) { this.app.onView && this.app.onView(); return; }
      if (g.kind === 'vertex') this.app.select(this.app.shape().selected === g.i ? -1 : g.i);
      else if (g.kind === 'mid') { this.app.begin(); this.app.insert(g.i, this.toLatLon(g.start.x, g.start.y)); this.app.select(g.i); this.app.commit(); }
      else if (this.app.tap) this.app.tap(this.toLatLon(p.x, p.y), { x: p.x, y: p.y, touch: e.pointerType !== 'mouse' });
      else this.app.add(this.toLatLon(p.x, p.y));
    }
    // The kept place or track under a screen position: places first (the pin above its point), then track lines
    itemAt(x, y, touch) {
      const o = this.app.overlay ? this.app.overlay() : null;
      if (!o) return null;
      let best = null, bd = touch ? 24 : 14;
      for (const pl of o.places || []) {
        const q = this.toScreen(pl), d = Math.min(Math.hypot(q.x - x, q.y - 15 - y), Math.hypot(q.x - x, q.y - y));
        if (d < bd) { bd = d; best = { kind: 'place', id: pl.id }; }
      }
      if (best) return best;
      bd = touch ? 16 : 9;
      for (const t of o.tracks || []) {
        if (!t.id) continue;
        let a = null;
        for (const p of t.pts) {
          const b = this.toScreen({ lat: p[0], lon: p[1] });
          if (a) {
            const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
            const u = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
            const d = Math.hypot(x - a.x - u * dx, y - a.y - u * dy);
            if (d < bd) { bd = d; best = { kind: 'track', id: t.id }; }
          }
          a = b;
        }
      }
      return best;
    }
    setSplit(v) { this.split = Math.max(0.05, Math.min(0.95, v)); this.draw(); }
    endGesture() { if (this.g && this.g.dragging) this.app.commit(); this.g = null; this.app.onView && this.app.onView(); }
    key(e) {
      const step = 80, k = e.key;
      if (k === 'ArrowLeft') this.pan(step, 0);
      else if (k === 'ArrowRight') this.pan(-step, 0);
      else if (k === 'ArrowUp') this.pan(0, step);
      else if (k === 'ArrowDown') this.pan(0, -step);
      else if (k === '+' || k === '=') this.zoom(1);
      else if (k === '-' || k === '_') this.zoom(-1);
      else if (k === 'Enter' || k === ' ') this.app.add(this.center);
      else if ((k === 'Delete' || k === 'Backspace') && this.app.remove) this.app.remove();
      else return;
      e.preventDefault();
      if (k.startsWith('Arrow')) this.app.onView && this.app.onView();
    }

    /* ---------- drawing ---------- */
    draw() {
      const cv = this.cv, dpr = window.devicePixelRatio || 1;
      const { w, h } = this.size();
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const ctx = this.ctx, css = getComputedStyle(cv), col = n => css.getPropertyValue(n).trim() || '#888';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col('--surface-2'); ctx.fillRect(0, 0, w, h);
      let drawn;
      if (comparing()) {
        const sx = Math.round(w * this.split), part = (t, a, b) => {
          ctx.save(); ctx.beginPath(); ctx.rect(a, 0, b - a, h); ctx.clip();
          const n = this.drawTiles(ctx, t, a, b); ctx.restore(); return n;
        };
        drawn = part(tiles, 0, sx) + part(tilesB, sx, w);
      } else drawn = this.drawTiles(ctx, tiles, 0, w);
      const mpp = metersPerPixel(this.center.lat, this.z);
      const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
      const step = steps.find(s => s / mpp >= 70) || steps[steps.length - 1];
      if (!drawn) this.drawGrid(ctx, w, h, step / mpp, col('--border'));
      if (comparing()) this.drawSplit(ctx, w, h);
      const o = this.app.overlay ? this.app.overlay() : null;
      if (o) this.drawTracks(ctx, o.tracks || [], w, h);
      this.drawShape(ctx, col);
      if (o) this.drawPlaces(ctx, o.places || [], w, h);
      if (this.me) this.drawMe(ctx, mpp);
      // Centre cross (Enter / "point in the middle" put a point here)
      // light halo + dark line: visible on map, satellite image and grid
      const cross = () => { ctx.beginPath(); ctx.moveTo(w / 2 - 9, h / 2); ctx.lineTo(w / 2 + 9, h / 2); ctx.moveTo(w / 2, h / 2 - 9); ctx.lineTo(w / 2, h / 2 + 9); ctx.stroke(); };
      ctx.globalAlpha = 0.8;
      if (drawn) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; cross(); }
      ctx.strokeStyle = drawn ? '#1f2937' : col('--muted'); ctx.lineWidth = 1.5; cross();
      ctx.globalAlpha = 1;
      // Scale bar with a light backing (readable on tiles and in dark mode)
      const len = step / mpp, label = step >= 1000 ? step / 1000 + ' km' : step + ' m';
      ctx.font = '600 12px system-ui, sans-serif';
      const tw = Math.max(len, ctx.measureText(label).width) + 12;
      const b = tiles.layer() ? h - 24 : h; // above the attribution line at the bottom
      ctx.fillStyle = col('--surface'); ctx.globalAlpha = 0.85; ctx.fillRect(4, b - 32, tw, 28); ctx.globalAlpha = 1;
      ctx.fillStyle = col('--text'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, b - 14); ctx.lineTo(10, b - 10); ctx.lineTo(10 + len, b - 10); ctx.lineTo(10 + len, b - 14); ctx.stroke();
      ctx.textAlign = 'left'; ctx.fillText(label, 10, b - 17);
    }
    // Tiles on screen at the zoom level whose tiles are shown (between the screen columns xa and xb)
    visible(xa = 0, xb = this.size().w) {
      const { w, h } = this.size();
      const tz = Math.max(0, Math.min(MAX_TILE_Z, Math.round(this.z))), s = 2 ** (this.z - tz), n = 2 ** tz;
      const c = project(this.center.lat, this.center.lon, tz);
      return { tz, s, n, c, w, h,
        x0: Math.floor((c.x + (xa - w / 2) / s) / TILE), x1: Math.floor((c.x + (xb - w / 2) / s) / TILE),
        y0: Math.max(0, Math.floor((c.y - h / 2 / s) / TILE)), y1: Math.min(n - 1, Math.floor((c.y + h / 2 / s) / TILE)) };
    }
    drawTiles(ctx, tiles, xa, xb) {
      if (!tiles.layer()) return 0;
      const v = this.visible(xa, xb), { tz, s, n, c, w, h } = v, size = TILE * s;
      const redraw = () => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this.draw()); };
      const wanted = (z, x, y) => {
        const o = this.visible();
        if (z !== o.tz || y < o.y0 || y > o.y1) return false;
        for (let tx = o.x0; tx <= o.x1; tx++) if (((tx % o.n) + o.n) % o.n === x) return true;
        return false;
      };
      let drawn = 0, pending = 0;
      for (let tx = v.x0; tx <= v.x1; tx++) {
        for (let ty = v.y0; ty <= v.y1; ty++) {
          const wx = ((tx % n) + n) % n;
          const st = tiles.draw(ctx, tz, wx, ty, w / 2 + (tx * TILE - c.x) * s, h / 2 + (ty * TILE - c.y) * s, size, redraw, wanted);
          if (st === 'drawn') drawn++; else if (st === 'pending') pending++;
        }
      }
      return drawn || pending; // nothing there and nothing coming (offline, not cached): grid
    }
    drawGrid(ctx, w, h, px, color) {
      const c = project(this.center.lat, this.center.lon, this.z);
      ctx.strokeStyle = color; ctx.lineWidth = 1;
      ctx.beginPath();
      const ox = ((w / 2 - c.x) % px + px) % px, oy = ((h / 2 - c.y) % px + px) % px;
      for (let x = ox; x < w; x += px) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h); }
      for (let y = oy; y < h; y += px) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5); }
      ctx.stroke();
    }
    // Divider between the earlier (left) and today's image (right): line, handle with two arrows, labels
    drawSplit(ctx, w, h) {
      const x = Math.round(w * this.split) + 0.5, my = h / 2;
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, my, 16, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1f2937';
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + d * 11, my); ctx.lineTo(x + d * 4, my - 6); ctx.lineTo(x + d * 4, my + 6); ctx.closePath(); ctx.fill(); }
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
      this.splitLabels.forEach((text, i) => {
        if (!text) return;
        const tw = ctx.measureText(text).width + 12, lx = i ? x + 8 : x - 8 - tw, ly = my - 40;
        if (lx < 2 || lx + tw > w - 2) return;
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, ly - 11, tw, 22, 6) : ctx.rect(lx, ly - 11, tw, 22); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = '#111827'; ctx.textAlign = 'left'; ctx.fillText(text, lx + 6, ly + 1);
      });
      ctx.textBaseline = 'alphabetic';
    }
    // Kept and recorded tracks: coloured line with a light edge, thicker when selected; start and end dots
    drawTracks(ctx, tracks, w, h) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const t of tracks) {
        if (t.pts.length < 1) continue;
        const ps = t.pts.map(p => this.toScreen({ lat: p[0], lon: p[1] }));
        const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
        if (Math.max(...xs) < -20 || Math.min(...xs) > w + 20 || Math.max(...ys) < -20 || Math.min(...ys) > h + 20) continue;
        const path = () => { ctx.beginPath(); ps.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); };
        const lw = t.selected ? 6 : 4;
        if (ps.length > 1) {
          path(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lw + 3; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.globalAlpha = 1;
          path(); ctx.strokeStyle = t.color; ctx.lineWidth = lw; ctx.stroke();
        }
        for (const [i, p] of [[0, ps[0]], [1, ps[ps.length - 1]]]) {
          if (i && ps.length < 2) continue;
          ctx.fillStyle = i ? t.color : '#ffffff'; ctx.strokeStyle = i ? '#ffffff' : t.color; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, t.selected ? 6 : 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        }
      }
    }
    // Kept places: pins with the point at the bottom; names beside them when there is room
    drawPlaces(ctx, places, w, h) {
      const on = places.map(pl => ({ pl, q: this.toScreen(pl) })).filter(({ q }) => q.x > -30 && q.x < w + 30 && q.y > -10 && q.y < h + 40);
      const names = this.z >= 14 && on.length <= 60;
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      for (const { pl, q } of on) {
        const s = pl.selected ? 1.3 : 1, cy = q.y - 15 * s;
        ctx.fillStyle = '#ea580c'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(q.x, q.y);
        ctx.arc(q.x, cy, 9 * s, Math.PI * 0.75, Math.PI * 2.25); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(q.x, cy, 3.5 * s, 0, 2 * Math.PI); ctx.fill();
        if (names && pl.name) {
          const text = pl.name.length > 28 ? pl.name.slice(0, 27) + '…' : pl.name, tw = ctx.measureText(text).width + 10;
          const lx = q.x + 12 * s, ly = cy;
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, ly - 10, tw, 20, 6) : ctx.rect(lx, ly - 10, tw, 20); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = '#111827'; ctx.fillText(text, lx + 5, ly + 1);
        }
      }
      ctx.textBaseline = 'alphabetic';
    }
    drawShape(ctx, col) {
      const s = this.app.shape(), pts = s.points.map(p => this.toScreen(p)), n = pts.length;
      if (!n) return;
      // on the satellite image a bright yellow (green would vanish in fields and gardens)
      // with a dark edge instead of the white one (white would blend into the yellow)
      const sat = tiles.layer() === 'sat' || tiles.layer() === 'wb', closed = s.closed && n > 2, color = sat ? '#facc15' : this.color, edge = sat ? '#1f2937' : '#ffffff';
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const path = () => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); if (closed) ctx.closePath(); };
      if (closed) { path(); ctx.fillStyle = color; ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; }
      if (n > 1) {
        path(); ctx.strokeStyle = edge; ctx.lineWidth = 6; ctx.stroke();
        path(); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
      }
      // Lengths of the edges (only where there is room)
      if (this.labels && n > 1) {
        const edges = closed ? n : n - 1;
        ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 0; i < edges; i++) {
          const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(b.x - a.x, b.y - a.y);
          if (len < 90) continue;
          const text = this.app.edgeLabel ? this.app.edgeLabel(i) : '';
          if (!text) continue;
          const tw = ctx.measureText(text).width + 10;
          // beside the edge (far enough for the label's size), so the handle in the middle stays free
          const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, off = Math.abs(nx) * tw / 2 + Math.abs(ny) * 10 + 8;
          const mx = (a.x + b.x) / 2 + nx * off, my = (a.y + b.y) / 2 + ny * off;
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.92;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(mx - tw / 2, my - 10, tw, 20, 6) : ctx.rect(mx - tw / 2, my - 10, tw, 20); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = '#111827'; ctx.fillText(text, mx, my + 1);
        }
        ctx.textBaseline = 'alphabetic';
      }
      // Handles in the middle of the edges (insert a point)
      for (const m of this.mids(s, pts)) {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = sat ? edge : color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      }
      // Points: the first one ringed (where an area closes), the selected one bigger
      pts.forEach((p, i) => {
        const sel = i === s.selected, r = sel ? 10 : 7;
        ctx.fillStyle = sel ? '#ffffff' : color; ctx.strokeStyle = sel ? (sat ? edge : color) : edge; ctx.lineWidth = sel ? 4 : 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        if (i === 0 && n > 1 && !sel) { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, r + 4, 0, 2 * Math.PI); ctx.stroke(); }
      });
    }
    drawMe(ctx, mpp) {
      const p = this.toScreen(this.me);
      if (this.me.acc) { ctx.fillStyle = 'rgba(37,99,235,.15)'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(600, this.me.acc / mpp), 0, 2 * Math.PI); ctx.fill(); }
      ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    }
  }

  return {
    Map: MeasureMap, CACHE, project, unproject, metersPerPixel,
    // 'osm', 'sat', 'wb' or null (no tiles, grid); the Wayback version; compare with today's image
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setRelease(n) { tiles.setRelease(n); },
    setCompare(on) { tilesB.setLayer(on ? 'sat' : null); },
    comparing,
    setRoads(v) { tiles.setLabels(v); tilesB.setLabels(v); },
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
