/* Reading and writing geo files – window.GeoFiles. No network, no page DOM (only DOMParser for XML).
     GeoFiles.parse(text, fileName) → { places: [{ name, lat, lon, ele, time }], tracks: [{ name, pts }] }
       GPX (wpt; trk/trkseg/trkpt and rte/rtept as tracks), KML (Placemark with Point, LineString, gx:Track,
       Polygon outline) and GeoJSON (Point, MultiPoint, LineString, MultiLineString, Polygon outer ring; Feature,
       FeatureCollection, bare geometries). A track point is [lat, lon, ele | null, time in s | null].
       Throws Error('format') for anything else, Error('empty') when nothing usable is inside.
     GeoFiles.gpx({ name, places, tracks }) → GPX 1.1 text (waypoints, one trk per track)
     GeoFiles.simplify(pts, toleranceM, max) → fewer points along the same line (Douglas–Peucker, then thinned to max)
     GeoFiles.stats(pts) → { length (m), duration (s | null), ascent (m | null) }
   Names and descriptions from files are other people's text: the page shows them only as text. */
window.GeoFiles = (function () {
  'use strict';

  const R = 6371008.8, RAD = Math.PI / 180;
  const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const okLatLon = (lat, lon) => lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const cleanName = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 80);
  const secs = s => { if (s == null || s === '') return null; const t = Date.parse(s); return Number.isFinite(t) ? Math.round(t / 1000) : null; };
  const round = (v, d) => v === null ? null : +v.toFixed(d);
  const pt = (lat, lon, ele = null, time = null) => [round(lat, 6), round(lon, 6), ele === null ? null : Math.round(ele * 10) / 10, time];

  /* ---------- reading ---------- */
  // Children by local name (namespaces differ between files: gpx 1.0/1.1, kml 2.2, gx)
  const kids = (el, name) => [...el.children].filter(c => c.localName === name);
  const kid = (el, name) => kids(el, name)[0] || null;
  const all = (el, name) => [...el.getElementsByTagNameNS('*', name)];
  const text = (el, name) => { const c = el && kid(el, name); return c ? c.textContent : ''; };

  function parseGpx(doc) {
    const out = { places: [], tracks: [] }, root = doc.documentElement;
    for (const w of all(root, 'wpt')) {
      const lat = num(w.getAttribute('lat')), lon = num(w.getAttribute('lon'));
      if (okLatLon(lat, lon)) out.places.push({ name: cleanName(text(w, 'name')), lat: round(lat, 6), lon: round(lon, 6), ele: num(text(w, 'ele')), time: secs(text(w, 'time')) });
    }
    const line = (el, ptName) => {
      const pts = [];
      for (const p of all(el, ptName)) {
        const lat = num(p.getAttribute('lat')), lon = num(p.getAttribute('lon'));
        if (okLatLon(lat, lon)) pts.push(pt(lat, lon, num(text(p, 'ele')), secs(text(p, 'time'))));
      }
      return pts;
    };
    for (const t of all(root, 'trk')) out.tracks.push({ name: cleanName(text(t, 'name')), pts: line(t, 'trkpt') });
    for (const r of all(root, 'rte')) out.tracks.push({ name: cleanName(text(r, 'name')), pts: line(r, 'rtept') });
    return out;
  }

  // "lon,lat[,alt] lon,lat[,alt] …"
  const kmlCoords = s => String(s || '').trim().split(/\s+/).map(c => c.split(',').map(num))
    .filter(c => okLatLon(c[1], c[0])).map(c => pt(c[1], c[0], c[2] ?? null));
  function parseKml(doc) {
    const out = { places: [], tracks: [] };
    for (const pm of all(doc.documentElement, 'Placemark')) {
      const name = cleanName(text(pm, 'name'));
      for (const p of all(pm, 'Point')) {
        const c = kmlCoords(text(p, 'coordinates'))[0];
        if (c) out.places.push({ name, lat: c[0], lon: c[1], ele: c[2], time: null });
      }
      for (const l of all(pm, 'LineString')) out.tracks.push({ name, pts: kmlCoords(text(l, 'coordinates')) });
      for (const p of all(pm, 'Polygon')) {
        const ring = p.getElementsByTagNameNS('*', 'outerBoundaryIs')[0];
        if (ring) out.tracks.push({ name, pts: kmlCoords(all(ring, 'coordinates')[0] && all(ring, 'coordinates')[0].textContent) });
      }
      for (const tr of all(pm, 'Track')) { // gx:Track: <when> and <gx:coord>lon lat alt</gx:coord>
        const when = all(tr, 'when').map(w => secs(w.textContent)), pts = [];
        all(tr, 'coord').forEach((c, i) => {
          const v = c.textContent.trim().split(/\s+/).map(num);
          if (okLatLon(v[1], v[0])) pts.push(pt(v[1], v[0], v[2] ?? null, when[i] ?? null));
        });
        out.tracks.push({ name, pts });
      }
    }
    return out;
  }

  function parseGeoJson(data) {
    const out = { places: [], tracks: [] };
    const pos = c => Array.isArray(c) && okLatLon(num(c[1]), num(c[0])) ? pt(num(c[1]), num(c[0]), c.length > 2 ? num(c[2]) : null) : null;
    const line = cs => (Array.isArray(cs) ? cs : []).map(pos).filter(Boolean);
    function geometry(g, name, depth) {
      if (!g || typeof g !== 'object' || depth > 4) return;
      const c = g.coordinates;
      if (g.type === 'Point') { const p = pos(c); if (p) out.places.push({ name, lat: p[0], lon: p[1], ele: p[2], time: null }); }
      else if (g.type === 'MultiPoint') for (const x of c || []) { const p = pos(x); if (p) out.places.push({ name, lat: p[0], lon: p[1], ele: p[2], time: null }); }
      else if (g.type === 'LineString') out.tracks.push({ name, pts: line(c) });
      else if (g.type === 'MultiLineString') for (const l of c || []) out.tracks.push({ name, pts: line(l) });
      else if (g.type === 'Polygon') out.tracks.push({ name, pts: line(c && c[0]) });
      else if (g.type === 'MultiPolygon') for (const p of c || []) out.tracks.push({ name, pts: line(p && p[0]) });
      else if (g.type === 'GeometryCollection') for (const x of g.geometries || []) geometry(x, name, depth + 1);
    }
    const feature = f => {
      const p = f && f.properties && typeof f.properties === 'object' ? f.properties : {};
      geometry(f && f.geometry, cleanName(p.name ?? p.title ?? p.Name ?? ''), 0);
    };
    if (data.type === 'FeatureCollection') (Array.isArray(data.features) ? data.features : []).forEach(feature);
    else if (data.type === 'Feature') feature(data);
    else geometry(data, '', 0);
    return out;
  }

  function parse(textIn, fileName) {
    const s = String(textIn || '').replace(/^﻿/, '').trim();
    let out;
    if (s.startsWith('{')) {
      let data;
      try { data = JSON.parse(s); } catch (_) { throw new Error('format'); }
      if (!data || typeof data.type !== 'string') throw new Error('format');
      out = parseGeoJson(data);
    } else if (s.startsWith('<')) {
      const doc = new DOMParser().parseFromString(s, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Error('format');
      const root = doc.documentElement.localName;
      if (root === 'gpx') out = parseGpx(doc);
      else if (root === 'kml') out = parseKml(doc);
      else throw new Error('format');
    } else throw new Error('format');
    // nameless items get the file name (and a number when there are several)
    const base = cleanName(String(fileName || '').replace(/\.[a-z0-9]+$/i, '')) || 'Import';
    out.tracks = out.tracks.filter(t => t.pts.length >= 2);
    for (const list of [out.tracks, out.places]) {
      const nameless = list.filter(x => !x.name);
      nameless.forEach((x, i) => { x.name = nameless.length > 1 ? `${base} ${i + 1}` : base; });
    }
    if (!out.places.length && !out.tracks.length) throw new Error('empty');
    return out;
  }

  /* ---------- writing ---------- */
  const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
  const iso = s => new Date(s * 1000).toISOString().replace(/\.000Z$/, 'Z');
  function gpx({ name, places = [], tracks = [] }) {
    const L = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx version="1.1" creator="phanlipo.github.io/map-measure" xmlns="http://www.topografix.com/GPX/1/1">',
      `  <metadata>${name ? `<name>${esc(name)}</name>` : ''}<time>${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</time></metadata>`];
    for (const p of places) {
      L.push(`  <wpt lat="${p.lat}" lon="${p.lon}">${p.ele != null ? `<ele>${p.ele}</ele>` : ''}${p.time ? `<time>${iso(p.time)}</time>` : ''}<name>${esc(p.name || '')}</name></wpt>`);
    }
    for (const t of tracks) {
      L.push(`  <trk><name>${esc(t.name || '')}</name><trkseg>`);
      for (const q of t.pts) L.push(`    <trkpt lat="${q[0]}" lon="${q[1]}">${q[2] != null ? `<ele>${q[2]}</ele>` : ''}${q[3] ? `<time>${iso(q[3])}</time>` : ''}</trkpt>`);
      L.push('  </trkseg></trk>');
    }
    L.push('</gpx>', '');
    return L.join('\n');
  }

  /* ---------- geometry ---------- */
  function dist(a, b) { // haversine – enough for track statistics and thinning
    const dLat = (b[0] - a[0]) * RAD, dLon = (b[1] - a[1]) * RAD;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // Douglas–Peucker in a local plane (metres), iterative
  function simplify(pts, tol = 2, max = 3000) {
    if (pts.length <= 2) return pts.slice();
    const lat0 = pts[0][0] * RAD, xy = pts.map(p => [p[1] * RAD * R * Math.cos(lat0), p[0] * RAD * R]);
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const [ax, ay] = xy[a], [bx, by] = xy[b], dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      let best = -1, bd = tol;
      for (let i = a + 1; i < b; i++) {
        const [px, py] = xy[i];
        let u = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
        u = Math.max(0, Math.min(1, u));
        const d = Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
        if (d > bd) { bd = d; best = i; }
      }
      if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
    }
    let out = pts.filter((_, i) => keep[i]);
    if (out.length > max) { const step = (out.length - 1) / (max - 1); out = Array.from({ length: max }, (_, i) => out[Math.round(i * step)]); }
    return out;
  }
  function stats(pts) {
    let length = 0, ascent = null, ref = null;
    for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
    // ascent with 5 m hysteresis (GPS and DEM heights are noisy)
    for (const p of pts) {
      if (p[2] == null) continue;
      if (ref === null) { ref = p[2]; ascent = 0; continue; }
      if (p[2] - ref >= 5) { ascent += p[2] - ref; ref = p[2]; } else if (ref - p[2] >= 5) ref = p[2];
    }
    const t0 = pts.find(p => p[3]), t1 = [...pts].reverse().find(p => p[3]);
    const duration = t0 && t1 && t1[3] > t0[3] ? t1[3] - t0[3] : null;
    return { length, duration, ascent };
  }

  return { parse, gpx, simplify, stats, dist };
})();
