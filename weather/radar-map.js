/* Rain radar map – window.RadarMap, on the shared map view (assets/shared/map-view.js: projection, gestures, tiles).
   Layers from the bottom: OpenStreetMap tiles (assets/shared/map-tiles.js, cache "weather:tiles", only after the user
   switched the map on; dark mode inverted), warnings – districts (weather/districts.js) filled in the colour of their
   warning level –, the radar frame (Radar grid → screen per pixel, see overlay()), the warning outlines, the edge of
   the radar area dashed, the chosen place as a pin, temperatures – one label per place (colour by temperature,
   snowflake when it snows), placed in list order and left out where they would cover one drawn before.
   A tap (or Enter = the middle) asks the app what is there: onTap({ lat, lon, city: id | null }).
   new RadarMap.Map(canvas, { frame: () => frame | null, grid: () => ({ bbox, step }) | null, place: () => { lat, lon } | null,
     dark: () => bool, onView(), warnings: () => ({ ags: level 1–4 }) | null,
     cities: () => [{ id, name, lat, lon, minZ, temp, snow }] | null, onTap({ lat, lon, city }) }) */
window.RadarMap = (function () {
  'use strict';
  const MIN_Z = 5, MAX_Z = 13, CACHE = 'weather:tiles';
  let onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });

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

  class RadarMap extends MapView.View {
    constructor(canvas, app) {
      super(canvas, {
        z: 7, center: { lat: 51.2, lon: 10.4 }, minZ: MIN_Z, maxZ: MAX_Z, dark: () => !!(app.dark && app.dark()),
        onView: ({ user }) => { if (user && app.onView) app.onView(); },
        onTap: (p, { x, y }) => this.tap(p, x, y),
        keys: { Enter: v => { const { w, h } = v.size(); v.tapAt(w / 2, h / 2); } },
      });
      this.app = app; this.hits = []; this.key_ = ''; this.map = null;
      this.off = document.createElement('canvas');
      const warn = () => app.warnings && app.warnings();
      this.use(MapView.tileLayer(tiles, { invertDark: true }))
        .use({ id: 'warn-fill', on: () => !!warn(), draw: env => this.drawWarnings(env, warn(), true) })
        .use({ id: 'radar', draw: env => this.overlay(env.ctx, env.w, env.h) })
        .use({ id: 'warn-line', on: () => !!warn(), draw: env => this.drawWarnings(env, warn(), false) })
        .use({ id: 'edge', draw: env => this.drawEdge(env) })
        .use({ id: 'place', on: () => !!app.place(), draw: env => { const s = this.toScreen(app.place());
          MapView.pin(env.ctx, s.x, s.y, env.dark ? { fill: '#ffffff', stroke: '#111827' } : { fill: '#111827', stroke: '#ffffff' }); } })
        .use({ id: 'cities', draw: env => { const c = app.cities && app.cities(); this.hits = c ? this.drawCities(env, c) : []; } });
    }
    // The city label under a tap (or within 12 px), else just the position
    tap(p, x, y) {
      if (!this.app.onTap) return;
      const hit = MapView.nearest(this.hits, x, y, 12);
      this.app.onTap({ lat: p.lat, lon: p.lon, city: hit ? hit.id : null });
    }

    /* Index of the radar cell under every pixel of the (half resolution) overlay; -1 outside the loaded box.
       The projection is smooth, so grid coordinates are computed on a lattice every 8 pixels and interpolated. */
    overlayMap(ow, oh, grid) {
      const key = [ow, oh, this.z.toFixed(4), this.center.lat.toFixed(6), this.center.lon.toFixed(6), grid.bbox.join(','), grid.step].join('|');
      if (key === this.key_ && this.map) return this.map;
      const [t, l, b, r] = grid.bbox, st = grid.step, W = Math.ceil((r - l + 1) / st);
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
      this.key_ = key; this.map = map;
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
    drawEdge({ ctx, col }) {
      ctx.setLineDash([6, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5;
      ctx.beginPath(); EDGE.forEach((p, i) => { const s = this.toScreen(p); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); ctx.stroke();
    }
    // Districts with a warning: fill (under the radar) or outline (above it)
    drawWarnings({ ctx }, levels, fill) {
      ctx.lineJoin = 'round';
      for (const d of getDistricts()) {
        const lv = levels[d.ags];
        if (!lv || !this.sees(d.box)) continue;
        MapView.ringsPath(ctx, this, d.rings);
        if (fill) { ctx.globalAlpha = 0.38; ctx.fillStyle = WARN[lv]; ctx.fill('evenodd'); }
        else { ctx.globalAlpha = 0.9; ctx.strokeStyle = WARN[lv]; ctx.lineWidth = lv >= 3 ? 2 : 1.25; ctx.stroke(); }
      }
    }
    // Temperature labels, with the name below where there is room and no map (the map has its own names);
    // returns their boxes (for taps)
    drawCities({ ctx, w, h, dark }, list) {
      const hits = [], place = this.app.place(), pin = place && this.toScreen(place), room = MapView.placer();
      if (pin) room.take({ x0: pin.x - 9, y0: pin.y - 24, x1: pin.x + 9, y1: pin.y });
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const font = '600 13px system-ui, sans-serif', small = '12px system-ui, sans-serif';
      for (const c of list) {
        if ((c.temp == null && c.metric == null) || this.z < c.minZ - 0.25) continue;
        const s = this.toScreen(c);
        if (s.x < -40 || s.y < -20 || s.x > w + 40 || s.y > h + 20) continue;
        const txt = c.metric ?? ((Math.round(c.temp) === 0 ? 0 : Math.round(c.temp)).toString().replace('-', '\u2212') + '°');
        ctx.font = font;
        const tw = ctx.measureText(txt).width, iw = c.snow ? 14 : 0, bw = Math.ceil(tw + iw + 12), bh = 22;
        const box = { x0: s.x - bw / 2, y0: s.y - bh / 2, x1: s.x + bw / 2, y1: s.y + bh / 2 };
        if (!room.free(box)) continue;
        ctx.font = small;
        const nw = ctx.measureText(c.name).width, nb = { x0: s.x - nw / 2 - 2, y0: box.y1 + 1, x1: s.x + nw / 2 + 2, y1: box.y1 + 16 };
        const named = !tiles.layer() && room.free(nb) && nb.x0 > 0 && nb.x1 < w && nb.y1 < h;
        room.take(box); hits.push(Object.assign({ id: c.id }, box));
        if (named) room.take(nb);
        const k = c.metric != null ? { bg: c.metricColor, fg: '#ffffff' } : tempClass(c.temp);
        ctx.font = font;
        ctx.fillStyle = k.bg; ctx.strokeStyle = dark ? '#0b1724' : '#ffffff'; ctx.lineWidth = 1.5;
        MapView.roundRect(ctx, box.x0, box.y0, bw, bh, 11);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = k.fg; ctx.strokeStyle = k.fg;
        if (c.snow) snowflake(ctx, box.x0 + 12, s.y, 5.5);
        ctx.fillText(txt, box.x0 + 6 + iw, s.y + 0.5);
        if (named) {
          ctx.font = small; ctx.lineWidth = 3; ctx.strokeStyle = dark ? '#0b1724' : '#ffffff'; ctx.fillStyle = dark ? '#e5e7eb' : '#111827';
          ctx.textAlign = 'center';
          ctx.strokeText(c.name, s.x, nb.y0 + 8); ctx.fillText(c.name, s.x, nb.y0 + 8);
          ctx.textAlign = 'left';
        }
      }
      return hits;
    }
  }

  return {
    Map: RadarMap, CACHE, project: MapView.project, unproject: MapView.unproject, TEMPS, WARN, tempClass,
    districtAt(lat, lon) { const d = districtAt(lat, lon); return d && { ags: d.ags, name: d.name, kind: d.kind }; },
    districtName(ags) { const d = getDistricts().find(x => x.ags === ags); return d ? d.name : null; },
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
