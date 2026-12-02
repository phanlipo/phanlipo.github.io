/* Map view for measuring (no library) – window.MeasureMap.
   Map or satellite tiles on a canvas (Web Mercator), the measured line or area on top, the own position as a dot.
   Tiles are loaded only from the source the user switched on (setSource('osm' | 'sat' | null)) – every request tells
   the server which area is shown. OpenStreetMap tiles stay in the cache "map-measure:tiles" (an area seen once also
   works offline; the oldest are dropped above MAX_CACHED). Satellite images (Esri World Imagery) are kept only in
   memory: Esri does not allow this layer to be stored for offline use. Without tiles a grid with the scale step
   is drawn.
   Zoom is fractional: tiles of the nearest zoom level are scaled; while they load, tiles of coarser levels that are
   already in memory fill the gaps.
   Touch: one finger pans; a tap adds a point; dragging a point moves it; a tap on a point selects it; the small
   circle in the middle of an edge inserts a point there (tap or drag). Two fingers pinch-zoom. Mouse wheel zooms
   around the pointer. Keyboard on the canvas: arrows pan, +/- zoom, Enter adds a point at the centre cross.
   The app owns the points: new MeasureMap(canvas, { shape: () => ({ points, closed, selected }), add(p),
   insert(i, p), move(i, p), begin(), commit(), select(i), onView() }). */
