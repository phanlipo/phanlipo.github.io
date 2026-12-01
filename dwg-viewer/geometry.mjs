// DWG Viewer – turns the drawing database of LibreDWG (DwgDatabase from @mlightcad/libredwg-web) into
// plain geometry the page can draw quickly: stroke batches (polylines), fill batches (polygons), hatch
// patterns and texts, grouped by layer and colour. No DOM, no LibreDWG: runs in the worker and in tests.
//
// Model space only. Blocks (INSERT, dimension blocks) are expanded with their transformation; entities on
// layer "0" inside a block take the layer of the insert, colour/linetype ByBlock those of the insert.
// Coordinates are stored relative to `origin` (centre of the drawing) as Float32 – CAD files often sit far
// from 0/0 (e.g. Gauß-Krüger coordinates), which Float32 could not hold precisely.

// AutoCAD Color Index → RGB (index 0…256; 0 = ByBlock, 7 = foreground, 256 = ByLayer)
const ACI_HEX =
  '000000ff0000ffff0000ff0000ffff0000ffff00ffffffff808080c0c0c0ff0000ff7f7fcc0000cc6666990000994c4c'+
  '7f00007f3f3f4c00004c2626ff3f00ff9f7fcc3300cc7f66992600995f4c7f1f007f4f3f4c13004c2f26ff7f00ffbf7f'+
  'cc6600cc9966994c0099724c7f3f007f5f3f4c26004c3926ffbf00ffdf7fcc9900ccb26699720099854c7f5f007f6f3f'+
  '4c39004c4226ffff00ffff7fcccc00cccc6698980098984c7f7f007f7f3f4c4c004c4c26bfff00dfff7f99cc00b2cc66'+
  '72980085984c5f7f006f7f3f394c00424c267fff00bfff7f66cc0099cc664c980072984c3f7f005f7f3f264c00394c26'+
  '3fff009fff7f33cc007fcc662698005f984c1f7f004f7f3f134c002f4c2600ff007fff7f00cc0066cc660098004c984c'+
  '007f003f7f3f004c00264c2600ff3f7fff9f00cc3366cc7f0098264c985f007f1f3f7f4f004c13264c2f00ff7f7fffbf'+
  '00cc6666cc9900984c4c9872007f3f3f7f5f004c26264c3900ffbf7fffdf00cc9966ccb20098724c9885007f5f3f7f6f'+
  '004c39264c4200ffff7fffff00cccc66cccc0098984c9898007f7f3f7f7f004c4c264c4c00bfff7fdfff0099cc66b2cc'+
  '0072984c8598005f7f3f6f7f00394c26424c007fff7fbfff0066cc6699cc004c984c7298003f7f3f5f7f00264c26394c'+
  '003fff7f9fff0033cc667fcc0026984c5f98001f7f3f4f7f00134c262f4c0000ff7f7fff0000cc6666cc0000984c4c98'+
  '00007f3f3f7f00004c26264c3f00ff9f7fff3300cc7f66cc2600985f4c981f007f4f3f7f13004c2f264c7f00ffbf7fff'+
  '6600cc9966cc4c0098724c983f007f5f3f7f26004c39264cbf00ffdf7fff9900ccb266cc720098854c985f007f6f3f7f'+
  '39004c42264cff00ffff7fffcc00cccc66cc980098984c987f007f7f3f7f4c004c4c264cff00bfff7fdfcc0099cc66b2'+
  '980072984c857f005f7f3f6f4c00394c2642ff007fff7fbfcc0066cc669998004c984c727f003f7f3f5f4c00264c2639'+
  'ff003fff7f9fcc0033cc667f980026984c5f7f001f7f3f4f4c00134c262f3333335b5b5b848484adadadd6d6d6ffffff'+
  '000000'+
  '';
const ACI = [];
for (let i = 0; i < ACI_HEX.length; i += 6) ACI.push(parseInt(ACI_HEX.slice(i, i + 6), 16));

export const FG = -1; // "foreground": black on a light background, white on a dark one (ACI 7)
const TAU = Math.PI * 2;
const MAX_NUMBERS = 12e6;   // coordinate budget (≈ 100 MB as Float64 while building) – rest is cut
const MAX_DEPTH = 12;       // nested blocks
const MAX_TEXTS = 60000;

