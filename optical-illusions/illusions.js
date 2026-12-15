/* Optische Täuschungen – the illusions as data and drawing functions, window.Illusions. No DOM here:
   every draw function returns the inner markup of an <svg> with the illusion's viewBox, from the parameter
   values p (numbers, booleans, strings). The page builds the controls from `params`, keeps the values and
   puts the markup into the panel's <svg>. All drawings are made here from simple shapes (no images).

   Colours: lines and figures that may follow the theme use the classes of the page (il-ink = text colour,
   il-guide = accent, dashed: the "reveal" helpers); colours that belong to the effect itself (black and
   white tiles, greys, the orange discs) are fixed – they are the picture, like a photo.

   param types:  range { min, max, step, def, unit }   check { def }   seg { options, def }
   `reveal` names the check that resolves the illusion (tests and the WebMCP tool use it). */
(function (root) {
  'use strict';

  const r1 = x => Math.round(x * 10) / 10;
  const rad = d => d * Math.PI / 180;
  const pt = (x, y) => `${r1(x)} ${r1(y)}`;
  const line = (x1, y1, x2, y2, cls = 'il-ink') => `<line class="${cls}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
  const circle = (cx, cy, r, fill) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}"/>`;
  const grey = pct => { const v = Math.round(pct / 100 * 255); return `rgb(${v},${v},${v})`; };

  /* ---------- Müller-Lyer: two equal lines, fins outward on top (looks shorter), inward below ---------- */
  function muellerLyer(p) {
    const x1 = 90, x2 = 310, ys = [95, 210], f = p.fin, a = rad(p.angle);
    const dx = f * Math.cos(a), dy = f * Math.sin(a);
    let s = '<g stroke-width="4" stroke-linecap="round">';
    ys.forEach((y, i) => {
      const d = i === 0 ? 1 : -1; // top: arrow heads <—>, bottom: tails >—<
      s += line(x1, y, x2, y);
      for (const sy of [-1, 1]) s += line(x1, y, x1 + d * dx, y + sy * dy) + line(x2, y, x2 - d * dx, y + sy * dy);
    });
    s += '</g>';
    if (p.reveal) s += line(x1, 40, x1, 270, 'il-guide') + line(x2, 40, x2, 270, 'il-guide');
    return s;
  }

  /* ---------- Ebbinghaus: equal orange discs among big (left) and small (right) circles ---------- */
  function ebbinghaus(p) {
    const r = 20, cy = 150, L = 125, R = 335, surround = '#8a94a3', centre = '#e8590c';
    let s = '';
    if (!p.reveal) {
      const big = p.big, dist = r + p.gap + big, nb = Math.max(5, Math.floor(Math.PI * dist / (big + 3)));  // as many as fit without touching
      for (let i = 0; i < nb; i++) { const a = i * 2 * Math.PI / nb; s += circle(L + dist * Math.cos(a), cy + dist * Math.sin(a), big, surround); }
      const small = 8, ds = r + 7 + small, ns = 8;
      for (let i = 0; i < ns; i++) { const a = i * 2 * Math.PI / ns + Math.PI / 8; s += circle(R + ds * Math.cos(a), cy + ds * Math.sin(a), small, surround); }
    }
    s += circle(L, cy, r, centre) + circle(R, cy, r, centre);
    if (p.reveal) s += line(60, cy - r, 400, cy - r, 'il-guide') + line(60, cy + r, 400, cy + r, 'il-guide');
    return s;
  }

  /* ---------- Poggendorff: a straight diagonal behind a bar looks shifted ---------- */
  function poggendorff(p) {
    const cx = 200, cy = 150, w = p.width, t = Math.tan(rad(p.angle));
    const half = Math.min(180, 125 / t);                   // stay inside the picture
    const y = x => cy - t * (x - cx);
    let s = '<g stroke-width="4" stroke-linecap="round">';
    s += line(cx - half, y(cx - half), cx - w / 2, y(cx - w / 2)) + line(cx + w / 2, y(cx + w / 2), cx + half, y(cx + half));
    s += '</g>';
    s += `<rect class="il-bar" x="${r1(cx - w / 2)}" y="15" width="${r1(w)}" height="270"${p.reveal ? ' opacity="0.35"' : ''}/>`;
    if (p.reveal) s += line(cx - half, y(cx - half), cx + half, y(cx + half), 'il-guide');
    return s;
  }

  /* ---------- Café wall: straight rows of black and white tiles look tilted ---------- */
  function cafeWall(p) {
    const tile = 40, h = 30, m = p.mortar, rows = 8, W = 400;
    const H = rows * h + (rows + 1) * m;
    let s = `<rect x="0" y="0" width="${W}" height="${r1(H)}" fill="${grey(p.grey)}"/>`;
    for (let i = 0; i < rows; i++) {
      const y = m + i * (h + m), off = (i % 2) * p.shift / 100 * tile;
      s += `<rect x="0" y="${r1(y)}" width="${W}" height="${h}" fill="#fff"/>`;
      for (let x = off - 2 * tile; x < W; x += 2 * tile) s += `<rect x="${r1(x)}" y="${r1(y)}" width="${tile}" height="${h}" fill="#000"/>`;
    }
    if (p.reveal) for (let i = 1; i < rows; i++) { const y = i * (h + m) + m / 2; s += line(0, y, W, y, 'il-guide'); }
    return { markup: s, height: H };
  }

  /* ---------- Hermann grid / scintillating grid ---------- */
  function hermann(p) {
    const W = 400, H = 300, a = p.size, g = p.line, step = a + g;
    const lineCol = p.sparkle ? grey(50) : '#fff';
    let s = `<rect x="0" y="0" width="${W}" height="${H}" fill="${lineCol}"/>`;
    const ox = (W - Math.floor((W - g) / step) * step - g) / 2 + g, oy = (H - Math.floor((H - g) / step) * step - g) / 2 + g;
    for (let y = oy; y + a <= H; y += step) for (let x = ox; x + a <= W; x += step) s += `<rect x="${r1(x)}" y="${r1(y)}" width="${a}" height="${a}" fill="#000"/>`;
    if (p.sparkle) for (let y = oy - g / 2; y <= H; y += step) for (let x = ox - g / 2; x <= W; x += step) s += circle(x, y, g * 0.62, '#fff');
    return s;
  }

  /* ---------- Simultaneous contrast: two equal greys on a gradient ---------- */
  function contrast(p) {
    const W = 400, H = 300, c = p.range / 2, lo = grey(50 - c), hi = grey(50 + c), sq = grey(p.grey);
    let s = `<defs><linearGradient id="il-grad"><stop offset="0" stop-color="${lo}"/><stop offset="1" stop-color="${hi}"/></linearGradient></defs>`;
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#il-grad)"/>`;
    if (p.reveal) s += `<rect x="100" y="138" width="200" height="24" fill="${sq}"/>`;
    s += `<rect x="40" y="110" width="80" height="80" fill="${sq}"/><rect x="280" y="110" width="80" height="80" fill="${sq}"/>`;
    return s;
  }

  /* ---------- Afterimage: shapes in three hues to stare at, then an empty white field ---------- */
  function hexToHsl(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    if (!/^#?[0-9a-f]{6}$/i.test(String(hex))) return [190, 100, 42];
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l * 100];
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s * 100, l * 100];
  }
  const hsl = (h, s, l) => `hsl(${Math.round(((h % 360) + 360) % 360)},${Math.round(s)}%,${Math.round(l)}%)`;
  // The three hues of the figure and, for the explanation, the colours the afterimage roughly has (opposite hue)
  function afterColors(hex) {
    const [h, s, l] = hexToHsl(hex);
    const fig = [0, 120, 240].map(d => hsl(h + d, s, l));
    const after = [0, 120, 240].map(d => hsl(h + d + 180, Math.min(100, s), Math.max(35, Math.min(75, 100 - l))));
    return { fig, after };
  }
  function shapes(cols) {
    return `<circle cx="78" cy="150" r="52" fill="${cols[0]}"/>` +
      `<rect x="150" y="98" width="100" height="104" fill="${cols[1]}"/>` +
      `<path d="M322 92 L380 206 L264 206 Z" fill="${cols[2]}"/>`;
  }
  function afterimage(p, phase = 'idle') {
    const { fig } = afterColors(p.color);
    let s = '<rect x="0" y="0" width="400" height="300" fill="#fff"/>';
    if (phase !== 'after') s += shapes(fig);
    // fixation mark in the middle (always there)
    s += '<path d="M200 141v18M191 150h18" stroke="#000" stroke-width="3" stroke-linecap="round"/>';
    return s;
  }

  /* ---------- Kanizsa triangle: three "pac-men" make an edge that is not there ---------- */
  function kanizsa(p) {
    const cx = 200, cy = 165, side = p.side, r = p.radius;
    const R = side / Math.sqrt(3);
    const V = [-90, 30, 150].map(a => [cx + R * Math.cos(rad(a)), cy + R * Math.sin(rad(a))]);
    let s = '';
    V.forEach(([x, y], i) => {
      const n1 = V[(i + 1) % 3], n2 = V[(i + 2) % 3];
      let a1 = Math.atan2(n1[1] - y, n1[0] - x) * 180 / Math.PI, a2 = Math.atan2(n2[1] - y, n2[0] - x) * 180 / Math.PI;
      if (((a2 - a1 + 360) % 360) > 180) [a1, a2] = [a2, a1];  // now a2 = a1 + 60° (clockwise on screen)
      const P1 = [x + r * Math.cos(rad(a1)), y + r * Math.sin(rad(a1))], P2 = [x + r * Math.cos(rad(a2)), y + r * Math.sin(rad(a2))];
      const rot = p.rotate ? ` transform="rotate(180 ${r1(x)} ${r1(y)})"` : '';
      s += `<path class="il-fill" d="M${pt(x, y)} L${pt(...P1)} A${r1(r)} ${r1(r)} 0 1 0 ${pt(...P2)} Z"${rot}/>`;
    });
    if (p.reveal) s += `<path class="il-guide" fill="none" d="M${pt(...V[0])} L${pt(...V[1])} L${pt(...V[2])} Z"/>`;
    return s;
  }

  /* ---------- Necker cube: a wire cube that flips between two views ---------- */
  function necker(p) {
    const s0 = p.size, d = p.depth, x0 = 200 - (s0 + d) / 2, y0 = 150 - (s0 - d) / 2;
    const F = [[x0, y0], [x0 + s0, y0], [x0 + s0, y0 + s0], [x0, y0 + s0]];      // lower-left square
    const B = F.map(([x, y]) => [x + d, y - d]);                                  // upper-right square
    const poly = Q => `M${Q.map(q => pt(...q)).join(' L')} Z`;
    let s = '';
    if (p.view === 'a') s += `<path class="il-face" d="${poly(F)}"/>`;
    if (p.view === 'b') s += `<path class="il-face" d="${poly(B)}"/>`;
    s += `<g stroke-width="3" stroke-linejoin="round" fill="none"><path class="il-ink" d="${poly(F)}"/><path class="il-ink" d="${poly(B)}"/>`;
    for (let i = 0; i < 4; i++) s += line(F[i][0], F[i][1], B[i][0], B[i][1]);
    return s + '</g>';
  }

  /* ---------- Stepping feet: two bars move evenly over stripes and seem to take turns ---------- */
  const FEET = { W: 400, H: 300, bar: 64 };
  // left edge of the bars at time t (s); they start 20 px inside the picture and wrap around at the right
  function feetX(speed, t) { const span = FEET.W + FEET.bar; return ((speed * t + FEET.bar + 20) % span + span) % span - FEET.bar; }
  function steppingFeet(p, t = 0) {
    const { W, H, bar } = FEET, x = feetX(p.speed, t);
    let s = `<rect x="0" y="0" width="${W}" height="${H}" fill="${p.reveal ? grey(50) : '#fff'}"/>`;
    if (!p.reveal) for (let i = 0; i * p.stripe < W; i += 2) s += `<rect x="${i * p.stripe}" y="0" width="${p.stripe}" height="${H}" fill="#000"/>`;
    s += `<rect x="${r1(x)}" y="105" width="${bar}" height="28" fill="#ffd43b"/><rect x="${r1(x)}" y="167" width="${bar}" height="28" fill="#1c3f94"/>`;
    return s;
  }

  const LIST = [
    { id: 'mueller-lyer', group: 'geometry', icon: 'arrows-horizontal', reveal: 'reveal', draw: muellerLyer,
      params: { angle: { type: 'range', min: 15, max: 75, step: 5, def: 35, unit: '°' }, fin: { type: 'range', min: 15, max: 60, step: 5, def: 35, unit: 'px' }, reveal: { type: 'check', def: false } } },
    { id: 'ebbinghaus', group: 'geometry', icon: 'circles', reveal: 'reveal', draw: ebbinghaus,
      params: { big: { type: 'range', min: 22, max: 40, step: 2, def: 34, unit: 'px' }, gap: { type: 'range', min: 4, max: 24, step: 2, def: 8, unit: 'px' }, reveal: { type: 'check', def: false } } },
    { id: 'poggendorff', group: 'geometry', icon: 'slashes', reveal: 'reveal', draw: poggendorff,
      params: { width: { type: 'range', min: 20, max: 140, step: 10, def: 80, unit: 'px' }, angle: { type: 'range', min: 15, max: 70, step: 5, def: 30, unit: '°' }, reveal: { type: 'check', def: false } } },
    { id: 'cafe-wall', group: 'geometry', icon: 'wall', reveal: 'reveal', draw: cafeWall,
      params: { shift: { type: 'range', min: 0, max: 100, step: 5, def: 40, unit: '%' }, mortar: { type: 'range', min: 0, max: 8, step: 1, def: 3, unit: 'px' }, grey: { type: 'range', min: 0, max: 100, step: 5, def: 50, unit: '%' }, reveal: { type: 'check', def: false } } },
    { id: 'contrast', group: 'light', icon: 'contrast', reveal: 'reveal', draw: contrast,
      params: { grey: { type: 'range', min: 20, max: 80, step: 5, def: 50, unit: '%' }, range: { type: 'range', min: 0, max: 100, step: 10, def: 90, unit: '%' }, reveal: { type: 'check', def: false } } },
    { id: 'hermann', group: 'light', icon: 'grid-dots', reveal: null, draw: hermann,
      params: { size: { type: 'range', min: 20, max: 70, step: 5, def: 45, unit: 'px' }, line: { type: 'range', min: 4, max: 20, step: 1, def: 9, unit: 'px' }, sparkle: { type: 'check', def: false } } },
    { id: 'afterimage', group: 'light', icon: 'brightness-half', reveal: null, draw: afterimage,
      params: { color: { type: 'color', def: '#00a0c8' }, seconds: { type: 'range', min: 10, max: 40, step: 5, def: 20, unit: 's' } } },
    { id: 'kanizsa', group: 'figures', icon: 'triangle-dashed', reveal: 'reveal', draw: kanizsa,
      params: { side: { type: 'range', min: 140, max: 240, step: 10, def: 190, unit: 'px' }, radius: { type: 'range', min: 18, max: 50, step: 2, def: 40, unit: 'px' }, rotate: { type: 'check', def: false }, reveal: { type: 'check', def: false } } },
    { id: 'necker', group: 'figures', icon: 'cube', reveal: null, draw: necker,
      params: { view: { type: 'seg', options: ['both', 'a', 'b'], def: 'both' }, size: { type: 'range', min: 100, max: 180, step: 10, def: 140, unit: 'px' }, depth: { type: 'range', min: 30, max: 90, step: 5, def: 60, unit: 'px' } } },
    { id: 'stepping-feet', group: 'motion', icon: 'walk', reveal: 'reveal', draw: steppingFeet, animated: true,
      params: { speed: { type: 'range', min: 10, max: 120, step: 10, def: 40, unit: 'px/s' }, stripe: { type: 'range', min: 6, max: 30, step: 2, def: 14, unit: 'px' }, reveal: { type: 'check', def: false } } },
  ];
  const GROUPS = ['geometry', 'light', 'figures', 'motion'];

  // Default values of an illusion, and a clean copy of stored values (unknown keys dropped, ranges clamped)
  function defaults(il) { return Object.fromEntries(Object.entries(il.params).map(([k, d]) => [k, d.def])); }
  function sanitize(il, v = {}) {
    const out = defaults(il);
    for (const [k, d] of Object.entries(il.params)) {
      const x = v[k];
      if (d.type === 'range' && typeof x === 'number' && isFinite(x)) out[k] = Math.min(d.max, Math.max(d.min, Math.round((x - d.min) / d.step) * d.step + d.min));
      else if (d.type === 'check' && typeof x === 'boolean') out[k] = x;
      else if (d.type === 'seg' && d.options.includes(x)) out[k] = x;
      else if (d.type === 'color' && typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) out[k] = x.toLowerCase();
    }
    return out;
  }
  const byId = id => LIST.find(il => il.id === id) || null;

  root.Illusions = { LIST, GROUPS, byId, defaults, sanitize, afterColors, feetX, FEET };
})(window);
