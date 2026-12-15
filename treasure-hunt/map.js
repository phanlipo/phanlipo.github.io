/* Small map for the treasure hunt – window.HuntMap, on the shared map view (assets/shared/map-view.js: projection,
   gestures with drag, pinch and wheel, tiles, rotation). Markers; a tap picks a point (editor).
   Tiles come from the shared module assets/shared/map-tiles.js and are loaded only when the user switched the map
   on (setting) – each request tells the server which area is shown. OpenStreetMap tiles are kept in the cache
   "treasure-hunt:tiles", so an area seen once also works offline; the satellite image (Esri, setLayer('sat'), with
   roads and names on top unless setRoads(false)) only in memory. Without tiles (off, offline, not cached) a grid
   with distance rings is drawn instead ("radar"), so navigation works anyway.
   Orientation: "rotation" (degrees, the phone's compass heading) turns the map so that what lies ahead of the phone is
   at the top; null = north up. Markers stay upright; "you" then shows a heading arrow. A marker with "arrow" (the
   target) gets a dashed line with an arrow head from "you" towards it – works with and without compass. */
window.HuntMap = (function () {
  'use strict';

  const MIN_Z = 3, MAX_Z = 19;
  const CACHE = 'treasure-hunt:tiles';
  let enabled = false, base = 'osm', onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });
  const apply = () => tiles.setLayer(enabled ? base : null);
  const { project, unproject, metersPerPixel, turn } = MapView;

  class Map2 extends MapView.View {
    constructor(canvas, opts) {
      opts = opts || {};
      super(canvas, {
        z: 17, center: { lat: 0, lon: 0 }, minZ: MIN_Z, maxZ: MAX_Z,
        // moving the map by hand stops following the position
        onView: ({ user }) => { if (user) this.follow = false; },
        onTap: p => opts.onTap && opts.onTap({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) }),
      });
      this.opts = opts; this.markers = []; this.follow = true; this.rotation = null;
      this.use(MapView.tileLayer(tiles))
        .use({ id: 'rings', draw: env => this.drawRings(env) })
        .use({ id: 'north', draw: env => this.drawNorth(env) })
        .use({ id: 'scale', draw: env => MapView.drawScale(env, { bottom: env.h + 2, minPx: 60, backing: false }) })
        .use({ id: 'way', draw: env => this.drawWay(env) })
        .use({ id: 'markers', draw: env => this.drawMarkers(env) });
    }
    // Shows all points (at most zoom maxZ, whole levels); a single point is centred
    fit(points, maxZ) {
      if (!super.fit(points, { maxZ: maxZ || 18, margin: 35, whole: true })) this.draw();
    }
    // Radar: without tiles, rings every "step" metres around the first marker (you), so distances can be read anyway
    drawRings({ ctx, w, h, col, tilesDrawn }) {
      if (tilesDrawn) return;
      const me = this.markers.find(m => m.kind === 'me'), mid = me ? this.toScreen(me) : { x: w / 2, y: h / 2 };
      const px = MapView.scale(this.metersPerPixel(), 60).px, L = Math.hypot(w, h);
      ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
      for (let i = 1; i <= 12; i++) { ctx.beginPath(); ctx.arc(mid.x, mid.y, i * px, 0, 2 * Math.PI); ctx.stroke(); }
      const a = turn(0, L, -(this.rotation || 0)), b = turn(L, 0, -(this.rotation || 0));
      ctx.beginPath(); ctx.moveTo(mid.x - a.x, mid.y - a.y); ctx.lineTo(mid.x + a.x, mid.y + a.y);
      ctx.moveTo(mid.x - b.x, mid.y - b.y); ctx.lineTo(mid.x + b.x, mid.y + b.y); ctx.stroke();
    }
    // North: always marked, turned along with the map
    drawNorth({ ctx, w, h, col }) {
      const v = turn(0, -1, -(this.rotation || 0)), r = Math.min(w, h) / 2 - 18, nx = w / 2 + v.x * r, ny = h / 2 + v.y * r;
      ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(nx, ny, 11, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col('--err'); ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('N', nx, ny + 1);
    }
    // Way to the target: dashed line from you with an arrow head next to you
    drawWay({ ctx }) {
      const me = this.markers.find(m => m.kind === 'me'), tg = this.markers.find(m => m.arrow);
      if (!me || !tg) return;
      const a = this.toScreen(me), b = this.toScreen(tg), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      if (len <= 40) return;
      const ux = dx / len, uy = dy / len;
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.moveTo(a.x + ux * 22, a.y + uy * 22); ctx.lineTo(b.x - ux * 24, b.y - uy * 24); ctx.stroke(); ctx.setLineDash([]);
      const hx = a.x + ux * Math.min(52, len / 2), hy = a.y + uy * Math.min(52, len / 2);
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx + ux * 14, hy + uy * 14);
      ctx.lineTo(hx - ux * 8 - uy * 11, hy - uy * 8 + ux * 11); ctx.lineTo(hx - ux * 3, hy - uy * 3); ctx.lineTo(hx - ux * 8 + uy * 11, hy - uy * 8 - ux * 11);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Markers: you (dot with accuracy circle, arrow = where the phone points), target, other stations
    drawMarkers({ ctx }) {
      const mpp = this.metersPerPixel();
      for (const m of this.markers) {
        const { x, y } = this.toScreen(m);
        if (m.kind === 'me') { MapView.me(ctx, x, y, { accPx: m.acc ? Math.min(400, m.acc / mpp) : 0, arrow: Number.isFinite(this.rotation) }); continue; }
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
        ctx.globalAlpha = 1;
      }
    }
  }

  return {
    Map: Map2, CACHE, project, unproject, metersPerPixel,
    setEnabled(v) { enabled = !!v; apply(); },
    // 'osm' (map) or 'sat' (Esri satellite image) – shown only while the map is enabled
    setLayer(v) { base = v === 'sat' ? 'sat' : 'osm'; apply(); },
    layer: () => tiles.layer(),
    setRoads(v) { tiles.setLabels(v); },
    setLogger(fn) { onLog = fn; },
    clearCache: () => tiles.clearCache(),
    cachedCount: () => tiles.cachedCount(),
  };
})();
