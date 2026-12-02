/* Small map for the treasure hunt (no library): OpenStreetMap tiles on a canvas, markers, drag to pan,
   +/- to zoom, tap to pick a point (editor). Exposes window.HuntMap.
   Tiles are loaded only when the user switched the map on (setting) – each request tells
   tile.openstreetmap.org which area is shown. Loaded tiles are kept in the cache "treasure-hunt:tiles", so an area
   seen once also works offline. Without tiles (off, offline, not cached) a grid with distance rings is drawn
   instead ("radar"), so navigation works anyway.
   Orientation: "rotation" (degrees, the phone's compass heading) turns the map so that what lies ahead of the phone is
   at the top; null = north up. Markers stay upright; "you" then shows a heading arrow. A marker with "arrow" (the
   target) gets a dashed line with an arrow head from "you" towards it – works with and without compass. */
window.HuntMap = (function () {
  'use strict';

  const TILE = 256, MIN_Z = 3, MAX_Z = 19;
  const CACHE = 'treasure-hunt:tiles';
  const tileUrl = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const tiles = new Map(); // "z/x/y" -> { img, failed }
  let enabled = false, onLog = () => {};

  function project(lat, lon, z) {
    const n = TILE * 2 ** z, s = Math.sin(lat * Math.PI / 180);
    return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  }
  function unproject(x, y, z) {
    const n = TILE * 2 ** z, k = Math.PI - 2 * Math.PI * y / n;
    return { lat: 180 / Math.PI * Math.atan(Math.sinh(k)), lon: x / n * 360 - 180 };
  }
  const metersPerPixel = (lat, z) => 156543.03392 * Math.cos(lat * Math.PI / 180) / 2 ** z;
  // Turns a vector by deg degrees (clockwise on screen, y points down)
  function turn(x, y, deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { x: x * c - y * s, y: x * s + y * c };
  }

  async function loadTile(z, x, y) {
    const url = tileUrl(z, x, y);
    let cache = null, res = null;
    try { cache = await caches.open(CACHE); res = await cache.match(url); } catch (_) {}
    if (!res) {
      if (!enabled || navigator.onLine === false) throw new Error('offline');
      res = await fetch(url, { credentials: 'omit', mode: 'cors' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (cache) try { await cache.put(url, res.clone()); } catch (_) {}
    }
    return createImageBitmap(await res.blob());
  }
  function tile(z, x, y, redraw) {
    if (!enabled) return null;
    const key = `${z}/${x}/${y}`;
    let t = tiles.get(key);
    if (t && (t.img || !t.failed || Date.now() - t.failed < 15000)) return t.img;
    t = { img: null, failed: 0 };
    tiles.set(key, t);
    if (tiles.size > 400) tiles.delete(tiles.keys().next().value);
    loadTile(z, x, y).then(img => { t.img = img; redraw(); }, e => {
      t.failed = Date.now();
      if (enabled && e.message !== 'offline') onLog('tile failed', { error: e.message });
    });
    return null;
  }

  class Map2 {
    constructor(canvas, opts) {
      this.cv = canvas; this.opts = opts || {};
      this.z = 17; this.center = { lat: 0, lon: 0 }; this.markers = []; this.follow = true; this.rotation = null;
      this.ctx = canvas.getContext('2d');
      this._down = null;
      canvas.addEventListener('pointerdown', e => {
        this._down = { x: e.clientX, y: e.clientY, c: project(this.center.lat, this.center.lon, this.z), moved: false };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      });
      canvas.addEventListener('pointermove', e => {
        const d = this._down;
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 8) return;
        d.moved = true; this.follow = false;
        const v = turn(dx, dy, this.rot());
        this.center = unproject(d.c.x - v.x, d.c.y - v.y, this.z);
        this.draw();
      });
      const up = e => {
        const d = this._down;
        this._down = null;
        if (!d || d.moved || !this.opts.onTap) return;
        const r = canvas.getBoundingClientRect();
        const c = project(this.center.lat, this.center.lon, this.z);
        const v = turn(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, this.rot());
        const p = unproject(c.x + v.x, c.y + v.y, this.z);
        this.opts.onTap({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) });
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', () => { this._down = null; });
      canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
      if ('ResizeObserver' in window) new ResizeObserver(() => this.draw()).observe(canvas);
    }
    rot() { return Number.isFinite(this.rotation) ? this.rotation : 0; }
    zoom(dz) { this.z = Math.max(MIN_Z, Math.min(MAX_Z, this.z + dz)); this.draw(); }
    setView(p, z) { if (p) this.center = { lat: p.lat, lon: p.lon }; if (z) this.z = z; this.draw(); }
    // Shows all points (at most zoom maxZ); a single point is centred
    fit(points, maxZ) {
      points = points.filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon));
      if (!points.length) return this.draw();
      const w = Math.max(100, this.cv.clientWidth - 70), h = Math.max(100, this.cv.clientHeight - 70);
      let z = maxZ || 18;
      const r = -this.rot(); // extents as seen on the (turned) screen
      for (; z > MIN_Z; z--) {
        const ps = points.map(p => { const q = project(p.lat, p.lon, z); return turn(q.x, q.y, r); });
        const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
        if (Math.max(...xs) - Math.min(...xs) <= w && Math.max(...ys) - Math.min(...ys) <= h) break;
      }
      const ps = points.map(p => { const q = project(p.lat, p.lon, z); return turn(q.x, q.y, r); });
      const m = turn((Math.max(...ps.map(p => p.x)) + Math.min(...ps.map(p => p.x))) / 2,
        (Math.max(...ps.map(p => p.y)) + Math.min(...ps.map(p => p.y))) / 2, -r);
      this.z = z; this.center = unproject(m.x, m.y, z);
      this.draw();
    }
    draw() {
      const cv = this.cv, dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const ctx = this.ctx, css = getComputedStyle(cv);
      const col = n => css.getPropertyValue(n).trim() || '#888';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col('--surface-2'); ctx.fillRect(0, 0, w, h);
      const c = project(this.center.lat, this.center.lon, this.z);
      const ox = c.x - w / 2, oy = c.y - h / 2, rot = this.rot();
      // World pixel (unturned, relative to the canvas) -> screen point
      const scr = (x, y) => { const v = turn(x - w / 2, y - h / 2, -rot); return { x: v.x + w / 2, y: v.y + h / 2 }; };
      ctx.save();
      ctx.translate(w / 2, h / 2); ctx.rotate(-rot * Math.PI / 180); ctx.translate(-w / 2, -h / 2);
      let drawn = 0;
      const n = 2 ** this.z, R = rot ? Math.hypot(w, h) / 2 : 0; // turned: cover the whole diagonal
      for (let tx = Math.floor((ox + Math.min(0, w / 2 - R)) / TILE); tx <= Math.floor((ox + Math.max(w, w / 2 + R)) / TILE); tx++) {
        for (let ty = Math.floor((oy + Math.min(0, h / 2 - R)) / TILE); ty <= Math.floor((oy + Math.max(h, h / 2 + R)) / TILE); ty++) {
          if (ty < 0 || ty >= n) continue;
          const img = tile(this.z, ((tx % n) + n) % n, ty, () => this.draw());
          if (img) { ctx.drawImage(img, tx * TILE - ox, ty * TILE - oy, TILE, TILE); drawn++; }
        }
      }
      // Radar: rings every "step" metres around the first marker (you), so distances can be read without tiles
      const mpp = metersPerPixel(this.center.lat, this.z);
      const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
      const step = steps.find(s => s / mpp >= 60) || steps[steps.length - 1];
      const me = this.markers.find(m => m.kind === 'me') || null;
      const mid = me ? { x: project(me.lat, me.lon, this.z).x - ox, y: project(me.lat, me.lon, this.z).y - oy } : { x: w / 2, y: h / 2 };
      if (!drawn) {
        ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
        for (let r = step / mpp, i = 1; i <= 12; r += step / mpp, i++) { ctx.beginPath(); ctx.arc(mid.x, mid.y, r, 0, 2 * Math.PI); ctx.stroke(); }
        const L = Math.hypot(w, h);
        ctx.beginPath(); ctx.moveTo(mid.x, mid.y - L); ctx.lineTo(mid.x, mid.y + L); ctx.moveTo(mid.x - L, mid.y); ctx.lineTo(mid.x + L, mid.y); ctx.stroke();
      }
      ctx.restore();
      // North: always marked, turned along with the map
      {
        const v = turn(0, -1, -rot), nx = w / 2 + v.x * (Math.min(w, h) / 2 - 18), ny = h / 2 + v.y * (Math.min(w, h) / 2 - 18);
        ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(nx, ny, 11, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col('--err'); ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('N', nx, ny + 1); ctx.textBaseline = 'alphabetic';
      }
      // Scale bar
      ctx.fillStyle = col('--text'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, h - 12); ctx.lineTo(10 + step / mpp, h - 12); ctx.stroke();
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(step >= 1000 ? step / 1000 + ' km' : step + ' m', 12, h - 18);
      const at = m => { const p = project(m.lat, m.lon, this.z); return scr(p.x - ox, p.y - oy); };
      // Way to the target: dashed line from you with an arrow head next to you
      const tg = this.markers.find(m => m.arrow);
      if (me && tg) {
        const a = at(me), b = at(tg), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len > 40) {
          const ux = dx / len, uy = dy / len;
          ctx.strokeStyle = '#b45309'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
          ctx.beginPath(); ctx.moveTo(a.x + ux * 22, a.y + uy * 22); ctx.lineTo(b.x - ux * 24, b.y - uy * 24); ctx.stroke(); ctx.setLineDash([]);
          const hx = a.x + ux * Math.min(52, len / 2), hy = a.y + uy * Math.min(52, len / 2);
          ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(hx + ux * 14, hy + uy * 14);
          ctx.lineTo(hx - ux * 8 - uy * 11, hy - uy * 8 + ux * 11); ctx.lineTo(hx - ux * 3, hy - uy * 3); ctx.lineTo(hx - ux * 8 + uy * 11, hy - uy * 8 - ux * 11);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      // Markers: you (dot with accuracy circle, arrow = where the phone points), target, other stations
      for (const m of this.markers) {
        const { x, y } = at(m);
        if (m.kind === 'me') {
          if (m.acc) { ctx.fillStyle = 'rgba(37,99,235,.15)'; ctx.beginPath(); ctx.arc(x, y, Math.min(400, m.acc / mpp), 0, 2 * Math.PI); ctx.fill(); }
          ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          if (Number.isFinite(this.rotation)) { // the map is turned to the heading: ahead is up
            ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 11, y + 11); ctx.lineTo(x, y + 5); ctx.lineTo(x - 11, y + 11); ctx.closePath();
            ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.lineJoin = 'miter';
          } else { ctx.beginPath(); ctx.arc(x, y, 9, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); }
          continue;
        }
        if (m.radius) { ctx.strokeStyle = 'rgba(180,83,9,.6)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(x, y, m.radius / mpp, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]); }
        const big = m.kind === 'target';
        ctx.font = `${big ? 34 : 22}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = m.kind === 'dim' ? 0.55 : 1;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, big ? 24 : 16, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = big ? '#b45309' : '#64748b'; ctx.lineWidth = big ? 4 : 2; ctx.stroke();
        // The emoji a user gave the station (content), else a small pin dot
        if (m.emoji) { ctx.fillStyle = '#000'; ctx.fillText(m.emoji, x, y + 1); }
        else { ctx.fillStyle = big ? '#b45309' : '#64748b'; ctx.beginPath(); ctx.arc(x, y, big ? 9 : 6, 0, 2 * Math.PI); ctx.fill(); }
        ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
      }
    }
  }

  return {
    Map: Map2, CACHE, project, unproject, metersPerPixel,
    setEnabled(v) { enabled = !!v; if (enabled) for (const [k, t] of tiles) if (!t.img) tiles.delete(k); },
    setLogger(fn) { onLog = fn; },
    async clearCache() { tiles.clear(); try { return await caches.delete(CACHE); } catch (_) { return false; } },
    async cachedCount() { try { return (await (await caches.open(CACHE)).keys()).length; } catch (_) { return 0; } },
  };
})();
