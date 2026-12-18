/* Kamishibai – PDF of a story (window.KamiExport), with pdf-lib.

   KamiExport.pdf({ story, labels: { page }, onProgress(f 0…1), cancelled() }) → File
     Page 1 (A4 portrait): title, credit and the texts of all pages, numbered like the pictures. The font size
     shrinks (13 → 8 pt) until everything fits on this one page; longer stories go on to more pages at 9 pt.
     Then one A4 page per picture – landscape for wide pictures, portrait for tall ones – the picture as large as
     the page allows (12 pt margin, nothing cut off) with its number in a white circle at the bottom right.
     Pictures are drawn on a canvas first (EXIF rotation as shown, transparency on white, at most 3000 px) and
     embedded as JPEG. Text in Helvetica (standard font): characters outside WinAnsi become "?".
   Errors: Error with .code 'cancelled' | 'pdfLib' | 'picture' (.n = number of the page). */
'use strict';
window.KamiExport = (() => {
  const A4 = [595.28, 841.89], MAX_SIDE = 3000;
  const fail = (code, extra) => Object.assign(new Error(code), { code }, extra);
  const stop = c => { if (c && c()) throw fail('cancelled'); };
  const tick = () => new Promise(r => setTimeout(r, 0));

  let libP = null;
  function pdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    return libP || (libP = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '../assets/vendor/pdf-lib/pdf-lib.min.js';
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(fail('pdfLib')));
      s.onerror = () => { libP = null; s.remove(); reject(fail('pdfLib')); };
      document.head.append(s);
    }));
  }

  /** A picture as JPEG bytes plus its size */
  async function jpeg(file) {
    let src;
    try { src = await createImageBitmap(file); }
    catch (_) {
      // older Safari: createImageBitmap does not take every Blob – an <img> does
      const url = URL.createObjectURL(file);
      try {
        src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
      } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
    }
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
    if (!w0 || !h0) throw new Error('empty picture');
    const k = Math.min(1, MAX_SIDE / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    const blob = await Tools.canvasBlob(c, 'image/jpeg', 0.9);
    c.width = 0;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
  }

  function cleanText(font, s) {
    const ok = new Set(font.getCharacterSet());
    return [...String(s).replace(/[\u2028\u2029\t\u00ad]/g, ' ')].map(ch => (ch === '\n' || ok.has(ch.codePointAt(0)) ? ch : '?')).join('');
  }
  function wrap(font, size, text, maxW) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word;
        if (line && font.widthOfTextAtSize(next, size) > maxW) { out.push(line); line = word; } else line = next;
        // a single word wider than the column: cut it
        while (font.widthOfTextAtSize(line, size) > maxW && line.length > 1) {
          let cut = line.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > maxW) cut--;
          out.push(line.slice(0, cut)); line = line.slice(cut);
        }
      }
      out.push(line);
    }
    while (out.length > 1 && !out[out.length - 1]) out.pop();
    return out;
  }

  /* The text page(s): title, credit, then "1  text …" for every page */
  function textPages(doc, lib, fonts, story) {
    const [PW, PH] = A4, M = 50, NUM = 26, ink = lib.rgb(0.1, 0.12, 0.16), grey = lib.rgb(0.38, 0.41, 0.46);
    const title = cleanText(fonts.bold, story.title || ''), credit = cleanText(fonts.regular, story.credit || '');
    const texts = story.pages.map(p => cleanText(fonts.regular, p.text || ''));
    const head = () => {
      const tl = wrap(fonts.bold, 22, title, PW - 2 * M), cl = credit ? wrap(fonts.regular, 9.5, credit, PW - 2 * M) : [];
      return { tl, cl, h: tl.length * 28 + (cl.length ? 6 + cl.length * 13 : 0) + 22 };
    };
    const layout = size => {
      const lh = size * 1.38, gap = size * 0.8;
      const blocks = texts.map(t => wrap(fonts.regular, size, t || '–', PW - 2 * M - NUM));
      const h = blocks.reduce((s, b) => s + b.length * lh + gap, 0);
      return { size, lh, gap, blocks, h };
    };
    const top = head();
    const avail = PH - 2 * M - top.h;
    let L = null;
    for (let size = 13; size >= 8; size -= 0.5) { const l = layout(size); if (l.h <= avail) { L = l; break; } }
    const flow = !L;
    if (!L) L = layout(9);
    let page = doc.addPage(A4), y = PH - M;
    for (const l of top.tl) { y -= 22; page.drawText(l, { x: M, y, size: 22, font: fonts.bold, color: ink }); y -= 6; }
    if (top.cl.length) { y -= 6; for (const l of top.cl) { y -= 10; page.drawText(l, { x: M, y, size: 9.5, font: fonts.regular, color: grey }); y -= 3; } }
    y -= 22;
    L.blocks.forEach((lines, i) => {
      // keep a block together if it fits on a page at all
      if (flow && y - lines.length * L.lh < M && lines.length * L.lh < PH - 2 * M) { page = doc.addPage(A4); y = PH - M; }
      const num = String(i + 1);
      page.drawText(num, { x: M, y: y - L.size, size: L.size, font: fonts.bold, color: ink });
      lines.forEach((l, k) => {
        if (y - L.size < M - 1) { page = doc.addPage(A4); y = PH - M; }
        y -= L.size;
        if (l) page.drawText(l, { x: M + NUM, y, size: L.size, font: fonts.regular, color: texts[i] ? ink : grey });
        y -= L.lh - L.size;
        if (k === lines.length - 1) y -= L.gap;
      });
    });
  }

  function picturePage(doc, lib, fonts, img, w, h, n) {
    const [S, L] = A4, wide = w >= h, PW = wide ? L : S, PH = wide ? S : L, M = 12;
    const k = Math.min((PW - 2 * M) / w, (PH - 2 * M) / h), iw = w * k, ih = h * k, x = (PW - iw) / 2, y = (PH - ih) / 2;
    const page = doc.addPage([PW, PH]);
    page.drawImage(img, { x, y, width: iw, height: ih });
    const label = String(n), size = 15, r = Math.max(15, fonts.bold.widthOfTextAtSize(label, size) / 2 + 8);
    const cx = x + iw - r - 10, cy = y + r + 10;
    page.drawEllipse({ x: cx, y: cy, xScale: r, yScale: r, color: lib.rgb(1, 1, 1), borderColor: lib.rgb(0.1, 0.12, 0.16), borderWidth: 1.2 });
    page.drawText(label, { x: cx - fonts.bold.widthOfTextAtSize(label, size) / 2, y: cy - size * 0.36, size, font: fonts.bold, color: lib.rgb(0.1, 0.12, 0.16) });
  }

  async function pdf(o) {
    const lib = await pdfLib();
    const story = o.story, n = story.pages.length;
    const doc = await lib.PDFDocument.create();
    doc.setTitle(story.title || 'Kamishibai'); doc.setCreator('phanlipo.github.io'); doc.setProducer('pdf-lib');
    if (story.credit) doc.setSubject(story.credit.slice(0, 300));
    doc.setLanguage(story.lang === 'en' ? 'en' : 'de');
    const fonts = { regular: await doc.embedFont(lib.StandardFonts.Helvetica), bold: await doc.embedFont(lib.StandardFonts.HelveticaBold) };
    textPages(doc, lib, fonts, story);
    for (let i = 0; i < n; i++) {
      stop(o.cancelled);
      let j;
      try { j = await jpeg(story.pages[i].file); } catch (_) { throw fail('picture', { n: i + 1 }); }
      picturePage(doc, lib, fonts, await doc.embedJpg(j.bytes), j.w, j.h, i + 1);
      o.onProgress && o.onProgress((i + 1) / n);
      await tick();
    }
    stop(o.cancelled);
    const bytes = await doc.save({ useObjectStreams: false });
    return new File([bytes], (o.name || 'kamishibai') + '.pdf', { type: 'application/pdf' });
  }
  return { pdf };
})();
