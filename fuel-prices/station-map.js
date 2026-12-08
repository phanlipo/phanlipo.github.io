/* Station map (no library) – window.StationMap.
   OpenStreetMap tiles (assets/shared/map-tiles.js, cache "fuel-prices:tiles", only after the user switched the map on)
   on a canvas in Web Mercator; on top the search radius (dashed), the search point and one price label per station
   (cheapest in the accent colour, closed ones grey). Expensive labels are drawn first, so the cheap ones stay on top
   where they overlap; a tap hits the topmost label. In dark mode the tiles are drawn inverted (dark map).
   Gestures as in weather/radar-map.js: one finger / mouse pans, two fingers pinch, mouse wheel zooms around the
   pointer; keyboard on the canvas: arrows pan, +/- zoom.
   new StationMap.Map(canvas, { stations: () => [{ id, lat, lng, label: [main, small] | null, kind: 'best'|'open'|'closed' }],
     center: () => { lat, lon } | null, radius: () => km, dark: () => bool, onPick(id) }) */
window.StationMap = (function () {
  'use strict';
  const TILE = 256, MIN_Z = 5, MAX_Z = 18, MAX_TILE_Z = MapTiles.MAX_TILE_Z, CACHE = 'fuel-prices:tiles';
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
  // Point at a distance (km) east of p – for the radius circle (good enough at these distances)
  const kmToLon = (km, lat) => km / (111.32 * Math.cos(lat * Math.PI / 180));

  class StationMap {
    constructor(canvas, app) {
      this.cv = canvas; this.app = app; this.ctx = canvas.getContext('2d');
      this.z = 12; this.center = { lat: 51.2, lon: 10.4 };
      this.ptrs = new Map(); this.g = null; this.hits = [];
      canvas.addEventListener('pointerdown', e => this.down(e));
      canvas.addEventListener('pointermove', e => this.moveP(e));
      canvas.addEventListener('pointerup', e => this.up(e));
      canvas.addEventListener('pointercancel', e => { this.ptrs.delete(e.pointerId); this.g = null; });
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const dz = e.deltaMode ? -Math.sign(e.deltaY) * 0.5 : Math.max(-1, Math.min(1, -e.deltaY / 200));
        this.zoomAt(this.z + dz, e.clientX - r.left, e.clientY - r.top);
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
    /** Shows all given points (and the radius around the center) with a margin */
    fit() {
      const { w, h } = this.size();
      const pts = this.app.stations().map(s => ({ lat: s.lat, lon: s.lng })), c = this.app.center(), r = this.app.radius();
      if (c && r) {
        const dLat = r / 111.32, dLon = kmToLon(r, c.lat);
        pts.push({ lat: c.lat - dLat, lon: c.lon - dLon }, { lat: c.lat + dLat, lon: c.lon + dLon });
      }
      if (!pts.length) return false;
      const z0 = 10, ps = pts.map(p => project(p.lat, p.lon, z0));
      const x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y)), y1 = Math.max(...ps.map(p => p.y));
      const fz = Math.log2(Math.min((Math.max(w, 120) - 60) / Math.max(1, x1 - x0), (Math.max(h, 120) - 80) / Math.max(1, y1 - y0)));
      this.z = Math.max(MIN_Z, Math.min(16, z0 + fz));
      this.center = c && r ? { lat: c.lat, lon: c.lon } : unproject((x0 + x1) / 2, (y0 + y1) / 2, z0);
      this.draw();
      return true;
    }
    zoomAt(z, x, y) {
      z = Math.max(MIN_Z, Math.min(MAX_Z, z));
      const p = this.toLatLon(x, y), { w, h } = this.size();
      this.z = z;
      const q = project(p.lat, p.lon, z);
      this.center = unproject(q.x - (x - w / 2), q.y - (y - h / 2), z);
      this.draw();
    }
    zoom(dz) { const { w, h } = this.size(); this.zoomAt(Math.round(this.z + dz), w / 2, h / 2); }
    pan(dx, dy) {
      const c = project(this.center.lat, this.center.lon, this.z);
      this.center = unproject(c.x - dx, c.y - dy, this.z);
      this.center.lat = Math.max(-80, Math.min(80, this.center.lat));
      this.draw();
    }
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
      } else if (this.ptrs.size === 1) this.g = { kind: 'pan', last: p, start: p, moved: 0 };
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
      } else {
        g.moved = Math.max(g.moved, Math.hypot(p.x - g.start.x, p.y - g.start.y));
        this.pan(p.x - g.last.x, p.y - g.last.y); g.last = p;
      }
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      const g = this.g;
      this.ptrs.delete(e.pointerId);
      if (this.ptrs.size === 1) { this.g = { kind: 'pan', last: [...this.ptrs.values()][0], start: { x: 0, y: 0 }, moved: 99 }; return; }
      this.g = null;
      // A tap (not a drag) on a label opens the station
      if (g && g.kind === 'pan' && g.moved < 8) {
        const id = this.hit(this.local(e));
        if (id) this.app.onPick(id);
      }
    }
    /** Id of the topmost label under a point (labels are drawn cheap last, so searched from the end) */
    hit(p) {
      for (let i = this.hits.length - 1; i >= 0; i--) {
        const r = this.hits[i];
        if (p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 10) return r.id;
      }
      return null;
    }
    key_(e) {
      const k = e.key, step = 80;
      if (k === 'ArrowLeft') this.pan(step, 0);
      else if (k === 'ArrowRight') this.pan(-step, 0);
      else if (k === 'ArrowUp') this.pan(0, step);
      else if (k === 'ArrowDown') this.pan(0, -step);
      else if (k === '+' || k === '=') this.zoom(1);
      else if (k === '-' || k === '_') this.zoom(-1);
      else return;
      e.preventDefault();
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
      // Search radius and point
      const c = this.app.center(), r = this.app.radius();
      if (c) {
        const s = this.toScreen(c);
        if (r) {
          const e = this.toScreen({ lat: c.lat, lon: c.lon + kmToLon(r, c.lat) });
          ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(s.x, s.y, Math.abs(e.x - s.x), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        ctx.fillStyle = col('--accent'); ctx.strokeStyle = dark ? '#111827' : '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
      }
      this.drawLabels(ctx, col, dark);
    }
    drawLabels(ctx, col, dark) {
      const font = getComputedStyle(this.cv).fontFamily || 'system-ui, sans-serif';
      const order = { closed: 0, none: 0, open: 1, best: 2 };
      // Most expensive first, cheapest last (on top); app.stations() comes sorted cheapest first
      const list = this.app.stations().slice().reverse().sort((a, b) => order[a.kind] - order[b.kind]);
      this.hits = [];
      const { w, h } = this.size();
      for (const s of list) {
        const p = this.toScreen({ lat: s.lat, lon: s.lng });
        if (p.x < -80 || p.y < -40 || p.x > w + 80 || p.y > h + 40) continue;
        const [main, small] = s.label || ['–', ''];
        ctx.font = `700 15px ${font}`; const mw = ctx.measureText(main).width;
        ctx.font = `700 10px ${font}`; const sw = small ? ctx.measureText(small).width + 1 : 0;
        const bw = Math.ceil(mw + sw + 14), bh = 24, x = Math.round(p.x - bw / 2), y = Math.round(p.y - bh - 8);
        const bg = s.kind === 'best' ? col('--accent') : s.kind === 'open' ? col('--surface') : col('--surface-2');
        const fg = s.kind === 'best' ? col('--accent-text') : s.kind === 'open' ? col('--text') : col('--muted');
        ctx.fillStyle = bg; ctx.strokeStyle = s.kind === 'best' ? col('--accent') : dark ? '#64748b' : '#475569'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 6, y); ctx.lineTo(x + bw - 6, y); ctx.arcTo(x + bw, y, x + bw, y + 6, 6); ctx.lineTo(x + bw, y + bh - 6);
        ctx.arcTo(x + bw, y + bh, x + bw - 6, y + bh, 6); ctx.lineTo(p.x + 6, y + bh); ctx.lineTo(p.x, y + bh + 7); ctx.lineTo(p.x - 6, y + bh);
        ctx.lineTo(x + 6, y + bh); ctx.arcTo(x, y + bh, x, y + bh - 6, 6); ctx.lineTo(x, y + 6); ctx.arcTo(x, y, x + 6, y, 6); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = fg; ctx.textBaseline = 'alphabetic';
        ctx.font = `700 15px ${font}`; ctx.fillText(main, x + 7, y + 17);
        if (small) { ctx.font = `700 10px ${font}`; ctx.fillText(small, x + 7 + mw + 1, y + 11); }
        this.hits.push({ id: s.id, x, y, w: bw, h: bh });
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
    Map: StationMap, CACHE, project, unproject,
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
