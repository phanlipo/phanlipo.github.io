/* Wichtel-Wumms – picture of a game state on a canvas, window.GnomeDraw. No game rules here. See README.md. */
(function (root) {
  'use strict';
  const E = root.GnomeEngine, TAU = 2 * Math.PI;
  const NAMES = ['grass', 'grass2', 'stone', 'stone2', 'crate', 'crate2', 'iron', 'fire', 'fire2', 'fire3', 'card', 'ink', 'skin', 'beard',
    'slug', 'shell', 'ghost', 'hunter', 'door', 'p0', 'p1', 'p2', 'p3'];
  let P = null, ctx = null;

  /** Reads the colours from the CSS tokens of the page (again after a switch between light and dark) */
  function palette() {
    const cs = getComputedStyle(document.documentElement);
    P = Object.fromEntries(NAMES.map(n => [n, cs.getPropertyValue('--g-' + n).trim()]));
  }
  const rect = (x, y, w, h, r, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    ctx.fill();
  };
  const oval = (x, y, rx, ry, fill, rot = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); };
  const path = (points, fill) => { ctx.fillStyle = fill; ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
  const line = (points, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };

  function flame(x, y, s, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - s);
    ctx.bezierCurveTo(x + s * 0.3, y - s * 0.4, x + s * 0.75, y, x + s * 0.6, y + s * 0.45);
    ctx.bezierCurveTo(x + s * 0.45, y + s, x - s * 0.45, y + s, x - s * 0.6, y + s * 0.45);
    ctx.bezierCurveTo(x - s * 0.7, y, x - s * 0.15, y - s * 0.2, x, y - s); ctx.fill();
  }
  function wall(x, y) {
    rect(x - 0.48, y - 0.48, 0.96, 0.96, 0.14, P.stone2);
    rect(x - 0.48, y - 0.48, 0.96, 0.82, 0.14, P.stone);
    line([[x - 0.25, y - 0.2], [x - 0.02, y - 0.2]], P.stone2, 0.06); line([[x + 0.08, y + 0.08], [x + 0.28, y + 0.08]], P.stone2, 0.06);
  }
  function crate(x, y) {
    rect(x - 0.45, y - 0.45, 0.9, 0.9, 0.07, P.crate2);
    rect(x - 0.36, y - 0.36, 0.72, 0.72, 0.03, P.crate);
    line([[x - 0.32, y + 0.32], [x + 0.32, y - 0.32]], P.crate2, 0.12);
    line([[x - 0.32, y - 0.32], [x + 0.32, y + 0.32]], P.crate2, 0.12);
  }
  function bomb(x, y, s, fuse = 1) {
    oval(x, y + 0.05 * s, 0.34 * s, 0.34 * s, P.iron);
    oval(x - 0.11 * s, y - 0.07 * s, 0.08 * s, 0.06 * s, 'rgba(255,255,255,.55)', -0.6);
    line([[x + 0.16 * s, y - 0.22 * s], [x + (0.18 + 0.12 * fuse) * s, y - (0.26 + 0.14 * fuse) * s]], P.crate, 0.07 * s);
  }
  // Items: a round-cornered card with a picture, told apart by shape, not only by colour
  function item(kind, x, y, time) {
    const lift = Math.sin(time * 4 + x) * 0.03;
    rect(x - 0.38, y - 0.38 + lift, 0.76, 0.76, 0.16, P.ink); rect(x - 0.34, y - 0.34 + lift, 0.68, 0.68, 0.13, P.card);
    y += lift;
    if (kind === 'bomb') bomb(x - 0.02, y + 0.03, 0.72);
    else if (kind === 'flame') { flame(x, y, 0.27, P.fire); flame(x, y + 0.09, 0.15, P.fire2); }
    else if (kind === 'speed') path([[x + 0.08, y - 0.28], [x - 0.2, y + 0.05], [x - 0.02, y + 0.05], [x - 0.08, y + 0.28], [x + 0.2, y - 0.06], [x + 0.02, y - 0.06]], P.p0);
    else if (kind === 'kick') path([[x - 0.16, y - 0.24], [x + 0.06, y - 0.24], [x + 0.06, y], [x + 0.26, y + 0.08], [x + 0.26, y + 0.22], [x - 0.16, y + 0.22]], P.crate2);
    else if (kind === 'shield') { path([[x, y - 0.28], [x + 0.23, y - 0.19], [x + 0.2, y + 0.08], [x, y + 0.28], [x - 0.2, y + 0.08], [x - 0.23, y - 0.19]], P.p3); line([[x - 0.1, y], [x - 0.02, y + 0.09], [x + 0.11, y - 0.1]], P.card, 0.06); }
  }
  function door(x, y, open, time) {
    rect(x - 0.36, y - 0.42, 0.72, 0.84, 0.3, P.ink);
    rect(x - 0.29, y - 0.35, 0.58, 0.77, 0.25, open ? P.fire3 : P.door);
    if (open) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 6); rect(x - 0.18, y - 0.22, 0.36, 0.64, 0.17, P.fire2); ctx.globalAlpha = 1; }
    else { oval(x, y, 0.09, 0.09, P.ink); line([[x, y], [x, y + 0.18]], P.ink, 0.07); }
  }
  // A garden gnome: pointed hat in the colour of the player, beard, two boots
  function gnome(a, time) {
    const { x, y } = a, color = P['p' + a.id];
    if (!a.alive) {
      const t = (time - a.dead) / 0.8;
      if (t >= 1) return;
      ctx.save(); ctx.translate(x, y - t * 0.7); ctx.rotate(t * 5); ctx.globalAlpha = 1 - t;
      path([[-0.27, 0.12], [0.27, 0.12], [0.04, -0.45]], color); ctx.restore();   // only the hat flies off
      oval(x, y + 0.2, 0.3 * (1 - t), 0.16 * (1 - t), P.beard);
      return;
    }
    if (a.safe > 0 && Math.floor(time * 10) % 2) return;
    const hop = a.moving ? Math.abs(Math.sin(time * 12)) * 0.05 : 0, foot = a.moving ? Math.sin(time * 12) * 0.07 : 0;
    oval(x, y + 0.41, 0.28, 0.08, 'rgba(0,0,0,.22)');
    oval(x - 0.13, y + 0.36 - Math.max(0, foot), 0.12, 0.08, P.ink); oval(x + 0.13, y + 0.36 - Math.max(0, -foot), 0.12, 0.08, P.ink);
    ctx.save(); ctx.translate(x, y - hop);
    rect(-0.25, -0.02, 0.5, 0.36, 0.15, color);
    const look = a.face === 1 ? 0.07 : a.face === 3 ? -0.07 : 0;
    oval(0, -0.02, 0.24, 0.19, P.skin);
    if (a.face !== 0) {
      path([[-0.22, 0], [0.22, 0], [look, 0.33]], P.beard);
      oval(look - 0.08, -0.06, 0.035, 0.05, P.ink); oval(look + 0.08, -0.06, 0.035, 0.05, P.ink);
      oval(look, 0.02, 0.055, 0.045, P.fire3);
    }
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-0.29, -0.11); ctx.quadraticCurveTo(-0.1, -0.3, look * -0.8 + 0.03, -0.62); ctx.quadraticCurveTo(0.14, -0.3, 0.29, -0.11); ctx.closePath(); ctx.fill();
    line([[-0.27, -0.12], [0.27, -0.12]], P.card, 0.06);
    ctx.restore();
    if (a.shield) { ctx.strokeStyle = P.p3; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(x, y - 0.05, 0.5, 0, TAU); ctx.stroke(); }
  }
  function eyes(x, y, d, s = 1) {
    const [dx, dy] = E.DIRS[d];
    for (const k of [-1, 1]) { oval(x + k * 0.11 * s, y, 0.085 * s, 0.1 * s, '#fff'); oval(x + k * 0.11 * s + dx * 0.03, y + dy * 0.03, 0.04 * s, 0.05 * s, '#1b1b1b'); }
  }
  function monster(m, time) {
    let { x, y } = m;
    ctx.save();
    if (!m.alive) { const t = (time - m.dead) / 0.6; if (t >= 1) { ctx.restore(); return; } ctx.globalAlpha = 1 - t; ctx.translate(x, y); ctx.scale(1 + t * 0.4, 1 - t * 0.8); ctx.translate(-x, -y); }
    const wave = Math.sin(time * 7 + x * 2 + y);
    if (m.kind === 'slug') {
      const s = m.d === 3 ? -1 : 1;
      oval(x, y + 0.27, 0.38 + wave * 0.03, 0.12, P.slug);
      oval(x - 0.06 * s, y + 0.05, 0.27, 0.25, P.shell);
      ctx.strokeStyle = P.slug; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(x - 0.06 * s, y + 0.05, 0.14, 0, 4.5); ctx.stroke();
      line([[x + 0.27 * s, y + 0.25], [x + 0.29 * s, y]], P.slug, 0.12);
      eyes(x + 0.27 * s, y - 0.07, m.d, 0.75);
    } else if (m.kind === 'ghost') {
      y += wave * 0.04; ctx.globalAlpha *= 0.88;
      ctx.fillStyle = P.ghost; ctx.beginPath(); ctx.arc(x, y - 0.08, 0.31, Math.PI, 0); ctx.lineTo(x + 0.31, y + 0.34);
      for (let k = 0; k < 3; k++) ctx.quadraticCurveTo(x + 0.21 - k * 0.207, y + 0.16, x + 0.103 - k * 0.207, y + 0.34);
      ctx.closePath(); ctx.fill(); eyes(x, y - 0.08, m.d);
    } else {
      const f = 0.12 * wave;   // hunter: a bat with flapping wings
      path([[x, y + 0.05], [x - 0.46, y - 0.2 + f], [x - 0.34, y + 0.18 + f / 2]], P.hunter); path([[x, y + 0.05], [x + 0.46, y - 0.2 + f], [x + 0.34, y + 0.18 + f / 2]], P.hunter);
      path([[x - 0.2, y - 0.1], [x - 0.17, y - 0.42], [x - 0.02, y - 0.2]], P.hunter); path([[x + 0.2, y - 0.1], [x + 0.17, y - 0.42], [x + 0.02, y - 0.2]], P.hunter);
      oval(x, y, 0.25, 0.27, P.hunter); eyes(x, y - 0.04, m.d);
      path([[x - 0.08, y + 0.11], [x - 0.02, y + 0.11], [x - 0.05, y + 0.2]], '#fff'); path([[x + 0.08, y + 0.11], [x + 0.02, y + 0.11], [x + 0.05, y + 0.2]], '#fff');
    }
    ctx.restore();
  }
  function fire(g, i, x, y) {
    const t = g.flames[i] / E.FLAME, s = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t));
    const on = (dx, dy) => x + dx >= 0 && y + dy >= 0 && x + dx < g.w && y + dy < g.h && g.flames[i + dx + dy * g.w] > 0;
    for (const [half, color] of [[0.44, P.fire], [0.3, P.fire2], [0.15, P.fire3]]) {
      const r = half * s;
      rect(x - r, y - r, 2 * r, 2 * r, r * 0.7, color);
      if (on(1, 0)) rect(x, y - r, 0.51, 2 * r, 0, color);
      if (on(-1, 0)) rect(x - 0.51, y - r, 0.51, 2 * r, 0, color);
      if (on(0, 1)) rect(x - r, y, 2 * r, 0.51, 0, color);
      if (on(0, -1)) rect(x - r, y - 0.51, 2 * r, 0.51, 0, color);
    }
  }

  /** Draws g; geo = { s: canvas pixels per cell, ox, oy: canvas position of the field's corner }, mark = ids that get an arrow */
  function draw(canvas, g, geo, mark = []) {
    if (!P) palette();
    ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(geo.s, 0, 0, geo.s, geo.ox + geo.s / 2, geo.oy + geo.s / 2);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    rect(-0.5, -0.5, g.w, g.h, 0, P.grass);
    const cell = fn => { for (let i = 0; i < g.cells.length; i++) fn(i, i % g.w, Math.floor(i / g.w)); };
    cell((i, x, y) => {
      if ((x + y) % 2) rect(x - 0.5, y - 0.5, 1.005, 1.005, 0, P.grass2);
      const c = g.cells[i];
      if (c === E.WALL) wall(x, y);
      else if (c === E.CRATE) crate(x, y);
      else if (c === E.BURN) { ctx.globalAlpha = g.flames[i] / E.FLAME; crate(x, y); ctx.globalAlpha = 1; }
      else {
        if (i === g.exit && g.exitSeen) door(x, y, !g.monsters.some(m => m.alive), g.time);
        if (g.items[i]) item(g.items[i], x, y, g.time);
      }
    });
    cell((i, x, y) => { if (g.flames[i]) fire(g, i, x, y); });
    for (const b of g.bombs) {
      const f = Math.max(0, b.fuse / E.FUSE), hurry = b.fuse < 0.7 ? 20 : 9;
      oval(b.x, b.y + 0.36, 0.28, 0.08, 'rgba(0,0,0,.22)');
      bomb(b.x, b.y, 1.05 + 0.07 * Math.sin(b.fuse * hurry), f);
      oval(b.x + 0.19 + 0.12 * f, b.y - 0.28 - 0.14 * f, 0.07 + 0.03 * Math.sin(b.fuse * 40), 0.08, P.fire2);
    }
    for (const m of g.monsters) monster(m, g.time);
    for (const a of [...g.actors].sort((p, q) => p.y - q.y)) gnome(a, g.time);
    for (const a of g.actors) if (a.alive && mark.includes(a.id)) {
      const up = a.y < 1, y = a.y + (up ? 0.6 : -0.75) + Math.sin(g.time * 6) * 0.06, s = up ? -1 : 1;
      path([[a.x - 0.22, y - 0.28 * s], [a.x + 0.22, y - 0.28 * s], [a.x, y]], P.ink); path([[a.x - 0.13, y - 0.23 * s], [a.x + 0.13, y - 0.23 * s], [a.x, y - 0.07 * s]], P['p' + a.id]);
    }
  }
  root.GnomeDraw = { draw, palette };
})(typeof self !== 'undefined' ? self : globalThis);
