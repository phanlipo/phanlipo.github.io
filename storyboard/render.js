/* Storyboard – drawing one frame of a slide on a canvas (no other DOM). The same function draws the preview, the
   frames of the video and the pages of the PDF, so all three look alike. window.SBRender.

   SBRender.frame(ctx, { W, H, board, design, images, index, t, dur, prevDur, caption, still })
     W, H      canvas size in pixels (any size: everything is laid out on a grid where the short side is 720 units)
     images    Map data URL → decoded image (HTMLImageElement / ImageBitmap); missing ones are left out
     index     slide; t = seconds since the slide started; dur = its length (spreads the bullets)
     prevDur   length of the slide before (its last state shows under the transition)
     caption   subtitle text at the bottom (video), still = final state without animation (PDF, paused preview)
   SBRender.size(format, short) → { w, h } in pixels for a format ('16:9' …) with the given short side
   SBRender.contrast(hex) → text colour that reads on that background */
'use strict';
window.SBRender = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const appear = (t, at, len = 0.55) => ease((t - at) / len);

  function rgb(hex) {
    const h = String(hex || '#000000').replace('#', '');
    const n = parseInt(h.length === 3 ? [...h].map(c => c + c).join('') : h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(hex) {
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const [r, g, b] = rgb(hex);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  const ratio = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const contrast = bg => (ratio(bg, '#ffffff') >= ratio(bg, '#111827') ? '#ffffff' : '#111827');
  // a colour on a background: itself if it reads well enough, else the plain text colour
  const readable = (c, bg) => (ratio(c, bg) >= 3 ? c : contrast(bg));
  const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

  function size(format, short = 720) {
    const f = window.SB && SB.FORMATS[format] || [1280, 720];
    const k = short / Math.min(f[0], f[1]);
    // even numbers (video encoders)
    return { w: Math.round(f[0] * k / 2) * 2, h: Math.round(f[1] * k / 2) * 2 };
  }

  /* ---------- Text ---------- */
  const fontOf = (d, px, weight = 400, style = '') => `${style ? style + ' ' : ''}${weight} ${px}px ${d.font}`;
  function wrap(ctx, text, maxW) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/).filter(Boolean)) {
        // words longer than a line are cut
        while (ctx.measureText(word).width > maxW && word.length > 1) {
          let k = word.length - 1;
          while (k > 1 && ctx.measureText(word.slice(0, k)).width > maxW) k--;
          if (line) { out.push(line); line = ''; }
          out.push(word.slice(0, k)); word = word.slice(k);
        }
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > maxW) { out.push(line); line = word; } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  // Largest size from max down to min at which the text fits maxW × maxH (lines at size × lh)
  function fit(ctx, d, text, { maxW, maxH, max, min, weight = 400, style = '', lh = 1.25, maxLines = 99 }) {
    let px = max, lines;
    for (; px > min; px -= 2) {
      ctx.font = fontOf(d, px, weight, style);
      lines = wrap(ctx, text, maxW);
      if (lines.length * px * lh <= maxH && lines.length <= maxLines) return { px, lines, h: lines.length * px * lh };
    }
    ctx.font = fontOf(d, min, weight, style);
    lines = wrap(ctx, text, maxW);
    const keep = Math.max(1, Math.min(lines.length, maxLines, Math.floor(maxH / (min * lh))));
    if (keep < lines.length) { lines = lines.slice(0, keep); lines[keep - 1] = lines[keep - 1].replace(/\s*\S*$/, '') + ' …'; }
    return { px: min, lines, h: lines.length * min * lh };
  }
  function lines(ctx, d, f, x, y, { weight = 400, style = '', lh = 1.25, align = 'left', color }) {
    ctx.font = fontOf(d, f.px, weight, style);
    ctx.textAlign = align; ctx.textBaseline = 'top';
    ctx.fillStyle = color;
    f.lines.forEach((l, i) => ctx.fillText(l, x, y + i * f.px * lh + f.px * (lh - 1) / 2));
  }

  /* ---------- Number counting up ("35 %" → 0 % … 35 %) ---------- */
  function countUp(value, p) {
    const m = /^(\D*?)(\d[\d.,\u202f\u00a0 ]*\d|\d)(.*)$/s.exec(value);
    if (!m || p >= 1) return value;
    const raw = m[2];
    const dec = /[.,](\d{1,2})$/.exec(raw);
    const decSep = dec ? raw[raw.length - dec[1].length - 1] : '';
    const intPart = dec ? raw.slice(0, raw.length - dec[1].length - 1) : raw;
    const group = (/[.,\u202f\u00a0 ]/.exec(intPart) || [''])[0];
    const num = parseFloat(intPart.replace(/\D/g, '') + (dec ? '.' + dec[1] : ''));
    const v = num * ease(p);
    const digits = dec ? dec[1].length : 0;
    let [i, f] = v.toFixed(digits).split('.');
    if (group) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, group);
    return m[1] + i + (f ? decSep + f : '') + m[3];
  }

  /* ---------- Pieces ---------- */
  function drawImage(ctx, img, x, y, w, h, { cover = false, zoom = 1, radius = 0 } = {}) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return null;
    const k = (cover ? Math.max : Math.min)(w / iw, h / ih);
    const dw = iw * k, dh = ih * k, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    ctx.save();
    ctx.beginPath();
    const r = Math.min(radius, dw / 2, dh / 2);
    const bx = cover ? x : dx, by = cover ? y : dy, bw = cover ? w : dw, bh = cover ? h : dh;
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, r); else ctx.rect(bx, by, bw, bh);
    ctx.clip();
    const cx = bx + bw / 2, cy = by + bh / 2;
    ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }
  const LOGO = { content: 64, big: 88 };
  // Logo box: the height is fixed, wide logos get up to 2.5 times the height in width
  function logoBox(L, big, img) {
    const s = big ? LOGO.big : LOGO.content, m = L.m * 0.6;
    const ar = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
    const w = s * Math.min(2.5, Math.max(1, ar)), h = s;
    const [v, hz] = L.d.logoPosition.split('-');
    return { x: hz === 'left' ? m : L.Wu - m - w, y: v === 'top' ? m : L.Hu - m - h, w, h, top: v === 'top', left: hz === 'left' };
  }
  function drawLogo(ctx, L, a, big) {
    const img = L.d.logo && L.images.get(L.d.logo);
    if (!img) return null;
    const b = logoBox(L, big, img);
    ctx.globalAlpha = L.A * a;
    if (big) {
      // on the coloured title slides the logo sits on a plate of the background colour (dark logos stay visible)
      const pad = 10;
      ctx.fillStyle = L.d.colors.background;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad, 14); else ctx.rect(b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad);
      ctx.fill();
    }
    drawImage(ctx, img, b.x, b.y, b.w, b.h);
    ctx.globalAlpha = L.A;
    return b;
  }

  /* ---------- One slide in its state at time t ---------- */
  function drawSlide(ctx, L, slide, index, t, dur) {
    const d = L.d, C = d.colors, hero = slide.layout === 'title' || slide.layout === 'end';
    const bg = hero ? C.primary : C.background;
    const fg = hero ? contrast(C.primary) : C.text;
    const head = hero ? fg : readable(C.primary, bg);
    const accent = readable(C.accent, bg), dot = C.secondary;   // dots are decoration, not text
    const { Wu, Hu, m } = L;
    ctx.globalAlpha = L.A;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, Wu, Hu);
    const a = (at, len) => (L.still ? 1 : appear(t, at, len));
    const set = x => { ctx.globalAlpha = L.A * x; };

    if (hero) {
      // big circles of the secondary colour, growing in
      const g = a(0.1, 0.9), r = Math.min(Wu, Hu) * 0.55;
      set(0.9 * g); ctx.fillStyle = C.secondary;
      ctx.beginPath(); ctx.arc(Wu - r * 0.35, Hu + r * 0.2, r * g, 0, Math.PI * 2); ctx.fill();
      set(0.35 * g); ctx.strokeStyle = C.secondary; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(r * 0.15, -r * 0.25, r * 0.75 * g, 0, Math.PI * 2); ctx.stroke();
      set(1);
    }
    const logo = drawLogo(ctx, L, a(0.15), hero);
    const reserve = logo && logo.top ? logo.w + 24 : 0;
    const bottomRow = 40;
    const x0 = m, maxW = Wu - 2 * m;
    let top = m;

    // Heading of content slides: accent bar + title
    function heading() {
      if (!slide.title) return top;
      const f = fit(ctx, d, slide.title, { maxW: maxW - reserve - 22, maxH: Hu * 0.22, max: 54, min: 28, weight: 700, lh: 1.15, maxLines: 3 });
      const p = a(0.2);
      set(p);
      ctx.fillStyle = C.secondary;
      ctx.fillRect(x0, top + 4, 8, Math.max(0, f.h - 8));
      lines(ctx, d, f, x0 + 22 + (1 - p) * -20, top, { weight: 700, lh: 1.15, color: head });
      set(1);
      return top + f.h + 34;
    }
    const contentBottom = Hu - m - (d.footer || L.board.slides.length > 1 ? bottomRow : 0) - (logo && !logo.top ? logo.h - 10 : 0);

    switch (slide.layout) {
      case 'title': case 'end': {
        const big = slide.title || L.board.title;
        const ft = fit(ctx, d, big, { maxW: maxW * 0.86, maxH: Hu * 0.42, max: slide.layout === 'end' ? 96 : 80, min: 34, weight: 800, lh: 1.1, maxLines: 4 });
        const fs = slide.subtitle ? fit(ctx, d, slide.subtitle, { maxW: maxW * 0.8, maxH: Hu * 0.2, max: 38, min: 22, lh: 1.25, maxLines: 3 }) : null;
        const total = ft.h + (fs ? 28 + fs.h : 0);
        const y = (Hu - total) / 2 + (reserve && Hu > Wu ? reserve / 2 : 0);
        let p = a(0.3);
        set(p); lines(ctx, d, ft, x0, y + (1 - p) * 24, { weight: 800, lh: 1.1, color: fg });
        if (fs) {
          p = a(0.75);
          set(p * 0.92); lines(ctx, d, fs, x0, y + ft.h + 28 + (1 - p) * 24, { lh: 1.25, color: fg });
        }
        set(a(0.6)); ctx.fillStyle = C.secondary;
        ctx.fillRect(x0, y - 30, 90 * a(0.6, 0.8), 8);
        set(1);
        break;
      }
      case 'bullets': case 'text': {
        top = heading();
        const h = contentBottom - top;
        if (slide.layout === 'text') {
          const f = fit(ctx, d, slide.text || slide.subtitle, { maxW, maxH: h, max: 38, min: 20, lh: 1.4 });
          const p = a(0.7);
          set(p); lines(ctx, d, f, x0, top + (1 - p) * 16, { lh: 1.4, color: C.text });
          set(1);
          break;
        }
        const items = slide.bullets;
        if (!items.length) break;
        let px = 46, laid;
        for (; px >= 20; px -= 2) {
          ctx.font = fontOf(d, px);
          laid = items.map(b => wrap(ctx, b, maxW - px * 1.4));
          const total = laid.reduce((n, l) => n + l.length * px * 1.3, 0) + (items.length - 1) * px * 0.7;
          if (total <= h) break;
        }
        px = Math.max(20, px);
        let y = top;
        items.forEach((b, i) => {
          const p = a(L.still ? 0 : SB.itemTime(slide, i, dur), 0.5);
          set(p);
          const dx = (1 - p) * 30;
          ctx.fillStyle = dot;
          ctx.beginPath(); ctx.arc(x0 + px * 0.35 + dx, y + px * 0.68, px * 0.2, 0, Math.PI * 2); ctx.fill();
          lines(ctx, d, { px, lines: laid[i] }, x0 + px * 1.1 + dx, y, { lh: 1.3, color: C.text });
          y += laid[i].length * px * 1.3 + px * 0.7;
        });
        set(1);
        break;
      }
      case 'two-columns': {
        top = heading();
        const portrait = Wu < Hu, gap = 48;
        const cw = portrait ? maxW : (maxW - gap) / 2;
        const ch = portrait ? (contentBottom - top - gap) / 2 : contentBottom - top;
        let k = 0;
        [slide.left, slide.right].forEach((col, ci) => {
          const cx = portrait ? x0 : x0 + ci * (cw + gap), cy = portrait ? top + ci * (ch + gap) : top;
          let y = cy;
          const p0 = a(0.5 + ci * 0.3);
          set(p0);
          ctx.fillStyle = rgba(C.primary, 0.08);
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(cx - 18, cy - 18, cw + 36 - (portrait ? 0 : 0), ch + 18, 18); ctx.fill(); }
          if (col.title) {
            const f = fit(ctx, d, col.title, { maxW: cw - 20, maxH: ch * 0.3, max: 36, min: 22, weight: 700, lh: 1.15, maxLines: 2 });
            lines(ctx, d, f, cx, y, { weight: 700, lh: 1.15, color: readable(ci ? C.accent : C.primary, bg) });
            y += f.h + 18;
          }
          let px = 38, laid;
          for (; px >= 18; px -= 2) {
            ctx.font = fontOf(d, px);
            laid = col.bullets.map(b => wrap(ctx, b, cw - px * 1.4));
            if (laid.reduce((n, l) => n + l.length * px * 1.3 + px * 0.6, 0) <= cy + ch - y - 10) break;
          }
          px = Math.max(18, px);
          col.bullets.forEach((b, i) => {
            const p = a(L.still ? 0 : SB.itemTime(slide, k++, dur), 0.5);
            set(p);
            ctx.fillStyle = dot;
            ctx.beginPath(); ctx.arc(cx + px * 0.35, y + px * 0.68, px * 0.2, 0, Math.PI * 2); ctx.fill();
            lines(ctx, d, { px, lines: laid[i] }, cx + px * 1.1, y, { lh: 1.3, color: C.text });
            y += laid[i].length * px * 1.3 + px * 0.6;
          });
        });
        set(1);
        break;
      }
      case 'quote': {
        top = heading();
        const fq = fit(ctx, d, slide.quote || slide.text, { maxW: maxW - 60, maxH: (contentBottom - top) * 0.62, max: 54, min: 24, style: 'italic', weight: 500, lh: 1.3 });
        const fa = slide.author ? fit(ctx, d, '\u2014 ' + slide.author, { maxW: maxW - 60, maxH: 80, max: 32, min: 18, lh: 1.2, maxLines: 2 }) : null;
        const mark = 110, total = mark + fq.h + (fa ? 30 + fa.h : 0);
        const y = top + Math.max(0, (contentBottom - top - total) / 2) + mark;
        // the big quote mark just above the text
        const p = a(0.3);
        set(p * 0.9); ctx.fillStyle = accent;
        ctx.font = fontOf(d, 180, 800, ''); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('\u201C', x0 + 40, y + 44 + (1 - p) * 20);
        const pq = a(0.5);
        set(pq); lines(ctx, d, fq, x0 + 60, y + (1 - pq) * 18, { style: 'italic', weight: 500, lh: 1.3, color: C.text });
        if (fa) { set(a(1.1)); lines(ctx, d, fa, x0 + 60, y + fq.h + 30, { lh: 1.2, color: head }); }
        set(1);
        break;
      }
      case 'image': {
        top = heading();
        const img = slide.image && L.images.get(slide.image);
        const fc = slide.caption ? fit(ctx, d, slide.caption, { maxW, maxH: 70, max: 26, min: 16, style: 'italic', lh: 1.25, maxLines: 2 }) : null;
        const h = contentBottom - top - (fc ? fc.h + 16 : 0);
        const p = a(0.35, 0.8);
        let box = { x: x0, y: top, w: maxW, h };
        if (img) {
          set(p);
          const zoom = L.still ? 1 : 1 + 0.06 * clamp(t / Math.max(1, dur), 0, 1);
          box = drawImage(ctx, img, x0, top, maxW, h, { zoom: zoom * (0.96 + 0.04 * p), radius: 16 }) || box;
        }
        if (fc) { set(a(0.9)); lines(ctx, d, fc, box.x + box.w / 2, box.y + box.h + 16, { style: 'italic', lh: 1.25, align: 'center', color: C.text }); }
        set(1);
        break;
      }
      case 'stat': {
        top = heading();
        const p = L.still ? 1 : clamp((t - 0.4) / 1.4, 0, 1);
        const shown = countUp(slide.value, p);
        const fv = fit(ctx, d, slide.value, { maxW, maxH: (contentBottom - top) * 0.6, max: 190, min: 60, weight: 800, lh: 1, maxLines: 1 });
        const fl = slide.label ? fit(ctx, d, slide.label, { maxW: maxW * 0.9, maxH: (contentBottom - top) * 0.3, max: 40, min: 20, lh: 1.25, maxLines: 3 }) : null;
        const total = fv.h + (fl ? 24 + fl.h : 0);
        const y = top + (contentBottom - top - total) / 2;
        set(a(0.3));
        lines(ctx, d, { px: fv.px, lines: [shown] }, Wu / 2, y, { weight: 800, lh: 1, align: 'center', color: accent });
        if (fl) { const q = a(1.2); set(q); lines(ctx, d, fl, Wu / 2, y + fv.h + 24 + (1 - q) * 16, { lh: 1.25, align: 'center', color: C.text }); }
        set(1);
        break;
      }
    }

    // Bottom row of content slides: footer and slide number (beside a logo at the bottom)
    if (!hero) {
      set(0.7); ctx.fillStyle = C.text; ctx.font = fontOf(d, 18); ctx.textBaseline = 'alphabetic';
      const y = Hu - m * 0.6 - 6;
      const lb = logo && !logo.top && logo.left ? logo.w + 16 : 0, rb = logo && !logo.top && !logo.left ? logo.w + 16 : 0;
      if (d.footer) { ctx.textAlign = 'left'; ctx.fillText(d.footer, m * 0.6 + lb, y, Wu * 0.6); }
      if (L.board.slides.length > 1) { ctx.textAlign = 'right'; ctx.fillText(`${index + 1} / ${L.board.slides.length}`, Wu - m * 0.6 - rb, y); }
      set(1);
    }
  }

  function drawCaption(ctx, L, text) {
    const { Wu, Hu, d } = L;
    const f = fit(ctx, d, text, { maxW: Wu * 0.84, maxH: Hu * 0.2, max: 30, min: 18, weight: 500, lh: 1.3, maxLines: 3 });
    const w = Math.max(...f.lines.map(l => { ctx.font = fontOf(d, f.px, 500); return ctx.measureText(l).width; })) + 40;
    const y = Hu - L.m * 0.6 - f.h - 44;   // above the footer row
    ctx.globalAlpha = L.A;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect((Wu - w) / 2, y - 10, w, f.h + 20, 12); else ctx.rect((Wu - w) / 2, y - 10, w, f.h + 20);
    ctx.fill();
    lines(ctx, d, f, Wu / 2, y, { weight: 500, lh: 1.3, align: 'center', color: '#ffffff' });
  }

  function frame(ctx, o) {
    const { W, H, board } = o;
    const d = o.design || SB.DEFAULT_DESIGN;
    const u = Math.min(W, H) / 720;
    const L = { Wu: W / u, Hu: H / u, m: 64, d, board, images: o.images || new Map(), A: 1, still: !!o.still };
    ctx.save();
    ctx.setTransform(u, 0, 0, u, 0, 0);
    ctx.globalAlpha = 1;
    const slide = board.slides[o.index];
    const tr = slide.transition;
    const p = L.still || o.index === 0 || tr === 'none' ? 1 : ease(o.t / SB.TRANSITION_S);
    if (p < 1) {
      // the slide before in its last state, the new one on top
      L.still = true;
      drawSlide(ctx, L, board.slides[o.index - 1], o.index - 1, o.prevDur || 1, o.prevDur || 1);
      L.still = !!o.still;
      ctx.save();
      if (tr === 'slide') { ctx.translate((1 - p) * L.Wu, 0); }
      else if (tr === 'zoom') { const k = 0.88 + 0.12 * p; ctx.translate(L.Wu / 2, L.Hu / 2); ctx.scale(k, k); ctx.translate(-L.Wu / 2, -L.Hu / 2); L.A = p; }
      else L.A = p;
      drawSlide(ctx, L, slide, o.index, o.t, o.dur);
      ctx.restore();
      L.A = 1;
    } else drawSlide(ctx, L, slide, o.index, L.still ? 1e6 : o.t, o.dur);
    if (o.caption) drawCaption(ctx, L, o.caption);
    ctx.restore();
  }

  return { frame, size, contrast, ratio, countUp, wrap };
})();
