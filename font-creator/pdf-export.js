/* Schrift-Baukasten: a PDF's text set anew in the user's own font – without DOM.

   FontPDF.paragraphs(pages)   pages = [[{ str, x, y, size, w, eol }]] (pdf.js text items, PDF units, y upwards)
                                → [[{ text, size }]] per page: lines joined into paragraphs, hyphenation at line
                                ends removed. Reading order is the order in the file (pdf.js), so columns, tables
                                and text in pictures (scans) are not recognised – see the help.
   FontPDF.scales(pages)       → the same with scale = paragraph size / most common size (headings stay bigger)
   FontPDF.layout(pages, o)    o = { measure(ch) → advance in 1/1000 em, size (pt), width, height, margin (pt),
                                keepPages } → [{ lines: [{ x, y, size, text }] }] in PDF units (y upwards).
                                Breaks lines at spaces (too long words at any character), new page when full;
                                keepPages: each page of the source starts a new page.
   FontPDF.write(PDFLib, o)    o = { ttf (Uint8Array), family, gid (code point → glyph id or undefined), advance(gid),
                                glyphCount, paragraphs (from scales), size, width, height, margin, keepPages, title,
                                lang } → { bytes (Uint8Array, the PDF), pages }. Measures, sets (layout) and writes.
                                The font is embedded whole as a Type 0 / CIDFontType2 font (Identity-H, glyph ids
                                as CIDs) with a ToUnicode map, so the text can still be searched and copied.
                                Characters the font does not have use Helvetica (standard font, WinAnsi);
                                characters Helvetica cannot show either become "?".
   FontPDF.winAnsi(ch)         whether Helvetica (WinAnsiEncoding) has the character – for the list before export */
