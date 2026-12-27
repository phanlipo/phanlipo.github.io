/* Affentour – the picture: scenery, ground, foes, the monkey and its rides, all drawn as shapes. See README.md.
   MonkeyDraw.scene(ctx, game, view): view = { w, h, T (pixels per tile), camX, camY, clock, fx, calm }. */
(function (root) {
  'use strict';
  const E = root.MonkeyEngine, TAU = Math.PI * 2;
  const THEMES = {
    jungle: { sky: ['#6fc6ee', '#e6f6d2'], far: '#93cfa4', near: '#5aa868', soil: '#8a5a34', dark: '#744826', grass: '#58b03a', light: '#86d45a', sun: '#fff3b0' },
    coast: { sky: ['#5fbdf2', '#fff0c9'], far: '#a5dccb', near: '#5bb59c', soil: '#d3a75e', dark: '#b98b45', grass: '#f1d68c', light: '#fff0bd', sun: '#fff3b0' },
    mine: { sky: ['#e2a873', '#fbe8c8'], far: '#cf9f76', near: '#a97650', soil: '#6d4b3a', dark: '#573a2c', grass: '#b5824e', light: '#d9a76c', sun: '#ffe2a0' },
    night: { sky: ['#11163c', '#4a3d86'], far: '#312f6b', near: '#25235a', soil: '#4a3a6b', dark: '#3a2c57', grass: '#7a63c0', light: '#a08be0', sun: '#f3f0ff' }
  };
  const mixIn = (L, mode, x) => {   // 0 … 1: how deep the camera is inside a section with this ride
    let a = 0;
    for (const s of L.sections) if (s.mode === mode) a = Math.max(a, Math.min(1, Math.max(0, Math.min(x - s.x0 + 5, s.x1 + 3 - x) / 6)));
    return a;
  };
  const rand = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  /* ---------- Small helpers; characters are drawn with y up and one tile = 1 ---------- */
  function dot(c, x, y, rx, ry, fill, rot = 0) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); }
  function limb(c, pts, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]); if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else c.lineTo(pts[2], pts[3]); c.stroke(); }
  function poly(c, pts, fill) { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
  function at(c, v, x, y, f, draw, sx = 1, rot = 0) { c.save(); c.translate(v.X(x), v.Y(y)); c.scale(v.T * sx, -v.T); if (rot) c.rotate(rot); draw(c, f); c.restore(); }

  /* ---------- Scenery ---------- */
  function hills(c, v, col, k, base, amp, len, seed) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, v.h);
    const off = v.camX * v.T * k, y0 = v.Y(0) * 0.35 + v.h * 0.4;
    for (let x = 0; x <= v.w + 12; x += 12) { const q = (x + off) / v.T / len; c.lineTo(x, y0 - base * v.T - amp * v.T * (Math.sin(q + seed) * 0.6 + Math.sin(q * 2.3 + seed * 2) * 0.4)); }
    c.lineTo(v.w, v.h); c.fill();
  }
  function trees(c, v, th, name) {
    const k = 0.5, step = 3.4, off = v.camX * k, first = Math.floor(off / step) - 1, y0 = v.Y(0) * 0.6 + v.h * 0.26;
    for (let i = first; i < first + v.w / v.T / step + 3; i++) {
      const r = rand(i), x = (i * step + r * 1.6 - off) * v.T, s = v.T * (0.8 + r * 0.6);
      c.strokeStyle = th.near; c.fillStyle = th.near; c.lineCap = 'round';
      if (name === 'mine') { c.beginPath(); c.moveTo(x - s * 1.3, v.h + s); c.lineTo(x - s * 0.7, y0 - s * 1.6); c.lineTo(x + s * 0.8, y0 - s * 1.9 - r * s); c.lineTo(x + s * 1.4, v.h + s); c.fill(); continue; }
      c.lineWidth = s * 0.28; c.beginPath(); c.moveTo(x, v.h + s); c.quadraticCurveTo(x + s * 0.3, y0, x + (r - 0.5) * s, y0 - s * 2); c.stroke();
      const tx = x + (r - 0.5) * s, ty = y0 - s * 2;
      if (name === 'coast') { c.lineWidth = s * 0.22; for (let a = 0; a < 6; a++) { const q = a * TAU / 6 + r; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(q) * s, ty - s * 0.8, tx + Math.cos(q) * s * 1.6, ty + Math.sin(q) * s * 0.4 + s * 0.35); c.stroke(); } }
      else for (const [a, b, q] of [[0, 0, 1.1], [-0.9, 0.35, 0.8], [0.9, 0.3, 0.85]]) { c.beginPath(); c.arc(tx + a * s, ty + b * s, q * s, 0, TAU); c.fill(); }
    }
  }
  function clouds(c, v, a) {
    c.fillStyle = `rgba(255,255,255,${a})`;
    for (let i = 0; i < 7; i++) {
      const span = v.w + 260, x = ((i * 233 - v.camX * v.T * 0.15 - v.clock * (v.calm ? 0 : 6)) % span + span) % span - 130, y = v.h * (0.06 + rand(i + 3) * 0.32), s = 16 + rand(i) * 20;
      c.beginPath(); c.ellipse(x, y, s * 1.9, s * 0.62, 0, 0, TAU); c.ellipse(x - s * 0.6, y - s * 0.4, s * 0.8, s * 0.7, 0, 0, TAU); c.ellipse(x + s * 0.5, y - s * 0.55, s, s * 0.85, 0, 0, TAU); c.fill();
    }
  }
  function stars(c, v, a) {
    c.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) { const x = ((rand(i) * (v.w + 40) - v.camX * v.T * (0.03 + rand(i + 9) * 0.1)) % (v.w + 40) + v.w + 40) % (v.w + 40) - 20; c.globalAlpha = a * (0.4 + 0.6 * rand(i + 40)); c.fillRect(x, rand(i + 70) * v.h * 0.95, 1 + rand(i + 5) * 2, 1 + rand(i + 5) * 2); }
    c.globalAlpha = 1;
  }
  function backdrop(c, v, L) {
    const th = THEMES[L.theme], sky = c.createLinearGradient(0, 0, 0, v.h * 0.85);
    sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
    c.fillStyle = sky; c.fillRect(0, 0, v.w, v.h);
    if (L.theme === 'night') stars(c, v, 0.8);
    c.fillStyle = th.sun; c.beginPath(); c.arc(v.w * 0.78, v.h * 0.15, v.T * 1.05, 0, TAU); c.fill();
    if (L.theme !== 'night') clouds(c, v, 0.75);
    hills(c, v, th.far, 0.2, 3.4, 1.5, 5, 1);
    trees(c, v, th, L.theme);
    const cave = mixIn(L, 'cart', v.camX), space = mixIn(L, 'rocket', v.camX);
    if (cave > 0) {
      c.globalAlpha = cave; c.fillStyle = '#33262b'; c.fillRect(0, 0, v.w, v.h);
      for (const [k, col, n] of [[0.25, '#43333a', 2.6], [0.5, '#53404a', 3.7]]) {
        c.fillStyle = col; const off = v.camX * k, first = Math.floor(off / n) - 1;
        for (let i = first; i < first + v.w / v.T / n + 3; i++) {
          const x = (i * n - off) * v.T, r = rand(i + k * 100), w = v.T * (0.7 + r), len = v.T * (1.5 + r * 3.5);
          c.beginPath(); c.moveTo(x - w, 0); c.lineTo(x + w, 0); c.lineTo(x, len); c.fill();
          c.beginPath(); c.moveTo(x - w, v.h); c.lineTo(x + w * 1.4, v.h); c.lineTo(x + w * 0.3, v.h - len * 1.1); c.fill();
          if (r > 0.6) { c.fillStyle = r > 0.8 ? '#5fd6d0' : '#d68bea'; c.beginPath(); const gx = x + w * 1.6, gy = v.h * 0.62 + r * 40; c.moveTo(gx, gy); c.lineTo(gx + v.T * 0.22, gy - v.T * 0.6); c.lineTo(gx + v.T * 0.44, gy); c.fill(); c.fillStyle = col; }
        }
      }
      c.globalAlpha = 1;
    }
    if (space > 0) {
      c.globalAlpha = space; const g = c.createLinearGradient(0, 0, 0, v.h);
      g.addColorStop(0, '#080a22'); g.addColorStop(1, '#2c2360'); c.fillStyle = g; c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1;
      stars(c, v, space);
      c.globalAlpha = space; const px = v.w * 0.7, py = v.h * 0.24, r = v.T * 1.7;
      c.fillStyle = '#e89a5b'; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); c.fillStyle = '#c97b45'; c.beginPath(); c.ellipse(px, py + r * 0.3, r * 0.94, r * 0.16, 0, 0, TAU); c.fill();
      c.strokeStyle = '#f3d6a4'; c.lineWidth = r * 0.16; c.beginPath(); c.ellipse(px, py, r * 1.75, r * 0.45, -0.3, 0.15, Math.PI - 0.15); c.stroke(); c.globalAlpha = 1;
    }
  }

  /* ---------- Ground and things to stand on ---------- */
  function world(c, v, g) {
    const L = g.level, th = THEMES[L.theme], T = v.T, x0 = Math.floor(v.camX - v.w * v.left / T) - 1, x1 = Math.ceil(x0 + v.w / T) + 2;
    for (const s of L.sections) if (s.mode === 'fish' && s.x1 > x0 && s.x0 < x1) {   // water behind the ground
      const wx = v.X(s.x0), ww = (s.x1 - s.x0) * T, top = v.Y(-0.25), gr = c.createLinearGradient(0, top, 0, v.Y(-10));
      gr.addColorStop(0, '#3fb4dd'); gr.addColorStop(1, '#0f4d86'); c.fillStyle = gr; c.fillRect(wx, top, ww, v.h - top + T * 12);
      c.fillStyle = 'rgba(255,255,255,.12)';
      for (let i = 0; i < ww / T / 3; i++) { const lx = wx + (i * 3 + 1) * T; c.beginPath(); c.moveTo(lx, top); c.lineTo(lx + T * 0.8, top); c.lineTo(lx - T * 1.4, top + T * 8); c.lineTo(lx - T * 3, top + T * 8); c.fill(); }
    }
    const bottom = Math.max(v.h, v.Y(E.LOW)) + 2;
    for (let x = x0; x <= x1; x++) {
      const h = L.top[Math.max(0, Math.min(L.w - 1, x))]; if (h === null) continue;   // the first and last ground goes on outside
      const wet = E.sectionAt(L, x).mode === 'fish', px = Math.floor(v.X(x)), pw = Math.floor(v.X(x + 1)) - px + 1, py = v.Y(h);
      c.fillStyle = wet ? '#b98f5a' : th.soil; c.fillRect(px, py, pw, bottom - py);
      c.fillStyle = wet ? '#a57d4c' : th.dark;
      for (let i = 0; i < 6; i++) { const r = rand(x * 7 + i); c.fillRect(px + r * T * 0.7, py + (0.7 + i * 1.1 + r) * T, T * 0.22, T * 0.13); }
      if (wet) {
        c.fillStyle = '#e2c58c'; c.fillRect(px, py, pw, T * 0.22);
        if (rand(x) > 0.55) { c.strokeStyle = rand(x + 1) > 0.5 ? '#2f9e6b' : '#d9637c'; c.lineWidth = T * 0.12; c.lineCap = 'round'; const sway = v.calm ? 0 : Math.sin(v.clock * 1.6 + x) * 0.2; c.beginPath(); c.moveTo(px + T * 0.5, py); c.quadraticCurveTo(px + T * (0.3 + sway), py - T * 0.6, px + T * (0.6 + sway), py - T * (0.9 + rand(x + 2))); c.stroke(); }
      } else {
        c.fillStyle = th.grass; c.fillRect(px, py, pw, T * 0.26);
        for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(px + (i + 0.5) * T / 3, py + T * 0.25, T / 6 + 0.5, 0, Math.PI); c.fill(); }
        c.fillStyle = th.light; c.fillRect(px, py, pw, T * 0.08);
        if (rand(x + 5) > 0.72) { c.strokeStyle = th.grass; c.lineWidth = T * 0.07; c.lineCap = 'round'; for (const s of [-0.16, 0, 0.16]) { c.beginPath(); c.moveTo(px + T * 0.5, py); c.lineTo(px + T * (0.5 + s), py - T * 0.3); c.stroke(); } }
      }
    }
    for (let x = x0; x <= x1; x++) for (let y = E.LOW; y < E.HIGH; y++) {
      const k = E.tile(g, x, y); if (!k) continue;
      const px = Math.floor(v.X(x)), py = Math.floor(v.Y(y + 1)), s = Math.floor(v.X(x + 1)) - px + 1, m = E.sectionAt(L, x).mode;
      if (k === E.SOLID) {
        if (L.top[x] !== null && y < L.top[x]) continue;
        const wood = m === 'bird';
        c.fillStyle = wood ? '#8b6238' : m === 'fish' ? '#6e7f92' : th.soil; c.fillRect(px, py, s, s + 1);
        c.fillStyle = wood ? '#74502b' : m === 'fish' ? '#5d6d80' : th.dark;
        if (wood) { c.fillRect(px + s * 0.25, py, s * 0.1, s); c.fillRect(px + s * 0.68, py + s * 0.3, s * 0.09, s * 0.7); } else { c.fillRect(px + s * 0.1, py + s * 0.2, s * 0.35, s * 0.16); c.fillRect(px + s * 0.5, py + s * 0.62, s * 0.36, s * 0.16); }
        for (const [dy, up] of [[1, true], [-1, false]]) if (E.tile(g, x, y + dy) !== E.SOLID && y + dy < E.HIGH && y + dy >= E.LOW) {
          c.fillStyle = wood ? '#5fae45' : m === 'fish' ? '#8fa3b8' : th.grass; const e = up ? py : py + s - s * 0.2;
          c.fillRect(px, e, s, s * 0.22); if (wood) { c.beginPath(); c.arc(px + s * 0.5, up ? py + s * 0.1 : py + s * 0.9, s * 0.42, 0, TAU); c.fill(); }
        }
      } else if (k === E.PLANK) {
        c.fillStyle = '#c98f4e'; c.fillRect(px, py, s, s * 0.28); c.fillStyle = '#9b6a35'; c.fillRect(px, py + s * 0.22, s, s * 0.09); c.fillRect(px + s * 0.46, py, s * 0.07, s * 0.28);
        if (E.tile(g, x - 1, y) !== E.PLANK || E.tile(g, x + 1, y) !== E.PLANK) { c.strokeStyle = '#4e9440'; c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(px + s * 0.5, py); c.lineTo(px + s * 0.5, v.Y(E.HIGH + 8)); c.stroke(); }
      } else if (k === E.CRATE) {
        c.fillStyle = '#d29a55'; c.fillRect(px, py, s, s); c.strokeStyle = '#8c5c29'; c.lineWidth = s * 0.12; c.strokeRect(px + s * 0.06, py + s * 0.06, s * 0.88, s * 0.88);
        c.beginPath(); c.moveTo(px + s * 0.12, py + s * 0.88); c.lineTo(px + s * 0.88, py + s * 0.12); c.stroke();
      } else if (k === E.THORN) {
        for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#a8325a' : '#7f2348'; c.beginPath(); c.moveTo(px + s * i / 3, py + s); c.lineTo(px + s * (i + 0.5) / 3, py + s * (i % 2 ? 0.3 : 0.42)); c.lineTo(px + s * (i + 1) / 3, py + s); c.fill(); }
      } else if (k === E.RAIL) {
        c.fillStyle = '#7a5130'; c.fillRect(px + s * 0.1, py + s * 0.14, s * 0.28, s * 0.22); c.fillRect(px + s * 0.6, py + s * 0.14, s * 0.28, s * 0.22);
        c.fillStyle = '#c3cbd6'; c.fillRect(px, py, s, s * 0.13);
        if (x % 3 === 0) { c.fillStyle = '#5c3d26'; c.fillRect(px + s * 0.4, py + s * 0.3, s * 0.2, bottom - py); }
      }
    }
  }
  function waterFront(c, v, g) {   // a veil over everything under water and the moving surface
    for (const s of g.level.sections) if (s.mode === 'fish') {
      const a = Math.max(0, v.X(s.x0)), b = Math.min(v.w, v.X(s.x1)); if (b <= a) continue;
      c.fillStyle = 'rgba(40,140,200,.16)'; c.fillRect(a, v.Y(-0.25), b - a, v.h);
      c.strokeStyle = '#d8f4ff'; c.lineWidth = v.T * 0.12; c.beginPath();
      for (let x = a; x <= b; x += 6) c.lineTo(x, v.Y(-0.25 + 0.07 * Math.sin(x / v.T * 2.4 + v.camX * 2.4 + (v.calm ? 0 : v.clock * 3)))); c.stroke();
    }
  }

  /* ---------- Things and foes ---------- */
  function banana(c, gold, glow = gold) {
    const s = gold ? 1.5 : 1;
    c.scale(s, s);
    if (glow) { c.globalAlpha = 0.35; dot(c, 0, 0, 0.42, 0.42, '#fff6b8'); c.globalAlpha = 1; }
    c.rotate(-0.5); c.fillStyle = gold ? '#ffc400' : '#ffdf3d'; c.strokeStyle = gold ? '#a86a00' : '#a87d10'; c.lineWidth = 0.045; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-0.27, 0.17); c.quadraticCurveTo(-0.13, -0.3, 0.3, -0.05); c.quadraticCurveTo(0.02, -0.06, -0.17, 0.2); c.closePath(); c.fill(); c.stroke();
    dot(c, -0.22, 0.2, 0.05, 0.05, '#6b4a12');
    if (gold) dot(c, 0.02, -0.1, 0.09, 0.025, '#fff', 0.3);
  }
  function eyes(c, x, y, gap, r = 0.09) { for (const s of [0, gap]) { dot(c, x + s, y, r, r * 1.15, '#fff'); dot(c, x + s + r * 0.3, y, r * 0.5, r * 0.6, '#1a1420'); } }
  const FOE = {
    snail(c, t) { dot(c, -0.02, -0.33, 0.48, 0.1, '#e8b878'); limb(c, [0.35, -0.3, 0.45, 0, 0.42, 0.12], 0.13, '#e8b878'); dot(c, -0.08, 0, 0.35, 0.33, '#b0547c'); c.strokeStyle = '#7a2f52'; c.lineWidth = 0.06; c.beginPath(); c.arc(-0.08, 0, 0.21, 0, 4.6); c.stroke(); eyes(c, 0.36, 0.2 + 0.02 * Math.sin(t * 5), 0.14, 0.07); },
    hog(c) { for (let i = 0; i < 8; i++) { const a = 0.25 + i * 0.36; poly(c, [Math.cos(a - 0.2) * 0.3, Math.sin(a - 0.2) * 0.3 - 0.1, Math.cos(a) * 0.56, Math.sin(a) * 0.52 - 0.1, Math.cos(a + 0.2) * 0.3, Math.sin(a + 0.2) * 0.3 - 0.1], '#4b3a33'); } dot(c, 0, -0.12, 0.42, 0.28, '#8a6a55'); dot(c, 0.36, -0.18, 0.16, 0.13, '#e0bd97'); dot(c, 0.51, -0.17, 0.05, 0.05, '#241a18'); eyes(c, 0.26, -0.04, 0.13, 0.055); },
    bee(c, t) { const f = 0.5 + 0.4 * Math.sin(t * 40); dot(c, -0.08, 0.32, 0.13, 0.26 * f + 0.05, 'rgba(255,255,255,.8)', 0.4); dot(c, 0.1, 0.32, 0.13, 0.26 * f + 0.05, 'rgba(255,255,255,.8)', -0.3); poly(c, [-0.36, 0.06, -0.56, 0, -0.36, -0.06], '#2a2016'); dot(c, 0, 0, 0.4, 0.3, '#ffc62e'); c.fillStyle = '#2a2016'; c.fillRect(-0.2, -0.26, 0.11, 0.52); c.fillRect(0.02, -0.29, 0.11, 0.58); eyes(c, 0.24, 0.07, 0.12, 0.06); },
    bat(c, t) { const f = Math.sin(t * 16) * 0.25; for (const s of [-1, 1]) poly(c, [s * 0.15, 0.1, s * 0.5, 0.35 + f, s * 0.72, 0.05 + f, s * 0.5, 0.02 + f * 0.5, s * 0.38, -0.12, s * 0.15, -0.1], '#6a4a96'); dot(c, 0, 0, 0.25, 0.28, '#7f5cb0'); poly(c, [-0.2, 0.18, -0.16, 0.44, -0.03, 0.24], '#7f5cb0'); poly(c, [0.2, 0.18, 0.16, 0.44, 0.03, 0.24], '#7f5cb0'); eyes(c, -0.08, 0.06, 0.16, 0.07); poly(c, [-0.06, -0.1, -0.03, -0.18, 0, -0.1], '#fff'); poly(c, [0.06, -0.1, 0.03, -0.18, 0, -0.1], '#fff'); },
    jelly(c, t) { for (let i = -2; i <= 2; i++) limb(c, [i * 0.15, -0.02, i * 0.15 + Math.sin(t * 4 + i) * 0.12, -0.3, i * 0.15, -0.55], 0.07, '#f7a6d6'); c.fillStyle = '#ec6fbb'; c.beginPath(); c.arc(0, 0, 0.44, 0, Math.PI); c.closePath(); c.fill(); dot(c, -0.15, 0.25, 0.1, 0.06, 'rgba(255,255,255,.6)', 0.5); eyes(c, -0.08, 0.12, 0.18, 0.07); },
    urchin(c) { for (let i = 0; i < 14; i++) { const a = i * TAU / 14; limb(c, [0, 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5], 0.06, '#2f1d4c'); } dot(c, 0, 0, 0.32, 0.32, '#54357f'); eyes(c, -0.09, 0.04, 0.18, 0.07); },
    rock(c) { poly(c, [-0.48, -0.4, -0.42, 0.05, -0.15, 0.4, 0.2, 0.42, 0.44, 0.1, 0.5, -0.4], '#8f97a5'); poly(c, [-0.42, 0.05, -0.15, 0.4, 0.2, 0.42, 0, 0.08], '#b7bfcc'); },
    meteor(c, t, f) { c.rotate(t * 0.4 + f.x); poly(c, [-0.8, -0.2, -0.6, 0.55, -0.05, 0.85, 0.6, 0.62, 0.86, 0, 0.55, -0.65, -0.1, -0.86, -0.62, -0.62], '#8a7468'); for (const [a, b, r] of [[-0.25, 0.3, 0.2], [0.35, 0.1, 0.15], [-0.05, -0.4, 0.18], [0.3, -0.45, 0.09]]) dot(c, a, b, r, r, '#66544c'); },
    mine(c, t) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8; limb(c, [0, 0, Math.cos(a) * 0.54, Math.sin(a) * 0.54], 0.12, '#c4cad8'); } dot(c, 0, 0, 0.38, 0.38, '#4a5168'); dot(c, 0, 0, 0.15, 0.15, Math.sin(t * 6) > 0 ? '#ff5a4d' : '#8b2a26'); }
  };
  function spring(c, squash) { c.scale(1, 1 - squash * 0.45); dot(c, 0, -0.12, 0.16, 0.22, '#f5e6cf'); c.fillStyle = '#e0403c'; c.beginPath(); c.ellipse(0, 0.05, 0.5, 0.36, 0, 0, Math.PI); c.closePath(); c.fill(); dot(c, -0.2, 0.18, 0.08, 0.06, '#fff'); dot(c, 0.12, 0.26, 0.09, 0.06, '#fff'); dot(c, 0.33, 0.12, 0.05, 0.04, '#fff'); }

  /* ---------- The monkey: feet at (0,0), looks to the right ---------- */
  const FUR = '#8b5230', FUR2 = '#6f3f22', SKIN = '#f2cda4';
  function monkey(c, p) {
    const s = Math.sin(p.phase), run = p.pose === 'run', air = p.pose === 'air', sit = p.pose === 'sit';
    limb(c, [-0.18, 0.38, -0.75, 0.25 + 0.1 * Math.sin(p.clock * 3), -0.62, 0.8 + (air ? 0.15 : 0)], 0.09, FUR2);
    const legs = sit ? [[0.28, 0.16, 0.42, 0.02], [0.2, 0.14, 0.34, 0]] : air ? [[0.2, 0.2, 0.34, 0.14], [-0.2, 0.18, -0.34, 0.04]] : run ? [[s * 0.24, 0.18, s * 0.32, 0.05 + Math.max(0, Math.cos(p.phase)) * 0.16], [-s * 0.24, 0.18, -s * 0.32, 0.05 + Math.max(0, -Math.cos(p.phase)) * 0.16]] : [[0.12, 0.2, 0.14, 0.05], [-0.12, 0.2, -0.1, 0.05]];
    legs.forEach((l, i) => { limb(c, [i ? -0.06 : 0.06, 0.32, l[0], l[1], l[2], l[3]], 0.16, i ? FUR2 : FUR); dot(c, l[2] + 0.05, l[3], 0.13, 0.065, SKIN); });
    const back = sit ? [0.3, 0.42, 0.42, 0.42] : air ? [-0.3, 0.75, -0.38, 0.95] : [-0.2 - s * 0.2 * run, 0.35, -0.12 - s * 0.3 * run, 0.26];
    limb(c, [-0.02, 0.6, ...back], 0.12, FUR2);
    dot(c, 0, 0.46, 0.25, 0.3, FUR); dot(c, 0.08, 0.43, 0.15, 0.21, SKIN);
    // Neckerchief
    poly(c, [-0.2, 0.7, 0.24, 0.7, 0.08, 0.5], '#1696a0'); 
    // Head
    dot(c, -0.24, 0.94, 0.11, 0.12, FUR); dot(c, -0.24, 0.94, 0.06, 0.07, SKIN);
    dot(c, 0.04, 0.95, 0.3, 0.28, FUR);
    dot(c, 0.1, 1.0, 0.1, 0.12, SKIN); dot(c, 0.24, 1.0, 0.09, 0.12, SKIN); dot(c, 0.2, 0.85, 0.19, 0.13, SKIN);
    limb(c, [-0.02, 1.21, 0.0, 1.36, 0.1, 1.34], 0.06, FUR);
    if (p.hurt) { c.strokeStyle = '#1d1410'; c.lineWidth = 0.035; for (const x of [0.11, 0.25]) { c.beginPath(); c.moveTo(x - 0.05, 0.97); c.lineTo(x + 0.05, 1.05); c.moveTo(x - 0.05, 1.05); c.lineTo(x + 0.05, 0.97); c.stroke(); } }
    else if (p.clock % 3.4 < 0.12) { limb(c, [0.07, 1, 0.15, 1], 0.03, '#1d1410'); limb(c, [0.21, 1, 0.29, 1], 0.03, '#1d1410'); }
    else { dot(c, 0.12, 1.01, 0.045, 0.06, '#1d1410'); dot(c, 0.25, 1.01, 0.045, 0.06, '#1d1410'); dot(c, 0.135, 1.03, 0.016, 0.02, '#fff'); dot(c, 0.265, 1.03, 0.016, 0.02, '#fff'); }
    dot(c, 0.27, 0.9, 0.035, 0.02, '#5b3420'); c.strokeStyle = '#7a3b26'; c.lineWidth = 0.03; c.beginPath(); c.arc(0.2, 0.87, 0.1, p.hurt ? 0.4 : Math.PI + 0.4, p.hurt ? Math.PI - 0.4 : TAU - 0.4); c.stroke();
    const front = sit ? [0.32, 0.46, 0.46, 0.46] : air ? [0.32, 0.8, 0.4, 1] : [0.18 + s * 0.2 * run, 0.38, 0.1 + s * 0.3 * run, 0.27];
    limb(c, [0.06, 0.62, ...front], 0.12, FUR); dot(c, front[2], front[3], 0.075, 0.075, SKIN);
  }
  const RIDE = {
    boar(c, p) {
      const s = Math.sin(p.phase * 1.3);
      for (const [x, k] of [[-0.42, s], [-0.24, -s], [0.32, -s], [0.48, s]]) limb(c, [x, 0.35, x + k * 0.18, 0.06], 0.14, '#4e362b');
      dot(c, 0, 0.5, 0.66, 0.34, '#76543f'); for (let i = 0; i < 6; i++) poly(c, [-0.5 + i * 0.13, 0.76, -0.5 + i * 0.13, 0.96, -0.36 + i * 0.13, 0.78], '#463026');
      dot(c, 0.62, 0.52, 0.3, 0.27, '#76543f'); dot(c, 0.88, 0.45, 0.13, 0.14, '#d8a48b'); dot(c, 0.92, 0.48, 0.03, 0.04, '#4a2b22'); dot(c, 0.92, 0.41, 0.03, 0.04, '#4a2b22');
      limb(c, [0.74, 0.35, 0.92, 0.3, 0.92, 0.55], 0.07, '#fff8e6'); poly(c, [0.44, 0.72, 0.42, 0.98, 0.6, 0.78], '#5d4031'); dot(c, 0.7, 0.62, 0.05, 0.06, '#1b1210'); limb(c, [-0.64, 0.55, -0.85, 0.62, -0.78, 0.78], 0.05, '#4e362b');
      return [-0.05, 0.62];
    },
    fish(c, p) {
      const w = Math.sin(p.clock * 11) * 0.18;
      poly(c, [-0.5, 0.42, -0.95, 0.8 + w, -0.82, 0.42, -0.95, 0.04 + w], '#e86a1c'); dot(c, 0, 0.42, 0.64, 0.4, '#ff9130');
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-0.2, 0.42, 0.08, 0.37, 0.1, 0, TAU); c.ellipse(0.22, 0.42, 0.07, 0.37, -0.1, 0, TAU); c.fill();
      poly(c, [-0.1, 0.35, -0.35, 0.12 + w, 0.1, 0.18], '#e86a1c'); dot(c, 0.42, 0.52, 0.1, 0.11, '#fff'); dot(c, 0.45, 0.52, 0.05, 0.06, '#1b1210'); limb(c, [0.6, 0.34, 0.52, 0.27, 0.44, 0.3], 0.04, '#a34408');
      return [-0.05, 0.62];
    },
    cart(c, p) {
      poly(c, [-0.62, 0.72, 0.62, 0.72, 0.48, 0.2, -0.48, 0.2], '#7d8aa0'); poly(c, [-0.66, 0.8, 0.66, 0.8, 0.63, 0.67, -0.63, 0.67], '#a9b5c8'); c.fillStyle = '#5b667a'; c.fillRect(-0.06, 0.2, 0.12, 0.48);
      for (const x of [-0.3, 0.3]) { dot(c, x, 0.16, 0.17, 0.17, '#3d4452'); c.save(); c.translate(x, 0.16); c.rotate(-p.x / 0.17); limb(c, [-0.11, 0, 0.11, 0], 0.05, '#aab4c4'); limb(c, [0, -0.11, 0, 0.11], 0.05, '#aab4c4'); c.restore(); }
      return null;
    },
    bird(c, p) {
      const f = p.flap;
      poly(c, [-0.5, 0.45, -1.02, 0.52, -1.0, 0.36, -0.9, 0.24, -0.45, 0.3], '#20203a'); dot(c, 0, 0.42, 0.58, 0.33, '#26264a'); dot(c, 0.3, 0.42, 0.24, 0.24, '#fff4d6');
      dot(c, 0.55, 0.62, 0.25, 0.23, '#26264a'); poly(c, [0.7, 0.76, 1.18, 0.66, 1.26, 0.48, 1.05, 0.52, 0.7, 0.5], '#ff9d1e'); poly(c, [1.08, 0.68, 1.18, 0.66, 1.26, 0.48, 1.14, 0.5], '#d5421c'); dot(c, 0.6, 0.67, 0.08, 0.08, '#8fe0ff'); dot(c, 0.62, 0.67, 0.04, 0.05, '#111');
      poly(c, [0.2, 0.52, -0.42, 0.5, -0.62, 0.45 + f * 0.95, -0.2, 0.5 + f * 0.8], '#3c3c78'); limb(c, [-0.1, 0.14, -0.22, 0.02], 0.05, '#ff9d1e');
      return [-0.1, 0.6];
    },
    rocket(c, p) {
      if (p.thrust || p.clock % 0.2 < 0.12) { const l = (p.thrust ? 0.75 : 0.3) + 0.15 * Math.sin(p.clock * 50); poly(c, [-0.68, 0.55, -0.7 - l, 0.4, -0.68, 0.25], '#ff8a1f'); poly(c, [-0.68, 0.48, -0.7 - l * 0.55, 0.4, -0.68, 0.32], '#ffe26b'); }
      poly(c, [-0.4, 0.6, -0.75, 0.95, -0.72, 0.5], '#d63b3b'); poly(c, [-0.4, 0.2, -0.75, -0.12, -0.72, 0.3], '#d63b3b');
      c.fillStyle = '#eef1f7'; c.beginPath(); c.moveTo(-0.7, 0.62); c.lineTo(0.35, 0.68); c.quadraticCurveTo(0.8, 0.62, 1.02, 0.4); c.quadraticCurveTo(0.8, 0.18, 0.35, 0.12); c.lineTo(-0.7, 0.18); c.closePath(); c.fill();
      c.fillStyle = '#d63b3b'; c.beginPath(); c.moveTo(0.6, 0.63); c.quadraticCurveTo(0.86, 0.55, 1.02, 0.4); c.quadraticCurveTo(0.86, 0.25, 0.6, 0.17); c.closePath(); c.fill(); dot(c, 0.28, 0.4, 0.14, 0.14, '#5b667a'); dot(c, 0.28, 0.4, 0.095, 0.095, '#8fe0ff');
      return [-0.18, 0.55];
    }
  };
  // ride: null = on foot. Also used for the pictures on the start card.
  function rider(c, ride, p) {
    if (!ride || ride === 'run') { monkey(c, p); return; }
    p.pose = 'sit';
    if (ride === 'cart') { c.save(); c.translate(-0.08, 0.42); monkey(c, p); c.restore(); RIDE.cart(c, p); return; }
    const seat = RIDE[ride](c, p);
    c.save(); c.translate(...seat); c.scale(0.82, 0.82); monkey(c, p); c.restore();
  }

  /* ---------- Everything together ---------- */
  function scene(c, g, v) {
    v.left = v.left || 0.4;
    v.X = x => (x - v.camX) * v.T + v.w * v.left; v.Y = y => v.h * v.base - (y - v.camY) * v.T;
    const L = g.level, seen = x => v.X(x) > -v.T * 3 && v.X(x) < v.w + v.T * 3;
    backdrop(c, v, L); world(c, v, g);
    // Goal: a treehouse flag
    if (seen(L.goal)) at(c, v, L.goal + 0.5, 0, null, () => {
      limb(c, [0, 0, 0, 3.2], 0.16, '#8c5c29'); const w = v.calm ? 0 : Math.sin(v.clock * 4) * 0.08; poly(c, [0, 3.2, 1.5, 2.85 + w, 0, 2.3], '#ffd33d'); c.save(); c.translate(0.45, 2.78); c.scale(0.9, 0.9); banana(c); c.restore(); dot(c, 0, 3.25, 0.13, 0.13, '#d63b3b');
    });
    for (const it of L.items) {
      if (!seen(it.x)) continue;
      const bob = v.calm ? 0 : Math.sin(v.clock * 3 + it.x) * 0.06;
      if (it.kind === 'spring') { const hit = v.fx.find(f => f.type === 'spring' && f.x === it.x); at(c, v, it.x, it.y, null, q => spring(q, hit ? 1 - hit.t / 0.6 : 0)); }
      else if (!(it.kind === 'gold' ? g.gold : g.taken).has(it.id)) at(c, v, it.x, it.y + bob, null, q => banana(q, it.kind === 'gold'));
    }
    for (const f of L.foes) {
      if (!seen(f.x) || g.dead.has(f.id)) continue;
      const [x, y] = E.foeAt(f, g.time), dir = f.axis === 'x' && f.range ? (Math.cos(g.time * f.speed + f.phase) >= 0 ? 1 : -1) : -1;
      at(c, v, x, y, f, q => FOE[f.type](q, v.clock, f), f.type === 'meteor' ? 1 : dir);
    }
    if (g.over !== 'lost' && !(g.inv > 0 && !v.calm && Math.floor(g.time * 14) % 2)) {
      const tilt = g.mode === 'fish' || g.mode === 'rocket' || g.mode === 'bird' ? Math.max(-0.5, Math.min(0.5, g.vy * 0.045)) : 0;
      at(c, v, g.x, g.y, null, q => rider(q, g.mode, {
        phase: g.x * 2.6, clock: v.clock, x: g.x, hurt: g.inv > 0.9, thrust: g.held, flap: Math.sin(v.clock * (g.vy > 0 ? 26 : 9)),
        pose: !g.ground ? 'air' : Math.abs(g.vx) > 0.4 ? 'run' : 'stand'
      }), g.face, tilt);
    }
    waterFront(c, v, g);
    for (const f of v.fx) {
      const k = f.t / 0.6, x = v.X(f.x), y = v.Y(f.y); if (f.type === 'spring') continue;
      c.globalAlpha = 1 - k; c.fillStyle = f.type === 'gold' ? '#ffd33d' : f.type === 'crate' ? '#d29a55' : f.type === 'banana' ? '#fff3a0' : '#fff';
      const n = f.type === 'banana' ? 5 : 9; for (let i = 0; i < n; i++) { const a = i * TAU / n + f.x, r = v.T * (0.25 + k * (f.type === 'banana' ? 0.5 : 1.1)); c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, v.T * 0.1 * (1 - k * 0.6), 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }
  }
  root.MonkeyDraw = { scene, rider, banana };
})(typeof self !== 'undefined' ? self : globalThis);
