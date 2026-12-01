/* Office viewer – older and plain formats → models (see core.js):
   .doc  (Word 97–2003): text only, from the piece table; tables from cell marks (simplified)
   .xls  (Excel 97–2003, BIFF8; BIFF5 strings): cell values with number formats, bold/italic, merged cells, column widths
   .ppt  (PowerPoint 97–2003): text per slide (titles and text boxes), no layout or pictures
   .rtf  formatting, tables, PNG/JPEG pictures, links
   .csv/.tsv  separator detected (, ; tab) */
(function(){
'use strict';
const O = window.Office;
const { u16, u32 } = O;
const cp1252 = new TextDecoder('windows-1252');
const utf16 = new TextDecoder('utf-16le');

/* ======================= Word 97–2003 (.doc) ======================= */
O.readDoc = function (cfb) {
  const wd = cfb.stream('WordDocument');
  if (!wd || wd.length < 0x1AA) throw O.err('corrupt', 'no WordDocument');
  if (u16(wd, 0) !== 0xA5EC) throw O.err('unsupported', 'not Word 97+');
  const flags = u16(wd, 0x0A);
  if (flags & 0x0100) throw O.err('encrypted');
  const table = cfb.stream(flags & 0x0200 ? '1Table' : '0Table');
  const ccpText = u32(wd, 0x4C);
  const fcClx = u32(wd, 0x1A2), lcbClx = u32(wd, 0x1A6);
  let text = '';
  if (table && lcbClx) {
    const clx = table.subarray(fcClx, fcClx + lcbClx);
    let p = 0;
    while (p < clx.length && clx[p] === 1) p += 3 + u16(clx, p + 1);
    if (clx[p] !== 2) throw O.err('corrupt', 'no piece table');
    const lcb = u32(clx, p + 1); const plc = clx.subarray(p + 5, p + 5 + lcb);
    const n = (lcb - 4) / 12;
    for (let i = 0; i < n && text.length < ccpText; i++) {
      const cp0 = u32(plc, i * 4), cp1 = u32(plc, (i + 1) * 4);
      const fcv = u32(plc, (n + 1) * 4 + i * 8 + 2);
      const compressed = (fcv & 0x40000000) !== 0;
      const fc = fcv & 0x3FFFFFFF;
      const len = cp1 - cp0;
      text += compressed ? cp1252.decode(wd.subarray(fc / 2, fc / 2 + len)) : utf16.decode(wd.subarray(fc, fc + len * 2));
    }
  } else {
    const fcMin = u32(wd, 0x18), fcMac = u32(wd, 0x1C);
    text = cp1252.decode(wd.subarray(fcMin, fcMac));
  }
  text = text.slice(0, ccpText);
  // Fields: \x13 instruction \x14 result \x15 → result (also nested)
  let out = '', depth = [];
  for (const ch of text) {
    if (ch === '\x13') { depth.push('instr'); continue; }
    if (ch === '\x14') { if (depth.length) depth[depth.length - 1] = 'result'; continue; }
    if (ch === '\x15') { depth.pop(); continue; }
    if (depth.includes('instr')) continue;
    out += ch;
  }
  // Paragraphs end with \r, the last paragraph of a table cell with \x07; a second \x07 right after a cell
  // marks the end of the row (empty cells look the same – accepted simplification). \x0C page break, \x0B line break.
  const blocks = [];
  let rows = null, row = null, cell = [], para = '', prevCellEnd = false;
  const mk = s => ({ t: 'p', runs: s ? s.split('\x0B').flatMap((x, i) => i ? [{ br: true }, { text: x }] : [{ text: x }]).filter(r => r.br || r.text) : [] });
  const nextTerm = k => { for (let j = k; j < out.length; j++) { const c = out[j]; if (c === '\r' || c === '\x07' || c === '\x0C') return c; } return null; };
  for (let k = 0; k < out.length; k++) {
    const ch = out[k];
    if (ch === '\x07') {
      if (prevCellEnd && !para && !cell.length) {
        if (row) rows.push(row);
        row = null; prevCellEnd = false;
        if (nextTerm(k + 1) !== '\x07') { blocks.push({ t: 'table', rows, borders: true }); rows = null; }
        continue;
      }
      cell.push(mk(para)); para = '';
      rows ||= []; row ||= { cells: [] };
      row.cells.push({ blocks: cell, colspan: 1, rowspan: 1 });
      cell = []; prevCellEnd = true;
      continue;
    }
    prevCellEnd = false;
    if (ch === '\r') { (rows ? cell : blocks).push(mk(para)); para = ''; continue; }
    if (ch === '\x0C') { if (para) (rows ? cell : blocks).push(mk(para)); para = ''; if (!rows) blocks.push({ t: 'pagebreak' }); continue; }
    if (ch === '\x1E') para += '\u2011';
    else if (ch === '\x1F') para += '\u00AD';
    else if (ch === '\t' || ch === '\x0B' || ch >= ' ') para += ch;
  }
  if (row) rows.push(row);
  if (rows && rows.length) blocks.push({ t: 'table', rows, borders: true });
  if (para) blocks.push(mk(para));
  // Tabs in runs → tab runs
  for (const b of blocks) if (b.t === 'p') b.runs = b.runs.flatMap(r => r.text && r.text.includes('\t') ? r.text.split('\t').flatMap((x, i) => i ? [{ tab: true }, { text: x }] : [{ text: x }]).filter(x => x.tab || x.text) : [r]);
  return { kind: 'doc', page: null, blocks, plain: true, size: 12 };
};

/* ======================= Excel 97–2003 (.xls) ======================= */
O.readXls = function (cfb, opts) {
  const s = cfb.stream('Workbook') || cfb.stream('Book');
  if (!s) throw O.err('corrupt', 'no Workbook stream');
  let biff = 8, date1904 = false, codepage = 1252;
  const sst = [], fmts = new Map(), xfs = [], fonts = [], sheets = [];
  const palette = O.INDEXED.slice();
  const dec8 = () => { try { return new TextDecoder(codepage === 1200 ? 'utf-16le' : codepage === 65001 ? 'utf-8' : 'windows-' + codepage); } catch (_) { return cp1252; } };
  // Record iterator with CONTINUE segments joined for SST
  function recAt(pos) { return pos + 4 <= s.length ? { type: u16(s, pos), len: u16(s, pos + 2), data: s.subarray(pos + 4, pos + 4 + u16(s, pos + 2)), next: pos + 4 + u16(s, pos + 2) } : null; }
  // XLUnicodeString in a record (BIFF8): cch (16 or 8 bit), flags, chars
  function ustr(d, o, cch16) {
    if (biff < 8) { const n = cch16 ? u16(d, o) : d[o]; const st = o + (cch16 ? 2 : 1); return { s: dec8().decode(d.subarray(st, st + n)), end: st + n }; }
    const n = cch16 ? u16(d, o) : d[o]; let p = o + (cch16 ? 2 : 1);
    const fl = d[p++]; let runs = 0, ext = 0;
    if (fl & 0x08) { runs = u16(d, p); p += 2; }
    if (fl & 0x04) { ext = u32(d, p); p += 4; }
    const wide = fl & 1;
    const str = wide ? utf16.decode(d.subarray(p, p + n * 2)) : cp1252.decode(d.subarray(p, p + n));
    p += wide ? n * 2 : n;
    return { s: str, end: p + runs * 4 + ext };
  }
  function readSst(segs) {
    // segs: array of Uint8Array (SST payload, then CONTINUE payloads)
    let si = 0, p = 8; const total = u32(segs[0], 4);
    const left = () => segs[si].length - p;
    const next = () => { si++; p = 0; return si < segs.length; };
    const skip = n => { while (n > 0) { if (left() <= 0 && !next()) return; const k = Math.min(n, left()); p += k; n -= k; } };
    for (let i = 0; i < total; i++) {
      if (left() <= 0 && !next()) break;
      if (left() < 3) { if (!next()) break; }
      const n = u16(segs[si], p); let fl = segs[si][p + 2]; p += 3;
      let runs = 0, ext = 0;
      if (fl & 0x08) { runs = u16(segs[si], p); p += 2; }
      if (fl & 0x04) { ext = u32(segs[si], p); p += 4; }
      let str = '', got = 0;
      while (got < n) {
        if (left() <= 0) { if (!next()) break; fl = segs[si][p++]; }
        const wide = fl & 1;
        const can = Math.min(n - got, wide ? Math.floor(left() / 2) : left());
        const seg = segs[si];
        str += wide ? utf16.decode(seg.subarray(p, p + can * 2)) : cp1252.decode(seg.subarray(p, p + can));
        p += wide ? can * 2 : can; got += can;
        if (can === 0 && left() > 0) break;
      }
      skip(runs * 4 + ext);
      sst.push(str);
    }
  }
  // Workbook globals
  let pos = 0;
  const bounds = [];
  for (let r = recAt(pos); r; r = recAt(pos)) {
    pos = r.next;
    const d = r.data;
    if (r.type === 0x0809) { biff = u16(d, 0) === 0x0500 ? 5 : 8; }
    else if (r.type === 0x2F) throw O.err('encrypted');
    else if (r.type === 0x22) date1904 = u16(d, 0) === 1;
    else if (r.type === 0x42) codepage = u16(d, 0);
    else if (r.type === 0x41E) { const id = u16(d, 0); fmts.set(id, ustr(d, 2, biff >= 8).s); }
    else if (r.type === 0x31) { const f = u16(d, 2); fonts.push({ i: !!(f & 2), b: u16(d, 6) >= 700, size: u16(d, 0) / 20 }); }
    else if (r.type === 0xE0) xfs.push({ font: u16(d, 0), fmt: u16(d, 2), fill: biff >= 8 && d.length >= 20 && (u32(d, 14) >>> 26) ? u16(d, 18) & 0x7F : null });
    else if (r.type === 0x92) { const n = u16(d, 0); for (let k = 0; k < n && 8 + k < 64; k++) palette[8 + k] = '#' + [d[2 + k * 4], d[3 + k * 4], d[4 + k * 4]].map(x => x.toString(16).padStart(2, '0')).join(''); }
    else if (r.type === 0x85) bounds.push({ off: u32(d, 0), hidden: (d[4] & 3) !== 0, kind: d[5], name: ustr(d, 6, false).s });
    else if (r.type === 0xFC) {
      const segs = [d];
      for (let c = recAt(pos); c && c.type === 0x3C; c = recAt(pos)) { segs.push(c.data); pos = c.next; }
      readSst(segs);
    }
    else if (r.type === 0x0A) break;
  }
  const { rows: maxR, cols: maxC } = O.LIMITS;
  const fontOf = i => fonts[i >= 4 ? i - 1 : i] || {};
  const defSize = (fonts[0] && fonts[0].size) || 10;
  for (const b of bounds) {
    const sheet = { name: b.name, rows: [], cols: [], merges: [], hidden: b.hidden };
    sheets.push(sheet);
    if (b.kind !== 0) { sheet.unsupported = 'chart'; continue; }
    let p = b.off;
    const set = (r, c, text, ixfe, isNum) => {
      if (r >= maxR || c >= maxC) { sheet.truncated = true; return; }
      if (text === '' || text == null) return;
      const cell = { v: text }; if (isNum) cell.n = true;
      const xf = xfs[ixfe]; const f = xf ? fontOf(xf.font) : {};
      if (f.b) cell.b = true; if (f.i) cell.i = true; if (f.size && f.size !== defSize) cell.size = f.size;
      if (xf && xf.fill != null && xf.fill < 64) cell.bg = palette[xf.fill];
      (sheet.rows[r] ||= [])[c] = cell;
    };
    const numText = (v, ixfe) => { const xf = xfs[ixfe]; const code = xf ? (fmts.get(xf.fmt) || O.builtinFormat(xf.fmt)) : 'General'; return O.formatNumber(v, code, opts.locale, date1904); };
    let pendingString = null;
    let first = true;
    for (let r = recAt(p); r; r = recAt(p)) {
      p = r.next;
      const d = r.data, t = r.type;
      if (t === 0x0809) { if (!first) { /* nested chart substream */ let depth = 1; for (let q = recAt(p); q && depth; q = recAt(p)) { p = q.next; if (q.type === 0x0809) depth++; else if (q.type === 0x0A) depth--; } } first = false; continue; }
      if (t === 0x0A) break;
      const rw = d.length >= 4 ? u16(d, 0) : 0, col = d.length >= 4 ? u16(d, 2) : 0, ixfe = d.length >= 6 ? u16(d, 4) : 0;
      if (t === 0xFD) set(rw, col, sst[u32(d, 6)] ?? '', ixfe);
      else if (t === 0x204 || t === 0xD6) set(rw, col, ustr(d, 6, true).s, ixfe);
      else if (t === 0x203) set(rw, col, numText(new DataView(d.buffer, d.byteOffset).getFloat64(6, true), ixfe), ixfe, true);
      else if (t === 0x27E) set(rw, col, numText(rk(u32(d, 6)), ixfe), ixfe, true);
      else if (t === 0xBD) { const last = u16(d, d.length - 2); for (let c = col, o = 4; c <= last; c++, o += 6) { const x = u16(d, o); set(rw, c, numText(rk(u32(d, o + 2)), x), x, true); } }
      else if (t === 0x205) set(rw, col, d[7] ? '#ERR' : (d[6] ? (opts.trueText || 'TRUE') : (opts.falseText || 'FALSE')), ixfe);
      else if (t === 0x06) {
        if (u16(d, 12) === 0xFFFF) {
          const k = d[6];
          if (k === 0) pendingString = { rw, col, ixfe };
          else if (k === 1) set(rw, col, d[8] ? (opts.trueText || 'TRUE') : (opts.falseText || 'FALSE'), ixfe);
          else if (k === 2) set(rw, col, '#ERR', ixfe);
        } else set(rw, col, numText(new DataView(d.buffer, d.byteOffset).getFloat64(6, true), ixfe), ixfe, true);
      }
      else if (t === 0x207 && pendingString) { set(pendingString.rw, pendingString.col, ustr(d, 0, true).s, pendingString.ixfe); pendingString = null; }
      else if (t === 0xE5) { const n = u16(d, 0); for (let i = 0; i < n; i++) { const o = 2 + i * 8; const r0 = u16(d, o), r1 = u16(d, o + 2), c0 = u16(d, o + 4), c1 = u16(d, o + 6); if (r0 < maxR && c0 < maxC) sheet.merges.push({ r: r0, c: c0, rs: r1 - r0 + 1, cs: c1 - c0 + 1 }); } }
      else if (t === 0x7D) { const c0 = u16(d, 0), c1 = Math.min(u16(d, 2), maxC - 1), w = u16(d, 4) / 256, hidden = u16(d, 8) & 1; for (let c = c0; c <= c1; c++) sheet.cols[c] = hidden ? 0 : Math.round(w * 7 + 5); }
    }
  }
  return { kind: 'sheet', sheets, size: defSize };
};
function rk(v) {
  let n;
  if (v & 2) n = v >> 2; // integer (signed 30 bit)
  else { const b = new DataView(new ArrayBuffer(8)); b.setUint32(4, v & 0xFFFFFFFC, true); b.setUint32(0, 0, true); n = b.getFloat64(0, true); }
  return v & 1 ? n / 100 : n;
}

/* ======================= PowerPoint 97–2003 (.ppt) ======================= */
O.readPpt = function (cfb) {
  const s = cfb.stream('PowerPoint Document');
  if (!s) throw O.err('corrupt', 'no PowerPoint Document');
  if (cfb.has('EncryptedSummary')) throw O.err('encrypted');
  const hdr = p => p + 8 <= s.length ? { ver: s[p] & 0x0F, inst: (u16(s, p) >> 4), type: u16(s, p + 2), len: u32(s, p + 4), body: p + 8, end: p + 8 + u32(s, p + 4) } : null;
  // Persist directory: persistId → offset (later entries win, like incremental saves)
  const persist = new Map();
  let docOff = -1;
  for (let p = 0, h = hdr(0); h && h.end <= s.length; p = h.end, h = hdr(p)) {
    if (h.type === 0x1772) {
      for (let q = h.body; q < h.end;) { const e = u32(s, q); const id = e & 0xFFFFF, n = e >>> 20; q += 4; for (let i = 0; i < n; i++, q += 4) persist.set(id + i, u32(s, q)); }
    }
    if (h.type === 0x03E8) docOff = p;
    if (h.len === 0 && h.ver !== 0xF && h.end === p + 8 && h.type === 0) break;
  }
  if (docOff < 0) throw O.err('corrupt', 'no DocumentContainer');
  const doc = hdr(docOff);
  let W = 720 * 96 / 576 * 576 / 72, H = 540 * 96 / 72;
  const slides = [];
  const kidsOf = h => { const out = []; for (let p = h.body; p + 8 <= h.end;) { const c = hdr(p); if (!c || c.end > h.end) break; out.push(c); p = c.end; } return out; };
  const textOf = h => h.type === 0x0FA0 ? utf16.decode(s.subarray(h.body, h.end)) : h.type === 0x0FA8 ? cp1252.decode(s.subarray(h.body, h.end)) : null;
  for (const c of kidsOf(doc)) {
    if (c.type === 0x03E9) { W = u32(s, c.body) / 576 * 96; H = u32(s, c.body + 4) / 576 * 96; }
    if (c.type === 0x0FF0 && c.inst === 0) {
      let cur = null, type = 1;
      for (const a of kidsOf(c)) {
        if (a.type === 0x03F3) { cur = { texts: [], persistId: u32(s, a.body) }; slides.push(cur); }
        else if (a.type === 0x0F9F) type = u32(s, a.body);
        else if (cur) { const t = textOf(a); if (t != null) cur.texts.push({ type, text: t }); }
      }
    }
  }
  // Text boxes drawn on each slide (not in the outline above)
  const walk = (h, out, depth) => {
    if (depth > 20) return;
    let type = 4;
    for (const c of kidsOf(h)) {
      if (c.type === 0x0F9F) type = u32(s, c.body);
      const t = textOf(c);
      if (t != null) out.push({ type, text: t });
      else if (c.ver === 0xF) walk(c, out, depth + 1);
    }
  };
  for (const sl of slides) {
    const off = persist.get(sl.persistId);
    const h = off != null ? hdr(off) : null;
    if (h && h.type === 0x03EE) { const extra = []; walk(h, extra, 0); sl.texts.push(...extra); }
  }
  const model = { kind: 'slides', w: W, h: H, plain: true, slides: [] };
  for (const sl of slides) {
    const title = sl.texts.filter(t => t.type === 0 || t.type === 6);
    const body = sl.texts.filter(t => !(t.type === 0 || t.type === 6));
    const items = [];
    const para = (text, size, bullet) => text.split(/[\r\v]/).filter(x => x.trim()).map(x => ({ t: 'p', label: bullet ? '•' : null, indent: bullet ? 30 : 0, first: bullet ? -24 : 0, size, runs: [{ text: x, size, color: '#000000' }] }));
    if (title.length) items.push({ x: W * 0.06, y: H * 0.05, w: W * 0.88, h: H * 0.2, text: { blocks: title.flatMap(t => para(t.text, 32, false)), anchor: 'center', inset: [4, 8, 4, 8], wrap: true } });
    if (body.length) items.push({ x: W * 0.06, y: H * (title.length ? 0.27 : 0.08), w: W * 0.88, h: H * (title.length ? 0.68 : 0.86),
      text: { blocks: body.flatMap(t => para(t.text, 20, t.type === 1 || t.type === 7)), anchor: 'top', inset: [4, 8, 4, 8], wrap: true } });
    model.slides.push({ bg: '#ffffff', items, notes: '' });
  }
  return model;
};

/* ======================= Rich Text Format (.rtf) ======================= */
O.readRtf = function (bytes, media) {
  const src = cp1252.decode(bytes);
  let i = 0;
  const blocks = [];
  const colors = [];
  const fonts = new Map();
  const headings = new Map(); // style number → heading level (from the style sheet: "heading 1" …)
  let codepage = 1252;
  let dec = cp1252;
  const st0 = { b: false, i: false, u: false, s: false, size: 12, color: null, bg: null, font: null, sup: false, sub: false, uc: 1, skip: false, href: null };
  let st = Object.assign({}, st0);
  const stack = [];
  let par = { align: null, indent: 0, first: 0, spaceBefore: null, spaceAfter: null, intbl: false };
  let runs = [];
  let table = null, row = null, cellBlocks = [];
  let dest = null; // current special destination: {kind, depth, text, ...}
  const destStack = [];
  let pendingBytes = [];
  const flushBytes = () => { if (pendingBytes.length) { addText(dec.decode(new Uint8Array(pendingBytes))); pendingBytes = []; } };
  function addText(t) {
    if (!t) return;
    if (dest) { dest.text += t; return; }
    if (st.skip) return;
    const last = runs[runs.length - 1];
    const fmt = { b: st.b, i: st.i, u: st.u, s: st.s, size: st.size, color: st.color, bg: st.bg, font: st.font, sup: st.sup, sub: st.sub, href: st.href };
    if (last && last.text != null && ['b', 'i', 'u', 's', 'size', 'color', 'bg', 'font', 'sup', 'sub', 'href'].every(k => (last[k] || null) === (fmt[k] || null))) last.text += t;
    else { const r = { text: t }; for (const k in fmt) if (fmt[k]) r[k] = fmt[k]; runs.push(r); }
  }
  function endPara() {
    flushBytes();
    const p = { t: 'p', runs, align: par.align, indent: par.indent || null, first: par.first || null, spaceBefore: par.spaceBefore, spaceAfter: par.spaceAfter, size: st.size, level: par.outline || headings.get(par.style) || null };
    runs = [];
    if (par.intbl) { cellBlocks.push(p); return; }
    if (table) closeTable();
    if (par.pageBreakBefore && blocks.length) blocks.push({ t: 'pagebreak' });
    par.pageBreakBefore = false;
    blocks.push(p);
  }
  function closeTable() { if (row && row.cells.length) table.rows.push(row); if (table && table.rows.length) blocks.push(table); table = null; row = null; }
  const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf', 'listtable', 'listoverridetable',
    'rsidtbl', 'generator', 'xmlnstbl', 'mmathPr', 'pgdsctbl', 'themedata', 'colorschememapping', 'datastore', 'latentstyles', 'filetbl', 'revtbl', 'object', 'nonshppict', 'footnote', 'annotation', 'fldinst', 'pict', 'bkmkstart', 'bkmkend', 'shpinst', 'userprops', 'docvar', 'wgrffmtfilter', 'xe', 'tc']);
  while (i < src.length) {
    const ch = src[i];
    if (ch === '{') { flushBytes(); stack.push(Object.assign({}, st)); destStack.push(dest); i++; continue; }
    if (ch === '}') {
      flushBytes();
      const d = dest;
      st = stack.pop() || Object.assign({}, st0);
      dest = destStack.pop() ?? null;
      if (d && d !== dest) closeDest(d);
      i++; continue;
    }
    if (ch === '\r' || ch === '\n') { i++; continue; }
    if (ch === '\\') {
      const nx = src[i + 1];
      if (nx === "'") { const h = parseInt(src.substr(i + 2, 2), 16); if (!Number.isNaN(h)) pendingBytes.push(h); i += 4; continue; }
      flushBytes();
      if (nx === '\\' || nx === '{' || nx === '}') { addText(nx); i += 2; continue; }
      if (nx === '~') { addText(' '); i += 2; continue; }
      if (nx === '-') { addText('­'); i += 2; continue; }
      if (nx === '_') { addText('‑'); i += 2; continue; }
      if (nx === '*') { // ignorable destination unless we know it
        const m = /^\\\*\\([a-z]+)/.exec(src.slice(i, i + 40));
        if (m && m[1] === 'fldinst') { dest = { kind: 'fldinst', text: '' }; i += 2; continue; }
        dest = { kind: 'skip', text: '' }; i += 2; continue;
      }
      if (nx === '\n' || nx === '\r') { endPara(); i += 2; continue; }
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(src.slice(i, i + 40));
      if (!m) { i += 2; continue; }
      i += m[0].length;
      const w = m[1], n = m[2] != null ? Number(m[2]) : null;
      if (dest && dest.kind === 'skip') continue;
      if (SKIP.has(w)) {
        if (w === 'colortbl') dest = { kind: 'colortbl', text: '' };
        else if (w === 'fonttbl') dest = { kind: 'fonttbl', text: '' };
        else if (w === 'stylesheet') dest = { kind: 'stylesheet', text: '', cur: 0 };
        else if (w === 'pict') dest = { kind: 'pict', text: '', fmt: null, w: 0, h: 0, gw: 0, gh: 0 };
        else if (w === 'fldinst') dest = { kind: 'fldinst', text: '' };
        else dest = { kind: 'skip', text: '' };
        continue;
      }
      if (dest && dest.kind === 'pict') {
        if (w === 'pngblip') dest.fmt = 'png'; else if (w === 'jpegblip') dest.fmt = 'jpg';
        else if (w === 'picwgoal') dest.gw = n; else if (w === 'pichgoal') dest.gh = n;
        else if (w === 'picscalex') dest.sx = n; else if (w === 'picscaley') dest.sy = n;
        continue;
      }
      if (dest && dest.kind === 'colortbl') { if (w === 'red') dest.r = n; else if (w === 'green') dest.g = n; else if (w === 'blue') dest.bl = n; continue; }
      if (dest && dest.kind === 'fonttbl') { if (w === 'f') { dest.cur = n; dest.text = ''; } continue; }
      if (dest && dest.kind === 'stylesheet') { if (w === 's') { dest.cur = n; dest.text = ''; } continue; }
      switch (w) {
        case 'ansicpg': codepage = n; try { dec = new TextDecoder('windows-' + n); } catch (_) { dec = cp1252; } break;
        case 'par': endPara(); break;
        case 'line': addText(''); runs.push({ br: true }); break;
        case 'tab': runs.push({ tab: true }); break;
        case 'page': endPara(); blocks.push({ t: 'pagebreak' }); break;
        case 'pard': par = { align: null, indent: 0, first: 0, spaceBefore: null, spaceAfter: null, intbl: false }; break;
        case 's': par.style = n; break;
        case 'outlinelevel': if (n < 6) par.outline = n + 1; break;
        case 'plain': Object.assign(st, { b: false, i: false, u: false, s: false, size: 12, color: null, bg: null, font: null, sup: false, sub: false }); break;
        case 'b': st.b = n !== 0; break;
        case 'i': st.i = n !== 0; break;
        case 'ul': st.u = n !== 0; break;
        case 'ulnone': st.u = false; break;
        case 'strike': st.s = n !== 0; break;
        case 'fs': st.size = (n || 24) / 2; break;
        case 'cf': st.color = colors[n] || null; break;
        case 'highlight': case 'cb': case 'chcbpat': st.bg = colors[n] || null; break;
        case 'f': st.font = fonts.get(n) || null; break;
        case 'super': st.sup = true; st.sub = false; break;
        case 'sub': st.sub = true; st.sup = false; break;
        case 'nosupersub': st.sup = st.sub = false; break;
        case 'uc': st.uc = n ?? 1; break;
        case 'u': { let c = n; if (c < 0) c += 65536; addText(c >= 0xF000 && c <= 0xF0FF ? O.bulletChar(String.fromCharCode(c), fonts.get(-1)) : String.fromCharCode(c)); // skip the fallback characters
          let k = st.uc; while (k > 0 && i < src.length) { if (src[i] === '\\' && src[i + 1] === "'") i += 4; else if (src[i] === '\\' || src[i] === '{' || src[i] === '}') break; else i++; k--; } break; }
        case 'ql': par.align = 'left'; break;
        case 'qr': par.align = 'right'; break;
        case 'qc': par.align = 'center'; break;
        case 'qj': par.align = 'justify'; break;
        case 'li': par.indent = O.twip(n); break;
        case 'fi': par.first = O.twip(n); break;
        case 'sb': par.spaceBefore = O.twip(n); break;
        case 'sa': par.spaceAfter = O.twip(n); break;
        case 'intbl': par.intbl = true; break;
        case 'pagebb': par.pageBreakBefore = true; break;
        case 'trowd': if (!table) table = { t: 'table', rows: [], borders: true }; row = { cells: [] }; break;
        case 'cell': { flushBytes(); if (runs.length || !cellBlocks.length) cellBlocks.push({ t: 'p', runs, align: par.align, size: st.size }); runs = [];
          if (!table) table = { t: 'table', rows: [], borders: true }; row ||= { cells: [] };
          row.cells.push({ blocks: cellBlocks, colspan: 1, rowspan: 1 }); cellBlocks = []; break; }
        case 'row': if (table && row) { table.rows.push(row); row = null; } break;
        case 'fldrslt': dest = null; break;
        case 'emdash': addText('—'); break;
        case 'endash': addText('–'); break;
        case 'bullet': addText('•'); break;
        case 'lquote': addText('‘'); break;
        case 'rquote': addText('’'); break;
        case 'ldblquote': addText('“'); break;
        case 'rdblquote': addText('”'); break;
        default: break;
      }
      continue;
    }
    // plain text
    if (dest && dest.kind === 'pict') { dest.text += ch; i++; continue; }
    if (dest && dest.kind === 'colortbl') { if (ch === ';') { colors.push(dest.r != null ? '#' + [dest.r, dest.g, dest.bl].map(x => (x || 0).toString(16).padStart(2, '0')).join('') : null); dest.r = dest.g = dest.bl = null; } i++; continue; }
    if (dest && dest.kind === 'stylesheet') { if (ch === ';') { const m = /^(?:heading|überschrift|berschrift)\s*(\d)$/i.exec(dest.text.trim()); if (m) headings.set(dest.cur, Math.min(6, Number(m[1]))); dest.text = ''; } else dest.text += ch; i++; continue; }
    if (dest && dest.kind === 'fonttbl') { if (ch === ';') { fonts.set(dest.cur, dest.text.trim()); dest.text = ''; } else dest.text += ch; i++; continue; }
    const j = src.slice(i).search(/[\\{}\r\n]/);
    const chunk = j < 0 ? src.slice(i) : src.slice(i, i + j);
    if (dest) dest.text += chunk; else for (const c of chunk) pendingBytes.push(c.charCodeAt(0) & 0xFF);
    i += chunk.length;
  }
  function closeDest(d) {
    if (d.kind === 'fldinst') { const m = /HYPERLINK\s+"([^"]+)"/.exec(d.text); st.href = m ? O.safeHref(m[1]) : null; if (stack.length) stack[stack.length - 1].href = st.href; }
    if (d.kind === 'pict' && d.fmt && media) {
      const hex = d.text.replace(/[^0-9a-f]/gi, '');
      const b = new Uint8Array(hex.length >> 1);
      for (let k = 0; k < b.length; k++) b[k] = parseInt(hex.substr(k * 2, 2), 16);
      const src2 = media.url(b, 'x.' + d.fmt);
      const w = d.gw ? O.twip(d.gw) * (d.sx || 100) / 100 : null, h = d.gh ? O.twip(d.gh) * (d.sy || 100) / 100 : null;
      if (src2) runs.push({ img: { src: src2, w, h } });
    }
  }
  flushBytes();
  if (runs.length) endPara();
  if (table) closeTable();
  void codepage;
  // The field result group ends the link
  return { kind: 'doc', page: null, blocks, size: 12 };
};

