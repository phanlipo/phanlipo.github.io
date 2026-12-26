/* IQ-Test: draws the cells of engine.js as SVG – window.Figures. Pure strings; colours from currentColor and,
   for children, the classes k-circle, k-square … of the page (every shape has its own colour, so colour is never
   the only difference). */
'use strict';
window.Figures = (() => {
  let ids = 0;
  const f = n => +n.toFixed(1);
  const poly = pts => `<polygon points="${pts.map(p => p.map(f).join(',')).join(' ')}"`;
  const ring = (cx, cy, r, n, from = -90) => Array.from({ length: n }, (_, i) => { const a = (from + i * 360 / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const SHAPE = {
    circle: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${f(r * .92)}"`,
    square: (x, y, r) => `<rect x="${f(x - r * .82)}" y="${f(y - r * .82)}" width="${f(r * 1.64)}" height="${f(r * 1.64)}"`,
    triangle: (x, y, r) => poly([[x, y - r], [x + r, y + r * .8], [x - r, y + r * .8]]),
    diamond: (x, y, r) => poly([[x, y - r * 1.1], [x + r * .8, y], [x, y + r * 1.1], [x - r * .8, y]]),
    star: (x, y, r) => { const o = ring(x, y, r * 1.1, 5), i = ring(x, y, r * .5, 5, -54); return poly(o.flatMap((p, j) => [p, i[j]])); },
    cross: (x, y, r) => { const a = r * .34, b = r; return poly([[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]].map(p => [x + p[0], y + p[1]])); },
  };
  const PLACES = { 1: [[50, 50]], 2: [[28, 50], [72, 50]], 3: [[50, 27], [27, 70], [73, 70]] };
  const LINE = { v: [0, -1, 0, 1], h: [-1, 0, 1, 0], a: [-.75, .75, .75, -.75], b: [-.75, -.75, .75, .75] };
  const DOTS = [[50, 50], [22, 26], [77, 72], [76, 24], [24, 75], [50, 18], [51, 82], [18, 51], [83, 48]];
  const SW = 'stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  function body(c) {
    if (c.d) return DOTS.slice(0, c.d).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="currentColor"/>`).join('');
    if (c.c) {
      const w = Math.max(...c.c.map(p => p[0])) + 1, h = Math.max(...c.c.map(p => p[1])) + 1, s = 22;
      return c.c.map(([x, y]) => `<rect class="unit" x="${50 - w * s / 2 + x * s}" y="${50 - h * s / 2 + y * s}" width="${s}" height="${s}"/>`).join('');
    }
    if (c.p) {
      const at = (d, r) => { const a = (d * 45 - 90) * Math.PI / 180; return [f(50 + r * Math.cos(a)), f(50 + r * Math.sin(a))]; };
      const [x, y] = at(c.p[0], 36);
      let s = `<circle cx="50" cy="50" r="45" fill="none" ${SW}/><line x1="50" y1="50" x2="${x}" y2="${y}" ${SW}/>`;
      if (c.p.length > 1) { const [a, b] = at(c.p[1], 31); s += `<circle cx="${a}" cy="${b}" r="8" fill="currentColor"/>`; }
      if (c.p.length > 2) { const [a, b] = at(c.p[2], 18); s += `<line x1="50" y1="50" x2="${a}" y2="${b}" stroke="currentColor" stroke-width="13"/>`; }
      return s;
    }
    if (c.e) {
      const y = c.o === 'triangle' ? 60 : 50, l = c.o ? ({ triangle: 19, diamond: 23 }[c.o] || 27) : 38;
      return (c.o ? `${SHAPE[c.o](50, 50, 44)} fill="none" ${SW}/>` : '') + c.e.map(e => LINE[e] ? `<line ${['x1', 'y1', 'x2', 'y2'].map((k, i) => `${k}="${f((i % 2 ? y : 50) + LINE[e][i] * l)}"`).join(' ')} ${SW}/>`
        : e === 'r' ? `<circle cx="50" cy="50" r="17" fill="none" ${SW}/>` : `<rect x="12" y="12" width="76" height="76" fill="none" ${SW}/>`).join('');
    }
    const id = `half${++ids}`, r = c.n === 1 ? [13, 24, 36][c.z] : 18;
    const fill = c.f === 2 ? 'currentColor' : c.f ? `url(#${id})` : 'none';
    return (c.f === 1 ? `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="currentColor" stop-opacity="0"/><stop offset=".5" stop-color="currentColor"/></linearGradient>` : '')
      + PLACES[c.n].map(([x, y]) => `${SHAPE[c.s](x, y, r)} fill="${fill}" ${SW}/>`).join('');
  }
  /** SVG of a cell; the words for it belong to the element around it (engine.js describe) */
  const svg = c => `<svg class="fig${c.k ? ` k-${c.s}` : ''}" viewBox="0 0 100 100" aria-hidden="true">${body(c)}</svg>`;
  return { svg };
})();
