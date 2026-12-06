/* Rain radar of the DWD (RADOLAN RV composite via Bright Sky) without DOM – window.Radar.
   Grid: DE1200, 1100 columns × 1200 rows of 1 km, row 0 in the north. Projection: polar stereographic on the WGS84
   ellipsoid, true scale at 60° N, central meridian 10° E; pixel (col, row) covers col ± 0.5 / row ± 0.5 (checked
   against PROJ: +proj=stere +lat_0=90 +lat_ts=60 +lon_0=10 +a=6378137 +b=6356752.3142451802
   +x_0=543196.83521776402 +y_0=3622588.8619310018, row = −y / 1000).
   Bright Sky (api.brightsky.dev/radar) sends one record per 5 minutes – the last measurements and the nowcast up to
   2 hours ahead – with "precipitation_5" = rain in 5 minutes in 0.01 mm as zlib-compressed little-endian uint16,
   base64, rows of the requested bbox (top, left, bottom, right – inclusive) from north to south.
   Usage:
     Radar.toGrid(lat, lon) → { x, y } (fractional column/row)    Radar.toLatLon(x, y) → { lat, lon }
     Radar.bboxAround(points, margin) → [top, left, bottom, right] clamped to the grid (null outside)
     await Radar.decode(base64) → Uint16Array          Radar.level(v) → colour level 0 … LEVELS.length
     Radar.mmh(v) → rain rate in mm/h                  Radar.frames(json, bbox, step, place) → frames (see there)
     Radar.nowcast(frames, now) → summary of the rain to come at the place */
