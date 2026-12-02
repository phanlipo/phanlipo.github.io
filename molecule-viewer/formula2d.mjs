// Structural formula (skeletal formula) of a molecule model as SVG text: carbon atoms as corners without letters,
// other atoms with their hydrogens (OH, NH₂), double and triple bonds as parallel lines. Colours come from CSS
// classes (.el-O, .el-N …) on the page, so light and dark mode work. Uses model.xy (2D layout from OpenChemLib).
import { element } from './elements.mjs';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SCALE = 40;         // px per bond length
const r1 = v => Math.round(v * 10) / 10;
const chargeText = c => c ? (Math.abs(c) > 1 ? Math.abs(c) : '') + (c > 0 ? '+' : '−') : '';

/** SVG for the first model.n2d atoms (null without 2D coordinates) */
export function formulaSvg(model, label = '') {
  const n = model.n2d;
  if (!n || !model.xy) return null;
  const X = i => model.xy[i * 2] * SCALE, Y = i => model.xy[i * 2 + 1] * SCALE;
  const heavy = [], hCount = new Array(n).fill(0);
  for (let i = 0; i < n; i++) heavy.push([]);
  for (const [a, b] of model.bonds) {
    if (a < n && b < n) { heavy[a].push(b); heavy[b].push(a); }
    else if (a < n && model.z[b] === 1) hCount[a]++;
    else if (b < n && model.z[a] === 1) hCount[b]++;
  }
  const charge = i => (model.charge && model.charge[i]) || 0;
  const labelled = i => model.z[i] !== 6 || !heavy[i].length || charge(i) !== 0 || (heavy[i].length === 1 && n === 2);
  // Text of an atom: symbol, hydrogens (before the symbol when the bond comes from the right), charge
  const parts = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = X(i), y = Y(i);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const gap = i => labelled(i) ? 0.32 * SCALE : 0;
  // Bonds
  for (const [a, b, order] of model.bonds) {
    if (a >= n || b >= n) continue;
    let ax = X(a), ay = Y(a), bx = X(b), by = Y(b);
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len;
    const ga = gap(a), gb = gap(b);
    ax += ux * ga; ay += uy * ga; bx -= ux * gb; by -= uy * gb;
    const nx = -uy, ny = ux, line = (x1, y1, x2, y2) => parts.push(`<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`);
    const d = 0.17 * SCALE;
    if (order === 1) { line(ax, ay, bx, by); continue; }
    if (order === 3) { line(ax, ay, bx, by); line(ax + nx * d, ay + ny * d, bx + nx * d, by + ny * d); line(ax - nx * d, ay - ny * d, bx - nx * d, by - ny * d); continue; }
    // Double bond: second line on the side of the other neighbours (inside a ring), centred pair otherwise
    let side = 0;
    for (const [p, q] of [[a, b], [b, a]]) for (const k of heavy[p]) if (k !== q) side += Math.sign((X(k) - X(p)) * nx + (Y(k) - Y(p)) * ny);
    const centred = side === 0 || labelled(a) && heavy[a].length === 1 || labelled(b) && heavy[b].length === 1;
    if (centred) {
      line(ax + nx * d / 2, ay + ny * d / 2, bx + nx * d / 2, by + ny * d / 2);
      line(ax - nx * d / 2, ay - ny * d / 2, bx - nx * d / 2, by - ny * d / 2);
    } else {
      const s = Math.sign(side), sh = 0.15 * len;
      line(ax, ay, bx, by);
      const ox = nx * d * s, oy = ny * d * s;
      const ta = labelled(a) ? 0 : sh, tb = labelled(b) ? 0 : sh;
      line(ax + ox + ux * ta, ay + oy + uy * ta, bx + ox - ux * tb, by + oy - uy * tb);
    }
  }
  // Atom labels
  for (let i = 0; i < n; i++) {
    if (!labelled(i)) continue;
    const sym = element(model.z[i]).symbol, h = hCount[i];
    const hs = h ? 'H' + (h > 1 ? `<tspan class="sub" dy="4">${h}</tspan>` : '') : '';
    const c = chargeText(charge(i));
    const ch = c ? `<tspan class="sup" dy="${h > 1 ? -11 : -7}">${c}</tspan>` : '';
    const fromRight = heavy[i].length === 1 && X(heavy[i][0]) > X(i) + 1;
    const anchor = fromRight && h ? 'end' : 'middle';
    // Symbol centred on the atom; hydrogens follow (or come before it)
    const text = fromRight && h
      ? `<text x="${r1(X(i) + 6)}" y="${r1(Y(i))}" text-anchor="${anchor}">${hs}${h > 1 ? '<tspan dy="-4">' : '<tspan>'}${sym}</tspan>${ch}</text>`
      : h || c
        ? `<text x="${r1(X(i) - 6)}" y="${r1(Y(i))}" text-anchor="start">${sym}${hs}${ch}</text>`
        : `<text x="${r1(X(i))}" y="${r1(Y(i))}" text-anchor="middle">${sym}</text>`;
    parts.push(text.replace('<text ', `<text class="el-${sym}" `));
  }
  const pad = SCALE * 0.9;
  const vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad].map(r1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" role="img" aria-label="${esc(label)}">` +
    `<g class="bonds">${parts.filter(p => p.startsWith('<line')).join('')}</g>` +
    `<g class="atoms">${parts.filter(p => p.startsWith('<text')).join('')}</g></svg>`;
}