// ---------- affine 2D transforms [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f ----------
const ID = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const translate = (x, y) => [1, 0, 0, 1, x, y];
const rotate = r => { const c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
const scale = (x, y) => [x, 0, 0, y, 0, 0];
const MIRROR_X = [-1, 0, 0, 1, 0, 0];
// Entities with extrusion (0,0,-1) are drawn in a mirrored object coordinate system (arbitrary axis algorithm)
const ocs = (e, m) => (e.extrusionDirection && e.extrusionDirection.z < 0 ? mul(m, MIRROR_X) : m);
const det = m => m[0] * m[3] - m[1] * m[2];
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

// Readable text from MTEXT codes (\P new line, {\H1.2x;…}, \S1^2; stacking, \U+00B2 …)
export function mtextPlain(src) {
  const s = String(src || '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{' || ch === '}') continue;
    if (ch !== '\\') { out += ch; continue; }
    const n = s[i + 1];
    if (n === undefined) break;
    if (n === 'P' || n === 'X' || n === 'N') { out += '\n'; i++; }
    else if (n === '~') { out += ' '; i++; }
    else if (n === '\\' || n === '{' || n === '}') { out += n; i++; }
    else if ('LlOoKk'.includes(n)) i++;
    else if (n === 'U' && s[i + 2] === '+' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 3, i + 7))) { out += String.fromCharCode(parseInt(s.slice(i + 3, i + 7), 16)); i += 6; }
    else if (n === 'S') {
      const end = s.indexOf(';', i + 2);
      const body = end < 0 ? s.slice(i + 2) : s.slice(i + 2, end);
      out += body.replace(/[\^#/]/, '/');
      i = end < 0 ? s.length : end;
    } else {
      // formatting with a parameter up to ";" (\A1; \C3; \fArial|b0; \H1.2x; \pxt2; \W0.8; \Q15; \T1.1;)
      const end = s.indexOf(';', i + 2);
      i = end < 0 ? i + 1 : end;
    }
  }
  return special(out).replace(/[ \t]+\n/g, '\n').trim();
}
// %%c Ø, %%d °, %%p ±, %%u/%%o (underline/overline toggles), %%nnn character code
export function special(s) {
  return String(s || '')
    .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoOkK]/g, '')
    .replace(/%%(\d{3})/g, (_, n) => String.fromCharCode(+n)).replace(/%%%/g, '%');
}

// ---------- curves → points ----------
function arcPoints(cx, cy, r, a0, a1, out) {
  let sweep = a1 - a0;
  while (sweep <= 0) sweep += TAU;
  if (sweep > TAU) sweep = TAU;
  const n = Math.max(4, Math.ceil(sweep / TAU * 96));
  for (let i = 0; i <= n; i++) { const a = a0 + sweep * i / n; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
}
// Polyline vertices with bulges (arc segments): bulge = tan(angle/4), positive = counter-clockwise
function bulgePoints(verts, closed, out) {
  const n = verts.length;
  if (!n) return;
  out.push(num(verts[0].x), num(verts[0].y));
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p = verts[i], q = verts[(i + 1) % n];
    const x1 = num(p.x), y1 = num(p.y), x2 = num(q.x), y2 = num(q.y);
    const b = num(p.bulge);
    if (b && Math.abs(b) > 1e-9 && (x1 !== x2 || y1 !== y2)) {
      const ang = 4 * Math.atan(b);                 // included angle (signed)
      const d = Math.hypot(x2 - x1, y2 - y1);
      const r = d / (2 * Math.sin(Math.abs(ang) / 2));
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const h = r * Math.cos(Math.abs(ang) / 2);   // centre distance from chord
      const nx = -(y2 - y1) / d, ny = (x2 - x1) / d; // left normal
      const sgn = (b > 0) === (Math.abs(ang) < Math.PI) ? 1 : -1;
      const cx = mx + nx * h * sgn, cy = my + ny * h * sgn;
      const a0 = Math.atan2(y1 - cy, x1 - cx);
      const steps = Math.max(2, Math.ceil(Math.abs(ang) / TAU * 96));
      for (let k = 1; k <= steps; k++) { const a = a0 + ang * k / steps; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
    } else out.push(x2, y2);
  }
}
// Ellipse: centre, major axis vector, ratio minor/major, parameters t0…t1
function ellipsePoints(cx, cy, mx, my, ratio, t0, t1, out) {
  let sweep = t1 - t0;
  while (sweep <= 0) sweep += TAU;
  if (sweep > TAU + 1e-9) sweep = TAU;
  const n = Math.max(8, Math.ceil(sweep / TAU * 96));
  const nx = -my * ratio, ny = mx * ratio;
  for (let i = 0; i <= n; i++) {
    const t = t0 + sweep * i / n, c = Math.cos(t), s = Math.sin(t);
    out.push(cx + mx * c + nx * s, cy + my * c + ny * s);
  }
}
// NURBS curve by de Boor's algorithm (control points with optional weights, clamped or not)
function splinePoints(deg, knots, ctrl, weights, out) {
  const n = ctrl.length;
  if (n < 2) return;
  const p = Math.max(1, Math.min(deg || 3, n - 1));
  let U = knots && knots.length === n + p + 1 ? knots : null;
  if (!U) { U = []; for (let i = 0; i <= n + p; i++) U.push(i <= p ? 0 : i >= n ? n - p : i - p); }
  const w = i => (weights && weights.length === n && weights[i] > 0 ? weights[i] : num(ctrl[i].w) > 0 ? ctrl[i].w : 1);
  const lo = U[p], hi = U[n];
  if (!(hi > lo)) { for (const c of ctrl) out.push(num(c.x), num(c.y)); return; }
  const steps = Math.min(400, Math.max(8, (n - 1) * 10));
  for (let s = 0; s <= steps; s++) {
    const u = s === steps ? hi : lo + (hi - lo) * s / steps;
    let k = p;
    while (k < n - 1 && u >= U[k + 1]) k++;
    const dx = [], dy = [], dw = [];
    for (let j = 0; j <= p; j++) {
      const i = k - p + j, wi = w(i);
      dx.push(num(ctrl[i].x) * wi); dy.push(num(ctrl[i].y) * wi); dw.push(wi);
    }
    for (let r = 1; r <= p; r++) {
      for (let j = p; j >= r; j--) {
        const i = k - p + j;
        const den = U[i + p - r + 1] - U[i];
        const a = den ? (u - U[i]) / den : 0;
        dx[j] = (1 - a) * dx[j - 1] + a * dx[j];
        dy[j] = (1 - a) * dy[j - 1] + a * dy[j];
        dw[j] = (1 - a) * dw[j - 1] + a * dw[j];
      }
    }
    out.push(dx[p] / dw[p], dy[p] / dw[p]);
  }
}

// Smooth curve through fit points (centripetal-free Catmull-Rom; close to the CAD spline through them)
function throughPoints(p, out) {
  if (p.length < 3) { for (const q of p) out.push(q[0], q[1]); return; }
  const at = i => p[Math.max(0, Math.min(p.length - 1, i))];
  out.push(p[0][0], p[0][1]);
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push(f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]));
    }
  }
}

