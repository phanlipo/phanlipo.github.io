/* Baby-Dankeskarte: drawing of the card designs – no DOM, only a CanvasRenderingContext2D.
   BabyCard.draw(ctx, geo, card, photo, txt) draws one card front:
     geo   {W, H, bleed}  card size in canvas pixels (trim size) and bleed in pixels on every side.
           The caller makes the canvas (W + 2·bleed) × (H + 2·bleed); this function moves the origin to the
           trim corner. Backgrounds and photos that touch an edge run on into the bleed.
     card  {design, palette, font, photo:{x, y, zoom}}  choices of the user (see DESIGNS, PALETTES, FONTS)
     photo drawable (canvas / ImageBitmap / img) or null; without a photo, placeholder=true draws a hint
     txt   {headline, name, message, sign, details:[{label, value}]} – strings already in the card language
   Returns {photo: {x, y, w, h, round}} – the photo area in trim coordinates (dragging in the preview). */
(() => {
  'use strict';

  const PALETTES = {
    rose:   { bg: '#fbecf0', soft: '#f5d3de', accent: '#b9476f', text: '#4a2833', muted: '#7d5562' },
    blue:   { bg: '#eaf2fa', soft: '#cfe1f3', accent: '#3f73a8', text: '#22344a', muted: '#52677f' },
    mint:   { bg: '#e8f5ef', soft: '#c8e8da', accent: '#2f7f63', text: '#1d3a30', muted: '#4b6a5e' },
    sand:   { bg: '#f8f1e7', soft: '#ecdcc5', accent: '#9a6b3f', text: '#3d2f22', muted: '#6e5a47' },
    yellow: { bg: '#fdf7df', soft: '#f6e6a6', accent: '#a07c0c', text: '#3d3415', muted: '#6b5f35' },
    lilac:  { bg: '#f2edf9', soft: '#dccfee', accent: '#7652a8', text: '#30264a', muted: '#5f5478' },
    grey:   { bg: '#f3f3f1', soft: '#deded9', accent: '#5f5f5a', text: '#262624', muted: '#5c5c57' },
  };
  const FONTS = {
    serif: 'Georgia, "Times New Roman", Times, serif',
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    script: '"Segoe Script", "Snell Roundhand", "Apple Chancery", "Dancing Script", "URW Chancery L", cursive',
  };
  const DESIGNS = ['classic', 'band', 'icons', 'panel', 'elegant', 'frame', 'round', 'full', 'minimal', 'clouds'];

  /* ---------- small helpers ---------- */
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function heart(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.35);
    ctx.bezierCurveTo(cx - s * 0.55, cy - s * 0.05, cx - s * 0.32, cy - s * 0.55, cx, cy - s * 0.22);
    ctx.bezierCurveTo(cx + s * 0.32, cy - s * 0.55, cx + s * 0.55, cy - s * 0.05, cx, cy + s * 0.35);
    ctx.closePath();
  }
  function star(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function cloud(ctx, x, y, w) {
    const h = w * 0.42;
    ctx.beginPath();
    ctx.arc(x + w * 0.25, y + h * 0.62, h * 0.38, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x + w * 0.42, y + h * 0.36, h * 0.36, Math.PI, Math.PI * 1.85);
    ctx.arc(x + w * 0.66, y + h * 0.42, h * 0.42, Math.PI * 1.15, Math.PI * 1.95);
    ctx.arc(x + w * 0.78, y + h * 0.66, h * 0.34, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
  }
  // Mixes two #rrggbb colours (t = share of b)
  function mix(a, b, t) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const x = p(a), y = p(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  /* Small line drawings for the birth details (own drawings, s = size of the square they fit in):
     date = calendar, time = alarm clock, weight = weight with a ring, length = ruler, place = pin */
  function icon(ctx, key, cx, cy, s, color, accent) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, s * 0.06); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const tint = () => { ctx.fillStyle = accent || color; ctx.globalAlpha = accent ? 1 : 0.25; ctx.fill(); ctx.globalAlpha = 1; };
    if (key === 'date') {
      ctx.beginPath(); ctx.rect(cx - s * 0.36, cy - s * 0.28, s * 0.72, s * 0.18); tint();
      rrect(ctx, cx - s * 0.36, cy - s * 0.28, s * 0.72, s * 0.64, s * 0.07); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.36, cy - s * 0.1); ctx.lineTo(cx + s * 0.36, cy - s * 0.1);
      for (const dx of [-0.18, 0.18]) { ctx.moveTo(cx + dx * s, cy - s * 0.38); ctx.lineTo(cx + dx * s, cy - s * 0.2); }
      ctx.stroke();
      ctx.fillStyle = color;
      for (const yy of [0.06, 0.2]) for (const xx of [-0.18, 0, 0.18]) { ctx.beginPath(); ctx.arc(cx + xx * s, cy + yy * s, s * 0.035, 0, Math.PI * 2); ctx.fill(); }
    } else if (key === 'time') {
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.arc(cx + sx * s * 0.24, cy - s * 0.24, s * 0.12, sx < 0 ? Math.PI * 0.75 : Math.PI * 1.25, sx < 0 ? Math.PI * 1.75 : Math.PI * 2.25); ctx.closePath(); tint(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + sx * s * 0.2, cy + s * 0.3); ctx.lineTo(cx + sx * s * 0.28, cy + s * 0.4); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy + s * 0.04, s * 0.3, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.04); ctx.lineTo(cx, cy - s * 0.14); ctx.moveTo(cx, cy + s * 0.04); ctx.lineTo(cx + s * 0.13, cy + s * 0.1); ctx.stroke();
    } else if (key === 'length') {
      ctx.beginPath(); ctx.rect(cx - s * 0.44, cy - s * 0.12, s * 0.88, s * 0.24); tint(); ctx.stroke();
      ctx.beginPath();
      for (let i = 1; i < 10; i++) { const x = cx - s * 0.44 + i * s * 0.088; ctx.moveTo(x, cy - s * 0.12); ctx.lineTo(x, cy - s * (i % 2 ? 0.04 : -0.01)); }
      ctx.stroke();
    } else if (key === 'weight') {
      ctx.beginPath(); ctx.arc(cx, cy - s * 0.24, s * 0.1, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.2, cy - s * 0.12); ctx.lineTo(cx + s * 0.2, cy - s * 0.12); ctx.lineTo(cx + s * 0.32, cy + s * 0.36);
      ctx.lineTo(cx - s * 0.32, cy + s * 0.36); ctx.closePath(); tint(); ctx.stroke();
    } else if (key === 'place') {
      ctx.beginPath(); ctx.arc(cx, cy - s * 0.1, s * 0.24, Math.PI * 0.8, Math.PI * 0.2); ctx.lineTo(cx, cy + s * 0.38); ctx.closePath(); tint(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy - s * 0.1, s * 0.08, 0, Math.PI * 2); ctx.stroke();
    } else { heart(ctx, cx, cy, s * 0.6); tint(); }
    ctx.restore();
  }
  // Grows a rectangle into the bleed on every side where it touches the trim edge
  function bleedRect(r, geo) {
    const e = 0.5, b = geo.bleed;
    let { x, y, w, h } = r;
    if (x <= e) { w += x + b; x = -b; }
    if (y <= e) { h += y + b; y = -b; }
    if (x + w >= geo.W - e) w = geo.W + b - x;
    if (y + h >= geo.H - e) h = geo.H + b - y;
    return { x, y, w, h };
  }

  /* Photo as "cover" in rect r; crop {x, y} = centre of the visible part (fractions of the photo), zoom ≥ 1.
     Exported so the page uses the same rule when the user drags the photo. */
  function coverRect(iw, ih, r, crop) {
    const zoom = clamp(Number(crop && crop.zoom) || 1, 1, 4);
    const s = Math.max(r.w / iw, r.h / ih) * zoom, sw = r.w / s, sh = r.h / s;
    const cx = clamp(Number.isFinite(crop && crop.x) ? crop.x : 0.5, sw / 2 / iw, 1 - sw / 2 / iw);
    const cy = clamp(Number.isFinite(crop && crop.y) ? crop.y : 0.5, sh / 2 / ih, 1 - sh / 2 / ih);
    return { sx: cx * iw - sw / 2, sy: cy * ih - sh / 2, sw, sh, s, cx, cy };
  }
  const sizeOf = img => [img.naturalWidth || img.videoWidth || img.width, img.naturalHeight || img.videoHeight || img.height];

  function drawPhoto(ctx, d, r, shape) {
    const { geo, photo, card, pal, u } = d;
    const big = shape && shape.round ? r : bleedRect(r, geo);
    ctx.save();
    if (shape && shape.round) { ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); ctx.clip(); }
    else if (shape && shape.radius) { rrect(ctx, big.x, big.y, big.w, big.h, shape.radius); ctx.clip(); }
    else { ctx.beginPath(); ctx.rect(big.x, big.y, big.w, big.h); ctx.clip(); }
    if (photo) {
      const [iw, ih] = sizeOf(photo);
      // The crop refers to the visible area r; the bleed around it may need a little more scale
      const c = coverRect(iw, ih, r, card.photo), s = Math.max(c.s, big.w / iw, big.h / ih);
      const sw = big.w / s, sh = big.h / s;
      const sx = clamp(c.cx * iw - (r.x + r.w / 2 - big.x) / s, 0, iw - sw), sy = clamp(c.cy * ih - (r.y + r.h / 2 - big.y) / s, 0, ih - sh);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(photo, sx, sy, sw, sh, big.x, big.y, big.w, big.h);
    } else {
      ctx.fillStyle = pal.soft; ctx.fillRect(big.x, big.y, big.w, big.h);
      if (d.placeholder) {
        // Simple picture symbol (frame, sun, hills) as a hint where the photo goes
        const s = Math.min(r.w, r.h) * 0.28, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        ctx.strokeStyle = pal.accent; ctx.lineWidth = Math.max(1, u * 0.5); ctx.lineJoin = 'round'; ctx.globalAlpha = 0.6;
        rrect(ctx, cx - s / 2, cy - s * 0.4, s, s * 0.8, s * 0.12); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + s * 0.18, cy - s * 0.15, s * 0.08, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - s / 2, cy + s * 0.25); ctx.lineTo(cx - s * 0.15, cy - s * 0.05); ctx.lineTo(cx + s * 0.2, cy + s * 0.3);
        ctx.moveTo(cx + s * 0.05, cy + s * 0.15); ctx.lineTo(cx + s * 0.22, cy + s * 0.02); ctx.lineTo(cx + s / 2, cy + s * 0.28); ctx.stroke();
      }
    }
    ctx.restore();
    return { x: r.x, y: r.y, w: r.w, h: r.h, round: !!(shape && shape.round) };
  }

  /* ---------- text: wrapping and a vertical stack that shrinks until it fits ---------- */
  const fontStr = (it, size) => `${it.style || 'normal'} ${it.weight || 400} ${Math.max(1, size).toFixed(2)}px ${it.font}`;
  // Width of a text with extra space sp between the letters (drawn letter by letter: works in every browser)
  const spW = (ctx, t, sp) => ctx.measureText(t).width + (sp ? sp * Math.max(0, [...t].length - 1) : 0);
  function fillSpaced(ctx, t, x, y, sp, align) {
    if (!sp) { ctx.textAlign = align; ctx.fillText(t, x, y); return; }
    let cx = align === 'left' ? x : align === 'right' ? x - spW(ctx, t, sp) : x - spW(ctx, t, sp) / 2;
    ctx.textAlign = 'left';
    for (const c of t) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + sp; }
  }
  function wrap(ctx, text, maxW, sp = 0) {
    const out = [];
    for (const para of String(text).split('\n')) {
      const words = para.split(/[ \t]+/).filter(Boolean);   // no break at non-breaking spaces
      if (!words.length) { out.push(''); continue; }
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (!line || spW(ctx, test, sp) <= maxW) { line = test; continue; }
        out.push(line); line = w;
      }
      out.push(line);
    }
    return out;
  }
  // Breaks a word that is wider than the box (a long name) – shrinking handles the rest
  const widest = (ctx, lines, sp = 0) => lines.reduce((m, l) => Math.max(m, spW(ctx, l, sp)), 0);

  function layoutItem(ctx, it, k, w) {
    const size = it.size * k;
    if (it.kind === 'deco') return { it, size, h: size };
    if (it.kind === 'stats') {
      const vs = size, ls = size * 0.5, gap = size * (it.icons ? 1.6 : 1.1), vsp = vs * (it.spacing || 0);
      const val = s => it.upper ? s.value.toUpperCase() : s.value;
      ctx.font = fontStr(it, vs); const vw = it.items.map(s => spW(ctx, val(s), vsp));
      ctx.font = fontStr({ ...it, weight: 600, style: 'normal', font: it.labelFont || it.font }, ls);
      const is = vs * 2.4;   // icon size
      const lw = it.items.map(s => it.icons ? is : ctx.measureText(s.label.toUpperCase()).width + ls * 0.15 * s.label.length);
      const cw = it.items.map((_, i) => Math.max(vw[i], lw[i]));
      // As many columns per row as fit (rows balanced)
      let rows = 1, perRow = it.items.length;
      const maxRows = Math.min(it.items.length, it.maxRows || it.items.length);
      for (; rows <= maxRows; rows++) {
        perRow = Math.ceil(it.items.length / rows);
        let ok = true;
        for (let i = 0; i < it.items.length; i += perRow) {
          const part = cw.slice(i, i + perRow);
          if (part.reduce((a, b) => a + b, 0) + gap * (part.length - 1) > w) ok = false;
        }
        if (ok) break;
      }
      if (rows > maxRows) return null;
      const top = it.icons ? is + vs * 0.5 : ls * 1.5;
      const rowH = vs * 1.15 + top + (rows > 1 ? vs * 0.35 : 0);
      return { it, size, vs, ls, gap, cw, perRow, rows, h: rows * rowH - (it.icons ? vs * 0.1 : ls * 0.3) - (rows > 1 ? vs * 0.35 : 0), rowH, w: Math.max(...cw), is, top, vsp, val };
    }
    ctx.font = fontStr(it, size);
    const text = it.upper ? String(it.text).toUpperCase() : String(it.text), sp = size * (it.spacing || 0);
    const room = it.rule ? w * 0.72 : w;   // lines on both sides need room
    if (it.nowrap) {
      // Headline and name stay on one line: only this item shrinks further
      const lines = text.split('\n'), ww = widest(ctx, lines, sp);
      const f = ww > room ? room / ww * 0.995 : 1, sz = size * f, lh = sz * (it.lh || 1.25);
      return { it, size: sz, sp: sp * f, lines, lh, h: lines.length * lh - (lh - sz) };
    }
    const lines = wrap(ctx, text, room, sp);
    if (widest(ctx, lines, sp) > room + 0.5) return null;
    const lh = size * (it.lh || 1.25);
    return { it, size, sp, lines, lh, h: lines.length * lh - (lh - size) };
  }

  /* Lays out items in box: shrinks every size by the same factor until everything fits; align left/center/right.
     valign 'center' (default) or 'top'. Returns the drawn text items as {it, x0, x1, y0, y1} (for decorations). */
  function stack(ctx, box, items, align = 'center', valign = 'center') {
    items = items.filter(it => it && (it.kind === 'deco' || (it.kind === 'stats' ? it.items.length : String(it.text || '').trim())));
    if (!items.some(it => it.kind !== 'deco')) return [];
    const boxes = [];
    let k = 1, laid;
    for (; k > 0.25; k *= 0.95) {
      laid = items.map(it => layoutItem(ctx, it, k, box.w));
      if (laid.every(Boolean)) {
        const h = laid.reduce((a, l, i) => a + l.h + (i ? (l.it.gap || 0) * k : 0), 0);
        if (h <= box.h) { laid.h = h; break; }
      }
    }
    if (!laid || !laid.every(Boolean)) { laid = items.map(it => layoutItem(ctx, it, k, box.w) || layoutItem(ctx, { ...it, text: '' }, k, box.w)); laid.h = box.h; }
    let y = box.y + (valign === 'top' ? 0 : Math.max(0, (box.h - laid.h) / 2));
    const ax = align === 'left' ? box.x : align === 'right' ? box.x + box.w : box.x + box.w / 2;
    ctx.textBaseline = 'alphabetic';
    laid.forEach((l, i) => {
      if (i) y += (l.it.gap || 0) * k;
      const it = l.it;
      if (it.kind === 'deco') {
        // Thin line with a small diamond in the middle
        const cx = box.x + box.w / 2, cy = y + l.h / 2, half = Math.min(box.w * 0.22, l.size * 6), dm = l.size * 0.28;
        ctx.save(); ctx.strokeStyle = it.color; ctx.fillStyle = it.color; ctx.lineWidth = Math.max(1, l.size * 0.07);
        ctx.beginPath(); ctx.moveTo(cx - half, cy); ctx.lineTo(cx - dm * 2, cy); ctx.moveTo(cx + dm * 2, cy); ctx.lineTo(cx + half, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy - dm); ctx.lineTo(cx + dm, cy); ctx.lineTo(cx, cy + dm); ctx.lineTo(cx - dm, cy); ctx.closePath(); ctx.fill();
        ctx.restore();
        y += l.h;
        return;
      }
      if (it.kind === 'stats') {
        for (let r = 0; r < l.rows; r++) {
          const idx = [...Array(l.perRow).keys()].map(j => r * l.perRow + j).filter(j => j < it.items.length);
          const rw = idx.reduce((a, j) => a + l.cw[j], 0) + l.gap * (idx.length - 1);
          let x = align === 'left' ? box.x : align === 'right' ? box.x + box.w - rw : box.x + (box.w - rw) / 2;
          const ry = y + r * l.rowH;
          idx.forEach((j, n) => {
            const s = it.items[j], cx = align === 'left' ? x : align === 'right' ? x + l.cw[j] : x + l.cw[j] / 2;
            ctx.textAlign = align;
            if (it.icons) {
              const ix = align === 'left' ? x + l.is / 2 : align === 'right' ? x + l.cw[j] - l.is / 2 : cx;
              icon(ctx, s.key, ix, ry + l.is / 2, l.is, it.iconColor || it.color, it.iconAccent);
            } else {
              ctx.font = fontStr({ ...it, weight: 600, style: 'normal', font: it.labelFont || it.font }, l.ls);
              ctx.fillStyle = it.labelColor || it.color;
              fillSpaced(ctx, s.label.toUpperCase(), cx, ry + l.ls, l.ls * 0.15, align);
            }
            ctx.font = fontStr(it, l.vs); ctx.fillStyle = it.color;
            fillSpaced(ctx, l.val(s), cx, ry + l.top + l.vs, l.vsp, align);
            // Thin dividers between the columns of one row
            if (it.divider && n < idx.length - 1) {
              ctx.save(); ctx.strokeStyle = it.divider; ctx.lineWidth = Math.max(1, l.vs * 0.06);
              const dx = x + l.cw[j] + l.gap / 2;
              ctx.beginPath(); ctx.moveTo(dx, ry + l.ls * 0.2); ctx.lineTo(dx, ry + l.top + l.vs * 1.1); ctx.stroke(); ctx.restore();
            }
            x += l.cw[j] + l.gap;
          });
        }
        y += l.h;
        return;
      }
      ctx.save();
      ctx.font = fontStr(it, l.size); ctx.fillStyle = it.color;
      if (it.shadow) { ctx.shadowColor = it.shadow; ctx.shadowBlur = l.size * 0.25; ctx.shadowOffsetY = l.size * 0.04; }
      const lw = widest(ctx, l.lines, l.sp);
      l.lines.forEach((line, n) => fillSpaced(ctx, line, ax, y + l.size * 0.85 + n * l.lh, l.sp, align));
      ctx.restore();
      const x0 = align === 'left' ? box.x : align === 'right' ? box.x + box.w - lw : ax - lw / 2;
      if (it.rule && align === 'center') {
        // Thin lines left and right of a one-line text
        const cy = y + l.size * 0.55, g = l.size * 0.6, len = Math.min(box.w * 0.14, (box.w - lw) / 2 - g);
        ctx.save(); ctx.strokeStyle = it.rule; ctx.lineWidth = Math.max(1, l.size * 0.04);
        ctx.beginPath(); ctx.moveTo(x0 - g - len, cy); ctx.lineTo(x0 - g, cy); ctx.moveTo(x0 + lw + g, cy); ctx.lineTo(x0 + lw + g + len, cy); ctx.stroke(); ctx.restore();
      }
      boxes.push({ it, x0, x1: x0 + lw, y0: y, y1: y + l.h });
      y += l.h;
    });
    return boxes;
  }

  /* The usual text column: headline, name, details, message, signature */
  function items(d, o = {}) {
    const { txt, pal, fonts, u } = d, s = o.scale || 1;
    const head = { kind: 'text', text: txt.headline, size: 11 * u * s, font: fonts.head, weight: fonts.headWeight, style: fonts.headStyle, color: o.headColor || pal.accent, lh: 1.1, nowrap: true };
    const name = { kind: 'text', text: txt.name, size: 8 * u * s, font: fonts.head, weight: fonts.nameWeight, style: fonts.headStyle, color: o.nameColor || pal.text, gap: 1.5 * u * s, lh: 1.1, nowrap: true };
    const det = txt.details.length ? (o.detailLine
      ? { kind: 'text', text: txt.details.map(x => x.value.replace(/ /g, '\u00a0')).join('  ·  '), size: 3.6 * u * s, font: fonts.body, weight: 600, color: o.detailColor || pal.text, gap: 3 * u * s }
      : { kind: 'stats', items: txt.details, size: 4.6 * u * s, font: fonts.body, weight: 600, color: o.detailColor || pal.text, labelColor: o.labelColor || pal.muted, divider: o.divider, gap: 3.2 * u * s }) : null;
    const msg = { kind: 'text', text: txt.message, size: 3.9 * u * s, font: fonts.body, weight: 400, color: o.textColor || pal.text, gap: 3.2 * u * s, lh: 1.35 };
    const sign = { kind: 'text', text: txt.sign, size: 4.2 * u * s, font: fonts.head, weight: fonts.nameWeight, style: 'italic', color: o.signColor || pal.accent, gap: 2.6 * u * s };
    return o.order === 'name-first' ? [name, head, det, msg, sign] : [head, name, det, msg, sign];
  }

  // Test for decorations: is a circle at (x, y) with radius r clear of the text box (with a margin)?
  const textFree = (box, u) => (x, y, r) => x < box.x - r - u * 2 || x > box.x + box.w + r + u * 2 || y < box.y - r - u * 2 || y > box.y + box.h + r + u * 2;
  function fill(ctx, geo, color) { ctx.fillStyle = color; ctx.fillRect(-geo.bleed, -geo.bleed, geo.W + 2 * geo.bleed, geo.H + 2 * geo.bleed); }
  // Deterministic "random" decorations (the same in preview and export)
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  /* ---------- the designs ---------- */
  const T = (text, size, font, color, more = {}) => ({ kind: 'text', text, size, font, color, weight: 400, ...more });
  const icons = (d, size, color, more = {}) => d.txt.details.length
    ? { kind: 'stats', icons: true, maxRows: 2, items: d.txt.details, size, font: d.fonts.body, weight: 600, color, iconColor: color, ...more } : null;
  // Frame line with small chevrons running from every corner along the sides
  function ornamentFrame(ctx, x, y, w, h, s, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, s * 0.12); ctx.lineCap = 'round';
    const n = 4, step = s * 0.9, len = n * step + s;
    const side = (ax, ay, bx, by) => {
      const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, px = -uy, py = ux;
      ctx.beginPath(); ctx.moveTo(ax + ux * len, ay + uy * len); ctx.lineTo(bx - ux * len, by - uy * len); ctx.stroke();
      for (const [ox, oy, dir] of [[ax, ay, 1], [bx, by, -1]]) for (let i = 0; i < n; i++) {
        const cx = ox + ux * dir * (s * 0.6 + i * step), cy = oy + uy * dir * (s * 0.6 + i * step), a = s * 0.45;
        ctx.beginPath(); ctx.moveTo(cx + px * a + ux * dir * a, cy + py * a + uy * dir * a); ctx.lineTo(cx, cy); ctx.lineTo(cx - px * a + ux * dir * a, cy - py * a + uy * dir * a); ctx.stroke();
      }
    };
    side(x, y, x + w, y); side(x + w, y, x + w, y + h); side(x + w, y + h, x, y + h); side(x, y + h, x, y);
    ctx.restore();
  }
  const draw = {
    // Photo over the whole card, light bands top (big spaced headline, name between thin lines) and bottom (symbols)
    band(ctx, d) {
      const { geo, pal, u, txt, fonts } = d, { W, H } = geo, b = geo.bleed, land = W >= H;
      const ph = drawPhoto(ctx, d, { x: 0, y: 0, w: W, h: H });
      const topH = H * (land ? 0.3 : 0.22), botH = H * (land ? 0.3 : 0.22);
      ctx.save(); ctx.globalAlpha = 0.84; ctx.fillStyle = pal.bg;
      ctx.fillRect(-b, -b, W + 2 * b, topH + b); ctx.fillRect(-b, H - botH, W + 2 * b, botH + b); ctx.restore();
      const m = 4 * u;
      stack(ctx, { x: m * 2, y: m * 0.9, w: W - 4 * m, h: topH - m * 1.8 }, [
        T(txt.headline, 10 * u, fonts.serifFixed, pal.text, { upper: true, spacing: 0.22, nowrap: true, lh: 1.05 }),
        T(txt.name, 5.5 * u, fonts.head, pal.accent, { weight: fonts.nameWeight, style: fonts.headStyle, nowrap: true, rule: pal.text, gap: 1.6 * u }),
      ]);
      stack(ctx, { x: m * 2, y: H - botH + m * 0.8, w: W - 4 * m, h: botH - m * 1.6 }, [
        icons(d, 3.2 * u, pal.text, { iconAccent: pal.soft }),
        T(txt.message, 2.9 * u, fonts.body, pal.text, { gap: 1.8 * u, lh: 1.3 }),
        T(txt.sign, 3.2 * u, fonts.head, pal.accent, { style: 'italic', gap: 1.4 * u }),
      ]);
      return ph;
    },
    // White card, photo fading into white, big name with hearts, a row of drawn symbols
    icons(ctx, d) {
      const { geo, pal, u, txt, fonts } = d, { W, H } = geo, b = geo.bleed, land = W >= H;
      fill(ctx, geo, '#ffffff');
      const pH = H * (land ? 0.62 : 0.58), f0 = pH * 0.55;
      const ph = drawPhoto(ctx, d, { x: 0, y: 0, w: W, h: pH });
      const g = ctx.createLinearGradient(0, f0, 0, pH);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g; ctx.fillRect(-b, f0, W + 2 * b, pH - f0 + 1);
      const m = 4 * u;
      const laid = stack(ctx, { x: m * 2, y: pH * (land ? 0.6 : 0.68), w: W - 4 * m, h: H - pH * (land ? 0.6 : 0.68) - m }, [
        T(txt.name, 13 * u, fonts.head, pal.text, { weight: fonts.nameWeight, style: fonts.headStyle, nowrap: true, lh: 1.05 }),
        T(txt.headline, 3.6 * u, fonts.body, pal.muted, { upper: true, spacing: 0.2, nowrap: true, gap: 1 * u }),
        icons(d, 3.4 * u, pal.text, { iconAccent: mix(pal.accent, '#ffffff', 0.45), gap: 3 * u }),
        T(txt.message, 2.9 * u, fonts.body, pal.text, { gap: 2.4 * u, lh: 1.3 }),
        T(txt.sign, 3.2 * u, fonts.head, pal.accent, { style: 'italic', gap: 1.4 * u }),
      ]);
      const nm = laid.find(l => l.it.text === txt.name && txt.name);
      if (nm) {
        // Small hearts left and right of the name
        const hs = (nm.y1 - nm.y0) * 0.32, cy = nm.y0 + (nm.y1 - nm.y0) * 0.35;
        ctx.fillStyle = pal.accent; heart(ctx, nm.x0 - hs * 0.9, cy, hs); ctx.fill();
        ctx.fillStyle = pal.text; heart(ctx, nm.x1 + hs * 0.8, cy - hs * 0.4, hs * 0.6); ctx.fill();
      }
      return ph;
    },
    // Photo on top (portrait) or left (landscape), coloured block with white text; the name overlaps the photo edge
    panel(ctx, d) {
      const { geo, pal, u, txt, fonts } = d, { W, H } = geo, land = W >= H;
      fill(ctx, geo, mix(pal.accent, pal.text, 0.12));
      const pr = land ? { x: 0, y: 0, w: W * 0.55, h: H } : { x: 0, y: 0, w: W, h: H * 0.6 };
      const ph = drawPhoto(ctx, d, pr);
      const m = 5 * u;
      const box = land ? { x: pr.w + m, y: m, w: W - pr.w - 2 * m, h: H - 2 * m } : { x: m, y: pr.h - 9 * u, w: W - 2 * m, h: H - pr.h + 9 * u - m };
      stack(ctx, box, [
        T(txt.name, 12 * u, fonts.head, '#ffffff', { weight: fonts.nameWeight, style: fonts.headStyle, nowrap: true, lh: 1.05, shadow: 'rgba(0,0,0,0.35)' }),
        T(txt.headline, 3.6 * u, fonts.body, '#ffffff', { spacing: 0.1, nowrap: true, gap: 1.2 * u }),
        icons(d, 3.2 * u, '#ffffff', { iconAccent: 'rgba(255,255,255,0.3)', upper: true, spacing: 0.12, font: fonts.sansFixed, gap: 3.4 * u }),
        T(txt.message, 2.9 * u, fonts.body, '#ffffff', { gap: 2.6 * u, lh: 1.3 }),
        T(txt.sign, 3.2 * u, fonts.head, '#ffffff', { style: 'italic', gap: 1.4 * u }),
      ], 'center', land ? 'center' : 'top');
      return ph;
    },
    // Photo over the whole card, light veil at the bottom, fine frame with chevrons, quiet capitals
    elegant(ctx, d) {
      const { geo, pal, u, txt, fonts } = d, { W, H } = geo, b = geo.bleed, land = W >= H;
      const ph = drawPhoto(ctx, d, { x: 0, y: 0, w: W, h: H });
      const v0 = H * (land ? 0.38 : 0.5), v1 = H * (land ? 0.62 : 0.72);
      const g = ctx.createLinearGradient(0, v0, 0, v1);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.86)');
      ctx.fillStyle = g; ctx.fillRect(-b, v0, W + 2 * b, v1 - v0);
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.fillRect(-b, v1 - 0.5, W + 2 * b, H - v1 + b + 0.5);
      const m = 4.5 * u;
      ornamentFrame(ctx, m, m, W - 2 * m, H - 2 * m, 1.8 * u, pal.text);
      stack(ctx, { x: m * 2.4, y: H * (land ? 0.5 : 0.6), w: W - 4.8 * m, h: H * (land ? 0.5 : 0.4) - m * 1.8 }, [
        T(txt.name, 10 * u, fonts.head, pal.text, { weight: fonts.nameWeight, style: fonts.headStyle, nowrap: true, lh: 1.05 }),
        T(txt.headline, 3.4 * u, fonts.body, pal.text, { upper: true, spacing: 0.3, nowrap: true, gap: 0.8 * u }),
        { kind: 'deco', size: 2.4 * u, color: pal.text, gap: 1.6 * u },
        txt.details.length ? T(txt.details.map(x => x.value.replace(/ /g, '\u00a0')).join('  ·  '), 2.8 * u, fonts.body, pal.text, { upper: true, spacing: 0.12, gap: 1.6 * u }) : null,
        T(txt.message, 2.6 * u, fonts.body, pal.text, { upper: true, spacing: 0.12, lh: 1.5, gap: 1.6 * u }),
        T(txt.sign, 3 * u, fonts.head, pal.accent, { style: 'italic', gap: 1.4 * u }),
      ]);
      return ph;
    },
    // Photo on one half (bleeding off the edge), text on a light area
    classic(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H;
      fill(ctx, geo, '#ffffff');
      const pr = land ? { x: 0, y: 0, w: W * 0.54, h: H } : { x: 0, y: 0, w: W, h: H * 0.56 };
      const ph = drawPhoto(ctx, d, pr);
      ctx.fillStyle = pal.bg;
      if (land) ctx.fillRect(pr.w, -geo.bleed, W - pr.w + geo.bleed, H + 2 * geo.bleed); else ctx.fillRect(-geo.bleed, pr.h, W + 2 * geo.bleed, H - pr.h + geo.bleed);
      // Thin accent line along the photo
      ctx.fillStyle = pal.accent;
      if (land) ctx.fillRect(pr.w, -geo.bleed, u * 0.8, H + 2 * geo.bleed); else ctx.fillRect(-geo.bleed, pr.h, W + 2 * geo.bleed, u * 0.8);
      const m = 6 * u;
      const box = land ? { x: pr.w + m, y: m, w: W - pr.w - 2 * m, h: H - 2 * m } : { x: m, y: pr.h + m * 0.8, w: W - 2 * m, h: H - pr.h - m * 1.6 };
      stack(ctx, box, items(d, { divider: pal.soft }));
      return ph;
    },
    // Photo in a white frame, slightly tilted, on a dotted background
    frame(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H;
      fill(ctx, geo, pal.bg);
      ctx.fillStyle = pal.soft;
      const step = 7 * u;
      for (let y = -geo.bleed; y < H + geo.bleed; y += step) for (let x = -geo.bleed + ((Math.round(y / step) % 2) ? step / 2 : 0); x < W + geo.bleed; x += step) {
        ctx.beginPath(); ctx.arc(x, y, u * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      const fw = land ? W * 0.44 : W * 0.72, fh = fw * (land ? 1.12 : 1.0);
      const fx = land ? W * 0.05 : (W - fw) / 2, fy = land ? (H - fh) / 2 : H * 0.05;
      const pad = fw * 0.06, angle = -2.5 * Math.PI / 180;
      ctx.save();
      ctx.translate(fx + fw / 2, fy + fh / 2); ctx.rotate(angle); ctx.translate(-fw / 2, -fh / 2);
      ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = u * 2.2; ctx.shadowOffsetY = u * 0.6;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, fw, fh);
      ctx.shadowColor = 'transparent';
      const inner = { x: pad, y: pad, w: fw - 2 * pad, h: fh - pad - pad * 2.6 };
      drawPhoto(ctx, { ...d, geo: { W: 1e9, H: 1e9, bleed: 0 } }, inner);
      // Small heart on the frame's lower edge
      ctx.fillStyle = pal.accent; heart(ctx, fw / 2, fh - pad * 1.3, pad * 1.1); ctx.fill();
      ctx.restore();
      // Hit area for dragging: the unrotated inner rectangle is close enough
      const ph = { x: fx + pad, y: fy + pad, w: fw - 2 * pad, h: fh - pad * 3.6, round: false };
      const m = 5 * u;
      const box = land ? { x: fx + fw + m * 1.2, y: m, w: W - fx - fw - m * 2.2, h: H - 2 * m } : { x: m, y: fy + fh + m * 0.9, w: W - 2 * m, h: H - fy - fh - m * 1.7 };
      stack(ctx, box, items(d, { divider: pal.soft }));
      return ph;
    },
    // Round photo with a ring, stars and dots around it
    round(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H;
      fill(ctx, geo, pal.bg);
      const D = land ? Math.min(H * 0.78, W * 0.44) : Math.min(W * 0.7, H * 0.46);
      const cx = land ? W * 0.05 + D / 2 + u * 2 : W / 2, cy = land ? H / 2 : H * 0.06 + D / 2 + u * 2;
      const m = 5 * u, left = cx + D / 2 + u * 6;
      const box = land ? { x: left, y: m, w: W - left - m, h: H - 2 * m } : { x: m, y: cy + D / 2 + u * 7, w: W - 2 * m, h: H - cy - D / 2 - u * 7 - m };
      // Stars and dots only where there is neither photo nor text
      const rand = rng(7), free = textFree(box, u);
      for (let i = 0, n = 0; i < 200 && n < 26; i++) {
        const x = rand() * W, y = rand() * H, r = (0.8 + rand() * 1.8) * u, a = 0.55 + rand() * 0.45;
        if (Math.hypot(x - cx, y - cy) < D / 2 + u * 6 || !free(x, y, r * 1.4)) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = n % 3 ? pal.soft : pal.accent;
        if (n % 2) { star(ctx, x, y, r * 1.3); ctx.fill(); } else { ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
        n++;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, D / 2 + u * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = u * 0.6; ctx.beginPath(); ctx.arc(cx, cy, D / 2 + u * 3.6, 0, Math.PI * 2); ctx.stroke();
      const ph = drawPhoto(ctx, d, { x: cx - D / 2, y: cy - D / 2, w: D, h: D }, { round: true });
      stack(ctx, box, items(d, { divider: pal.soft }));
      return ph;
    },
    // Photo over the whole card, text on a light panel
    full(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H;
      const ph = drawPhoto(ctx, d, { x: 0, y: 0, w: W, h: H });
      const m = 4 * u;
      const panel = land ? { x: W * 0.6, y: m, w: W * 0.4 - m, h: H - 2 * m } : { x: m, y: H * 0.64, w: W - 2 * m, h: H * 0.36 - m };
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.15)'; ctx.shadowBlur = u * 2;
      ctx.globalAlpha = 0.9; ctx.fillStyle = pal.bg; rrect(ctx, panel.x, panel.y, panel.w, panel.h, u * 3); ctx.fill();
      ctx.restore();
      const p = 4 * u;
      stack(ctx, { x: panel.x + p, y: panel.y + p, w: panel.w - 2 * p, h: panel.h - 2 * p }, items(d, { scale: land ? 0.9 : 0.85, detailLine: true }));
      return ph;
    },
    // White, thin frame line, small photo, details in one line
    minimal(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H;
      fill(ctx, geo, '#ffffff');
      const m = 4 * u;
      ctx.strokeStyle = pal.accent; ctx.lineWidth = u * 0.35; ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
      const pm = 8 * u;
      const pr = land ? { x: W * 0.5, y: pm, w: W * 0.5 - pm, h: H - 2 * pm } : { x: pm, y: pm, w: W - 2 * pm, h: H * 0.5 };
      const ph = drawPhoto(ctx, { ...d, geo: { ...geo, bleed: 0 } }, pr);
      const box = land ? { x: pm, y: pm, w: W * 0.5 - pm * 2, h: H - 2 * pm } : { x: pm, y: pr.y + pr.h + u * 5, w: W - 2 * pm, h: H - pr.y - pr.h - u * 5 - pm };
      stack(ctx, box, items(d, { detailLine: true, headColor: pal.text, nameColor: pal.accent, order: 'name-first', scale: 0.9 }), land ? 'left' : 'center');
      return ph;
    },
    // Soft sky with clouds and hearts, photo with round corners
    clouds(ctx, d) {
      const { geo, pal, u } = d, { W, H } = geo, land = W >= H, b = geo.bleed;
      const g = ctx.createLinearGradient(0, -b, 0, H + b); g.addColorStop(0, pal.soft); g.addColorStop(1, pal.bg);
      fill(ctx, geo, g);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      cloud(ctx, -W * 0.06, H * 0.78, W * 0.36); ctx.fill();
      cloud(ctx, W * 0.72, -H * 0.04, W * 0.34); ctx.fill();
      cloud(ctx, W * 0.55, H * 0.86, W * 0.28); ctx.fill();
      ctx.globalAlpha = 1;
      const pr = land ? { x: W * 0.06, y: H * 0.1, w: W * 0.44, h: H * 0.8 } : { x: W * 0.1, y: H * 0.06, w: W * 0.8, h: H * 0.5 };
      const m = 5 * u;
      const box = land ? { x: pr.x + pr.w + m * 1.2, y: m, w: W - pr.x - pr.w - m * 2.2, h: H - 2 * m } : { x: m, y: pr.y + pr.h + m, w: W - 2 * m, h: H - pr.y - pr.h - m * 1.8 };
      // Hearts only where there is neither photo nor text
      const rand = rng(3), free = textFree(box, u), inPhoto = (x, y, r) => x > pr.x - r - u * 2 && x < pr.x + pr.w + r + u * 2 && y > pr.y - r - u * 2 && y < pr.y + pr.h + r + u * 2;
      ctx.fillStyle = pal.accent;
      for (let i = 0, n = 0; i < 200 && n < 7; i++) {
        const x = rand() * W, y = rand() * H, r = (1.6 + rand() * 1.6) * u, a = 0.35 + rand() * 0.4;
        if (inPhoto(x, y, r) || !free(x, y, r)) continue;
        ctx.globalAlpha = a; heart(ctx, x, y, r); ctx.fill(); n++;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff'; rrect(ctx, pr.x - u * 1.4, pr.y - u * 1.4, pr.w + u * 2.8, pr.h + u * 2.8, u * 5.4); ctx.fill();
      const ph = drawPhoto(ctx, { ...d, geo: { ...geo, bleed: 0 } }, pr, { radius: u * 4.4 });
      stack(ctx, box, items(d, { divider: '#ffffff' }));
      return ph;
    },
  };

  function render(ctx, geo, card, photo, txt, opts = {}) {
    const pal = PALETTES[card.palette] || PALETTES.rose;
    const headFont = FONTS[card.font] || FONTS.serif;
    const fonts = {
      head: headFont, headWeight: card.font === 'sans' ? 700 : card.font === 'script' ? 400 : 700,
      nameWeight: card.font === 'script' ? 400 : 600, headStyle: card.font === 'serif' ? 'italic' : 'normal',
      body: card.font === 'sans' ? FONTS.sans : FONTS.serif,
      serifFixed: card.font === 'sans' ? FONTS.sans : FONTS.serif, sansFixed: FONTS.sans,
    };
    const u = Math.min(geo.W, geo.H) / 100;
    ctx.save();
    ctx.translate(geo.bleed, geo.bleed);
    const fn = draw[card.design] || draw.classic;
    const res = fn(ctx, { geo, pal, fonts, u, card, photo, txt, placeholder: !!opts.placeholder });
    ctx.restore();
    return { photo: res };
  }

  window.BabyCard = { DESIGNS, PALETTES, FONTS, draw: render, coverRect };
})();
