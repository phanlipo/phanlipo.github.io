/* Map view for measuring – window.MeasureMap, on the shared map view (assets/shared/map-view.js: projection,
   gestures, tiles).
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

  const MIN_Z = 2, MAX_Z = 21;
  const CACHE = 'map-measure:tiles';
  // Tiles (OSM, Esri satellite with roads and names) come from the shared module assets/shared/map-tiles.js
  let onLog = () => {};
  const tiles = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });
  // right of the divider when comparing: today's satellite image
  const tilesB = MapTiles.create({ cache: CACHE, log: (...a) => onLog(...a) });
  const comparing = () => tiles.layer() === 'wb' && tilesB.layer() === 'sat';

  const { project, unproject, metersPerPixel } = MapView;

  class MeasureMap extends MapView.View {
    constructor(canvas, app) {
      super(canvas, {
        z: 6, center: { lat: 51.16, lon: 10.45 }, minZ: MIN_Z, maxZ: MAX_Z,
        onView: () => app.onView && app.onView(),
        onTap: (p, s) => (app.tap ? app.tap(p, s) : app.add(p)),
        grab: (p, s) => this.grab(s),
        keys: { Enter: v => app.add(v.center), ' ': v => app.add(v.center),
          Delete: () => app.remove && app.remove(), Backspace: () => app.remove && app.remove() },
      });
      this.app = app;
      this.me = null; this.labels = true; this.color = '#0f766e';
      this.split = 0.5; this.splitLabels = ['', ''];
      this.use({ id: 'tiles', draw: env => this.drawBase(env) })
        .use({ id: 'tracks', draw: env => { const o = this.overlayData(); if (o) this.drawTracks(env.ctx, o.tracks || [], env.w, env.h); } })
        .use({ id: 'shape', draw: env => this.drawShape(env.ctx, env.col) })
        .use({ id: 'places', draw: env => { const o = this.overlayData(); if (o) this.drawPlaces(env.ctx, o.places || [], env.w, env.h); } })
        .use({ id: 'me', on: () => !!this.me, draw: env => { const q = this.toScreen(this.me);
          MapView.me(env.ctx, q.x, q.y, { accPx: this.me.acc ? this.me.acc / this.metersPerPixel() : 0 }); } })
        .use({ id: 'cross', draw: env => this.drawCross(env) })
        .use({ id: 'scale', draw: env => MapView.drawScale(env, { bottom: tiles.layer() ? env.h - 24 : env.h }) });
    }
    overlayData() { return this.app.overlay ? this.app.overlay() : null; }
    // Shows all points with a margin (at most zoom maxZ); one point at zoom 17 (or closer)
    fit(points, maxZ) {
      if (!points.length) return;
      if (points.length === 1) return this.setView(points[0], Math.max(this.z, Math.min(maxZ || 18, 17)));
      super.fit(points, { maxZ: maxZ || 19, margin: 50, whole: true });
    }
    // The app takes a drag that starts on a point, on the handle in the middle of an edge or on the divider
    grab({ x, y, touch }) {
      const app = this.app, h = this.hit(x, y, touch);
      const onSplit = !h && comparing() && Math.abs(x - this.size().w * this.split) <= (touch ? 24 : 12);
      if (!h && !onSplit) return null;
      const st = { kind: onSplit ? 'split' : h.kind, i: h ? h.i : -1, dragging: false, start: { x, y } };
      return {
        move: (q, s) => {
          if (st.kind === 'split') { this.setSplit(s.x / this.size().w); app.onSplit && app.onSplit(this.split); return; }
          if (!st.dragging) {
            app.begin();
            if (st.kind === 'mid') { app.insert(st.i, q); st.kind = 'vertex'; }
            st.dragging = true; app.select(st.i);
          }
          app.move(st.i, q); this.draw();
        },
        end: () => {
          if (st.dragging) { app.commit(); return; }
          if (st.kind === 'vertex') app.select(app.shape().selected === st.i ? -1 : st.i);
          else if (st.kind === 'mid') { app.begin(); app.insert(st.i, this.toLatLon(st.start.x, st.start.y)); app.select(st.i); app.commit(); }
        },
        cancel: () => { if (st.dragging) app.commit(); },
      };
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
    /* ---------- drawing ---------- */
    // Tiles (in the comparison: the earlier image left of the divider, today's right), the grid where none are
    drawBase(env) {
      const { ctx, w, h } = env;
      if (comparing()) {
        const sx = Math.round(w * this.split), part = (t, a, b) => {
          ctx.save(); ctx.beginPath(); ctx.rect(a, 0, b - a, h); ctx.clip();
          const n = this.drawTiles(ctx, t, a, b); ctx.restore(); return n;
        };
        env.tilesDrawn = part(tiles, 0, sx) + part(tilesB, sx, w);
      } else env.tilesDrawn = this.drawTiles(ctx, tiles);
      if (!env.tilesDrawn) this.drawGrid(ctx, w, h, MapView.scale(this.metersPerPixel()).px, env.col('--border'));
      if (comparing()) this.drawSplit(ctx, w, h);
    }
    // Centre cross (Enter / "point in the middle" put a point here): light halo + dark line on map, image and grid
    drawCross({ ctx, w, h, col, tilesDrawn }) {
      const cross = () => { ctx.beginPath(); ctx.moveTo(w / 2 - 9, h / 2); ctx.lineTo(w / 2 + 9, h / 2); ctx.moveTo(w / 2, h / 2 - 9); ctx.lineTo(w / 2, h / 2 + 9); ctx.stroke(); };
      ctx.globalAlpha = 0.8;
      if (tilesDrawn) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; cross(); }
      ctx.strokeStyle = tilesDrawn ? '#1f2937' : col('--muted'); ctx.lineWidth = 1.5; cross();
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