// DXF text: LibreDWG hands out UTF-8 bytes as single characters ("WÃ¤nde") – decoded again here
export function fixUtf8(s) {
  if (!s || !/[\u00c2-\u00f4][\u0080-\u00bf]/.test(s)) return s;
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) return s; bytes[i] = c; }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return s; }
}

// Layer table of an ASCII DXF file: name → { color (negative = off), flags (1 = frozen) }
export function dxfLayers(text) {
  const out = new Map();
  const lines = String(text).split(/\r?\n/);
  let inTable = false, cur = null;
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = lines[i].trim(), val = lines[i + 1].trim();
    if (code === '0') {
      if (cur && cur.name != null) out.set(cur.name, cur);
      cur = null;
      if (val === 'ENDTAB' || val === 'ENDSEC') { if (inTable) break; continue; }
      if (val === 'LAYER') { cur = { name: null, color: 0, flags: 0 }; inTable = true; }
      continue;
    }
    if (!cur) continue;
    if (code === '2') cur.name = lines[i + 1].replace(/\r$/, '');
    else if (code === '62') cur.color = parseInt(val, 10) || 0;
    else if (code === '70') cur.flags = parseInt(val, 10) || 0;
  }
  return out;
}

// ---------- the builder ----------
export function build(db, opts = {}) {
  const t0 = Date.now();
  const header = db.header || {};
  const tables = db.tables || {};
  const ltscale = num(header.LTSCALE) || 1;

  // Layers
  const layers = [];
  const layerIdx = new Map();
  const layerOf = name => {
    const key = name || '0';
    let i = layerIdx.get(key);
    if (i === undefined) {
      i = layers.length;
      layerIdx.set(key, i);
      layers.push({ name: key, color: FG, off: false, frozen: false, lineType: '', count: 0 });
    }
    return i;
  };
  const fix = opts.fixText || (x => x);
  for (const l of (tables.LAYER && tables.LAYER.entries) || []) {
    const i = layerOf(l.name);
    const L = layers[i];
    L.color = l.colorIndex >= 1 && l.colorIndex <= 255 ? aciColor(l.colorIndex) : rgbColor(l.color);
    L.off = !!l.off; L.frozen = !!l.frozen; L.lineType = l.lineType || '';
    // DXF: LibreDWG loses the sign of the colour (negative = layer off) – taken from the file itself
    const own = opts.dxfLayers && opts.dxfLayers.get(fix(String(l.name)));
    if (own) { if (own.color) L.color = aciColor(Math.abs(own.color)); L.off = own.color < 0; L.frozen = !!(own.flags & 1); }
  }
  // Linetypes: name → dash pattern in drawing units (positive dash, negative gap, 0 dot)
  const ltypes = new Map();
  for (const t of (tables.LTYPE && tables.LTYPE.entries) || []) {
    const pat = (t.pattern || []).map(p => num(p.elementLength));
    if (pat.length >= 2 && pat.some(v => v < 0)) ltypes.set(String(t.name).toUpperCase(), pat);
  }
  // Block definitions by name
  const blocks = new Map();
  for (const b of (tables.BLOCK_RECORD && tables.BLOCK_RECORD.entries) || []) blocks.set(b.name, b);
  const topLayer = e => e.layer || '0';
  const modelEntities = db.entities.filter(e => e.ownerBlockRecordSoftId === modelHandle(tables, db));

  const strokes = new Map(); // key → {L, c, dash, pts: [], starts: []}
  const fills = new Map();   // key → {L, c, a, pts: [], starts: [], rings}
  const hatches = [];
  const texts = [];
  const stats = { entities: 0, byType: {}, skipped: {}, truncated: false, inserts: 0, xlines: 0 };
  let numbers = 0;
  const centers = []; // [x, y, minX, minY, maxX, maxY] per top-level entity for the fit extents
  let box = null;     // bbox of the current top-level entity

  const grow = (x, y) => {
    if (!box) box = [x, y, x, y];
    else { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; }
  };
  const tx = (m, pts) => {
    const out = new Array(pts.length);
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], y = pts[i + 1];
      out[i] = m[0] * x + m[2] * y + m[4]; out[i + 1] = m[1] * x + m[3] * y + m[5];
    }
    return out;
  };
  function addStroke(ctx, pts, closed) {
    if (pts.length < 4 || stats.truncated) return;
    if (numbers + pts.length > MAX_NUMBERS) { stats.truncated = true; return; }
    const w = tx(ctx.m, pts);
    for (let i = 0; i < w.length; i += 2) { if (!Number.isFinite(w[i]) || !Number.isFinite(w[i + 1])) return; }
    if (closed) w.push(w[0], w[1]);
    const dash = ctx.dash;
    const key = ctx.L + '|' + ctx.c + '|' + (dash ? dash.join(',') : '');
    let b = strokes.get(key);
    if (!b) strokes.set(key, b = { L: ctx.L, c: ctx.c, dash, pts: [], starts: [] });
    b.starts.push(b.pts.length / 2);
    for (let i = 0; i < w.length; i += 2) { b.pts.push(w[i], w[i + 1]); grow(w[i], w[i + 1]); }
    numbers += w.length;
    layers[ctx.L].count++;
  }
  function addFill(ctx, rings, alpha) {
    if (!rings.length || stats.truncated) return;
    const a = Math.round((alpha == null ? 1 : alpha) * 100) / 100;
    const key = ctx.L + '|' + ctx.c + '|' + a;
    let b = fills.get(key);
    if (!b) fills.set(key, b = { L: ctx.L, c: ctx.c, a, pts: [], starts: [], shapes: [] });
    b.shapes.push(b.starts.length);
    for (const r of rings) {
      if (r.length < 6) continue;
      const w = tx(ctx.m, r);
      b.starts.push(b.pts.length / 2);
      for (let i = 0; i < w.length; i += 2) { b.pts.push(w[i], w[i + 1]); grow(w[i], w[i + 1]); }
      numbers += w.length;
    }
    layers[ctx.L].count++;
  }
  function addText(ctx, t) {
    if (!t.s || texts.length >= MAX_TEXTS) return;
    const m = ctx.m;
    const x = m[0] * t.x + m[2] * t.y + m[4], y = m[1] * t.x + m[3] * t.y + m[5];
    const ux = m[0] * Math.cos(t.r) + m[2] * Math.sin(t.r), uy = m[1] * Math.cos(t.r) + m[3] * Math.sin(t.r);
    const sx = Math.hypot(ux, uy) || 1;
    const sy = Math.abs(det(m)) / sx || 1;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    texts.push({ L: ctx.L, c: ctx.c, x, y, h: t.h * sy, r: Math.atan2(uy, ux), w: (t.w || 1) * sx / sy,
      s: fix(t.s), ax: t.ax, ay: t.ay, mw: t.mw ? t.mw * sx : 0, ls: t.ls || 0 });
    grow(x, y);
    layers[ctx.L].count++;
  }

  // Effective drawing state of an entity inside a block reference
  function context(e, parent) {
    let lname = e.layer || '0';
    if (lname === '0' && parent.layerName) lname = parent.layerName;
    const L = layerOf(lname);
    const layer = layers[L];
    let c;
    if (e.color != null && e.colorIndex !== 256 && e.colorIndex !== 0) c = rgbColor(e.color);
    else if (e.colorIndex === 256 || e.colorIndex == null) c = layer.color;
    else if (e.colorIndex === 0) c = parent.c != null ? parent.c : FG;
    else c = aciColor(e.colorIndex);
    let lt = e.lineType || '';
    if (!lt || /^bylayer$/i.test(lt)) lt = layer.lineType;
    let dash = null;
    if (/^byblock$/i.test(lt)) dash = parent.dash || null;
    else {
      const pat = ltypes.get(String(lt).toUpperCase());
      if (pat) {
        const k = ltscale * (num(e.lineTypeScale) || 1) * (parent.ltk || 1);
        dash = canvasDash(pat, k);
      }
    }
    return { L, c, dash, layerName: lname, m: parent.m, depth: parent.depth, ltk: parent.ltk };
  }

  function entity(e, parent) {
    if (!e || e.isVisible === false) return;
    const ctx = context(e, parent);
    const type = e.type;
    stats.byType[type] = (stats.byType[type] || 0) + 1;
    switch (type) {
      case 'LINE':
        addStroke(ctx, [num(e.startPoint.x), num(e.startPoint.y), num(e.endPoint.x), num(e.endPoint.y)]);
        break;
      case 'LWPOLYLINE': case 'POLYLINE2D': case 'POLYLINE3D': {
        const verts = e.vertices || [];
        const closed = !!(e.flag & 1) || (type === 'LWPOLYLINE' && !!(e.flag & 512));
        const pts = [];
        bulgePoints(type === 'POLYLINE3D' ? verts.map(v => ({ x: v.x, y: v.y })) : verts, closed, pts);
        addStroke(type === 'POLYLINE3D' ? ctx : { ...ctx, m: ocs(e, ctx.m) }, pts);
        break;
      }
      case 'ARC': case 'CIRCLE': {
        const pts = [];
        const full = type === 'CIRCLE';
        arcPoints(num(e.center.x), num(e.center.y), num(e.radius), full ? 0 : num(e.startAngle), full ? TAU : num(e.endAngle), pts);
        addStroke({ ...ctx, m: ocs(e, ctx.m) }, pts);
        break;
      }
      case 'ELLIPSE': {
        const pts = [];
        const a = e.majorAxisEndPoint || {};
        ellipsePoints(num(e.center.x), num(e.center.y), num(a.x), num(a.y), num(e.axisRatio) || 1, num(e.startAngle), num(e.endAngle) || TAU, pts);
        addStroke(ctx, pts);
        break;
      }
      case 'SPLINE': {
        const pts = [];
        if (e.controlPoints && e.controlPoints.length >= 2) splinePoints(e.degree, e.knots, e.controlPoints, e.weights, pts);
        else throughPoints((e.fitPoints || []).map(p => [num(p.x), num(p.y)]), pts);
        addStroke(ctx, pts, !!(e.flag & 1) && pts.length > 4);
        break;
      }
      case 'SOLID': case 'TRACE': {
        const c = [e.corner1, e.corner2, e.corner4 || e.corner3, e.corner3].filter(Boolean);
        if (c.length < 3) break;
        const ring = [];
        for (const p of c) ring.push(num(p.x), num(p.y));
        addFill({ ...ctx, m: ocs(e, ctx.m) }, [ring], 1);
        break;
      }
      case '3DFACE': {
        const c = [e.corner1, e.corner2, e.corner3, e.corner4].filter(Boolean);
        const pts = [];
        for (const p of c) pts.push(num(p.x), num(p.y));
        addStroke(ctx, pts, true);
        break;
      }
      case 'HATCH': hatch(e, { ...ctx, m: ocs(e, ctx.m) }); break;
      case 'TEXT': case 'ATTRIB': text(e, ctx); break;
      case 'MTEXT': mtext(e, ctx); break;
      case 'INSERT': insert(e, ctx, parent); break;
      case 'DIMENSION': {
        const b = blocks.get(e.name);
        if (b && ctx.depth < MAX_DEPTH) blockEntities(b, { ...ctx, m: ctx.m, depth: ctx.depth + 1 });
        else stats.skipped[type] = (stats.skipped[type] || 0) + 1;
        break;
      }
      case 'LEADER': {
        const pts = [];
        for (const p of e.vertices || []) pts.push(num(p.x), num(p.y));
        addStroke(ctx, pts);
        break;
      }
      case 'XLINE': case 'RAY':
        // Construction lines are endless: kept aside and drawn across the visible drawing later
        stats.xlines++;
        xlines.push({ L: ctx.L, c: ctx.c, ray: type === 'RAY', m: ctx.m, p: e.firstPoint || e.basePoint || e.position, d: e.unitDirection || e.direction });
        break;
      case 'POINT': case 'VIEWPORT': case 'ATTDEF': case 'WIPEOUT': case 'IMAGE': case 'OLE2FRAME':
        break; // not drawn: helper points, paper space frames, attribute definitions, masks, raster images
      default:
        stats.skipped[type] = (stats.skipped[type] || 0) + 1;
    }
  }
  const xlines = [];

  function text(e, ctx) {
    const d = e.type === 'ATTRIB' ? e.text : e;
    if (!d || (e.type === 'ATTRIB' && (e.flags & 1))) return;
    const s = special(d.text);
    if (!s.trim()) return;
    const ha = num(d.halign), va = num(d.valign);
    const aligned = ha || va;
    const p = aligned && d.endPoint && (num(d.endPoint.x) || num(d.endPoint.y)) ? d.endPoint : d.startPoint;
    let h = num(d.textHeight) || 1;
    let w = num(d.xScale) || 1;
    // 3 aligned / 5 fit: text spans start…end point; shown centred between them
    let x = num(p.x), y = num(p.y), ax = 0, ay = 'baseline';
    if (ha === 3 || ha === 5) {
      x = (num(d.startPoint.x) + num(d.endPoint.x)) / 2; y = (num(d.startPoint.y) + num(d.endPoint.y)) / 2; ax = 0.5;
    } else {
      ax = ha === 1 || ha === 4 ? 0.5 : ha === 2 ? 1 : 0;
      if (ha === 4) ay = 'middle';
      else ay = va === 1 ? 'bottom' : va === 2 ? 'middle' : va === 3 ? 'top' : 'baseline';
    }
    addText({ ...ctx, m: ocs(d, ctx.m) }, { x, y, h, r: num(d.rotation), w, s, ax, ay });
  }
  function mtext(e, ctx) {
    const s = mtextPlain(e.text);
    if (!s) return;
    const a = num(e.attachmentPoint) || 1;
    const col = (a - 1) % 3, row = Math.floor((a - 1) / 3);
    const dir = e.direction || {};
    const r = num(dir.x) || num(dir.y) ? Math.atan2(num(dir.y), num(dir.x)) : num(e.rotation);
    const h = num(e.textHeight) || 1;
    addText(ctx, { x: num(e.insertionPoint.x), y: num(e.insertionPoint.y), h, r, w: 1, s, ax: col / 2,
      ay: row === 0 ? 'mtop' : row === 1 ? 'mmiddle' : 'mbottom', mw: num(e.rectWidth), ls: (num(e.lineSpacing) || 1) * 5 / 3 });
  }
  function hatch(e, ctx) {
    const rings = [];
    for (const path of e.boundaryPaths || []) {
      const pts = [];
      if (path.boundaryPathTypeFlag & 2) bulgePoints(path.vertices || [], true, pts);
      else for (const ed of path.edges || []) edge(ed, pts);
      if (pts.length >= 6) rings.push(pts);
    }
    if (!rings.length) return;
    const tt = num(e.transparencyType);
    const alpha = tt === 2 && e.transparency != null && e.transparency < 255 ? Math.max(0.05, e.transparency / 255) : 1;
    if (e.solidFill || !(e.definitionLines && e.definitionLines.length)) { addFill(ctx, rings, e.solidFill ? alpha : 0.15 * alpha); return; }
    // Pattern: rings plus pattern lines (base point, offset to the next line, dashes), drawn clipped on the page
    if (stats.truncated) return;
    const m = ctx.m;
    const wr = rings.map(r => tx(m, r));
    const bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of wr) for (let i = 0; i < r.length; i += 2) {
      bb[0] = Math.min(bb[0], r[i]); bb[1] = Math.min(bb[1], r[i + 1]); bb[2] = Math.max(bb[2], r[i]); bb[3] = Math.max(bb[3], r[i + 1]);
    }
    if (!Number.isFinite(bb[0])) return;
    const lines = [];
    for (const d of e.definitionLines) {
      const dirx = Math.cos(num(d.angle)), diry = Math.sin(num(d.angle));
      const bx = num(d.base && d.base.x), by = num(d.base && d.base.y), ox = num(d.offset && d.offset.x), oy = num(d.offset && d.offset.y);
      // transform direction, base and offset with the hatch transformation (linear part for vectors)
      const D = [m[0] * dirx + m[2] * diry, m[1] * dirx + m[3] * diry];
      const B = [m[0] * bx + m[2] * by + m[4], m[1] * bx + m[3] * by + m[5]];
      const O = [m[0] * ox + m[2] * oy, m[1] * ox + m[3] * oy];
      const k = Math.hypot(D[0], D[1]) || 1;
      const dashes = canvasDash((d.dashLengths || []).map(num), k);
      lines.push({ a: Math.atan2(D[1], D[0]), bx: B[0], by: B[1], ox: O[0], oy: O[1], dashes });
    }
    for (const r of wr) for (let i = 0; i < r.length; i += 2) grow(r[i], r[i + 1]);
    numbers += wr.reduce((n, r) => n + r.length, 0);
    hatches.push({ L: ctx.L, c: ctx.c, rings: wr, lines, bb });
    layers[ctx.L].count++;
  }
  function edge(ed, pts) {
    switch (ed.type) {
      case 1: if (!pts.length) pts.push(num(ed.start.x), num(ed.start.y)); pts.push(num(ed.end.x), num(ed.end.y)); break;
      case 2: {
        const ccw = ed.isCCW !== 0 && ed.isCCW !== false;
        const a0 = num(ed.startAngle), a1 = num(ed.endAngle);
        const tmp = [];
        if (ccw) arcPoints(num(ed.center.x), num(ed.center.y), num(ed.radius), a0, a1, tmp);
        else { arcPoints(num(ed.center.x), num(ed.center.y), num(ed.radius), -a1, -a0, tmp); reversePairs(tmp); }
        pts.push(...tmp);
        break;
      }
      case 3: {
        const ccw = ed.isCCW !== 0 && ed.isCCW !== false;
        const ax = ed.end || ed.majorAxisEndPoint || ed.majorAxis || {};
        const ratio = num(ed.axisRatio != null ? ed.axisRatio : ed.lengthOfMinorAxis != null ? ed.lengthOfMinorAxis : ed.minorAxisRatio) || 1;
        const tmp = [];
        if (ccw) ellipsePoints(num(ed.center.x), num(ed.center.y), num(ax.x), num(ax.y), ratio, num(ed.startAngle), num(ed.endAngle), tmp);
        else { ellipsePoints(num(ed.center.x), num(ed.center.y), num(ax.x), num(ax.y), ratio, -num(ed.endAngle), -num(ed.startAngle), tmp); reversePairs(tmp); }
        pts.push(...tmp);
        break;
      }
      case 4: {
        const tmp = [];
        if (ed.controlPoints && ed.controlPoints.length >= 2) splinePoints(ed.degree, ed.knots, ed.controlPoints, null, tmp);
        else throughPoints((ed.fitDatum || []).map(p => [num(p.x), num(p.y)]), tmp);
        pts.push(...tmp);
        break;
      }
    }
  }
  function insert(e, ctx, parent) {
    const b = blocks.get(e.name);
    if (!b) { stats.skipped.INSERT = (stats.skipped.INSERT || 0) + 1; return; }
    stats.inserts++;
    const sx = num(e.xScale) || 1, sy = num(e.yScale) || 1;
    const base = b.basePoint || { x: 0, y: 0 };
    const cols = Math.max(1, Math.min(100, num(e.columnCount) || 1)), rows = Math.max(1, Math.min(100, num(e.rowCount) || 1));
    const m0 = ocs(e, parent.m);
    if (ctx.depth < MAX_DEPTH) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        let m = mul(m0, translate(num(e.insertionPoint.x), num(e.insertionPoint.y)));
        m = mul(m, rotate(num(e.rotation)));
        m = mul(m, translate(c * num(e.columnSpacing), r * num(e.rowSpacing)));
        m = mul(m, scale(sx, sy));
        m = mul(m, translate(-num(base.x), -num(base.y)));
        const ltk = (parent.ltk || 1) * Math.sqrt(Math.abs(sx * sy));
        blockEntities(b, { ...ctx, m, depth: ctx.depth + 1, ltk });
      }
    }
    // Attributes are stored in the coordinate system around the insert (not inside the block)
    for (const a of e.attribs || []) entity(a, { ...ctx, m: m0 });
  }
  function blockEntities(b, ctx) {
    for (const e of b.entities || []) entity(e, ctx);
  }

  const top = { m: ID, depth: 0, c: null, dash: null, layerName: '', ltk: 1 };
  for (const e of modelEntities) {
    box = null;
    entity(e, top);
    stats.entities++;
    if (box) centers.push([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2, box[0], box[1], box[2], box[3], layerIdx.get(topLayer(e)) ?? 0]);
  }

  // Initial fit: only layers that are on (the page computes it again when layers change)
  const { full, fit } = extents(centers, i => layers[i] && !layers[i].off && !layers[i].frozen);
  const origin = { x: Math.round((fit.minX + fit.maxX) / 2), y: Math.round((fit.minY + fit.maxY) / 2) };

  // Construction lines: drawn across 3× the fit extents
  const span = Math.max(fit.maxX - fit.minX, fit.maxY - fit.minY, 1) * 3;
  for (const x of xlines) {
    if (!x.p || !x.d) continue;
    const m = x.m;
    const px = m[0] * num(x.p.x) + m[2] * num(x.p.y) + m[4], py = m[1] * num(x.p.x) + m[3] * num(x.p.y) + m[5];
    let dx = m[0] * num(x.d.x) + m[2] * num(x.d.y), dy = m[1] * num(x.d.x) + m[3] * num(x.d.y);
    const l = Math.hypot(dx, dy); if (!l) continue; dx /= l; dy /= l;
    // only when it passes near the drawing
    const t = (origin.x - px) * dx + (origin.y - py) * dy;
    const cx = px + dx * t, cy = py + dy * t;
    if (Math.hypot(cx - origin.x, cy - origin.y) > span) continue;
    const a = x.ray ? 0 : t - span, b = t + span;
    const key = x.L + '|' + x.c + '|';
    let s = strokes.get(key);
    if (!s) strokes.set(key, s = { L: x.L, c: x.c, dash: null, pts: [], starts: [] });
    s.starts.push(s.pts.length / 2);
    s.pts.push(px + dx * a, py + dy * a, px + dx * b, py + dy * b);
    layers[x.L].count++;
  }

  // Float32, relative to the origin
  const ox = origin.x, oy = origin.y;
  const rel = pts => { const f = new Float32Array(pts.length); for (let i = 0; i < pts.length; i += 2) { f[i] = pts[i] - ox; f[i + 1] = pts[i + 1] - oy; } return f; };
  const strokeOut = [...strokes.values()].map(b => ({ L: b.L, c: b.c, dash: b.dash, pts: rel(b.pts), starts: Uint32Array.from(b.starts) }));
  const fillOut = [...fills.values()].map(b => ({ L: b.L, c: b.c, a: b.a, pts: rel(b.pts), starts: Uint32Array.from(b.starts), shapes: Uint32Array.from(b.shapes) }));
  const hatchOut = hatches.map(h => ({ L: h.L, c: h.c, rings: h.rings.map(rel),
    bb: [h.bb[0] - ox, h.bb[1] - oy, h.bb[2] - ox, h.bb[3] - oy],
    lines: h.lines.map(l => ({ ...l, bx: l.bx - ox, by: l.by - oy })) }));
  for (const t of texts) { t.x -= ox; t.y -= oy; }
  // Bounding box and layer of every top-level entity, for fitting the view to the visible layers
  const boxes = new Float32Array(centers.length * 7);
  centers.forEach((c, i) => boxes.set([c[0] - ox, c[1] - oy, c[2] - ox, c[3] - oy, c[4] - ox, c[5] - oy, c[6]], i * 7));
  const shift = b => ({ minX: b.minX - ox, minY: b.minY - oy, maxX: b.maxX - ox, maxY: b.maxY - oy });

  return {
    origin, fit: shift(fit), full: shift(full),
    units: num(header.INSUNITS), measurement: num(header.MEASUREMENT),
    layers: layers.map(l => ({ name: fix(l.name), color: l.color, on: !l.off && !l.frozen, frozen: l.frozen, count: l.count })),
    strokes: strokeOut, fills: fillOut, hatches: hatchOut, texts, boxes,
    stats: { ...stats, numbers, ms: Date.now() - t0, texts: texts.length, hatchPatterns: hatches.length },
  };
}

