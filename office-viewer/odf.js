/* Office viewer – OpenDocument: Text (.odt), Spreadsheet (.ods), Presentation (.odp) → models (see core.js).
   Also flat XML (.fodt/.fods/.fodp: the same document in one XML file). Styles are resolved through
   style:parent-style-name; spreadsheet cells keep the display text LibreOffice stored in text:p. */
(function(){
'use strict';
const O = window.Office;
const { kid, kids, all, first, attr, num } = O;

O.odfType = function (mime) {
  if (/opendocument\.(text|text-template|text-master)/.test(mime)) return 'doc';
  if (/opendocument\.spreadsheet/.test(mime)) return 'sheet';
  if (/opendocument\.(presentation|graphics)/.test(mime)) return 'slides';
  return null;
};

// Styles from styles.xml and content.xml (automatic styles win inside their file)
function styleTable(docs) {
  const map = new Map(), lists = new Map(), defaults = {}, pageLayouts = new Map(), masters = new Map();
  for (const d of docs) {
    if (!d) continue;
    for (const s of all(d, 'default-style')) defaults[attr(s, 'family')] = s;
    for (const s of all(d, 'style')) if (s.namespaceURI && /style/.test(s.namespaceURI) && attr(s, 'name')) map.set(attr(s, 'family') + ':' + attr(s, 'name'), s);
    for (const s of all(d, 'list-style')) lists.set(attr(s, 'name'), s);
    for (const s of all(d, 'page-layout')) pageLayouts.set(attr(s, 'name'), s);
    for (const s of all(d, 'master-page')) masters.set(attr(s, 'name'), s);
  }
  const cache = new Map();
  // Merged properties of a style: {text:{…}, par:{…}, cell:{…}, graphic:{…}, page:{…}, list}
  function props(family, name) {
    const key = family + ':' + name;
    if (cache.has(key)) return cache.get(key);
    cache.set(key, {});
    const s = map.get(key);
    const base = s && attr(s, 'parent-style-name') ? props(family, attr(s, 'parent-style-name')) : defProps(family);
    const res = mergeProps(base, s ? readProps(s) : {});
    if (s && attr(s, 'list-style-name')) res.list = attr(s, 'list-style-name');
    else if (base.list) res.list = base.list;
    if (s && attr(s, 'master-page-name')) res.master = attr(s, 'master-page-name');
    cache.set(key, res);
    return res;
  }
  const defCache = {};
  function defProps(family) { return defCache[family] ||= (defaults[family] ? readProps(defaults[family]) : {}); }
  return { props, lists, pageLayouts, masters, defProps };
}
function mergeProps(a, b) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = (a[k] && typeof a[k] === 'object' && b[k] && typeof b[k] === 'object') ? Object.assign({}, a[k], b[k]) : (b[k] ?? a[k]);
  return o;
}
function readProps(s) {
  const o = {};
  const tp = kid(s, 'text-properties');
  if (tp) {
    const t = {};
    const fw = attr(tp, 'font-weight'); if (fw) t.b = fw === 'bold' || Number(fw) >= 600;
    const fs = attr(tp, 'font-style'); if (fs) t.i = fs === 'italic' || fs === 'oblique';
    const us = attr(tp, 'text-underline-style'); if (us) t.u = us !== 'none';
    const ls = attr(tp, 'text-line-through-style'); if (ls) t.s = ls !== 'none';
    const c = attr(tp, 'color'); if (c) t.color = O.hex(c);
    if (attr(tp, 'use-window-font-color') === 'true') t.color = null;
    const bg = attr(tp, 'background-color'); if (bg) t.bg = bg === 'transparent' ? null : O.hex(bg);
    const sz = attr(tp, 'font-size');
    if (sz) { if (/%$/.test(sz)) t.sizePct = parseFloat(sz) / 100; else { const px = O.len(sz); if (px) t.size = px * 3 / 4; } }
    const fn = attr(tp, 'font-name') || attr(tp, 'font-family'); if (fn) t.font = fn.replace(/^'|'$/g, '');
    const pos = attr(tp, 'text-position'); if (pos) { t.sup = /^super|^\d/.test(pos) && !/^-/.test(pos) && !/^0/.test(pos); t.sub = /^sub|^-/.test(pos); }
    const tr = attr(tp, 'text-transform'); if (tr === 'uppercase') t.caps = true;
    if (attr(tp, 'display') === 'none') t.hidden = true;
    o.text = t;
  }
  const pp = kid(s, 'paragraph-properties');
  if (pp) {
    const p = {};
    const al = attr(pp, 'text-align'); if (al) p.align = { start: 'left', left: 'left', end: 'right', right: 'right', center: 'center', justify: 'justify' }[al] || null;
    const ml = O.len(attr(pp, 'margin-left')); if (ml != null) p.indent = ml;
    const ti = O.len(attr(pp, 'text-indent')); if (ti != null) p.first = ti;
    const mt = O.len(attr(pp, 'margin-top')); if (mt != null) p.spaceBefore = mt;
    const mb = O.len(attr(pp, 'margin-bottom')); if (mb != null) p.spaceAfter = mb;
    const lh = attr(pp, 'line-height'); if (lh && /%$/.test(lh)) p.lineHeight = parseFloat(lh) / 100;
    if (attr(pp, 'break-before') === 'page') p.pageBreakBefore = true;
    if (attr(pp, 'contextual-spacing') === 'true') p.contextual = true;
    const bg = attr(pp, 'background-color'); if (bg && bg !== 'transparent') p.bg = O.hex(bg);
    o.par = p;
  }
  const cp = kid(s, 'table-cell-properties');
  if (cp) { const bg = attr(cp, 'background-color'); o.cell = { bg: bg && bg !== 'transparent' ? O.hex(bg) : null, wrap: attr(cp, 'wrap-option') === 'wrap' }; }
  const col = kid(s, 'table-column-properties'); if (col) o.col = { w: O.len(attr(col, 'column-width')) };
  const row = kid(s, 'table-row-properties'); if (row) o.row = { h: O.len(attr(row, 'row-height')) };
  const gp = kid(s, 'graphic-properties') || kid(s, 'drawing-page-properties');
  if (gp) {
    const g = {};
    const fill = attr(gp, 'fill'); if (fill) g.fill = fill;
    const fc = attr(gp, 'fill-color'); if (fc) g.fillColor = O.hex(fc);
    const st = attr(gp, 'stroke'); if (st) g.stroke = st;
    const sc = attr(gp, 'stroke-color'); if (sc) g.strokeColor = O.hex(sc);
    const sw = O.len(attr(gp, 'stroke-width')); if (sw != null) g.strokeWidth = sw;
    const va = attr(gp, 'textarea-vertical-align'); if (va) g.anchor = va === 'middle' ? 'center' : va === 'bottom' ? 'bottom' : 'top';
    const pad = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'].map(k => O.len(attr(gp, k)));
    if (pad.some(x => x != null)) g.pad = pad;
    if (attr(gp, 'fill-image-name')) g.fillImage = attr(gp, 'fill-image-name');
    o.graphic = g;
  }
  const pl = kid(s, 'page-layout-properties');
  if (pl) o.page = { w: O.len(attr(pl, 'page-width')), h: O.len(attr(pl, 'page-height')), mt: O.len(attr(pl, 'margin-top')), mr: O.len(attr(pl, 'margin-right')), mb: O.len(attr(pl, 'margin-bottom')), ml: O.len(attr(pl, 'margin-left')) };
  return o;
}

async function load(zip) {
  if (zip.flat) return { content: zip.flat, styles: zip.flat };
  return { content: await zip.xml('content.xml'), styles: await zip.xml('styles.xml') };
}

/* ---------- Text runs and paragraphs (shared by text documents and presentations) ---------- */
function makeText(ST, zip, media, opts) {
  const imgCache = new Map();
  const counters = new Map();
  const notes = [];
  async function image(href, w, h) {
    if (!href || /^[a-z]+:/i.test(href)) return null;
    const p = href.replace(/^\.\//, '');
    if (!imgCache.has(p)) { const b = zip.bytes ? await zip.bytes(p) : null; imgCache.set(p, b ? media.url(b, p) : null); }
    return { src: imgCache.get(p), w, h };
  }
  function textFmt(styleName, base) {
    const p = styleName ? ST.props('text', styleName).text || {} : {};
    const f = Object.assign({}, base, p);
    if (p.sizePct && base.size) f.size = base.size * p.sizePct;
    delete f.sizePct;
    return f;
  }
  const clean = f => { const o = {}; for (const k of ['b', 'i', 'u', 's', 'color', 'bg', 'size', 'font', 'sup', 'sub', 'href']) if (f[k]) o[k] = f[k]; return o; };
  const inline = (el, fmt, out) => inlineNodes([...el.childNodes], fmt, out);
  async function inlineNodes(nodes, fmt, out) {
    for (const n of nodes) {
      if (n.nodeType === 3) { let t = n.nodeValue.replace(/[\n\r\t]+/g, ' '); if (fmt.caps) t = t.toUpperCase(); if (t && !fmt.hidden) out.push(Object.assign({ text: t }, clean(fmt))); continue; }
      if (n.nodeType !== 1) continue;
      const ln = n.localName;
      if (ln === 'span') await inline(n, textFmt(attr(n, 'style-name'), fmt), out);
      else if (ln === 'a') { const h = O.safeHref(attr(n, 'href')); await inline(n, Object.assign({}, textFmt(attr(n, 'style-name'), fmt), h ? { href: h } : {}), out); }
      else if (ln === 's') out.push(Object.assign({ text: ' '.repeat(Math.min(200, num(attr(n, 'c'), 1))) }, clean(fmt)));
      else if (ln === 'tab') out.push({ tab: true });
      else if (ln === 'line-break') out.push({ br: true });
      else if (ln === 'note') {
        const cit = first(n, 'note-citation'); const body = first(n, 'note-body');
        notes.push(body);
        out.push({ text: cit ? cit.textContent : String(notes.length), sup: true });
      }
      else if (ln === 'frame') {
        const w = O.len(attr(n, 'width')), h = O.len(attr(n, 'height'));
        const im = kid(n, 'image');
        if (im) { const img = await image(attr(im, 'href'), w, h); if (img) out.push({ img }); }
        const tb = kid(n, 'text-box'); if (tb) out.push({ blocks: await blocks(tb, fmt) });
        if (!im && !tb && kid(n, 'object')) out.push({ img: { src: null, w, h, kind: 'object' } });
      }
      else if (['annotation', 'annotation-end', 'bookmark', 'bookmark-start', 'bookmark-end', 'reference-mark', 'soft-page-break', 'tracked-changes', 'change', 'change-start', 'change-end', 'note-citation', 'sequence-decls', 'variable-decls', 'user-field-decls'].includes(ln)) continue;
      else await inline(n, fmt, out); // fields (date, page-number …), ruby, meta: their text
    }
  }
  async function paragraph(el, base, list) {
    const sn = attr(el, 'style-name');
    const pr = sn ? ST.props('paragraph', sn) : ST.defProps('paragraph');
    const par = pr.par || {};
    const fmt0 = Object.assign({}, base, pr.text || {});
    if (pr.text && pr.text.sizePct && base.size) fmt0.size = base.size * pr.text.sizePct;
    delete fmt0.sizePct;
    const runs = [];
    await inline(el, fmt0, runs);
    const bl = { t: 'p', runs: [], align: par.align, indent: par.indent, first: par.first, spaceBefore: par.spaceBefore, spaceAfter: par.spaceAfter, lineHeight: par.lineHeight, bg: par.bg, size: fmt0.size,
      style: par.contextual ? sn || '' : null };
    if (el.localName === 'h') bl.level = Math.min(6, num(attr(el, 'outline-level'), 1));
    if (list) Object.assign(bl, list);
    const out = [];
    if (par.pageBreakBefore) out.push({ t: 'pagebreak' });
    let cur = bl;
    for (const r of runs) {
      if (r.blocks) { out.push(cur); out.push(...r.blocks); cur = Object.assign({}, bl, { runs: [], label: null }); continue; }
      cur.runs.push(r);
    }
    out.push(cur);
    return out.filter(b => b.t !== 'p' || b === bl || b.runs.length);
  }
  async function listItems(el, base, depth, styleName, out) {
    const ls = ST.lists.get(attr(el, 'style-name') || styleName);
    const key = attr(el, 'style-name') || styleName || '';
    for (const it of kids(el)) {
      if (it.localName !== 'list-item' && it.localName !== 'list-header') continue;
      let label = null;
      const lvl = ls && kids(ls).find(l => num(attr(l, 'level'), 1) === depth + 1);
      if (it.localName === 'list-item' && lvl) {
        if (lvl.localName === 'list-level-style-bullet') label = O.bulletChar(attr(lvl, 'bullet-char'));
        else if (lvl.localName === 'list-level-style-number') {
          const c = counters.get(key) || []; counters.set(key, c);
          const start = num(attr(lvl, 'start-value'), 1);
          const sv = attr(it, 'start-value');
          c[depth] = sv != null ? num(sv, 1) : (c[depth] != null ? c[depth] + 1 : start);
          c.length = depth + 1;
          const fmt = attr(lvl, 'num-format');
          const shown = Math.min(num(attr(lvl, 'display-levels'), 1), depth + 1);
          const parts = []; for (let i = depth + 1 - shown; i <= depth; i++) parts.push(O.listNumber(c[i] ?? 1, fmt || '1'));
          label = fmt === '' ? '' : (attr(lvl, 'num-prefix') || '') + parts.join('.') + (attr(lvl, 'num-suffix') || '');
        }
      }
      const indent = (depth + 1) * 24;
      let firstPara = true;
      for (const c of kids(it)) {
        if (c.localName === 'list') { await listItems(c, base, depth + 1, key, out); continue; }
        if (c.localName === 'p' || c.localName === 'h') {
          const b = await paragraph(c, base, { label: firstPara ? label : null, list: depth });
          for (const x of b) if (x.t === 'p' && x.indent == null) x.indent = indent;
          out.push(...b); firstPara = false;
        } else out.push(...await blocksList([c], base));
      }
    }
  }
  async function table(el, base) {
    const rows = [], widths = [];
    for (const c of all(el, 'table-column')) {
      if (c.parentNode !== el && c.parentNode.parentNode !== el) continue;
      const w = (ST.props('table-column', attr(c, 'style-name')).col || {}).w;
      for (let i = 0; i < Math.min(num(attr(c, 'number-columns-repeated'), 1), 100); i++) widths.push(w || null);
    }
    const rowEls = [];
    const collect = p => { for (const c of kids(p)) { if (c.localName === 'table-row') rowEls.push(c); else if (/^table-(header-)?rows$|^table-row-group$/.test(c.localName)) collect(c); } };
    collect(el);
    for (const tr of rowEls) {
      const row = { cells: [] };
      for (const tc of kids(tr)) {
        if (tc.localName !== 'table-cell') continue;
        const cprops = ST.props('table-cell', attr(tc, 'style-name') || attr(tr, 'default-cell-style-name'));
        // Impress tables keep the cell color as graphic fill
        const cp = Object.assign({}, cprops.cell, !(cprops.cell && cprops.cell.bg) && cprops.graphic && cprops.graphic.fill === 'solid' ? { bg: cprops.graphic.fillColor } : {});
        row.cells.push({ blocks: await blocks(tc, base), colspan: num(attr(tc, 'number-columns-spanned'), 1), rowspan: num(attr(tc, 'number-rows-spanned'), 1), bg: cp.bg });
      }
      rows.push(row);
    }
    return { t: 'table', rows, widths, borders: true };
  }
  const blocks = (el, base) => blocksList(kids(el), base);
  async function blocksList(els, base) {
    const out = [];
    for (const c of els) {
      const n = c.localName;
      if (n === 'p' || n === 'h') out.push(...await paragraph(c, base));
      else if (n === 'list') await listItems(c, base, 0, null, out);
      else if (n === 'table') out.push(await table(c, base));
      else if (['section', 'index-body', 'table-of-content', 'alphabetical-index', 'illustration-index', 'bibliography', 'user-index', 'object-index', 'table-index', 'deletion'].includes(n)) { if (n !== 'deletion') out.push(...await blocks(c, base)); }
      else if (n === 'frame') { const runs = []; await inlineNodes([c], base, runs); for (const r of runs) { if (r.blocks) out.push(...r.blocks); else out.push({ t: 'p', runs: [r] }); } }
    }
    // contextual spacing: no space between paragraphs of the same style (lists)
    for (let i = 0; i + 1 < out.length; i++) { const b = out[i], n = out[i + 1]; if (b.t === 'p' && b.style != null && n.t === 'p' && n.style === b.style) { b.spaceAfter = 0; n.spaceBefore = 0; } }
    return out;
  }
  return { blocks, blocksList, paragraph, notes, image, clean };
}

O.readOdt = async function (zip, media, opts) {
  const { content, styles } = await load(zip);
  if (!content) throw O.err('corrupt', 'no content.xml');
  const ST = styleTable([styles, content]);
  const base = Object.assign({ size: 12 }, (ST.defProps('paragraph').text) || {});
  delete base.sizePct;
  const T = makeText(ST, zip, media, opts);
  const body = first(content, 'text');
  const blocks = body ? await T.blocks(body, base) : [];
  if (T.notes.length) {
    blocks.push({ t: 'hr' });
    for (let i = 0; i < T.notes.length; i++) {
      const nb = await T.blocks(T.notes[i], Object.assign({}, base, { size: 10 }));
      const p = nb.find(b => b.t === 'p'); if (p) p.runs.unshift({ text: (i + 1) + ' ', sup: true });
      blocks.push(...nb);
    }
  }
  // Page size: master page "Standard" (or the first) → page layout
  let page = null;
  const master = ST.masters.get('Standard') || ST.masters.values().next().value;
  const pl = master && ST.pageLayouts.get(attr(master, 'page-layout-name'));
  if (pl) { const p = readProps(pl).page; if (p && p.w) page = p; }
  return { kind: 'doc', page, blocks, font: base.font || null, size: base.size };
};

O.readOds = async function (zip, opts) {
  const { content, styles } = await load(zip);
  if (!content) throw O.err('corrupt', 'no content.xml');
  const ST = styleTable([styles, content]);
  const { rows: maxR, cols: maxC } = O.LIMITS;
  const sheets = [];
  const ss = first(content, 'spreadsheet');
  for (const tbl of kids(ss, 'table')) {
    const sheet = { name: attr(tbl, 'name') || '', rows: [], cols: [], merges: [] };
    const ts = attr(tbl, 'style-name');
    if (ts) { const tsEl = ST.props('table', ts); void tsEl; }
    sheets.push(sheet);
    // Columns
    let ci = 0;
    const colEls = [];
    const collectCols = p => { for (const c of kids(p)) { if (c.localName === 'table-column') colEls.push(c); else if (/^table-(header-)?columns$|^table-column-group$/.test(c.localName)) collectCols(c); } };
    collectCols(tbl);
    for (const c of colEls) {
      const rep = Math.min(num(attr(c, 'number-columns-repeated'), 1), maxC - ci);
      const w = (ST.props('table-column', attr(c, 'style-name')).col || {}).w;
      const hidden = attr(c, 'visibility') === 'collapse';
      for (let i = 0; i < rep; i++) sheet.cols[ci++] = hidden ? 0 : w ? Math.round(w) : null;
      if (ci >= maxC) break;
    }
    // Rows
    const rowEls = [];
    const collect = p => { for (const c of kids(p)) { if (c.localName === 'table-row') rowEls.push(c); else if (/^table-(header-)?rows$|^table-row-group$/.test(c.localName)) collect(c); } };
    collect(tbl);
    let r = 0;
    for (const tr of rowEls) {
      if (r >= maxR) { if (tr.textContent.trim()) sheet.truncated = true; if (sheet.truncated) break; continue; }
      const rep = num(attr(tr, 'number-rows-repeated'), 1);
      const cells = [];
      let c = 0;
      for (const tc of kids(tr)) {
        if (c >= maxC) { if (tc.textContent.trim()) sheet.truncated = true; break; }
        const crep = num(attr(tc, 'number-columns-repeated'), 1);
        if (tc.localName === 'covered-table-cell') { c += crep; continue; }
        if (tc.localName !== 'table-cell') continue;
        const cell = readCell(tc);
        if (cell) for (let i = 0; i < Math.min(crep, maxC - c); i++) cells[c + i] = Object.assign({}, cell);
        const cs = num(attr(tc, 'number-columns-spanned'), 1), rs = num(attr(tc, 'number-rows-spanned'), 1);
        if (cs > 1 || rs > 1) sheet.merges.push({ r, c, rs, cs });
        c += crep;
      }
      if (attr(tr, 'visibility') === 'collapse') { r += rep; continue; }
      if (cells.length) for (let i = 0; i < Math.min(rep, maxR - r, 1000); i++) sheet.rows[r + i] = cells.map(x => x && Object.assign({}, x));
      r += rep;
    }
    // Repeated empty rows/columns at the end only inflate the sheet
    sheet.cols.length = Math.min(sheet.cols.length, Math.max(0, ...sheet.rows.filter(Boolean).map(x => x.length)));
  }
  function readCell(tc) {
    const type = attr(tc, 'value-type');
    const sn = attr(tc, 'style-name') || attr(tc.parentNode, 'default-cell-style-name');
    const pr = sn ? ST.props('table-cell', sn) : ST.defProps('table-cell');
    const ps = kids(tc, 'p');
    let text = ps.map(p => textOf(p)).join('\n');
    if (!text && type) {
      const v = attr(tc, 'value') ?? attr(tc, 'date-value') ?? attr(tc, 'time-value') ?? attr(tc, 'boolean-value') ?? attr(tc, 'string-value');
      if (v != null) text = v;
    }
    const bg = pr.cell && pr.cell.bg;
    if (!text && !bg) return null;
    const cell = { v: text };
    if (['float', 'percentage', 'currency', 'date', 'time'].includes(type)) cell.n = true;
    const t = pr.text || {};
    if (t.b) cell.b = true; if (t.i) cell.i = true; if (t.u) cell.u = true; if (t.s) cell.s = true;
    if (t.color && t.color !== '#000000') cell.color = t.color;
    if (t.size && Math.abs(t.size - 10) > 0.1) cell.size = t.size;
    if (bg) cell.bg = bg;
    const al = pr.par && pr.par.align; if (al) cell.align = al;
    if (pr.cell && pr.cell.wrap) cell.wrap = true;
    return cell;
  }
  function textOf(el) {
    let s = '';
    for (let n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        if (n.localName === 's') s += ' '.repeat(Math.min(200, num(attr(n, 'c'), 1)));
        else if (n.localName === 'tab') s += '\t';
        else if (n.localName === 'line-break') s += '\n';
        else if (n.localName !== 'annotation') s += textOf(n);
      }
    }
    return s;
  }
  return { kind: 'sheet', sheets, size: 10 };
};

O.readOdp = async function (zip, media, opts) {
  const { content, styles } = await load(zip);
  if (!content) throw O.err('corrupt', 'no content.xml');
  const ST = styleTable([styles, content]);
  const T = makeText(ST, zip, media, opts);
  const pres = first(content, 'presentation') || first(content, 'drawing');
  const pages = kids(pres, 'page');
  let W = 1024, H = 768;
  const pageSize = masterName => {
    const m = ST.masters.get(masterName) || ST.masters.values().next().value;
    const pl = m && ST.pageLayouts.get(attr(m, 'page-layout-name'));
    const p = pl && readProps(pl).page;
    return p && p.w && p.h ? p : null;
  };
  const p0 = pages[0] && pageSize(attr(pages[0], 'master-page-name'));
  if (p0) { W = p0.w; H = p0.h; }
  const baseText = Object.assign({ size: 18, color: '#000000' }, ST.defProps('graphic').text || {});
  delete baseText.sizePct;

  function gprops(el) {
    const name = attr(el, 'style-name');
    const pname = attr(el, 'class') && attr(el, 'style-name');
    const g = name ? (ST.props('graphic', name).graphic ? ST.props('graphic', name) : ST.props('presentation', pname || name)) : {};
    return g;
  }
  async function shapes(parent, out, isMaster) {
    for (const el of kids(parent)) {
      const n = el.localName;
      if (n === 'g') { await shapes(el, out, isMaster); continue; }
      if (isMaster && (attr(el, 'placeholder') === 'true' || attr(el, 'class'))) continue;
      if (!['frame', 'rect', 'ellipse', 'custom-shape', 'line', 'connector', 'polygon', 'path', 'circle'].includes(n)) continue;
      const item = { x: O.len(attr(el, 'x')) || 0, y: O.len(attr(el, 'y')) || 0, w: O.len(attr(el, 'width')) || 0, h: O.len(attr(el, 'height')) || 0 };
      if (n === 'line' || n === 'connector') {
        const x1 = O.len(attr(el, 'x1')) || 0, y1 = O.len(attr(el, 'y1')) || 0, x2 = O.len(attr(el, 'x2')) || 0, y2 = O.len(attr(el, 'y2')) || 0;
        Object.assign(item, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), geom: 'line', flipH: x2 < x1, flipV: y2 < y1 });
      }
      const tr = attr(el, 'transform');
      if (tr) {
        const rot = /rotate\s*\(\s*(-?[\d.e-]+)\s*\)/.exec(tr), tl = /translate\s*\(\s*([^ )]+)\s+([^ )]+)\s*\)/.exec(tr);
        if (rot) item.rot = -Number(rot[1]) * 180 / Math.PI;
        if (tl) { const tx = O.len(tl[1]) || 0, ty = O.len(tl[2]) || 0;
          // ODF: rotate around the top-left corner, then translate → convert to rotation around the center
          if (item.rot) { const a = item.rot * Math.PI / 180, cx = item.w / 2, cy = item.h / 2;
            item.x = tx + cx * Math.cos(a) - cy * Math.sin(a) - cx; item.y = ty + cx * Math.sin(a) + cy * Math.cos(a) - cy; }
          else { item.x = tx; item.y = ty; } }
      }
      const pr = gprops(el);
      const g = pr.graphic || {};
      if (n !== 'frame') {
        if (n !== 'line' && n !== 'connector') item.geom = n === 'ellipse' || n === 'circle' ? 'ellipse' : 'rect';
        if (n === 'custom-shape') { const eg = kid(el, 'enhanced-geometry'); const t = attr(eg, 'type'); item.geom = /ellipse|circle/.test(t || '') ? 'ellipse' : /round-?rect/i.test(t || '') ? 'roundRect' : 'rect'; }
        if (g.fill !== 'none' && g.fillColor && n !== 'line' && n !== 'connector') item.fill = g.fillColor;
        if (g.stroke !== 'none' && (g.strokeColor || g.stroke === 'solid')) item.line = { color: g.strokeColor || '#000000', width: Math.max(1, g.strokeWidth || 1) };
      }
      const im = kid(el, 'table') ? null : kid(el, 'image');
      if (n === 'frame' && im) { const img = await T.image(attr(im, 'href')); if (img && img.src) item.img = img.src; else item.placeholder = 'image'; }
      if (n === 'frame' && !im && (kid(el, 'object') || kid(el, 'object-ole'))) item.placeholder = first(el, 'object') && /chart|Object/.test(attr(kid(el, 'object'), 'href') || '') ? 'chart' : 'object';
      const tb = n === 'frame' ? kid(el, 'text-box') : el;
      const tbl = n === 'frame' ? kid(el, 'table') : null;
      const tf = Object.assign({}, baseText, pr.text || {});
      if (pr.text && pr.text.sizePct) tf.size = baseText.size * pr.text.sizePct;
      delete tf.sizePct;
      if (tbl) { item.table = (await T.blocksList([tbl], tf))[0]; }
      else if (tb) {
        const blocks = await T.blocks(tb, tf);
        if (blocks.some(b => b.t === 'p' && b.runs.length)) {
          const cls = attr(el, 'class');
          item.text = { blocks, anchor: g.anchor || (cls === 'title' ? 'center' : n === 'frame' ? 'top' : 'center'), inset: g.pad || [4, 8, 4, 8], wrap: true };
          if (n !== 'frame' && !item.text.blocks.some(b => b.align)) for (const b of item.text.blocks) if (b.t === 'p') b.align = 'center';
        }
      }
      if (item.fill || item.img || item.line || item.text || item.table || item.placeholder) out.push(item);
    }
  }
  const slides = [];
  for (const pg of pages) {
    const slide = { items: [], notes: '' };
    const master = ST.masters.get(attr(pg, 'master-page-name'));
    const bgOf = el => { const sn = el && attr(el, 'style-name'); const g = sn ? (ST.props('drawing-page', sn).graphic || {}) : {}; return g.fill === 'solid' && g.fillColor ? g.fillColor : g.fill === 'none' ? 'none' : null; };
    const bg = bgOf(pg) || bgOf(master);
    slide.bg = bg && bg !== 'none' ? bg : '#ffffff';
    if (master) await shapes(master, slide.items, true);
    await shapes(pg, slide.items, false);
    const notes = kid(pg, 'notes');
    if (notes) slide.notes = all(notes, 'frame').filter(f => attr(f, 'class') === 'notes').map(f => all(f, 'p').map(p => p.textContent).join('\n')).join('\n').trim();
    slides.push(slide);
  }
  return { kind: 'slides', w: W, h: H, slides };
};
})();
