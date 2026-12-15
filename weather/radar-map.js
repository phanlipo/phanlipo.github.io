/* Rain radar map (no library) – window.RadarMap.
   OpenStreetMap tiles (assets/shared/map-tiles.js, cache "weather:tiles", only after the user switched the map on)
   on a canvas in Web Mercator, the radar frame on top (Radar grid → screen per pixel, see overlay()), the edge of the
   radar area dashed and the chosen place as a pin. In dark mode the tiles are drawn inverted (dark map), the radar
   colours stay. Gestures: one finger / mouse pans, two fingers pinch, mouse wheel zooms around the pointer, a tap
   (short, without moving) asks the app what is there; keyboard on the canvas: arrows pan, +/- zoom, Enter = tap in
   the middle.
   Optional layers: warnings – districts (weather/districts.js) filled in the colour of their warning level, under the
   radar, outlined above it; temperatures – one label per place (colour by temperature, snowflake when it snows),
   placed in list order and left out where they would cover one drawn before.
   new RadarMap(canvas, { frame: () => frame | null, grid: () => ({ bbox, step }) | null, place: () => { lat, lon } | null,
     dark: () => bool, onView(), warnings: () => ({ ags: level 1–4 }) | null,
     cities: () => [{ id, name, lat, lon, minZ, temp, snow }] | null, onTap({ lat, lon, city: id | null }) }) */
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
  // Temperature colours (°C, lower bound of each class) with the text colour on top; also the legend of the app
  const TEMPS = [
    { from: -Infinity, bg: '#1e3a8a', fg: '#ffffff' }, { from: -5, bg: '#2563eb', fg: '#ffffff' },
    { from: 0, bg: '#7dd3fc', fg: '#0b1724' }, { from: 3, bg: '#bbf7d0', fg: '#0b1724' },
    { from: 10, bg: '#fde68a', fg: '#0b1724' }, { from: 20, bg: '#fb923c', fg: '#0b1724' }, { from: 28, bg: '#b91c1c', fg: '#ffffff' },
  ];
  // rounded like the label (−0.4 shows as 0°, belongs to "0 … 3")
  const tempClass = v => { const r = Math.round(v); let k = 0; while (k + 1 < TEMPS.length && r >= TEMPS[k + 1].from) k++; return TEMPS[k]; };
  // DWD warning levels 1–4: yellow, orange, red, violet
  const WARN = ['', '#ffe500', '#ff9900', '#e8000b', '#a5009e'];

  /* Districts: decoded once on first use (polyline strings → lat/lon pairs), with their bounding boxes */
  let districts = null;
  function decode(s, f) {
    const out = []; let i = 0, la = 0, lo = 0;
    const num = () => { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < s.length) { la += num(); lo += num(); out.push(la / f, lo / f); }
    return Float64Array.from(out);
  }
  function getDistricts() {
    if (districts) return districts;
    const src = window.WeatherDistricts;
    districts = src ? src.list.map(([ags, name, kind, rings]) => {
      const rs = rings.map(r => decode(r, src.factor)), b = [90, 180, -90, -180];
      for (const r of rs) for (let k = 0; k < r.length; k += 2) { b[0] = Math.min(b[0], r[k]); b[1] = Math.min(b[1], r[k + 1]); b[2] = Math.max(b[2], r[k]); b[3] = Math.max(b[3], r[k + 1]); }
      return { ags, name, kind, rings: rs, box: b };
    }) : [];
    return districts;
  }
  // District at a point (even-odd rule over all rings: holes and exclaves count right)
  function districtAt(lat, lon) {
    for (const d of getDistricts()) {
      const b = d.box;
      if (lat < b[0] || lat > b[2] || lon < b[1] || lon > b[3]) continue;
      let inside = false;
      for (const r of d.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if ((r[i] > lat) !== (r[j] > lat) && lon < (r[j + 1] - r[i + 1]) * (lat - r[i]) / (r[j] - r[i]) + r[i + 1]) inside = !inside;
      }
      if (inside) return d;
    }
    return null;
  }
  // Snowflake: three crossing lines with small ticks (own drawing)
  function snowflake(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r);
      for (const s of [-1, 1]) { ctx.moveTo(-r * 0.35, s * r * 0.75); ctx.lineTo(0, s * r * 0.45); ctx.lineTo(r * 0.35, s * r * 0.75); }
      ctx.stroke();
    }
    ctx.restore();
  }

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
      this.tap = this.ptrs.size === 1 ? { x: p.x, y: p.y, t: Date.now(), id: e.pointerId } : null;
      if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()];
        this.g = { kind: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.z, anchor: this.toLatLon((a.x + b.x) / 2, (a.y + b.y) / 2) };
      } else if (this.ptrs.size === 1) this.g = { kind: 'pan', last: p };
    }
    moveP(e) {
      if (!this.ptrs.has(e.pointerId) || !this.g) return;
      const p = this.local(e);
      this.ptrs.set(e.pointerId, p);
      if (this.tap && Math.hypot(p.x - this.tap.x, p.y - this.tap.y) > 8) this.tap = null;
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
      if (!this.ptrs.size) {
        this.g = null;
        const tp = this.tap; this.tap = null;
        if (tp && tp.id === e.pointerId && Date.now() - tp.t < 600) { this.tapAt(tp.x, tp.y); return; }
        this.changed();
      }
    }
    // What is at a point of the view: the city label under it (or within 12 px), else just the position
    tapAt(x, y) {
      if (!this.app.onTap) return;
      let city = null, best = 13;
      for (const h of this.hits || []) {
        const dx = Math.max(h.x0 - x, 0, x - h.x1), dy = Math.max(h.y0 - y, 0, y - h.y1), d = Math.hypot(dx, dy);
        if (d < best) { best = d; city = h.id; }
      }
      const p = this.toLatLon(x, y);
      this.app.onTap({ lat: p.lat, lon: p.lon, city });
    }
    key_(e) {
      const k = e.key, step = 80;
      if (k === 'ArrowLeft') this.pan(step, 0);
      else if (k === 'ArrowRight') this.pan(-step, 0);
      else if (k === 'ArrowUp') this.pan(0, step);
      else if (k === 'ArrowDown') this.pan(0, -step);
      else if (k === '+' || k === '=') { this.zoom(1); e.preventDefault(); return; }
      else if (k === '-' || k === '_') { this.zoom(-1); e.preventDefault(); return; }
      else if (k === 'Enter') { const { w, h } = this.size(); this.tapAt(w / 2, h / 2); e.preventDefault(); return; }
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
      const warn = this.app.warnings && this.app.warnings();
      if (warn) this.drawWarnings(ctx, w, h, warn, true);
      this.overlay(ctx, w, h);
      if (warn) this.drawWarnings(ctx, w, h, warn, false);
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
      const cities = this.app.cities && this.app.cities();
      this.hits = cities ? this.drawCities(ctx, w, h, cities, dark, place && this.toScreen(place)) : [];
    }
    // Districts with a warning: fill (under the radar) or outline (above it)
    drawWarnings(ctx, w, h, levels, fill) {
      const tl = this.toLatLon(-20, -20), br = this.toLatLon(w + 20, h + 20);
      ctx.save();
      ctx.lineJoin = 'round';
      for (const d of getDistricts()) {
        const lv = levels[d.ags]; if (!lv) continue;
        const b = d.box;
        if (b[2] < br.lat || b[0] > tl.lat || b[3] < tl.lon || b[1] > br.lon) continue;
        ctx.beginPath();
        for (const r of d.rings) for (let k = 0; k < r.length; k += 2) {
          const s = this.toScreen({ lat: r[k], lon: r[k + 1] });
          k ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y);
        }
        if (fill) { ctx.globalAlpha = 0.38; ctx.fillStyle = WARN[lv]; ctx.fill('evenodd'); }
        else { ctx.globalAlpha = 0.9; ctx.strokeStyle = WARN[lv]; ctx.lineWidth = lv >= 3 ? 2 : 1.25; ctx.stroke(); }
      }
      ctx.restore();
    }
    // Temperature labels, with the name below where there is room and no map (the map has its own names);
    // returns their boxes (for taps)
    drawCities(ctx, w, h, list, dark, pin) {
      const hits = [], taken = pin ? [{ x0: pin.x - 9, y0: pin.y - 24, x1: pin.x + 9, y1: pin.y }] : [];
      const free = b => !taken.some(o => b.x0 < o.x1 + 2 && b.x1 > o.x0 - 2 && b.y0 < o.y1 + 2 && b.y1 > o.y0 - 2);
      ctx.save();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const font = '600 13px system-ui, sans-serif', small = '12px system-ui, sans-serif';
      for (const c of list) {
        if (c.temp == null || this.z < c.minZ - 0.25) continue;
        const s = this.toScreen(c);
        if (s.x < -40 || s.y < -20 || s.x > w + 40 || s.y > h + 20) continue;
        const txt = (Math.round(c.temp) === 0 ? 0 : Math.round(c.temp)).toString().replace('-', '\u2212') + '°';
        ctx.font = font;
        const tw = ctx.measureText(txt).width, iw = c.snow ? 14 : 0, bw = Math.ceil(tw + iw + 12), bh = 22;
        const box = { x0: s.x - bw / 2, y0: s.y - bh / 2, x1: s.x + bw / 2, y1: s.y + bh / 2 };
        if (!free(box)) continue;
        // the name under the label, where there is room
        ctx.font = small;
        const nw = ctx.measureText(c.name).width, nb = { x0: s.x - nw / 2 - 2, y0: box.y1 + 1, x1: s.x + nw / 2 + 2, y1: box.y1 + 16 };
        const named = !tiles.layer() && free(nb) && nb.x0 > 0 && nb.x1 < w && nb.y1 < h;
        taken.push(box); hits.push(Object.assign({ id: c.id }, box));
        if (named) taken.push(nb);
        const k = tempClass(c.temp);
        ctx.font = font;
        ctx.fillStyle = k.bg; ctx.strokeStyle = dark ? '#0b1724' : '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(box.x0, box.y0, bw, bh, 11); else ctx.rect(box.x0, box.y0, bw, bh);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = k.fg; ctx.strokeStyle = k.fg;
        if (c.snow) snowflake(ctx, box.x0 + 6 + 6, s.y, 5.5);
        ctx.fillText(txt, box.x0 + 6 + iw, s.y + 0.5);
        if (named) {
          ctx.font = small; ctx.lineWidth = 3; ctx.strokeStyle = dark ? '#0b1724' : '#ffffff'; ctx.fillStyle = dark ? '#e5e7eb' : '#111827';
          ctx.textAlign = 'center';
          ctx.strokeText(c.name, s.x, nb.y0 + 8); ctx.fillText(c.name, s.x, nb.y0 + 8);
          ctx.textAlign = 'left';
        }
      }
      ctx.restore();
      return hits;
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
    Map: RadarMap, CACHE, project, unproject, TEMPS, WARN, tempClass,
    districtAt(lat, lon) { const d = districtAt(lat, lon); return d && { ags: d.ags, name: d.name, kind: d.kind }; },
    districtName(ags) { const d = getDistricts().find(x => x.ags === ags); return d ? d.name : null; },
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
