// Generates weather/districts.js: the borders of the German districts (Landkreise and kreisfreie Städte) for the
// warning layer of the radar map in the app Wetter & Radar.
// Source: BKG, Verwaltungsgebiete 1:2 500 000 (VG2500), shapefile in ETRS89 / UTM 32N, licence dl-de/by-2-0
// (attribution "© GeoBasis-DE / BKG <year>", shown in the help of the app).
// Run by hand after downloading and unpacking the shapefile archive:
//   https://daten.gdz.bkg.bund.de/produkte/vg/vg2500/aktuell/vg2500_12-31.utm32s.shape.zip
//   node scripts/weather-districts.mjs <folder with VG2500_KRS.shp/.dbf> [year of the data]
// Output per district: AGS (5 digits = first digits of the DWD warn cell ids of its municipalities), name, kind and
// the rings as polyline strings (Google's encoding, WGS84 × 1000 = about 100 m), simplified with Douglas-Peucker.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const dir = process.argv[2];
const year = process.argv[3] || '2025';
if (!dir) { console.error('usage: node scripts/weather-districts.mjs <folder with VG2500_KRS.shp> [year]'); process.exit(1); }
const TOL = 250;        // simplification tolerance in metres
const FACTOR = 1000;    // coordinate precision of the output

// --- dBase attributes ---
function readDbf(file) {
  const b = readFileSync(file), n = b.readUInt32LE(4), hl = b.readUInt16LE(8), rl = b.readUInt16LE(10);
  const fields = [];
  for (let o = 32; b[o] !== 0x0d; o += 32) fields.push({ name: b.toString('latin1', o, o + 11).replace(/\0.*$/, ''), len: b[o + 16] });
  const rows = [];
  for (let i = 0; i < n; i++) {
    let p = hl + i * rl + 1; const r = {};
    for (const f of fields) { r[f.name] = b.toString('utf8', p, p + f.len).trim(); p += f.len; }
    rows.push(r);
  }
  return rows;
}
// --- polygons (shape type 5) ---
function readShp(file) {
  const b = readFileSync(file), out = [];
  for (let o = 100; o < b.length;) {
    const len = b.readInt32BE(o + 4) * 2, c = o + 8, type = b.readInt32LE(c);
    if (type === 5) {
      const np = b.readInt32LE(c + 36), nPts = b.readInt32LE(c + 40), parts = [];
      for (let i = 0; i < np; i++) parts.push(b.readInt32LE(c + 44 + i * 4));
      const pts = c + 44 + np * 4, rings = [];
      for (let i = 0; i < np; i++) {
        const ring = [];
        for (let k = parts[i]; k < (i + 1 < np ? parts[i + 1] : nPts); k++) ring.push([b.readDoubleLE(pts + k * 16), b.readDoubleLE(pts + k * 16 + 8)]);
        rings.push(ring);
      }
      out.push(rings);
    } else out.push([]);
    o = c + len;
  }
  return out;
}
// --- ETRS89 / UTM zone 32N → latitude, longitude (GRS80, Krüger series) ---
function utmToLatLon(E, N) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, lon0 = 9 * Math.PI / 180;
  const n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
  const beta = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480];
  const delta = [2 * n - 2 * n * n / 3 - 2 * n ** 3, 7 * n * n / 3 - 8 * n ** 3 / 5, 56 * n ** 3 / 15];
  const xi = N / (k0 * A), eta = (E - 500000) / (k0 * A);
  let xi1 = xi, eta1 = eta;
  for (let j = 1; j <= 3; j++) { xi1 -= beta[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); eta1 -= beta[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
  const chi = Math.asin(Math.sin(xi1) / Math.cosh(eta1));
  let lat = chi;
  for (let j = 1; j <= 3; j++) lat += delta[j - 1] * Math.sin(2 * j * chi);
  const lon = lon0 + Math.atan(Math.sinh(eta1) / Math.cos(xi1));
  return [lat * 180 / Math.PI, lon * 180 / Math.PI];
}
// --- Douglas-Peucker on the projected (metric) coordinates ---
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop(), [x1, y1] = pts[i], [x2, y2] = pts[j], dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    let best = -1, bd = 0;
    for (let k = i + 1; k < j; k++) {
      const [x, y] = pts[k];
      let t = l2 ? ((x - x1) * dx + (y - y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
      if (d > bd) { bd = d; best = k; }
    }
    if (bd > tol) { keep[best] = 1; stack.push([i, best], [best, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}
// --- polyline encoding ---
function encode(coords) {
  let s = '', pl = 0, pn = 0;
  const num = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); };
  for (const [lat, lon] of coords) { const a = Math.round(lat * FACTOR), b = Math.round(lon * FACTOR); num(a - pl); num(b - pn); pl = a; pn = b; }
  return s;
}

const rows = readDbf(join(dir, 'VG2500_KRS.dbf')), shapes = readShp(join(dir, 'VG2500_KRS.shp'));
if (rows.length !== shapes.length) throw new Error('dbf and shp differ');
let points = 0;
const list = rows.map((r, i) => {
  if (!/^\d{5}$/.test(r.AGS)) throw new Error('bad AGS ' + r.AGS);
  const rings = shapes[i]
    .map(ring => simplify(ring, TOL).map(([x, y]) => utmToLatLon(x, y)))
    .map(ring => ring.filter((p, k) => !k || Math.round(p[0] * FACTOR) !== Math.round(ring[k - 1][0] * FACTOR) || Math.round(p[1] * FACTOR) !== Math.round(ring[k - 1][1] * FACTOR)))
    .filter(ring => ring.length >= 4);
  points += rings.reduce((s, x) => s + x.length, 0);
  return [r.AGS, r.GEN, r.BEZ, rings.map(encode)];
}).sort((a, b) => a[0].localeCompare(b[0]));

const out = `/* Generated by scripts/weather-districts.mjs – do not edit by hand.
   German districts (Landkreise, kreisfreie Städte): [AGS, name, kind, rings as polyline strings (× ${FACTOR})].
   Source: © GeoBasis-DE / BKG ${year}, VG2500, licence dl-de/by-2-0 (www.govdata.de/dl-de/by-2-0), simplified. */
window.WeatherDistricts = { factor: ${FACTOR}, source: '© GeoBasis-DE / BKG ${year}', list: ${JSON.stringify(list)} };
`;
writeFileSync(join(ROOT, 'weather/districts.js'), out);
console.log(`weather/districts.js: ${list.length} districts, ${points} points, ${(out.length / 1024).toFixed(0)} KB`);