// CAD dash pattern (positive = dash, negative = gap, 0 = dot) × scale → canvas setLineDash array
// (alternating dash, gap; even length). Dots get a short visible length. null = solid line.
export function canvasDash(pat, k) {
  if (!pat || pat.length < 2 || !pat.some(v => v < 0) || !(k > 0)) return null;
  const period = pat.reduce((n, v) => n + Math.abs(v), 0) * k;
  if (!(period > 0)) return null;
  const out = [];
  for (const v of pat) {
    const draw = v >= 0;
    const len = draw ? Math.max(v * k, period * 0.04) : -v * k;
    if (!out.length && !draw) out.push(0);
    if ((out.length % 2 === 0) === draw) out.push(len); else out[out.length - 1] += len;
  }
  if (out.length % 2) out.push(0);
  return out.map(v => Math.round(v * 1e4) / 1e4);
}

function reversePairs(a) {
  for (let i = 0, j = a.length - 2; i < j; i += 2, j -= 2) {
    const x = a[i], y = a[i + 1]; a[i] = a[j]; a[i + 1] = a[j + 1]; a[j] = x; a[j + 1] = y;
  }
}
function modelHandle(tables, db) {
  const br = (tables.BLOCK_RECORD && tables.BLOCK_RECORD.entries) || [];
  const ms = br.find(b => /^\*model_space$/i.test(b.name));
  if (ms) return ms.handle;
  // Fallback: the owner most entities share
  const n = new Map();
  for (const e of db.entities) n.set(e.ownerBlockRecordSoftId, (n.get(e.ownerBlockRecordSoftId) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}
export function aciColor(i) {
  if (i === 7) return FG;
  return toFg(ACI[i] != null ? ACI[i] : 0xffffff);
}
function rgbColor(v) { return toFg(v == null ? 0xffffff : v & 0xffffff); }
// Pure white and pure black depend on the background, like ACI 7
const toFg = v => (v === 0xffffff || v === 0 ? FG : v);

// Extents: "full" = all entities; "fit" leaves out stray objects far away from the drawing (common in
// CAD files: a forgotten line kilometres away would otherwise shrink the drawing to a dot)
// centers: [cx, cy, minX, minY, maxX, maxY, layer]; use(layer) picks the layers that count
export function extents(all, use = () => true) {
  const centers = all.filter(c => use(c[6]));
  if (!centers.length) {
    const z = { minX: -50, minY: -50, maxX: 50, maxY: 50 };
    return { full: z, fit: z };
  }
  const full = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const c of centers) {
    full.minX = Math.min(full.minX, c[2]); full.minY = Math.min(full.minY, c[3]);
    full.maxX = Math.max(full.maxX, c[4]); full.maxY = Math.max(full.maxY, c[5]);
  }
  const xs = centers.map(c => c[0]).sort((a, b) => a - b), ys = centers.map(c => c[1]).sort((a, b) => a - b);
  const q = (a, p) => a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))];
  const x0 = q(xs, 0.02), x1 = q(xs, 0.98), y0 = q(ys, 0.02), y1 = q(ys, 0.98);
  const size = Math.max(x1 - x0, y1 - y0, 1e-9);
  const lim = { minX: x0 - size * 0.5, maxX: x1 + size * 0.5, minY: y0 - size * 0.5, maxY: y1 + size * 0.5 };
  const fit = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const c of centers) {
    if (c[0] < lim.minX || c[0] > lim.maxX || c[1] < lim.minY || c[1] > lim.maxY) continue;
    // a single huge entity (e.g. a frame around everything) must not blow up the fit either
    if (c[4] - c[2] > size * 20 || c[5] - c[3] > size * 20) continue;
    fit.minX = Math.min(fit.minX, c[2]); fit.minY = Math.min(fit.minY, c[3]);
    fit.maxX = Math.max(fit.maxX, c[4]); fit.maxY = Math.max(fit.maxY, c[5]);
  }
  return { full, fit: Number.isFinite(fit.minX) ? fit : full };
}
