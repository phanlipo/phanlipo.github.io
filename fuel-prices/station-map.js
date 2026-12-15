/* Station map – window.StationMap, on the shared map view (assets/shared/map-view.js: projection, gestures, tiles).
   OpenStreetMap tiles (assets/shared/map-tiles.js, cache "fuel-prices:tiles", only after the user switched the map on;
   dark mode inverted); on top the search radius (dashed), the search point and one price label per station
   (cheapest in the accent colour, closed ones grey). Expensive labels are drawn first, so the cheap ones stay on top
   where they overlap; a tap hits the topmost label.
   new StationMap.Map(canvas, { stations: () => [{ id, lat, lng, label: [main, small] | null, kind: 'best'|'open'|'closed' }],
     center: () => { lat, lon } | null, radius: () => km, dark: () => bool, onPick(id) }) */
window.StationMap = (function () {
  'use strict';
  const MIN_Z = 5, MAX_Z = 18, CACHE = 'fuel-prices:tiles';
  let onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });

  // Point at a distance (km) east of p – for the radius circle (good enough at these distances)
  const kmToLon = (km, lat) => km / (111.32 * Math.cos(lat * Math.PI / 180));

  class StationMap extends MapView.View {
    constructor(canvas, app) {
      super(canvas, { z: 12, center: { lat: 51.2, lon: 10.4 }, minZ: MIN_Z, maxZ: MAX_Z, dark: () => !!(app.dark && app.dark()),
        onTap: (p, { x, y }) => { const id = this.hit({ x, y }); if (id) app.onPick(id); } });
      this.app = app; this.hits = [];
      this.use(MapView.tileLayer(tiles, { invertDark: true }))
        .use({ id: 'search', draw: env => this.drawSearch(env) })
        .use({ id: 'labels', draw: env => this.drawLabels(env.ctx, env.col, env.dark) });
    }
    /** Shows all stations (and the radius around the center) with a margin */
    fit() {
      const pts = this.app.stations().map(s => ({ lat: s.lat, lon: s.lng })), c = this.app.center(), r = this.app.radius();
      if (c && r) {
        const dLat = r / 111.32, dLon = kmToLon(r, c.lat);
        pts.push({ lat: c.lat - dLat, lon: c.lon - dLon }, { lat: c.lat + dLat, lon: c.lon + dLon });
      }
      return super.fit(pts, { maxZ: 16, margin: 35 });
    }
    /** Id of the topmost label under a point (labels are drawn cheap last, so searched from the end) */
    hit(p) {
      for (let i = this.hits.length - 1; i >= 0; i--) {
        const r = this.hits[i];
        if (p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 10) return r.id;
      }
      return null;
    }
    // Search radius and point
    drawSearch({ ctx, col, dark }) {
      const c = this.app.center(), r = this.app.radius();
      if (!c) return;
      const s = this.toScreen(c);
      if (r) {
        const e = this.toScreen({ lat: c.lat, lon: c.lon + kmToLon(r, c.lat) });
        ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(s.x, s.y, Math.abs(e.x - s.x), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = col('--accent'); ctx.strokeStyle = dark ? '#111827' : '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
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
  }

  return {
    Map: StationMap, CACHE, project: MapView.project, unproject: MapView.unproject,
    setSource(v) { tiles.setLayer(v); },
    source: () => tiles.layer(),
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