(function (root) {
  'use strict';
  const COLS = 1100, ROWS = 1200;
  const A = 6378137, B = 6356752.3142451802, E = Math.sqrt(1 - B * B / (A * A));
  const X0 = 543196.83521776402, Y0 = 3622588.8619310018, LON0 = 10, RAD = Math.PI / 180;
  const tf = p => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - E * Math.sin(p)) / (1 + E * Math.sin(p)), E / 2);
  const mf = p => Math.cos(p) / Math.sqrt(1 - E * E * Math.sin(p) ** 2);
  const K = A * mf(60 * RAD) / tf(60 * RAD);

  function toGrid(lat, lon) {
    const r = K * tf(lat * RAD), d = (lon - LON0) * RAD;
    return { x: (r * Math.sin(d) + X0) / 1000, y: -(-r * Math.cos(d) + Y0) / 1000 };
  }
  // Inverse (Snyder 7-9 iterated) – for the outline of the radar area and tests
  function toLatLon(x, y) {
    const px = x * 1000 - X0, py = -y * 1000 - Y0, r = Math.hypot(px, py), t = r / K;
    let p = Math.PI / 2 - 2 * Math.atan(t);
    for (let i = 0; i < 8; i++) {
      const s = E * Math.sin(p);
      p = Math.PI / 2 - 2 * Math.atan(t * Math.pow((1 - s) / (1 + s), E / 2));
    }
    return { lat: p / RAD, lon: LON0 + Math.atan2(px, -py) / RAD };
  }
  const inGrid = g => g.x > -0.5 && g.y > -0.5 && g.x < COLS - 0.5 && g.y < ROWS - 0.5;

  // Grid box around geographic points with a margin in km; null if it misses the grid
  function bboxAround(points, margin = 0) {
    const gs = points.map(p => toGrid(p.lat, p.lon));
    const xs = gs.map(g => g.x), ys = gs.map(g => g.y);
    let l = Math.floor(Math.min(...xs) - margin), r = Math.ceil(Math.max(...xs) + margin);
    let t = Math.floor(Math.min(...ys) - margin), b = Math.ceil(Math.max(...ys) + margin);
    if (r < 0 || b < 0 || l > COLS - 1 || t > ROWS - 1) return null;
    l = Math.max(0, l); t = Math.max(0, t); r = Math.min(COLS - 1, r); b = Math.min(ROWS - 1, b);
    return [t, l, b, r];
  }

  async function inflate(bytes) {
    if (!('DecompressionStream' in root)) throw new Error('no-decompression');
    const ds = new root.DecompressionStream('deflate');
    const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
    return buf;
  }
  async function decode(b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const buf = await inflate(bytes);
    const n = buf.byteLength >> 1, dv = new DataView(buf), out = new Uint16Array(n);
    for (let i = 0; i < n; i++) out[i] = dv.getUint16(i * 2, true);
    return out;
  }

  // Colour levels by rain rate in mm/h (lower bounds); level 0 = dry. Values above 4095 are flags (no data).
  const LEVELS = [0.1, 0.5, 1, 2, 5, 10, 20, 50];
  const COLORS = ['#9ad3f5', '#4aa8e8', '#1f6fd1', '#1fa64a', '#e8d21d', '#f28a1a', '#d92626', '#b31fb3'];
  const mmh = v => v > 4095 ? 0 : v * 0.12; // 0.01 mm per 5 minutes → mm per hour
  function level(v) {
    const r = mmh(v);
    let l = 0;
    while (l < LEVELS.length && r >= LEVELS[l]) l++;
    return l;
  }

  /* Bright Sky answer → frames: [{ time (ms), measured (bool), w, h, step, levels: Uint8Array w×h, at: mm/h at the
     place or null }]. bbox = the requested [top, left, bottom, right]; step > 1 keeps the strongest of step×step cells
     (less memory when zoomed out); place = { lat, lon } or null. */
  async function frames(json, bbox, step, place) {
    const [t, l, b, r] = bbox, W = r - l + 1, H = b - t + 1;
    const w = Math.ceil(W / step), h = Math.ceil(H / step);
    const pg = place ? toGrid(place.lat, place.lon) : null;
    const pi = pg ? Math.round(pg.y) - t : -1, pj = pg ? Math.round(pg.x) - l : -1;
    const hasPlace = pi >= 0 && pj >= 0 && pi < H && pj < W;
    const out = [];
    for (const rec of (json && Array.isArray(json.radar) ? json.radar : [])) {
      const time = Date.parse(rec.timestamp);
      if (!Number.isFinite(time) || typeof rec.precipitation_5 !== 'string') continue;
      const src = /(\d{4}-\d\d-\d\dT[\d:]+(?:\+00:00|Z)?)$/.exec(String(rec.source || ''));
      const srcTime = src ? Date.parse(src[1]) : time;
      const raw = await decode(rec.precipitation_5);
      if (raw.length !== W * H) throw new Error('size');
      const lv = new Uint8Array(w * h);
      for (let i = 0; i < H; i++) {
        const row = i * W, oi = ((i / step) | 0) * w;
        for (let j = 0; j < W; j++) {
          const v = level(raw[row + j]);
          if (v) { const o = oi + ((j / step) | 0); if (v > lv[o]) lv[o] = v; }
        }
      }
      out.push({ time, measured: !(srcTime < time), w, h, step, levels: lv,
        at: hasPlace ? Math.round(mmh(raw[pi * W + pj]) * 100) / 100 : null });
    }
    out.sort((a, b2) => a.time - b2.time);
    return out;
  }

  /* Rain at the place from now on: { known, raining, start (ms|null), end (ms|null), max (mm/h), until (ms) }.
     Rain = at least the first colour level (0.1 mm/h). Uses the latest measurement and the nowcast after it. */
  function nowcast(fr, now) {
    const withPlace = fr.filter(f => f.at != null);
    if (!withPlace.length) return { known: false };
    let lastMeasured = -1;
    withPlace.forEach((f, i) => { if (f.measured) lastMeasured = i; });
    const from = Math.max(0, lastMeasured);
    const next = withPlace.slice(from).filter((f, i) => i === 0 || f.time >= now - 5 * 60000);
    const wet = f => f.at >= LEVELS[0];
    const raining = wet(next[0]);
    let start = null, end = null;
    for (const f of next) {
      if (!raining && start == null && wet(f)) start = f.time;
      if (raining && end == null && !wet(f)) end = f.time;
    }
    return { known: true, raining, start, end, max: Math.max(...next.map(f => f.at)),
      from: next[0].time, until: next[next.length - 1].time };
  }

  root.Radar = { COLS, ROWS, LEVELS, COLORS, toGrid, toLatLon, inGrid, bboxAround, decode, level, mmh, frames, nowcast };
})(typeof window !== 'undefined' ? window : globalThis);