(function (root) {
  'use strict';

  const clean = s => s.replace(/­/g, '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f﻿​]/g, '').replace(/[\t  -  ]/g, ' ');

  /* ---------- Reading: text items → lines → paragraphs ---------- */
  function linesOf(items) {
    const lines = [];
    let cur = null;
    for (const it of items) {
      const s = clean(it.str || '');
      if (s.trim()) {
        const size = it.size > 0 ? it.size : 10;
        const same = cur && !cur.done && Math.abs(it.y - cur.y) <= 0.5 * Math.max(size, cur.size) && it.x >= cur.right - cur.size;
        if (same) {
          const gap = it.x - cur.right;
          if (gap > 0.15 * Math.max(size, cur.size) && !/\s$/.test(cur.text) && !/^\s/.test(s)) cur.text += ' ';
          cur.text += s;
          cur.right = Math.max(cur.right, it.x + (it.w || 0));
          cur.size = Math.max(cur.size, size);
        } else {
          cur = { text: s, x: it.x, y: it.y, size, right: it.x + (it.w || 0), done: false };
          lines.push(cur);
        }
      }
      if (it.eol && cur) cur.done = true;
    }
    for (const l of lines) l.text = l.text.replace(/\s+/g, ' ').trim();
    return lines.filter(l => l.text);
  }

  function joinLine(a, b) {
    // "Wort-" + "teilung" → "Wortteilung"; "Nord-" + "Süd" keeps the hyphen (capital letter follows)
    if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b)) return a.slice(0, -1) + b;
    return a + ' ' + b;
  }

  function paragraphs(pages) {
    return pages.map(items => {
      const lines = linesOf(items);
      const right = Math.max(0, ...lines.map(l => l.right));
      const out = [];
      let prev = null, para = null;
      for (const l of lines) {
        let brk = !prev;
        if (prev) {
          const gap = prev.y - l.y, size = Math.max(prev.size, l.size);
          if (gap > 1.7 * size || gap < -0.5 * size) brk = true;                       // empty line, or back up (next column / box)
          else if (Math.abs(l.size - prev.size) > 0.15 * size) brk = true;           // heading ↔ body text
          else if (/[.!?:]["“”»«)]?$/.test(prev.text) && prev.right < right - 4 * prev.size) brk = true; // short last line
        }
        if (brk) { para = { text: l.text, sizes: [[l.size, l.text.length]] }; out.push(para); }
        else { para.text = joinLine(para.text, l.text); para.sizes.push([l.size, l.text.length]); }
        prev = l;
      }
      return out.map(p => {
        // size of the paragraph: the one with the most characters
        const by = new Map();
        for (const [s, n] of p.sizes) by.set(Math.round(s * 2) / 2, (by.get(Math.round(s * 2) / 2) || 0) + n);
        return { text: p.text, size: [...by].sort((a, b) => b[1] - a[1])[0][0] };
      });
    });
  }

  // Scale of each paragraph against the body text (the size with the most characters in the document)
  function scales(pages) {
    const by = new Map();
    for (const pg of pages) for (const p of pg) by.set(p.size, (by.get(p.size) || 0) + p.text.length);
    const body = by.size ? [...by].sort((a, b) => b[1] - a[1])[0][0] : 0;
    return pages.map(pg => pg.map(p => {
      let scale = body > 0 ? p.size / body : 1;
      scale = scale < 1.1 && scale > 0.9 ? 1 : Math.min(2, Math.max(0.8, Math.round(scale * 20) / 20));
      return { text: p.text, scale };
    }));
  }

  /* ---------- Setting: greedy line breaking ---------- */
  function layout(pages, o) {
    const out = [];
    const lineH = s => s * 1.3;
    const top = o.height - o.margin, bottom = o.margin, width = o.width - 2 * o.margin;
    let page = null, y = 0;
    const newPage = () => { page = { lines: [] }; out.push(page); y = top; };
    const w = (str, s) => { let n = 0; for (const ch of str) n += o.measure(ch); return n * s / 1000; };
    newPage();
    pages.forEach((paras, pi) => {
      if (o.keepPages && pi > 0 && page.lines.length) newPage();
      for (const p of paras) {
        const s = o.size * (p.scale || 1), lh = lineH(s);
        const words = p.text.split(' ').filter(Boolean);
        const lines = [];
        let line = '';
        for (let word of words) {
          const cand = line ? line + ' ' + word : word;
          if (w(cand, s) <= width) { line = cand; continue; }
          if (line) lines.push(line);
          line = '';
          // a word longer than the line: break it at any character
          while (w(word, s) > width) {
            let cut = '';
            for (const ch of word) { if (cut && w(cut + ch, s) > width) break; cut += ch; }
            lines.push(cut); word = word.slice(cut.length);
          }
          line = word;
        }
        if (line) lines.push(line);
        if (page.lines.length && p.scale > 1) y -= 0.4 * s;               // a bit of room above a heading
        for (const text of lines) {
          if (y - lh < bottom && page.lines.length) newPage();
          // baseline: the font's ascender is 0.8 em, line gap spread above and below
          page.lines.push({ x: o.margin, y: y - (lh - s) / 2 - 0.8 * s, size: s, text });
          y -= lh;
        }
        y -= 0.5 * o.size;                                                   // room between paragraphs
      }
    });
    return out;
  }

  // Characters Helvetica can show (WinAnsiEncoding): Latin-1 and a few more (€, quotes, dashes …)
  const WIN = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ']);
  const winAnsi = ch => { const c = ch.codePointAt(0); return (c >= 32 && c < 127) || (c >= 160 && c <= 255) || WIN.has(ch); };

  /* ---------- Writing the PDF with pdf-lib ---------- */
  const hex4 = n => n.toString(16).padStart(4, '0').toUpperCase();
  const pdfName = s => (s.normalize('NFKD').replace(/[^A-Za-z0-9-]/g, '') || 'Font').slice(0, 40);

  function toUnicode(map) {
    const rows = [...map].sort((a, b) => a[0] - b[0]);
    let body = '';
    for (let i = 0; i < rows.length; i += 100) {
      const part = rows.slice(i, i + 100);
      body += `${part.length} beginbfchar\n` + part.map(([g, c]) => `<${hex4(g)}> <${hex4(c)}>`).join('\n') + '\nendbfchar\n';
    }
    return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n'
      + '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n'
      + '1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n' + body + 'endcmap\nCMapName currentdict /CMapResource defineresource pop\nend\nend\n';
  }

  async function write(L, o) {
    const doc = await L.PDFDocument.create();
    doc.setTitle(o.title || o.family);
    doc.setCreator('phanlipo.github.io – Schrift-Baukasten');
    doc.setProducer('pdf-lib');
    if (o.lang) doc.setLanguage(o.lang);
    const ctx = doc.context;

    // Which font shows a character: the own one, Helvetica, or "?" (own if drawn, else Helvetica)
    let helv = null;
    const glyphOf = ch => o.gid(ch.codePointAt(0));
    const memo = new Map();
    const resolve = ch => {
      if (memo.has(ch)) return memo.get(ch);
      let r = glyphOf(ch) != null ? { f: 'own', g: glyphOf(ch) } : null;
      if (!r && helv) { try { helv.encodeText(ch); r = { f: 'fb', s: ch }; } catch (_) {} }
      if (!r) r = glyphOf('?') != null ? { f: 'own', g: glyphOf('?') } : { f: 'fb', s: '?' };
      memo.set(ch, r);
      return r;
    };
    const chars = new Set();
    for (const pg of o.paragraphs) for (const p of pg) for (const ch of p.text) chars.add(ch);
    if ([...chars].some(ch => glyphOf(ch) == null)) helv = await doc.embedFont(L.StandardFonts.Helvetica);
    const measure = ch => { const r = resolve(ch); return r.f === 'own' ? o.advance(r.g) : helv.widthOfTextAtSize(r.s, 1000); };
    const pages = layout(o.paragraphs, { measure, size: o.size, width: o.width, height: o.height, margin: o.margin, keepPages: o.keepPages });

    // Own font: Type 0 with one CIDFontType2, CID = glyph id
    const base = 'FCFONT+' + pdfName(o.family);
    const fileRef = ctx.register(ctx.flateStream(o.ttf, { Length1: o.ttf.length }));
    const descRef = ctx.register(ctx.obj({
      Type: 'FontDescriptor', FontName: base, Flags: 4, FontBBox: [-200, -300, 1300, 1000], ItalicAngle: 0,
      Ascent: 800, Descent: -200, CapHeight: 700, StemV: 80, FontFile2: fileRef,
    }));
    const widths = [];
    for (let g = 0; g < o.glyphCount; g++) widths.push(Math.round(o.advance(g)));
    const cidRef = ctx.register(ctx.obj({
      Type: 'Font', Subtype: 'CIDFontType2', BaseFont: base,
      CIDSystemInfo: ctx.obj({ Registry: L.PDFString.of('Adobe'), Ordering: L.PDFString.of('Identity'), Supplement: 0 }),
      FontDescriptor: descRef, DW: 1000, W: [0, widths], CIDToGIDMap: 'Identity',
    }));
    const uni = new Map();
    for (const ch of chars) { const g = glyphOf(ch); if (g != null) uni.set(g, ch.codePointAt(0)); }
    const cmapRef = ctx.register(ctx.flateStream(toUnicode(uni)));
    const fontRef = ctx.register(ctx.obj({
      Type: 'Font', Subtype: 'Type0', BaseFont: base, Encoding: 'Identity-H', DescendantFonts: [cidRef], ToUnicode: cmapRef,
    }));

    for (const pg of pages) {
      const page = doc.addPage([o.width, o.height]);
      const own = page.node.newFontDictionary('FC', fontRef);
      const fb = helv ? page.node.newFontDictionary(helv.name, helv.ref) : null;
      const ops = [];
      for (const l of pg.lines) {
        // runs of the same font; the viewer advances by the font widths, which the layout used too
        const runs = [];
        for (const ch of l.text) {
          const r = resolve(ch), piece = r.f === 'own' ? hex4(r.g) : r.s, last = runs[runs.length - 1];
          if (last && last.f === r.f) last.s += piece; else runs.push({ f: r.f, s: piece });
        }
        ops.push(L.beginText(), L.moveText(l.x, l.y));
        for (const r of runs) {
          if (r.f === 'own') ops.push(L.setFontAndSize(own, l.size), L.showText(L.PDFHexString.of(r.s)));
          else ops.push(L.setFontAndSize(fb, l.size), L.showText(helv.encodeText(r.s)));
        }
        ops.push(L.endText());
      }
      page.pushOperators(...ops);
    }
    return { bytes: await doc.save({ useObjectStreams: false }), pages: pages.length };
  }

  root.FontPDF = { paragraphs, scales, layout, write, winAnsi };
})(typeof self !== 'undefined' ? self : this);