window.MeasureMap = (function () {
  'use strict';

  const TILE = 256, MIN_Z = 2, MAX_Z = 21, MAX_TILE_Z = 19, MAX_CACHED = 4000;
  const CACHE = 'map-measure:tiles';
  // Tile sources: OpenStreetMap (cached for offline use) and Esri World Imagery (note: y before x, memory only)
  const SOURCES = {
    osm: { url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, cache: true },
    sat: { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, cache: false },
  };
  const tiles = new Map(); // "source/z/x/y" -> { img, failed, pending }
  let source = null, onLog = () => {}, puts = 0, loading = 0;
  const queue = [];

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

  async function prune(cache) {
    try {
      const keys = await cache.keys();
      for (let i = 0; i < keys.length - MAX_CACHED; i++) await cache.delete(keys[i]);
    } catch (_) {}
  }
  async function loadTile(src, z, x, y) {
    const def = SOURCES[src], url = def.url(z, x, y);
    let cache = null, res = null;
    if (def.cache) try { cache = await caches.open(CACHE); res = await cache.match(url); } catch (_) {}
    if (!res) {
      if (source !== src || navigator.onLine === false) throw new Error('offline');
      res = await fetch(url, { credentials: 'omit', mode: 'cors' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (cache) {
        try { await cache.put(url, res.clone()); } catch (_) {}
        if (++puts % 200 === 0) prune(cache);
      }
    }
    return createImageBitmap(await res.blob());
  }
  // At most 6 downloads at once (OSM tile policy: no heavy parallel use); the newest wishes first
  function pump() {
    while (loading < 6 && queue.length) {
      const job = queue.pop();
      if (!job.wanted()) { job.t.failed = 0; tiles.delete(job.key); continue; }
      loading++;
      loadTile(job.src, job.z, job.x, job.y).then(img => { job.t.img = img; job.redraw(); }, e => {
        job.t.failed = Date.now();
        if (source && e.message !== 'offline') onLog('tile failed', { source: job.src, error: e.message });
      }).finally(() => { job.t.pending = false; loading--; pump(); });
    }
  }
  // Image of a tile if it is in memory; otherwise start loading it (when fetch is true)
  function tile(z, x, y, fetch, redraw, wanted) {
    if (!source) return null;
    const src = source, key = `${src}/${z}/${x}/${y}`;
    let t = tiles.get(key);
    if (t && (t.img || t.pending || Date.now() - t.failed < 15000)) return t.img;
    if (!fetch) return null;
    t = { img: null, failed: 0, pending: true };
    tiles.set(key, t);
    // at most 300 tiles in memory (≈ 80 MB decoded); the oldest are released
    if (tiles.size > 300) {
      const [k, old] = tiles.entries().next().value;
      tiles.delete(k);
      if (old.img && old.img.close) old.img.close();
    }
    queue.push({ src, z, x, y, key, t, redraw, wanted: () => src === source && wanted(z, x, y) });
    if (queue.length > 120) queue.shift();
    Promise.resolve().then(pump);
    return null;
  }

  class MeasureMap {
    constructor(canvas, app) {
      this.cv = canvas; this.app = app;
      this.ctx = canvas.getContext('2d');
      this.z = 6; this.center = { lat: 51.16, lon: 10.45 };
      this.me = null; this.labels = true; this.color = '#0f766e';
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
      const h = this.hit(p.x, p.y, e.pointerType !== 'mouse');
      this.g = { kind: h ? h.kind : 'pan', i: h ? h.i : -1, start: p, last: p, moved: false, dragging: false };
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
      if (g.kind === 'vertex') { this.app.move(g.i, this.toLatLon(p.x, p.y)); this.draw(); }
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
      if (g.moved) { this.app.onView && this.app.onView(); return; }
      if (g.kind === 'vertex') this.app.select(this.app.shape().selected === g.i ? -1 : g.i);
      else if (g.kind === 'mid') { this.app.begin(); this.app.insert(g.i, this.toLatLon(g.start.x, g.start.y)); this.app.select(g.i); this.app.commit(); }
      else this.app.add(this.toLatLon(p.x, p.y));
    }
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
      const drawn = this.drawTiles(ctx);
      const mpp = metersPerPixel(this.center.lat, this.z);
      const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
      const step = steps.find(s => s / mpp >= 70) || steps[steps.length - 1];
      if (!drawn) this.drawGrid(ctx, w, h, step / mpp, col('--border'));
      this.drawShape(ctx, col);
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
      const b = source ? h - 24 : h; // above the attribution line at the bottom
      ctx.fillStyle = col('--surface'); ctx.globalAlpha = 0.85; ctx.fillRect(4, b - 32, tw, 28); ctx.globalAlpha = 1;
      ctx.fillStyle = col('--text'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, b - 14); ctx.lineTo(10, b - 10); ctx.lineTo(10 + len, b - 10); ctx.lineTo(10 + len, b - 14); ctx.stroke();
      ctx.textAlign = 'left'; ctx.fillText(label, 10, b - 17);
    }
    // Tiles on screen at the zoom level whose tiles are shown
    visible() {
      const { w, h } = this.size();
      const tz = Math.max(0, Math.min(MAX_TILE_Z, Math.round(this.z))), s = 2 ** (this.z - tz), n = 2 ** tz;
      const c = project(this.center.lat, this.center.lon, tz);
      return { tz, s, n, c, w, h,
        x0: Math.floor((c.x - w / 2 / s) / TILE), x1: Math.floor((c.x + w / 2 / s) / TILE),
        y0: Math.max(0, Math.floor((c.y - h / 2 / s) / TILE)), y1: Math.min(n - 1, Math.floor((c.y + h / 2 / s) / TILE)) };
    }
    drawTiles(ctx) {
      if (!source) return 0;
      const v = this.visible(), { tz, s, n, c, w, h } = v, size = TILE * s;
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
          const sx = w / 2 + (tx * TILE - c.x) * s, sy = h / 2 + (ty * TILE - c.y) * s;
          const img = tile(tz, wx, ty, true, redraw, wanted);
          if (img) { ctx.drawImage(img, sx, sy, size + 0.5, size + 0.5); drawn++; continue; }
          const t = tiles.get(`${source}/${tz}/${wx}/${ty}`);
          if (t && t.pending) pending++;
          // a coarser tile that is already in memory fills the gap
          for (let up = 1; up <= 5 && tz - up >= 0; up++) {
            const k = 2 ** up, px = Math.floor(wx / k), py = Math.floor(ty / k);
            const pimg = tile(tz - up, px, py, false);
            if (!pimg) continue;
            const sub = TILE / k;
            ctx.drawImage(pimg, (wx - px * k) * sub, (ty - py * k) * sub, sub, sub, sx, sy, size + 0.5, size + 0.5);
            drawn++; break;
          }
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
    drawShape(ctx, col) {
      const s = this.app.shape(), pts = s.points.map(p => this.toScreen(p)), n = pts.length;
      if (!n) return;
      // on the satellite image a bright yellow (green would vanish in fields and gardens)
      // with a dark edge instead of the white one (white would blend into the yellow)
      const sat = source === 'sat', closed = s.closed && n > 2, color = sat ? '#facc15' : this.color, edge = sat ? '#1f2937' : '#ffffff';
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
    // 'osm', 'sat' or null (no tiles, grid)
    setSource(v) {
      source = SOURCES[v] ? v : null;
      queue.length = 0;
      for (const [k, t] of tiles) if (!t.img) tiles.delete(k);
    },
    source: () => source,
    setLogger(fn) { onLog = fn; },
    async clearCache() { for (const k of [...tiles.keys()]) if (k.startsWith('osm/')) tiles.delete(k); try { return await caches.delete(CACHE); } catch (_) { return false; } },
    async cachedCount() { try { if (!(await caches.has(CACHE))) return 0; return (await (await caches.open(CACHE)).keys()).length; } catch (_) { return 0; } },
  };
})();
