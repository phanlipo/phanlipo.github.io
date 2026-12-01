/* Office viewer – Office Open XML: Word (.docx), Excel (.xlsx), PowerPoint (.pptx) → models (see core.js).
   Approximation by design: text, character and paragraph formatting, lists, tables, images, sheets with number
   formats, slides with positioned shapes. Not drawn: charts, SmartArt, WordArt effects, headers/footers. */
(function(){
'use strict';
const O = window.Office;
const { kid, kids, path, all, first, attr, num, onOff, emu, twip } = O;

/* ======================= Theme colors (DrawingML) ======================= */
const SCHEME_KEYS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
const DEFAULT_THEME = { dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6', accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5',
  accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47', hlink: '#0563c1', folHlink: '#954f72', major: '', minor: '' };
const PRESET = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', gray: '#808080', grey: '#808080',
  darkBlue: '#00008b', darkRed: '#8b0000', darkGreen: '#006400', orange: '#ffa500', lightGray: '#d3d3d3', silver: '#c0c0c0', navy: '#000080' };

async function readTheme(zip, part) {
  const theme = Object.assign({}, DEFAULT_THEME);
  const doc = part && await zip.xml(part);
  if (!doc) return theme;
  const cs = first(doc, 'clrScheme');
  for (const k of SCHEME_KEYS) {
    const el = kid(cs, k);
    const c = el && (kid(el, 'srgbClr') || kid(el, 'sysClr'));
    if (c) theme[k] = O.hex(attr(c, 'val') === 'windowText' ? '000000' : attr(c, 'val') === 'window' ? 'ffffff' : (attr(c, 'lastClr') || attr(c, 'val'))) || theme[k];
  }
  const fs = first(doc, 'fontScheme');
  theme.major = attr(path(fs, 'majorFont', 'latin'), 'typeface') || '';
  theme.minor = attr(path(fs, 'minorFont', 'latin'), 'typeface') || '';
  return theme;
}

// Color from a DrawingML color parent (solidFill, fontRef, gs …); clrMap maps bg1/tx1 → lt1/dk1
function dmlColor(parent, theme, clrMap, phClr) {
  if (!parent) return null;
  const c = kid(parent, 'srgbClr') || kid(parent, 'schemeClr') || kid(parent, 'sysClr') || kid(parent, 'prstClr') || kid(parent, 'scrgbClr') || kid(parent, 'hslClr');
  if (!c) return null;
  let hex = null;
  const v = attr(c, 'val');
  if (c.localName === 'srgbClr') hex = O.hex(v);
  else if (c.localName === 'sysClr') hex = O.hex(attr(c, 'lastClr')) || (v === 'window' ? '#ffffff' : '#000000');
  else if (c.localName === 'prstClr') hex = PRESET[v] || null;
  else if (c.localName === 'scrgbClr') hex = '#' + ['r', 'g', 'b'].map(k => Math.round(Math.min(1, (num(attr(c, k), 0) / 100000)) * 255).toString(16).padStart(2, '0')).join('');
  else if (c.localName === 'schemeClr') {
    if (v === 'phClr') hex = phClr || null;
    else {
      const map = Object.assign({ bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' }, clrMap || {});
      hex = theme[map[v] || v] || null;
    }
  }
  if (!hex) return null;
  const mods = [];
  for (const m of kids(c)) {
    const val = num(attr(m, 'val'), 0) / 100000;
    if (['lumMod', 'lumOff', 'tint', 'shade'].includes(m.localName)) mods.push({ type: m.localName, val });
  }
  return O.adjust(hex, mods);
}

/* ======================= Word (.docx) ======================= */
const HIGHLIGHT = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', blue: '#0000ff', red: '#ff0000', darkBlue: '#000080',
  darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0', black: '#000000', white: '#ffffff' };

function readRPr(rPr, theme) {
  const o = {};
  if (!rPr) return o;
  for (const [tag, key] of [['b', 'b'], ['i', 'i'], ['strike', 's'], ['dstrike', 's'], ['caps', 'caps'], ['smallCaps', 'smallCaps'], ['vanish', 'hidden']]) {
    const v = onOff(kid(rPr, tag)); if (v != null) o[key] = v;
  }
  const u = kid(rPr, 'u'); if (u) o.u = attr(u, 'val') !== 'none';
  const col = kid(rPr, 'color');
  if (col) {
    const v = attr(col, 'val');
    const tc = attr(col, 'themeColor');
    if (tc && theme) { const map = { text1: 'dk1', background1: 'lt1', text2: 'dk2', background2: 'lt2', dark1: 'dk1', light1: 'lt1', dark2: 'dk2', light2: 'lt2', hyperlink: 'hlink' }; o.color = theme[map[tc] || tc] || O.hex(v); }
    else o.color = v === 'auto' ? null : O.hex(v);
  }
  const sz = kid(rPr, 'sz'); if (sz) o.size = num(attr(sz, 'val'), 22) / 2;
  const hl = kid(rPr, 'highlight'); if (hl) o.bg = HIGHLIGHT[attr(hl, 'val')] || null;
  const shd = kid(rPr, 'shd'); if (shd && !o.bg) { const f = O.hex(attr(shd, 'fill')); if (f) o.bg = f; }
  const va = kid(rPr, 'vertAlign'); if (va) { const v = attr(va, 'val'); o.sup = v === 'superscript'; o.sub = v === 'subscript'; }
  const f = kid(rPr, 'rFonts');
  if (f) { const name = attr(f, 'ascii') || attr(f, 'hAnsi') || attr(f, 'cs'); if (name) o.font = name; else if (theme && attr(f, 'asciiTheme')) o.font = /major/.test(attr(f, 'asciiTheme')) ? theme.major : theme.minor; }
  const rs = kid(rPr, 'rStyle'); if (rs) o.rStyle = attr(rs, 'val');
  return o;
}
function readPPr(pPr) {
  const o = {};
  if (!pPr) return o;
  const jc = kid(pPr, 'jc'); if (jc) { const v = attr(jc, 'val'); o.align = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify', left: 'left', start: 'left' }[v] || null; }
  const ind = kid(pPr, 'ind');
  if (ind) {
    const l = attr(ind, 'left') ?? attr(ind, 'start'); if (l != null) o.indent = twip(l);
    const h = attr(ind, 'hanging'); const fl = attr(ind, 'firstLine');
    if (h != null) o.first = -twip(h); else if (fl != null) o.first = twip(fl);
  }
  const sp = kid(pPr, 'spacing');
  if (sp) {
    const b = attr(sp, 'before'); if (b != null) o.spaceBefore = twip(b);
    const a = attr(sp, 'after'); if (a != null) o.spaceAfter = twip(a);
    const ln = attr(sp, 'line'); const rule = attr(sp, 'lineRule');
    if (ln != null && (!rule || rule === 'auto')) o.lineHeight = num(ln, 240) / 240;
  }
  const ol = kid(pPr, 'outlineLvl'); if (ol) { const v = num(attr(ol, 'val'), 9); if (v < 6) o.level = v + 1; }
  const np = kid(pPr, 'numPr');
  if (np) { const id = attr(kid(np, 'numId'), 'val'); const lvl = num(attr(kid(np, 'ilvl'), 'val'), 0); if (id != null) o.num = { id, lvl }; }
  const pb = onOff(kid(pPr, 'pageBreakBefore')); if (pb) o.pageBreakBefore = true;
  const cs = onOff(kid(pPr, 'contextualSpacing')); if (cs != null) o.contextual = cs;
  const shd = kid(pPr, 'shd'); if (shd) { const f = O.hex(attr(shd, 'fill')); if (f) o.bg = f; }
  return o;
}

async function readDocxStyles(zip, theme) {
  const doc = await zip.xml('word/styles.xml');
  const styles = new Map();
  let defR = { size: 11 }, defP = {};
  if (!doc) return { styles, defR, defP, get: () => ({ r: {}, p: {} }) };
  const dd = first(doc, 'docDefaults');
  if (dd) { defR = Object.assign(defR, readRPr(path(dd, 'rPrDefault', 'rPr'), theme)); defP = readPPr(path(dd, 'pPrDefault', 'pPr')); }
  for (const s of kids(doc.documentElement, 'style')) {
    const id = attr(s, 'styleId');
    const name = (attr(kid(s, 'name'), 'val') || '').toLowerCase();
    const p = readPPr(kid(s, 'pPr'));
    const hm = /^heading (\d)$/.exec(name);
    if (hm && p.level == null) p.level = Math.min(6, Number(hm[1]));
    if (name === 'title' && p.level == null) p.level = 1;
    styles.set(id, { type: attr(s, 'type'), basedOn: attr(kid(s, 'basedOn'), 'val'), r: readRPr(kid(s, 'rPr'), theme), p, isDefault: attr(s, 'default') === '1' || attr(s, 'default') === 'true' });
  }
  const cache = new Map();
  function get(id) {
    if (!id || !styles.has(id)) return { r: {}, p: {} };
    if (cache.has(id)) return cache.get(id);
    cache.set(id, { r: {}, p: {} }); // loop guard
    const s = styles.get(id);
    const base = get(s.basedOn);
    const res = { r: Object.assign({}, base.r, s.r), p: Object.assign({}, base.p, s.p) };
    cache.set(id, res);
    return res;
  }
  const defaultPara = [...styles.entries()].find(([, s]) => s.type === 'paragraph' && s.isDefault);
  return { styles, defR, defP, get, defaultPara: defaultPara ? defaultPara[0] : null };
}

async function readNumbering(zip) {
  const doc = await zip.xml('word/numbering.xml');
  const abs = new Map(), nums = new Map();
  if (!doc) return { abs, nums };
  for (const a of kids(doc.documentElement, 'abstractNum')) {
    const levels = [];
    for (const l of kids(a, 'lvl')) {
      const i = num(attr(l, 'ilvl'), 0);
      levels[i] = { fmt: attr(kid(l, 'numFmt'), 'val') || 'decimal', text: attr(kid(l, 'lvlText'), 'val') ?? '', start: num(attr(kid(l, 'start'), 'val'), 1),
        indent: readPPr(kid(l, 'pPr')).indent, font: attr(path(l, 'rPr', 'rFonts'), 'ascii') };
    }
    abs.set(attr(a, 'abstractNumId'), { levels, link: attr(kid(a, 'numStyleLink'), 'val') });
  }
  for (const n of kids(doc.documentElement, 'num')) {
    const over = {};
    for (const o of kids(n, 'lvlOverride')) { const s = kid(o, 'startOverride'); if (s) over[num(attr(o, 'ilvl'), 0)] = num(attr(s, 'val'), 1); }
    nums.set(attr(n, 'numId'), { abs: attr(kid(n, 'abstractNumId'), 'val'), over });
  }
  return { abs, nums };
}
const roman = n => { const r = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [v, c] of r) while (n >= v) { s += c; n -= v; } return s; };
const letters = n => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(97 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
O.listNumber = (n, fmt) => {
  switch (fmt) {
    case 'lowerLetter': case 'a': return letters(n);
    case 'upperLetter': case 'A': return letters(n).toUpperCase();
    case 'lowerRoman': case 'i': return roman(n);
    case 'upperRoman': case 'I': return roman(n).toUpperCase();
    case 'decimalZero': return String(n).padStart(2, '0');
    case 'none': return '';
    default: return String(n);
  }
};
// Symbol/Wingdings private-use bullets → visible characters
O.bulletChar = (c, font) => {
  if (!c) return '•';
  const code = c.codePointAt(0);
  if (code >= 0xF000 && code <= 0xF0FF) {
    const low = code - 0xF000;
    if (/wingdings/i.test(font || '')) return { 0xA7: '▪', 0xD8: '➢', 0xFC: '✓', 0x76: '❖', 0x6E: '■', 0x71: '❑', 0xA8: '◻' }[low] || '•';
    return { 0xB7: '•', 0x2D: '–', 0x6F: 'o' }[low] || '•';
  }
  return c === '' ? '•' : c;
};

O.readDocx = async function (zip, media) {
  const main = (() => {
    for (const n of zip.names()) if (/^word\/document\d*\.xml$/i.test(n)) return n;
    return 'word/document.xml';
  })();
  const doc = await zip.xml(main);
  if (!doc) throw O.err('corrupt', 'no document.xml');
  const rels = await O.rels(zip, main);
  const themeRel = [...rels.values()].find(r => r.type === 'theme');
  const theme = await readTheme(zip, themeRel && themeRel.target);
  const st = await readDocxStyles(zip, theme);
  const numbering = await readNumbering(zip);
  const counters = new Map(); // numId(abs) → [counts per level]
  const imgCache = new Map();
  const notes = [];
  const footnotes = await readNotes(zip, 'word/footnotes.xml', 'footnote');
  let field = []; // field stack: 'instr' | 'result'

  async function image(rid, w, h) {
    const r = rels.get(rid);
    if (!r || r.external) return null;
    if (!imgCache.has(r.target)) { const b = await zip.bytes(r.target); imgCache.set(r.target, b ? media.url(b, r.target) : null); }
    return { src: imgCache.get(r.target), w, h };
  }
  function absFor(numId) {
    const n = numbering.nums.get(numId); if (!n) return null;
    let a = numbering.abs.get(n.abs);
    if (a && a.link && !a.levels.length) { // numStyleLink → style's numId
      const s = st.styles.get(a.link); const id = s && s.p.num && s.p.num.id; const n2 = id && numbering.nums.get(id);
      if (n2) a = numbering.abs.get(n2.abs);
    }
    return a ? { a, over: n.over, key: n.abs } : null;
  }
  function listLabel(numRef) {
    const r = absFor(numRef.id); if (!r) return null;
    const lvl = r.a.levels[numRef.lvl]; if (!lvl) return null;
    let c = counters.get(numRef.id);
    if (!c) { c = []; counters.set(numRef.id, c); }
    for (let i = 0; i <= numRef.lvl; i++) if (c[i] == null) c[i] = (r.over[i] ?? (r.a.levels[i] || {}).start ?? 1) - (i === numRef.lvl ? 1 : 0);
    c[numRef.lvl]++;
    c.length = numRef.lvl + 1;
    if (lvl.fmt === 'bullet') return { label: O.bulletChar(lvl.text, lvl.font), indent: lvl.indent };
    const label = lvl.text.replace(/%(\d)/g, (_, d) => { const i = Number(d) - 1; return O.listNumber(c[i] ?? 1, (r.a.levels[i] || {}).fmt); });
    return { label, indent: lvl.indent };
  }

  async function runsOf(el, base, out, extra) {
    for (const c of kids(el)) {
      const n = c.localName;
      if (n === 'r') await run(c, base, out, extra);
      else if (n === 'hyperlink') {
        const rid = O.rid(c); const r = rid && rels.get(rid);
        const href = r && r.external ? O.safeHref(r.target) : null;
        await runsOf(c, base, out, Object.assign({}, extra, href ? { href } : {}));
      }
      else if (n === 'fldSimple') await runsOf(c, base, out, extra);
      else if (['ins', 'moveTo', 'smartTag', 'customXml', 'sdtContent', 'dir', 'bdo'].includes(n)) await runsOf(c, base, out, extra);
      else if (n === 'sdt') await runsOf(kid(c, 'sdtContent'), base, out, extra);
      else if (n === 'oMath' || n === 'oMathPara') { const t = all(c, 't').map(x => x.textContent).join(''); if (t) out.push({ text: t, i: true }); }
      else if (n === 'AlternateContent') await runsOf(kid(c, 'Choice') || kid(c, 'Fallback'), base, out, extra);
    }
  }
  async function run(r, base, out, extra) {
    const rPr = kid(r, 'rPr');
    const direct = readRPr(rPr, theme);
    const rs = direct.rStyle ? st.get(direct.rStyle).r : {};
    const fmt = Object.assign({}, base, rs, direct, extra);
    delete fmt.rStyle;
    if (fmt.hidden) return;
    for (const c of kids(r)) {
      const n = c.localName;
      if (n === 'fldChar') {
        const t = attr(c, 'fldCharType');
        if (t === 'begin') field.push('instr'); else if (t === 'separate') field[field.length - 1] = 'result'; else if (t === 'end') field.pop();
        continue;
      }
      if (field.includes('instr')) continue;
      if (n === 't') { let text = c.textContent; if (fmt.caps) text = text.toUpperCase(); if (text) out.push(Object.assign({ text }, clean(fmt))); }
      else if (n === 'tab' || n === 'ptab') out.push({ tab: true });
      else if (n === 'br' || n === 'cr') { if (attr(c, 'type') === 'page') out.push({ pagebreak: true }); else out.push({ br: true }); }
      else if (n === 'noBreakHyphen') out.push(Object.assign({ text: '‑' }, clean(fmt)));
      else if (n === 'softHyphen') out.push({ text: '­' });
      else if (n === 'sym') { const ch = parseInt(attr(c, 'char') || '', 16); if (ch) out.push(Object.assign({ text: O.bulletChar(String.fromCodePoint(ch < 0xF000 ? ch + 0xF000 : ch), attr(c, 'font')) }, clean(fmt))); }
      else if (n === 'drawing') await drawing(c, out, fmt);
      else if (n === 'pict' || n === 'object') {
        const im = first(c, 'imagedata');
        if (im) {
          const style = attr(first(c, 'shape'), 'style') || '';
          const w = O.len((/width:([\d.]+\w+)/.exec(style) || [])[1]), h = O.len((/height:([\d.]+\w+)/.exec(style) || [])[1]);
          const img = await image(O.rid(im), w, h); if (img) out.push({ img });
        }
        for (const tb of all(c, 'txbxContent')) out.push({ blocks: await blocksOf(tb) });
      }
      else if (n === 'footnoteReference') {
        const id = attr(c, 'id'); const note = footnotes.get(id);
        if (note) { notes.push(note); out.push({ text: String(notes.length), sup: true }); }
      }
      else if (n === 'AlternateContent') { const ch = kid(c, 'Choice') || kid(c, 'Fallback'); if (ch) await run(ch, base, out, extra); }
    }
  }
  const clean = f => { const o = {}; for (const k of ['b', 'i', 'u', 's', 'color', 'bg', 'size', 'font', 'sup', 'sub', 'href']) if (f[k]) o[k] = f[k]; if (f.smallCaps && o.size) o.size *= 0.8; return o; };
  async function drawing(d, out) {
    const ext = first(d, 'extent');
    const w = emu(attr(ext, 'cx')), h = emu(attr(ext, 'cy'));
    const blip = first(d, 'blip');
    if (blip) { const img = await image(attr(blip, 'embed'), w, h); if (img) out.push({ img }); }
    const tb = first(d, 'txbxContent');
    if (tb) out.push({ blocks: await blocksOf(tb) });
    else if (!blip && (first(d, 'chart') || first(d, 'relIds'))) out.push({ img: { src: null, w, h, kind: first(d, 'chart') ? 'chart' : 'diagram' } });
  }

  async function paragraph(p) {
    const pPrEl = kid(p, 'pPr');
    const direct = readPPr(pPrEl);
    const sid = attr(kid(pPrEl, 'pStyle'), 'val') || st.defaultPara;
    const sty = st.get(sid);
    const pp = Object.assign({}, st.defP, sty.p, direct);
    const base = Object.assign({}, st.defR, sty.r, readRPr(kid(pPrEl, 'rPr'), theme));
    delete base.rStyle;
    const runs = [];
    await runsOf(p, base, runs, {});
    const bl = { t: 'p', runs: [], align: pp.align, indent: pp.indent, first: pp.first, spaceBefore: pp.spaceBefore, spaceAfter: pp.spaceAfter,
      lineHeight: pp.lineHeight, level: pp.level, bg: pp.bg, size: base.size, style: pp.contextual ? sid || '' : null };
    if (pp.num && pp.num.id !== '0') {
      const l = listLabel(pp.num);
      if (l) { bl.label = l.label; if (bl.indent == null && l.indent != null) bl.indent = l.indent; bl.list = pp.num.lvl; bl.labelFmt = clean(base); }
    }
    const out = [];
    if (pp.pageBreakBefore) out.push({ t: 'pagebreak' });
    let cur = bl;
    for (const r of runs) {
      if (r.pagebreak) { out.push(cur); out.push({ t: 'pagebreak' }); cur = Object.assign({}, bl, { runs: [], label: null }); continue; }
      if (r.blocks) { out.push(cur); out.push(...r.blocks); cur = Object.assign({}, bl, { runs: [], label: null }); continue; }
      cur.runs.push(r);
    }
    if (cur.runs.length || cur === bl || cur.label) out.push(cur);
    return out.filter(b => b.t !== 'p' || b === bl || b.runs.length);
  }
  async function table(tbl) {
    const rows = [];
    const grid = kids(kid(tbl, 'tblGrid'), 'gridCol').map(g => twip(attr(g, 'w')));
    const tblPr = kid(tbl, 'tblPr');
    const bord = kid(tblPr, 'tblBorders');
    const noBorders = bord && kids(bord).length && kids(bord).every(b => ['none', 'nil'].includes(attr(b, 'val')));
    const open = []; // per grid column: the cell that started a vertical merge
    for (const tr of kids(tbl, 'tr')) {
      const row = { cells: [] }; let col = 0;
      const cells = [];
      for (const c of kids(tr)) {
        if (c.localName === 'tc') cells.push(c);
        else if (c.localName === 'sdt') cells.push(...kids(kid(c, 'sdtContent'), 'tc'));
      }
      for (const tc of cells) {
        const tcPr = kid(tc, 'tcPr');
        const span = num(attr(kid(tcPr, 'gridSpan'), 'val'), 1);
        const vm = kid(tcPr, 'vMerge');
        const vmv = vm ? (attr(vm, 'val') || 'continue') : null;
        if (vmv === 'continue' && open[col]) { open[col].rowspan++; col += span; continue; }
        const shd = kid(tcPr, 'shd');
        const cell = { blocks: await blocksOf(tc), colspan: span, rowspan: 1, bg: shd ? O.hex(attr(shd, 'fill')) : null, width: grid.slice(col, col + span).reduce((a, b) => a + b, 0) || null };
        for (let i = 0; i < span; i++) open[col + i] = vmv === 'restart' ? cell : null;
        row.cells.push(cell); col += span;
      }
      rows.push(row);
    }
    return { t: 'table', rows, borders: !noBorders, widths: grid };
  }
  // contextualSpacing: no space between paragraphs of the same style (lists); cells use little spacing
  function tidy(out, inCell) {
    for (let i = 0; i < out.length; i++) {
      const b = out[i], n = out[i + 1];
      if (b.t !== 'p') continue;
      if (b.style != null && n && n.t === 'p' && n.style === b.style) { b.spaceAfter = 0; n.spaceBefore = 0; }
      if (inCell) { b.spaceAfter = Math.min(b.spaceAfter || 0, 2); b.spaceBefore = Math.min(b.spaceBefore || 0, 2); if (b.lineHeight > 1.1) b.lineHeight = 1; }
    }
    return out;
  }
  async function blocksOf(el) {
    const out = [];
    for (const c of kids(el)) {
      const n = c.localName;
      if (n === 'p') out.push(...await paragraph(c));
      else if (n === 'tbl') out.push(await table(c));
      else if (n === 'sdt') out.push(...await blocksOf(kid(c, 'sdtContent')));
      else if (['customXml', 'ins', 'moveTo', 'smartTag'].includes(n)) out.push(...await blocksOf(c));
      else if (n === 'AlternateContent') out.push(...await blocksOf(kid(c, 'Choice') || kid(c, 'Fallback')));
    }
    return tidy(out, el.localName === 'tc');
  }
  async function readNotes(z, part, tag) {
    const map = new Map();
    const d = await z.xml(part);
    if (!d) return map;
    for (const n of kids(d.documentElement, tag)) {
      if (attr(n, 'type') && attr(n, 'type') !== 'normal') continue;
      map.set(attr(n, 'id'), n);
    }
    return map;
  }

  const body = first(doc, 'body');
  const blocks = await blocksOf(body);
  // Footnotes at the end, numbered in the order referenced
  if (notes.length) {
    blocks.push({ t: 'hr' });
    for (let i = 0; i < notes.length; i++) {
      const nb = await blocksOf(notes[i]);
      const p = nb.find(b => b.t === 'p');
      if (p) { p.runs.unshift({ text: (i + 1) + ' ', sup: true }); }
      blocks.push(...nb.map(b => b.t === 'p' ? Object.assign(b, { size: Math.min(b.size || 10, 10), note: true }) : b));
    }
  }
  const sect = kids(body, 'sectPr').pop() || all(body, 'sectPr').pop();
  let page = null;
  if (sect) {
    const sz = kid(sect, 'pgSz'), mar = kid(sect, 'pgMar');
    page = { w: twip(attr(sz, 'w') || 11906), h: twip(attr(sz, 'h') || 16838), mt: twip(attr(mar, 'top') ?? 1417), mr: twip(attr(mar, 'right') ?? 1417),
      mb: twip(attr(mar, 'bottom') ?? 1134), ml: twip(attr(mar, 'left') ?? 1417) };
  }
  return { kind: 'doc', page, blocks, font: st.defR.font || theme.minor || null, size: st.defR.size || 11 };
};

/* ======================= Excel (.xlsx) ======================= */
const INDEXED = ('000000ffffffff000000ff000000ffffff00ff00ff00ffff000000ffffffff000000ff000000ffffff00ff00ff00ffff800000008000000080808000800080008080c0c0c0808080' +
  '9999ff993366ffffccccffff660066ff8080' + '0066ccccccff000080ff00ffffff0000ffff800080800000008080' + '0000ff00ccffccffffccffff99' +
  '99ccffff99cccc99ffffcc993366ff33cccc99cc00ffcc00ff9900ff6600666699969696003366339966003300333300993300993366333399333333').match(/.{6}/g).map(h => '#' + h);
O.INDEXED = INDEXED;

O.readXlsx = async function (zip, opts) {
  const wbPart = zip.has('xl/workbook.xml') ? 'xl/workbook.xml' : (zip.names().find(n => /^xl\/workbook.*\.xml$/i.test(n)) || 'xl/workbook.xml');
  const wb = await zip.xml(wbPart);
  if (!wb) throw O.err('corrupt', 'no workbook.xml');
  const rels = await O.rels(zip, wbPart);
  const relOf = type => [...rels.values()].find(r => r.type === type);
  const theme = await readTheme(zip, relOf('theme') && relOf('theme').target);
  const date1904 = ['1', 'true'].includes(attr(first(wb, 'workbookPr'), 'date1904'));
  // Shared strings
  const strings = [];
  const ssRel = relOf('sharedStrings');
  const ss = await zip.xml(ssRel ? ssRel.target : 'xl/sharedStrings.xml');
  if (ss) for (const si of kids(ss.documentElement, 'si')) strings.push(siText(si));
  // Styles
  const stRel = relOf('styles');
  const sd = await zip.xml(stRel ? stRel.target : 'xl/styles.xml');
  const fmts = new Map(), fonts = [], fills = [], xfs = [];
  const xlColor = el => {
    if (!el) return null;
    let c = null;
    if (attr(el, 'rgb')) c = O.hex(attr(el, 'rgb').slice(-6));
    else if (attr(el, 'theme') != null) { const t = num(attr(el, 'theme'), 0); c = theme[['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'][t]] || null; }
    else if (attr(el, 'indexed') != null) { const i = num(attr(el, 'indexed'), 64); c = i < 64 ? INDEXED[i] : null; }
    const tint = num(attr(el, 'tint'), 0);
    return c && tint ? O.adjust(c, [{ type: 'xlTint', val: tint }]) : c;
  };
  if (sd) {
    for (const f of all(first(sd, 'numFmts'), 'numFmt')) fmts.set(num(attr(f, 'numFmtId')), attr(f, 'formatCode'));
    for (const f of kids(first(sd, 'fonts'), 'font')) {
      const u = kid(f, 'u');
      fonts.push({ b: onOff(kid(f, 'b')) || false, i: onOff(kid(f, 'i')) || false, u: !!u && attr(u, 'val') !== 'none', s: onOff(kid(f, 'strike')) || false,
        color: xlColor(kid(f, 'color')), size: num(attr(kid(f, 'sz'), 'val'), 11) });
    }
    for (const f of kids(first(sd, 'fills'), 'fill')) {
      const p = kid(f, 'patternFill');
      fills.push(p && attr(p, 'patternType') && attr(p, 'patternType') !== 'none' ? xlColor(kid(p, 'fgColor')) || xlColor(kid(p, 'bgColor')) : null);
    }
    for (const x of kids(first(sd, 'cellXfs'), 'xf')) {
      const al = kid(x, 'alignment');
      xfs.push({ fmt: num(attr(x, 'numFmtId'), 0), font: num(attr(x, 'fontId'), 0), fill: num(attr(x, 'fillId'), 0),
        align: al ? attr(al, 'horizontal') : null, wrap: al ? attr(al, 'wrapText') === '1' || attr(al, 'wrapText') === 'true' : false });
    }
  }
  const defaultSize = (fonts[0] && fonts[0].size) || 11;
  const sheets = [];
  for (const s of all(first(wb, 'sheets'), 'sheet')) {
    const r = rels.get(O.rid(s));
    const sheet = { name: attr(s, 'name') || '', rows: [], cols: [], merges: [], hidden: (attr(s, 'state') || 'visible') !== 'visible' };
    sheets.push(sheet);
    if (!r || r.type !== 'worksheet') { sheet.unsupported = r ? r.type : 'missing'; continue; }
    const ws = await zip.xml(r.target);
    if (!ws) continue;
    readSheet(ws, sheet);
  }
  function readSheet(ws, sheet) {
    const { rows: maxR, cols: maxC } = O.LIMITS;
    const fmtW = num(attr(first(ws, 'sheetFormatPr'), 'defaultColWidth'), null);
    sheet.defaultCol = fmtW ? fmtW * 7 + 5 : 64;
    for (const c of all(first(ws, 'cols'), 'col')) {
      const w = num(attr(c, 'width'), null), hidden = attr(c, 'hidden') === '1';
      for (let i = num(attr(c, 'min'), 1); i <= Math.min(num(attr(c, 'max'), 1), maxC); i++) sheet.cols[i - 1] = hidden ? 0 : w != null ? Math.round(w * 7 + 5) : null;
    }
    let rIdx = -1;
    for (const row of all(first(ws, 'sheetData'), 'row')) {
      rIdx = attr(row, 'r') ? num(attr(row, 'r')) - 1 : rIdx + 1;
      if (rIdx >= maxR) { sheet.truncated = true; break; }
      if (attr(row, 'hidden') === '1') continue;
      let cIdx = -1;
      for (const c of kids(row, 'c')) {
        const ref = O.cellRef(attr(c, 'r'));
        cIdx = ref ? ref.c : cIdx + 1;
        if (cIdx >= maxC) { sheet.truncated = true; continue; }
        const cell = readCell(c);
        if (!cell) continue;
        (sheet.rows[rIdx] ||= [])[cIdx] = cell;
      }
    }
    for (const m of all(first(ws, 'mergeCells'), 'mergeCell')) {
      const [a, b] = (attr(m, 'ref') || '').split(':').map(O.cellRef);
      if (a && b && a.r < maxR && a.c < maxC) sheet.merges.push({ r: a.r, c: a.c, rs: b.r - a.r + 1, cs: b.c - a.c + 1 });
    }
    if (first(ws, 'drawing')) sheet.drawings = true;
  }
  function readCell(c) {
    const t = attr(c, 't') || 'n';
    const xf = xfs[num(attr(c, 's'), 0)] || { fmt: 0, font: 0, fill: 0 };
    const v = kid(c, 'v');
    let text = null, isNum = false;
    if (t === 's') text = v ? strings[num(v.textContent, 0)] ?? '' : '';
    else if (t === 'inlineStr') text = siText(kid(c, 'is'));
    else if (t === 'str') text = v ? v.textContent : '';
    else if (t === 'b') text = v ? (v.textContent === '1' ? (opts.trueText || 'TRUE') : (opts.falseText || 'FALSE')) : '';
    else if (t === 'e') text = v ? v.textContent : '';
    else if (t === 'd') { text = v ? new Date(v.textContent).toLocaleDateString(opts.locale) : ''; isNum = true; }
    else if (v) {
      const n = Number(v.textContent);
      const code = fmts.get(xf.fmt) || O.builtinFormat(xf.fmt);
      text = Number.isFinite(n) ? O.formatNumber(n, code, opts.locale, date1904) : v.textContent;
      isNum = true;
    }
    const font = fonts[xf.font] || {};
    const bg = fills[xf.fill] || null;
    if ((text == null || text === '') && !bg) return null;
    const cell = { v: text || '' };
    if (isNum) cell.n = true;
    if (font.b) cell.b = true; if (font.i) cell.i = true; if (font.u) cell.u = true; if (font.s) cell.s = true;
    if (font.color && font.color !== '#000000') cell.color = font.color;
    if (font.size && font.size !== defaultSize) cell.size = font.size;
    if (bg) cell.bg = bg;
    if (xf.align && xf.align !== 'general') cell.align = { centerContinuous: 'center', distributed: 'justify', fill: 'left' }[xf.align] || xf.align;
    if (xf.wrap) cell.wrap = true;
    return cell;
  }
  return { kind: 'sheet', sheets, size: defaultSize };
};
function siText(si) {
  if (!si) return '';
  let s = '';
  for (const c of kids(si)) {
    if (c.localName === 't') s += c.textContent;
    else if (c.localName === 'r') s += all(c, 't').map(x => x.textContent).join('');
  }
  return s.replace(/_x([0-9A-F]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/* ======================= PowerPoint (.pptx) ======================= */
O.readPptx = async function (zip, media) {
  const presPart = 'ppt/presentation.xml';
  const pres = await zip.xml(presPart);
  if (!pres) throw O.err('corrupt', 'no presentation.xml');
  const prels = await O.rels(zip, presPart);
  const sz = first(pres, 'sldSz');
  const W = emu(attr(sz, 'cx') || 9144000), H = emu(attr(sz, 'cy') || 6858000);
  const defaultTextStyle = first(pres, 'defaultTextStyle');
  const imgCache = new Map();
  const parts = new Map(); // part → {doc, rels}
  async function load(part) {
    if (!parts.has(part)) parts.set(part, (async () => ({ doc: await zip.xml(part), rels: await O.rels(zip, part) }))());
    return parts.get(part);
  }
  async function image(relsMap, rid) {
    const r = relsMap.get(rid);
    if (!r || r.external) return null;
    if (!imgCache.has(r.target)) { const b = await zip.bytes(r.target); imgCache.set(r.target, b ? media.url(b, r.target) : null); }
    return imgCache.get(r.target);
  }
  const relTarget = (relsMap, type) => { const r = [...relsMap.values()].find(x => x.type === type); return r && r.target; };

  const themes = new Map();
  async function themeFor(masterPart, mrels) {
    if (!masterPart) return DEFAULT_THEME;
    if (!themes.has(masterPart)) themes.set(masterPart, readTheme(zip, relTarget(mrels, 'theme')));
    return themes.get(masterPart);
  }

  // Placeholder lookup on layout / master: same idx, else same type
  function findPh(src, ph) {
    if (!src || !src.doc || !ph) return null;
    const type = ph.type || 'body', idx = ph.idx;
    const list = all(path(first(src.doc, 'cSld'), 'spTree'), 'sp').map(sp => ({ sp, ph: first(kid(sp, 'nvSpPr'), 'ph') })).filter(x => x.ph);
    const norm = t => t === 'ctrTitle' ? 'title' : t === 'subTitle' || t === 'obj' ? 'body' : t;
    return (idx != null && list.find(x => attr(x.ph, 'idx') === idx && (attr(x.ph, 'type') || 'body') !== 'title' === (type !== 'title' && type !== 'ctrTitle')))
      || list.find(x => (attr(x.ph, 'type') || 'body') === type)
      || list.find(x => norm(attr(x.ph, 'type') || 'body') === norm(type))
      || null;
  }
  const phInfo = sp => { const ph = first(kid(sp, 'nvSpPr') || kid(sp, 'nvPicPr') || kid(sp, 'nvGraphicFramePr'), 'ph'); return ph ? { type: attr(ph, 'type') || (attr(ph, 'idx') != null ? 'body' : 'body'), idx: attr(ph, 'idx') } : null; };
  function xfrmOf(el) {
    const x = path(el, 'spPr', 'xfrm') || path(el, 'xfrm') || path(el, 'grpSpPr', 'xfrm');
    if (!x) return null;
    const off = kid(x, 'off'), ext = kid(x, 'ext');
    if (!off || !ext) return null;
    return { x: emu(attr(off, 'x')), y: emu(attr(off, 'y')), w: emu(attr(ext, 'cx')), h: emu(attr(ext, 'cy')), rot: num(attr(x, 'rot'), 0) / 60000,
      flipH: attr(x, 'flipH') === '1', flipV: attr(x, 'flipV') === '1' };
  }

  async function shapes(tree, ctx, src, out, group, inherited) {
    for (const el of kids(tree)) {
      const n = el.localName;
      if (n === 'AlternateContent') { await shapes(kid(el, 'Choice') || kid(el, 'Fallback'), ctx, src, out, group, inherited); continue; }
      if (inherited && (n === 'sp' || n === 'pic') && phInfo(el)) continue; // placeholders of layout/master are only templates
      let item = null;
      if (n === 'sp' || n === 'cxnSp') item = await shape(el, ctx, src);
      else if (n === 'pic') item = await picture(el, ctx, src);
      else if (n === 'graphicFrame') item = await frame(el, ctx, src);
      else if (n === 'grpSp') {
        const gx = xfrmOf(el); const x = path(el, 'grpSpPr', 'xfrm');
        const ch = { x: emu(attr(kid(x, 'chOff'), 'x')), y: emu(attr(kid(x, 'chOff'), 'y')), w: emu(attr(kid(x, 'chExt'), 'cx')), h: emu(attr(kid(x, 'chExt'), 'cy')) };
        const inner = [];
        await shapes(el, ctx, src, inner, null, inherited);
        if (gx) {
          const sx = ch.w ? gx.w / ch.w : 1, sy = ch.h ? gx.h / ch.h : 1;
          for (const it of inner) { it.x = gx.x + (it.x - ch.x) * sx; it.y = gx.y + (it.y - ch.y) * sy; it.w *= sx; it.h *= sy; }
        }
        if (group) group.push(...inner);
        out.push(...inner);
        continue;
      }
      if (item) out.push(item);
    }
  }
  function phXfrm(el, ctx) {
    let x = xfrmOf(el);
    const ph = phInfo(el);
    if (!x && ph) {
      const l = findPh(ctx.L, ph); x = l && xfrmOf(l.sp);
      if (!x) { const lph = l ? phInfo(l.sp) : ph; const m = findPh(ctx.M, lph || ph); x = m && xfrmOf(m.sp); }
    }
    return x;
  }
  async function shape(el, ctx, src) {
    const ph = phInfo(el);
    const x = phXfrm(el, ctx);
    if (!x) return null;
    const spPr = kid(el, 'spPr'), style = kid(el, 'style');
    const item = Object.assign({}, x);
    const geom = path(spPr, 'prstGeom');
    item.geom = geom ? attr(geom, 'prst') : (kid(spPr, 'custGeom') ? 'rect' : 'rect');
    if (el.localName === 'cxnSp') item.geom = 'line';
    const fill = fillOf(spPr, ctx, style);
    if (fill && fill.img) item.img = await image(src.rels, fill.img); else if (fill) item.fill = fill;
    item.line = lineOf(spPr, ctx, style);
    const tx = kid(el, 'txBody');
    if (tx) item.text = await textBody(tx, ctx, ph, src, style);
    if (!item.fill && !item.img && !item.line && !(item.text && item.text.blocks.some(b => b.runs.length))) return null;
    return item;
  }
  function fillOf(spPr, ctx, style) {
    if (!spPr) return null;
    if (kid(spPr, 'noFill')) return null;
    const sf = kid(spPr, 'solidFill'); if (sf) return dmlColor(sf, ctx.theme, ctx.clrMap);
    const gf = kid(spPr, 'gradFill'); if (gf) { const gs = all(gf, 'gs'); return dmlColor(gs[Math.floor(gs.length / 2)] || gs[0], ctx.theme, ctx.clrMap); }
    const bf = kid(spPr, 'blipFill'); if (bf) return { img: attr(first(bf, 'blip'), 'embed') };
    const fr = kid(style, 'fillRef'); if (fr && attr(fr, 'idx') !== '0') return dmlColor(fr, ctx.theme, ctx.clrMap);
    return null;
  }
  function lineOf(spPr, ctx, style) {
    const ln = kid(spPr, 'ln');
    if (ln && kid(ln, 'noFill')) return null;
    let color = ln && dmlColor(kid(ln, 'solidFill'), ctx.theme, ctx.clrMap);
    const lr = kid(style, 'lnRef');
    if (!color && lr && attr(lr, 'idx') !== '0') color = dmlColor(lr, ctx.theme, ctx.clrMap);
    if (!color) return null;
    return { color, width: Math.max(1, emu(attr(ln, 'w') || 12700)) };
  }
  async function picture(el, ctx, src) {
    const x = phXfrm(el, ctx);
    if (!x) return null;
    const blip = first(kid(el, 'blipFill'), 'blip');
    const img = blip ? await image(src.rels, attr(blip, 'embed')) : null;
    return Object.assign({}, x, img ? { img } : { placeholder: 'image' });
  }
  async function frame(el, ctx, src) {
    const x = phXfrm(el, ctx);
    if (!x) return null;
    const tbl = first(el, 'tbl');
    if (tbl) {
      const widths = all(kid(tbl, 'tblGrid'), 'gridCol').map(g => emu(attr(g, 'w')));
      const rows = [];
      for (const tr of kids(tbl, 'tr')) {
        const row = { cells: [], h: emu(attr(tr, 'h')) };
        for (const tc of kids(tr, 'tc')) {
          if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') continue;
          const tcPr = kid(tc, 'tcPr');
          const tb = kid(tc, 'txBody');
          const text = tb ? await textBody(tb, ctx, null, src, null, true) : { blocks: [] };
          row.cells.push({ blocks: text.blocks, colspan: num(attr(tc, 'gridSpan'), 1), rowspan: num(attr(tc, 'rowSpan'), 1), bg: fillOf(tcPr, ctx) });
        }
        rows.push(row);
      }
      return Object.assign({}, x, { table: { t: 'table', rows, widths, borders: true } });
    }
    const uri = attr(first(el, 'graphicData'), 'uri') || '';
    return Object.assign({}, x, { placeholder: /chart/.test(uri) ? 'chart' : /diagram/.test(uri) ? 'diagram' : 'object' });
  }

  // Text: run/paragraph properties through the inheritance chain (shape lstStyle → layout ph → master ph → master txStyles → defaults)
  function lvlPr(lst, lvl) { return lst ? kid(lst, `lvl${lvl + 1}pPr`) : null; }
  function chainFor(ph, ctx, tx) {
    const chain = [];
    chain.push(kid(tx, 'lstStyle'));
    if (ph) {
      const l = findPh(ctx.L, ph); if (l) chain.push(path(l.sp, 'txBody', 'lstStyle'));
      const m = findPh(ctx.M, l ? phInfo(l.sp) || ph : ph); if (m) chain.push(path(m.sp, 'txBody', 'lstStyle'));
      const ts = first(ctx.M.doc, 'txStyles');
      const t = ph.type;
      chain.push(kid(ts, t === 'title' || t === 'ctrTitle' ? 'titleStyle' : ['body', 'subTitle', 'obj'].includes(t) ? 'bodyStyle' : 'otherStyle'));
    } else {
      chain.push(kid(first(ctx.M.doc, 'txStyles'), 'otherStyle'));
    }
    chain.push(defaultTextStyle);
    return chain.filter(Boolean);
  }
  async function textBody(tx, ctx, ph, src, style, inTable) {
    const bodyPr = kid(tx, 'bodyPr');
    // bodyPr inherits too (anchor, insets)
    let anchor = attr(bodyPr, 'anchor'), insets = ['tIns', 'rIns', 'bIns', 'lIns'].map(k => attr(bodyPr, k));
    if (ph) for (const src2 of [findPh(ctx.L, ph), findPh(ctx.M, ph)]) {
      const b = src2 && path(src2.sp, 'txBody', 'bodyPr');
      if (!b) continue;
      if (!anchor) anchor = attr(b, 'anchor');
      insets = insets.map((v, i) => v ?? attr(b, ['tIns', 'rIns', 'bIns', 'lIns'][i]));
    }
    const fit = first(bodyPr, 'normAutofit');
    const scale = fit ? num(attr(fit, 'fontScale'), 100000) / 100000 : 1;
    const chain = chainFor(ph, ctx, tx);
    const fontRefColor = style ? dmlColor(kid(style, 'fontRef'), ctx.theme, ctx.clrMap) : null;
    const blocks = [];
    const autoNum = new Map();
    for (const p of kids(tx, 'p')) {
      const pPr = kid(p, 'pPr');
      const lvl = num(attr(pPr, 'lvl'), 0);
      const levels = [pPr, ...chain.map(c => lvlPr(c, lvl))].filter(Boolean);
      const pick = name => { for (const l of levels) { const v = attr(l, name); if (v != null) return v; } return null; };
      const pickKid = name => { for (const l of levels) { const v = kid(l, name); if (v) return v; } return null; };
      const defRPrs = levels.map(l => kid(l, 'defRPr')).filter(Boolean);
      // The shape's own settings come before its style's font color (fontRef), the inherited ones after it
      const ownDefs = [kid(pPr, 'defRPr'), kid(lvlPr(kid(tx, 'lstStyle'), lvl), 'defRPr')].filter(Boolean);
      const bl = { t: 'p', runs: [], align: { ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[pick('algn')] || null };
      const marL = pick('marL'), ind = pick('indent');
      if (marL != null) bl.indent = emu(marL);
      if (ind != null) bl.first = emu(ind);
      const sb = pickKid('spcBef'), sa = pickKid('spcAft'), ls = pickKid('lnSpc');
      if (sb && first(sb, 'spcPts')) bl.spaceBefore = num(attr(first(sb, 'spcPts'), 'val'), 0) / 100 * 4 / 3;
      if (sa && first(sa, 'spcPts')) bl.spaceAfter = num(attr(first(sa, 'spcPts'), 'val'), 0) / 100 * 4 / 3;
      if (ls && first(ls, 'spcPct')) bl.lineHeight = num(attr(first(ls, 'spcPct'), 'val'), 100000) / 100000;
      const runFmt = rPr => {
        const list = [rPr, ...defRPrs].filter(Boolean);
        const pa = name => { for (const l of list) { const v = attr(l, name); if (v != null) return v; } return null; };
        const pk = name => { for (const l of list) { const v = kid(l, name); if (v) return v; } return null; };
        const f = {};
        const szv = pa('sz'); f.size = (szv ? num(szv, 1800) / 100 : (inTable ? 18 : 18)) * scale;
        if (pa('b') === '1') f.b = true;
        if (pa('i') === '1') f.i = true;
        const u = pa('u'); if (u && u !== 'none') f.u = true;
        const st = pa('strike'); if (st && st !== 'noStrike') f.s = true;
        const bl2 = num(pa('baseline'), 0); if (bl2 > 0) f.sup = true; else if (bl2 < 0) f.sub = true;
        const ownFill = [rPr, ...ownDefs].map(l => kid(l, 'solidFill')).find(Boolean);
        const fill = ownFill || (fontRefColor ? null : pk('solidFill'));
        f.color = (fill && dmlColor(fill, ctx.theme, ctx.clrMap)) || fontRefColor || ctx.theme[ctx.clrMap.tx1 || 'dk1'] || '#000000';
        const latin = pk('latin'); const tf = latin && attr(latin, 'typeface');
        if (tf) f.font = tf === '+mj-lt' ? ctx.theme.major : tf === '+mn-lt' ? ctx.theme.minor : tf;
        else f.font = ph && (ph.type === 'title' || ph.type === 'ctrTitle') ? ctx.theme.major : ctx.theme.minor;
        const hl = first(rPr, 'hlinkClick');
        if (hl) { const r = src.rels.get(O.rid(hl)); const h = r && r.external ? O.safeHref(r.target) : null; if (h) f.href = h; }
        return f;
      };
      for (const r of kids(p)) {
        if (r.localName === 'r' || r.localName === 'fld') { const t = kid(r, 't'); if (t && t.textContent) bl.runs.push(Object.assign({ text: t.textContent }, runFmt(kid(r, 'rPr')))); }
        else if (r.localName === 'br') bl.runs.push({ br: true });
      }
      const endFmt = runFmt(kid(p, 'endParaRPr'));
      bl.size = (bl.runs.find(r => r.size) || endFmt).size;
      // Bullets (only for paragraphs with text)
      if (bl.runs.some(r => r.text && r.text.trim())) {
        const buNone = pickKid('buNone'), buChar = pickKid('buChar'), buAuto = pickKid('buAutoNum');
        const firstBu = levels.find(l => kid(l, 'buNone') || kid(l, 'buChar') || kid(l, 'buAutoNum'));
        if (firstBu && !kid(firstBu, 'buNone') && !(buNone && kid(firstBu, 'buNone'))) {
          if (kid(firstBu, 'buChar')) bl.label = O.bulletChar(attr(kid(firstBu, 'buChar'), 'char'), attr(kid(firstBu, 'buFont'), 'typeface') || attr(pickKid('buFont'), 'typeface'));
          else if (kid(firstBu, 'buAutoNum')) {
            const a = kid(firstBu, 'buAutoNum'); const type = attr(a, 'type') || 'arabicPeriod';
            const n = (autoNum.get(lvl) ?? (num(attr(a, 'startAt'), 1) - 1)) + 1; autoNum.set(lvl, n);
            const fmt = /alphaLc/.test(type) ? 'a' : /alphaUc/.test(type) ? 'A' : /romanLc/.test(type) ? 'i' : /romanUc/.test(type) ? 'I' : '1';
            const s = O.listNumber(n, fmt);
            bl.label = /ParenBoth/.test(type) ? `(${s})` : /ParenR/.test(type) ? `${s})` : /Plain/.test(type) ? s : `${s}.`;
          }
          const bc = pickKid('buClr');
          bl.labelFmt = { color: (bc && dmlColor(bc, ctx.theme, ctx.clrMap)) || (bl.runs[0] && bl.runs[0].color), size: bl.size };
        }
        void buChar; void buAuto;
      }
      blocks.push(bl);
    }
    const ins = insets.map((v, i) => v != null ? emu(v) : (i % 2 ? 9.6 : 4.8));
    return { blocks, anchor: { ctr: 'center', b: 'bottom' }[anchor] || 'top', inset: ins, vert: attr(bodyPr, 'vert') && attr(bodyPr, 'vert') !== 'horz', wrap: attr(bodyPr, 'wrap') !== 'none' };
  }

  const slides = [];
  for (const id of all(first(pres, 'sldIdLst'), 'sldId')) {
    const r = prels.get(O.rid(id));
    if (!r) continue;
    const s = await load(r.target);
    if (!s.doc) continue;
    const layoutPart = relTarget(s.rels, 'slideLayout');
    const L = layoutPart ? await load(layoutPart) : { doc: null, rels: new Map() };
    const masterPart = relTarget(L.rels, 'slideMaster');
    const M = masterPart ? await load(masterPart) : { doc: null, rels: new Map() };
    const theme = await themeFor(masterPart, M.rels);
    const clrMap = {};
    const cm = first(M.doc, 'clrMap');
    if (cm) for (const a of cm.attributes) clrMap[a.localName] = a.value;
    const ovr = first(L.doc, 'clrMapOvr') && first(first(L.doc, 'clrMapOvr'), 'overrideClrMapping');
    if (ovr) for (const a of ovr.attributes) clrMap[a.localName] = a.value;
    const ctx = { theme, clrMap, L, M, s };
    const slide = { items: [], notes: '', hidden: attr(s.doc.documentElement, 'show') === '0' };
    // Background: slide → layout → master
    for (const src of [s, L, M]) {
      const bg = first(src.doc, 'bg');
      if (!bg) continue;
      const bgPr = kid(bg, 'bgPr'), ref = kid(bg, 'bgRef');
      if (bgPr) {
        const sf = kid(bgPr, 'solidFill'), gf = kid(bgPr, 'gradFill'), bf = kid(bgPr, 'blipFill');
        if (sf) slide.bg = dmlColor(sf, theme, clrMap);
        else if (gf) slide.bg = dmlColor(first(gf, 'gs'), theme, clrMap);
        else if (bf) slide.bgImg = await image(src.rels, attr(first(bf, 'blip'), 'embed'));
      } else if (ref) slide.bg = dmlColor(ref, theme, clrMap);
      break;
    }
    if (!slide.bg && !slide.bgImg) slide.bg = theme[clrMap.bg1 || 'lt1'] || '#ffffff';
    // Shapes of master and layout (not placeholders), then the slide
    const showMaster = attr(s.doc.documentElement, 'showMasterSp') !== '0' && attr(L.doc && L.doc.documentElement, 'showMasterSp') !== '0';
    if (showMaster && M.doc) await shapes(path(first(M.doc, 'cSld'), 'spTree'), ctx, M, slide.items, null, true);
    if (L.doc) await shapes(path(first(L.doc, 'cSld'), 'spTree'), ctx, L, slide.items, null, true);
    await shapes(path(first(s.doc, 'cSld'), 'spTree'), ctx, s, slide.items, null, false);
    // Speaker notes
    const notesPart = relTarget(s.rels, 'notesSlide');
    if (notesPart) {
      const N = await load(notesPart);
      const texts = [];
      for (const sp of all(N.doc, 'sp')) {
        const ph = first(sp, 'ph');
        if (ph && attr(ph, 'type') === 'body') texts.push(all(sp, 'p').map(p => all(p, 't').map(t => t.textContent).join('')).join('\n'));
      }
      slide.notes = texts.join('\n').trim();
    }
    slides.push(slide);
  }
  return { kind: 'slides', w: W, h: H, slides };
};
})();