/* ======================= CSV / TSV ======================= */
O.readCsv = function (bytes, name) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (_) { text = cp1252.decode(bytes); }
  text = text.replace(/^﻿/, '');
  const sample = text.slice(0, 5000);
  let sep = /\.tsv$/i.test(name || '') ? '\t' : null;
  if (!sep) {
    const count = c => { let n = 0, q = false; for (const ch of sample) { if (ch === '"') q = !q; else if (!q && ch === c) n++; } return n; };
    sep = [';', ',', '\t', '|'].map(c => [c, count(c)]).sort((a, b) => b[1] - a[1])[0][0];
  }
  const rows = [];
  let row = [], cell = '', q = false;
  const { rows: maxR, cols: maxC } = O.LIMITS;
  let truncated = false;
  const push = () => { if (row.length < maxC) row.push(cell); else truncated = true; cell = ''; };
  for (let k = 0; k < text.length; k++) {
    const ch = text[k];
    if (q) { if (ch === '"') { if (text[k + 1] === '"') { cell += '"'; k++; } else q = false; } else cell += ch; continue; }
    if (ch === '"' && cell === '') q = true;
    else if (ch === sep) push();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[k + 1] === '\n') k++; push(); rows.push(row); row = []; if (rows.length >= maxR) { truncated = k < text.length - 1; break; } }
    else cell += ch;
  }
  if (cell || row.length) { push(); rows.push(row); }
  const isNum = v => /^\s*[-+]?(\d{1,3}([.,' ]\d{3})*|\d+)([.,]\d+)?\s*%?\s*$/.test(v);
  return { kind: 'sheet', size: 11, sep, sheets: [{ name: (name || '').replace(/\.[^.]+$/, '') || 'CSV', truncated, merges: [], cols: [],
    rows: rows.map(r => r.map(v => v === '' ? null : Object.assign({ v }, isNum(v) ? { n: true } : {}))) }] };
};
})();
