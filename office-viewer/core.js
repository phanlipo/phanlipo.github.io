/* Office viewer – shared helpers without page DOM (only DOMParser, TextDecoder, DecompressionStream).
   window.Office collects the readers (ooxml.js, odf.js, legacy.js) and these helpers; see README.md.
   Errors the page translates are thrown as Error with .code (e.g. 'encrypted', 'unknown', 'oldBrowser'). */
(function(){
'use strict';
const Office = window.Office = window.Office || {};

const err = (code, msg) => Object.assign(new Error(msg || code), { code });
Office.err = err;

/* ---------- Limits (protect phones from zip bombs and huge sheets) ---------- */
Office.LIMITS = { entry: 150 * 1024 * 1024, total: 400 * 1024 * 1024, rows: 5000, cols: 200 };

/* ---------- ZIP (OOXML and ODF are ZIP containers) ----------
   Reads the central directory; deflate via DecompressionStream('deflate-raw') – no library.
   Part names are matched case-insensitively (OOXML part names are). */
function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
Office.u16 = u16; Office.u32 = u32;

Office.isZip = b => b.length > 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04;

Office.openZip = function (bytes) {
  const b = bytes;
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4B && b[i + 2] === 0x05 && b[i + 3] === 0x06) { eocd = i; break; }
  }
  if (eocd < 0) throw err('corrupt', 'zip: no end of central directory');
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const entries = new Map();
  const utf8 = new TextDecoder('utf-8');
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10), csize = u32(b, p + 20), size = u32(b, p + 24);
    const nlen = u16(b, p + 28), xlen = u16(b, p + 30), clen = u16(b, p + 32), off = u32(b, p + 42);
    const name = utf8.decode(b.subarray(p + 46, p + 46 + nlen)).replace(/^\/+/, '');
    entries.set(name.toLowerCase(), { name, method, csize, size, off });
    p += 46 + nlen + xlen + clen;
  }
  let total = 0;
  async function bytesOf(name) {
    const e = entries.get(String(name).replace(/^\/+/, '').toLowerCase());
    if (!e) return null;
    if (e.size > Office.LIMITS.entry) throw err('tooBig', 'zip entry too big');
    const lo = e.off;
    if (u32(b, lo) !== 0x04034b50) throw err('corrupt', 'zip: bad local header');
    const start = lo + 30 + u16(b, lo + 26) + u16(b, lo + 28);
    const data = b.subarray(start, start + e.csize);
    if (e.method === 0) return data;
    if (e.method !== 8) throw err('corrupt', 'zip: method ' + e.method);
    if (typeof DecompressionStream === 'undefined') throw err('oldBrowser', 'no DecompressionStream');
    const out = await inflate(data, Office.LIMITS.entry);
    total += out.length;
    if (total > Office.LIMITS.total) throw err('tooBig', 'zip total too big');
    return out;
  }
  return {
    names: () => [...entries.values()].map(e => e.name),
    has: name => entries.has(String(name).replace(/^\/+/, '').toLowerCase()),
    bytes: bytesOf,
    async text(name) { const d = await bytesOf(name); return d ? new TextDecoder('utf-8').decode(d) : null; },
    async xml(name) { const s = await this.text(name); return s == null ? null : Office.parseXml(s); },
  };
};

async function inflate(data, max) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(data).catch(() => {});
  writer.close().catch(() => {});
  const reader = ds.readable.getReader();
  const parts = []; let len = 0;
  for (;;) {
    let r;
    try { r = await reader.read(); } catch (e) { if (len) break; throw err('corrupt', 'inflate: ' + e.message); }
    if (r.done) break;
    parts.push(r.value); len += r.value.length;
    if (len > max) { reader.cancel().catch(() => {}); throw err('tooBig', 'inflated entry too big'); }
  }
  const out = new Uint8Array(len); let o = 0;
  for (const part of parts) { out.set(part, o); o += part.length; }
  return out;
}

/* ---------- Compound File Binary (old .doc/.xls/.ppt, encrypted OOXML) ---------- */
Office.isCfb = b => b.length > 512 && u32(b, 0) === 0xE011CFD0 && u32(b, 4) === 0xE11AB1A1;

Office.openCfb = function (b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ssz = 1 << dv.getUint16(0x1E, true), mssz = 1 << dv.getUint16(0x20, true);
  const nFat = dv.getUint32(0x2C, true), dirStart = dv.getInt32(0x30, true);
  const cutoff = dv.getUint32(0x38, true), miniFatStart = dv.getInt32(0x3C, true);
  let difatSec = dv.getInt32(0x44, true);
  const secOff = s => (s + 1) * ssz;
  const fatSecs = [];
  for (let i = 0; i < 109 && fatSecs.length < nFat; i++) { const s = dv.getInt32(0x4C + i * 4, true); if (s >= 0) fatSecs.push(s); }
  for (let guard = 0; difatSec >= 0 && fatSecs.length < nFat && guard < 10000; guard++) {
    const o = secOff(difatSec);
    if (o + ssz > b.length) break;
    for (let i = 0; i < ssz / 4 - 1 && fatSecs.length < nFat; i++) { const s = dv.getInt32(o + i * 4, true); if (s >= 0) fatSecs.push(s); }
    difatSec = dv.getInt32(o + ssz - 4, true);
  }
  const fat = [];
  for (const s of fatSecs) { const o = secOff(s); for (let i = 0; i < ssz / 4 && o + i * 4 + 4 <= b.length; i++) fat.push(dv.getInt32(o + i * 4, true)); }
  const chain = (start, table) => {
    const out = []; const seen = new Set();
    for (let s = start; s >= 0 && s < table.length && !seen.has(s); s = table[s]) { seen.add(s); out.push(s); }
    return out;
  };
  const readChain = (start, size) => {
    const secs = chain(start, fat);
    const out = new Uint8Array(Math.min(size, secs.length * ssz));
    let o = 0;
    for (const s of secs) { if (o >= out.length) break; const from = secOff(s); const n = Math.min(ssz, out.length - o); out.set(b.subarray(from, from + n), o); o += n; }
    return out;
  };
  // Directory
  const dirBytes = readChain(dirStart, chain(dirStart, fat).length * ssz);
  const dirs = [];
  for (let o = 0; o + 128 <= dirBytes.length; o += 128) {
    const nl = dirBytes[o + 0x40] | (dirBytes[o + 0x41] << 8);
    const name = new TextDecoder('utf-16le').decode(dirBytes.subarray(o, o + Math.max(0, Math.min(64, nl) - 2)));
    const type = dirBytes[o + 0x42];
    const start = (dirBytes[o + 0x74] | (dirBytes[o + 0x75] << 8) | (dirBytes[o + 0x76] << 16) | (dirBytes[o + 0x77] << 24));
    const size = u32(dirBytes, o + 0x78);
    dirs.push({ name, type, start, size });
  }
  const root = dirs[0] || { start: -2, size: 0 };
  let mini = null, miniFat = null;
  const miniStream = () => {
    if (!mini) {
      mini = readChain(root.start, root.size);
      const mf = readChain(miniFatStart, chain(miniFatStart, fat).length * ssz);
      miniFat = []; for (let i = 0; i + 4 <= mf.length; i += 4) miniFat.push((mf[i] | (mf[i + 1] << 8) | (mf[i + 2] << 16) | (mf[i + 3] << 24)));
    }
    return mini;
  };
  return {
    names: () => dirs.filter(d => d.type === 2).map(d => d.name),
    has: name => dirs.some(d => d.type === 2 && d.name.toLowerCase() === name.toLowerCase()),
    stream(name) {
      const d = dirs.find(x => x.type === 2 && x.name.toLowerCase() === name.toLowerCase());
      if (!d) return null;
      if (d.size > Office.LIMITS.entry) throw err('tooBig', 'cfb stream too big');
      if (d.size < cutoff) {
        const m = miniStream();
        const secs = chain(d.start, miniFat);
        const out = new Uint8Array(Math.min(d.size, secs.length * mssz)); let o = 0;
        for (const s of secs) { if (o >= out.length) break; const n = Math.min(mssz, out.length - o); out.set(m.subarray(s * mssz, s * mssz + n), o); o += n; }
        return out;
      }
      return readChain(d.start, d.size);
    },
  };
};

/* ---------- XML helpers (namespace-agnostic: OOXML/ODF prefixes are conventions, not guaranteed) ---------- */
Office.parseXml = function (s) {
  const doc = new DOMParser().parseFromString(s, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length && !doc.documentElement) throw err('corrupt', 'xml');
  return doc;
};
// Direct children with this local name (or all element children without a name)
Office.kids = (el, name) => {
  const out = [];
  if (!el) return out;
  for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (!name || c.localName === name) out.push(c);
  return out;
};
Office.kid = (el, name) => {
  if (!el) return null;
  for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c;
  return null;
};
// Path of local names: path(el, 'spPr', 'xfrm', 'off')
Office.path = (el, ...names) => { for (const n of names) { el = Office.kid(el, n); if (!el) return null; } return el; };
Office.all = (el, name) => el ? [...el.getElementsByTagNameNS('*', name)] : [];
Office.first = (el, name) => el ? el.getElementsByTagNameNS('*', name)[0] || null : null;
// Attribute by local name (any prefix)
Office.attr = (el, name) => {
  if (!el || !el.attributes) return null;
  const a = el.attributes;
  for (let i = 0; i < a.length; i++) if (a[i].localName === name) return a[i].value;
  return null;
};
// Relationship id (r:id) – not the plain id attribute some elements have as well (<p:sldId id="256" r:id="rId2">)
Office.rid = el => {
  if (!el || !el.attributes) return null;
  for (const a of el.attributes) if (a.localName === 'id' && a.namespaceURI && /relationships/.test(a.namespaceURI)) return a.value;
  return Office.attr(el, 'id');
};
Office.num = (v, d = null) => { if (v == null || v === '') return d; const n = Number(v); return Number.isFinite(n) ? n : d; };
// OOXML on/off properties: <w:b/>, <w:b w:val="0"/>, <w:b w:val="false"/>
Office.onOff = el => { if (!el) return null; const v = Office.attr(el, 'val'); return !(v === '0' || v === 'false' || v === 'off' || v === 'none'); };

/* ---------- Relationships (OOXML) ---------- */
Office.dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
Office.resolve = (base, target) => {
  if (!target) return '';
  if (target.startsWith('/')) return target.slice(1);
  const parts = (Office.dirOf(base) + target).split('/'); const out = [];
  for (const p of parts) { if (p === '..') out.pop(); else if (p !== '.' && p !== '') out.push(p); }
  return out.join('/');
};
Office.rels = async function (zip, part) {
  const relsPath = Office.dirOf(part) + '_rels/' + part.slice(Office.dirOf(part).length) + '.rels';
  const doc = await zip.xml(relsPath);
  const map = new Map();
  if (!doc) return map;
  for (const r of Office.all(doc, 'Relationship')) {
    const external = Office.attr(r, 'TargetMode') === 'External';
    const target = Office.attr(r, 'Target') || '';
    map.set(Office.attr(r, 'Id'), { type: (Office.attr(r, 'Type') || '').replace(/.*\//, ''), external, target: external ? target : Office.resolve(part, target) });
  }
  return map;
};

/* ---------- Units → CSS px (96 dpi) ---------- */
Office.emu = v => (Number(v) || 0) / 9525;
Office.twip = v => (Number(v) || 0) / 15;
Office.len = s => { // ODF/CSS length: "2.5cm", "12pt", "0.5in", "10mm", "3px"
  const m = /^(-?[\d.]+)\s*(cm|mm|in|pt|pc|px|em)?$/.exec(String(s || '').trim());
  if (!m) return null;
  const n = parseFloat(m[1]);
  return n * ({ cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 4 / 3, pc: 16, px: 1, em: 16 }[m[2] || 'px']);
};

/* ---------- Safe values for the renderer ---------- */
Office.hex = v => { const m = /^#?([0-9a-f]{6})$/i.exec(String(v || '').trim()); return m ? '#' + m[1].toLowerCase() : null; };
Office.safeHref = h => { try { const u = new URL(String(h).trim()); return /^(https?|mailto):$/.test(u.protocol) ? u.href : null; } catch (_) { return null; } };

/* ---------- Colors: hex ⇄ HSL, OOXML tint / lumMod / lumOff / shade ---------- */
function toRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex(r, g, b) { return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join(''); }
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255];
  const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}
// mods: [{type:'lumMod'|'lumOff'|'tint'|'shade'|'alpha', val:0..1}]; tint as in Excel (-1..1) via type 'xlTint'
Office.adjust = function (hex, mods) {
  if (!hex || !mods || !mods.length) return hex;
  let [h, s, l] = rgbToHsl(...toRgb(hex));
  let rgb = null;
  for (const m of mods) {
    if (m.type === 'lumMod') l *= m.val;
    else if (m.type === 'lumOff') l += m.val;
    else if (m.type === 'xlTint') l = m.val < 0 ? l * (1 + m.val) : l * (1 - m.val) + m.val;
    else if (m.type === 'tint') l = l * m.val + (1 - m.val); // DrawingML tint: toward white
    else if (m.type === 'shade') l *= m.val;
    l = Math.max(0, Math.min(1, l));
  }
  rgb = hslToRgb(h, s, l);
  return toHex(...rgb);
};
Office.mix = (hex, other, t) => { const a = toRgb(hex), b = toRgb(other); return toHex(...a.map((x, i) => x + (b[i] - x) * t)); };

/* ---------- Spreadsheet number formats (Excel codes; also used for .xls) ---------- */
const BUILTIN = {
  0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: 'General', 13: 'General',
  14: 'DATE', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'DATETIME',
  37: '#,##0 ;(#,##0)', 38: '#,##0 ;[Red](#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;[Red](#,##0.00)',
  44: '#,##0.00', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0', 48: '##0.0E+0', 49: '@',
  // German/locale built-ins Excel writes without a numFmt entry
  27: 'DATE', 30: 'DATE', 36: 'DATE', 50: 'DATE', 57: 'DATE', 58: 'DATE',
};
Office.builtinFormat = id => BUILTIN[id] || 'General';

// Split a format code into sections at ';' outside quotes/brackets
function sections(code) {
  const out = []; let cur = '', q = false, br = false;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '\\' && !q) { cur += c + (code[i + 1] || ''); i++; continue; }
    if (c === '"') q = !q;
    else if (!q && c === '[') br = true;
    else if (!q && c === ']') br = false;
    if (c === ';' && !q && !br) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}
// Literal text and placeholders: returns tokens [{lit:'…'} | {code:'…'}]
function tokens(sec) {
  const out = []; let code = '';
  const flush = () => { if (code) { out.push({ code }); code = ''; } };
  for (let i = 0; i < sec.length; i++) {
    const c = sec[i];
    if (c === '"') { flush(); const j = sec.indexOf('"', i + 1); out.push({ lit: sec.slice(i + 1, j < 0 ? sec.length : j) }); i = j < 0 ? sec.length : j; }
    else if (c === '\\') { flush(); out.push({ lit: sec[i + 1] || '' }); i++; }
    else if (c === '_') { flush(); out.push({ lit: ' ' }); i++; }
    else if (c === '*') { i++; }
    else if (c === '[') {
      const j = sec.indexOf(']', i); const inner = sec.slice(i + 1, j < 0 ? sec.length : j);
      const cur = /^\$([^-\]]*)/.exec(inner);
      if (cur) { flush(); out.push({ lit: cur[1] }); }
      else if (/^(h+|m+|s+)$/i.test(inner)) code += '[' + inner + ']';
      i = j < 0 ? sec.length : j;
    }
    else code += c;
  }
  flush();
  return out;
}
const isDateCode = s => /[ymdhs]/i.test(tokens(s).filter(t => t.code).map(t => t.code.replace(/E[+-]/gi, '')).join(''));
Office.isDateFormat = code => code === 'DATE' || code === 'DATETIME' || (code !== 'General' && isDateCode(sections(code)[0]));

Office.serialToDate = (v, date1904) => new Date(Math.round((v - (date1904 ? -1462 : 0) - 25569) * 86400000));

// value: number; code: Excel format code; locale for decimal/grouping
Office.formatNumber = function (v, code, locale, date1904) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
  code = code || 'General';
  if (code === 'DATE' || code === 'DATETIME') {
    const d = Office.serialToDate(v, date1904);
    const o = { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' };
    if (code === 'DATETIME') Object.assign(o, { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleString(locale, o);
  }
  if (/^general$/i.test(code) || code === '@') return general(v, locale);
  const secs = sections(code);
  let sec = secs[0], neg = false;
  if (v < 0 && secs.length > 1 && secs[1] !== '') { sec = secs[1]; neg = true; }
  else if (v === 0 && secs.length > 2 && secs[2] !== '') sec = secs[2];
  if (/^general$/i.test(sec.replace(/\[[^\]]*\]/g, '').trim())) return general(v, locale);
  const toks = tokens(sec);
  const codeStr = toks.filter(t => t.code).map(t => t.code).join('');
  if (isDateCode(sec)) return formatDate(v, toks, date1904, locale);
  const val = neg ? Math.abs(v) : v;
  // numeric part: from first to last 0/#/? including , . E% between
  const m = /[0#?][0#?,.\s]*(E[+-][0#]+)?|\.[0#?]+/i.exec(codeStr);
  if (!m) return toks.map(t => t.lit != null ? t.lit : t.code.replace(/[0#?,.%]/g, '')).join('');
  const num = m[0];
  const percent = codeStr.includes('%');
  const dot = num.indexOf('.');
  const decimals = dot < 0 ? 0 : (num.slice(dot + 1).replace(/E.*/i, '').match(/[0#?]/g) || []).length;
  const minDec = dot < 0 ? 0 : (num.slice(dot + 1).replace(/E.*/i, '').match(/0/g) || []).length;
  const grouping = /[0#?],[0#?]/.test(num);
  let scaled = percent ? val * 100 : val;
  // trailing commas scale by 1000 each
  const trail = /(,+)(?:\.|$)/.exec(num.replace(/E.*/i, '')); if (trail && !/[0#?],[0#?]/.test(num.slice(trail.index - 1, trail.index + 2))) scaled /= Math.pow(1000, trail[1].length);
  let text;
  if (/E[+-]/i.test(num)) text = scaled.toExponential(decimals).replace('e', 'E').replace(/E\+?(-?)(\d)$/, 'E$1+0$2').replace('E+-', 'E-').replace('.', new Intl.NumberFormat(locale).format(1.5).charAt(1));
  else text = new Intl.NumberFormat(locale, { minimumFractionDigits: minDec, maximumFractionDigits: decimals, useGrouping: grouping,
    minimumIntegerDigits: Math.max(1, (num.replace(/\..*/, '').match(/0/g) || []).length) }).format(scaled);
  // assemble: literals around the numeric part
  let out = '', placed = false;
  for (const t of toks) {
    if (t.lit != null) { out += t.lit; continue; }
    const i = t.code.indexOf(num);
    if (!placed && i >= 0) { out += t.code.slice(0, i).replace(/[0#?,%]/g, '') + text + t.code.slice(i + num.length).replace(/[0#?,]/g, ''); placed = true; }
    else if (!placed && /[0#?]/.test(t.code)) { out += text; placed = true; }
    else out += t.code.replace(/[0#?,]/g, '');
  }
  if (!placed) out += text;
  if (v < 0 && !neg) out = '-' + out;
  return out;
};
function general(v, locale) {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return new Intl.NumberFormat(locale, { useGrouping: false }).format(v);
  if (Math.abs(v) >= 1e11 || (Math.abs(v) < 1e-9 && v !== 0)) return v.toExponential(5).replace(/\.?0+e/, 'e').replace('e', 'E').replace('.', new Intl.NumberFormat(locale).format(1.5).charAt(1));
  return new Intl.NumberFormat(locale, { maximumSignificantDigits: 11, useGrouping: false }).format(v);
}
function formatDate(v, toks, date1904, locale) {
  const d = Office.serialToDate(v, date1904);
  const Y = d.getUTCFullYear(), M = d.getUTCMonth(), D = d.getUTCDate();
  let h = d.getUTCHours(); const mi = d.getUTCMinutes(), s = d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
  const ampm = toks.some(t => t.code && /AM\/PM|A\/P/i.test(t.code));
  const lang = locale || 'de';
  const monthName = (n, form) => new Date(Date.UTC(2000, n, 1)).toLocaleString(lang, { month: form, timeZone: 'UTC' });
  const dayName = form => d.toLocaleString(lang, { weekday: form, timeZone: 'UTC' });
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  let out = '';
  for (const t of toks) {
    if (t.lit != null) { out += t.lit; continue; }
    const c = t.code;
    const re = /\[h+\]|\[m+\]|\[s+\]|yyyy|yy|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|A\/P|\.0+|./gi;
    const parts = c.match(re) || [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], lp = p.toLowerCase();
      // m means minutes after an hour or before seconds
      const prev = parts.slice(0, i).reverse().find(x => /[a-z]/i.test(x)) || '';
      const next = parts.slice(i + 1).find(x => /[a-z]/i.test(x)) || '';
      const minute = (lp === 'm' || lp === 'mm') && (/^h|^\[h/i.test(prev) || /^s/i.test(next));
      if (lp.startsWith('[h')) out += Math.floor(v * 24);
      else if (lp.startsWith('[m')) out += Math.floor(v * 1440);
      else if (lp.startsWith('[s')) out += Math.floor(v * 86400);
      else if (lp === 'yyyy' || lp === 'yyy') out += Y;
      else if (lp === 'yy' || lp === 'y') out += pad(Y % 100);
      else if (minute) out += lp === 'mm' ? pad(mi) : mi;
      else if (lp === 'mmmmm') out += monthName(M, 'long').charAt(0);
      else if (lp === 'mmmm') out += monthName(M, 'long');
      else if (lp === 'mmm') out += monthName(M, 'short').replace(/\.$/, '');
      else if (lp === 'mm') out += pad(M + 1);
      else if (lp === 'm') out += M + 1;
      else if (lp === 'dddd') out += dayName('long');
      else if (lp === 'ddd') out += dayName('short');
      else if (lp === 'dd') out += pad(D);
      else if (lp === 'd') out += D;
      else if (lp === 'hh' || lp === 'h') { const hh = ampm ? (h % 12 || 12) : h; out += lp === 'hh' ? pad(hh) : hh; }
      else if (lp === 'ss') out += pad(Math.floor(s));
      else if (lp === 's') out += Math.floor(s);
      else if (lp === 'am/pm') out += h < 12 ? 'AM' : 'PM';
      else if (lp === 'a/p') out += h < 12 ? 'A' : 'P';
      else if (/^\.0+$/.test(p)) out += (s % 1).toFixed(p.length - 1).slice(1);
      else out += p;
    }
  }
  return out;
}

/* ---------- Column letters ---------- */
Office.colName = c => { let s = ''; c++; while (c > 0) { const r = (c - 1) % 26; s = String.fromCharCode(65 + r) + s; c = Math.floor((c - 1) / 26); } return s; };
Office.cellRef = ref => {
  const m = /^\$?([A-Z]+)\$?(\d+)$/i.exec(ref || '');
  if (!m) return null;
  let c = 0; for (const ch of m[1].toUpperCase()) c = c * 26 + ch.charCodeAt(0) - 64;
  return { r: Number(m[2]) - 1, c: c - 1 };
};

/* ---------- Model helpers ----------
   Document:  {kind:'doc', page, blocks:[Block]}
     Block = {t:'p', runs, align, indent, first, spaceBefore, spaceAfter, level (heading 1–6), label (list label), list (level)}
           | {t:'table', rows:[{cells:[{blocks, colspan, rowspan, bg, width}]}], borders} | {t:'pagebreak'}
     Run   = {text, b, i, u, s, color, bg, size (pt), font, sup, sub, href} | {br:true} | {tab:true} | {img:{src, w, h}}
   Sheets:    {kind:'sheet', sheets:[{name, rows:[[Cell|null]], cols:[px], merges:[{r,c,rs,cs}], hidden, truncated}]}
     Cell  = {v (display text), n (number: right aligned), b, i, u, s, color, bg, align, wrap, size}
   Slides:    {kind:'slides', w, h, slides:[{bg, bgImg, items:[Item], notes, hidden}]}
     Item  = {x, y, w, h, rot, flipH, flipV, fill, line:{color, width}, geom, img, text:{blocks, anchor, inset:[t,r,b,l], scale}, table}
   media(): blob URLs created while reading, revoked by the page when the file is closed. */
Office.media = function () {
  const urls = [];
  const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff' };
  return {
    urls,
    url(bytes, name) {
      const ext = String(name || '').toLowerCase().replace(/.*\./, '');
      const type = types[ext] || sniff(bytes);
      if (!type) return null; // EMF/WMF and the like: browsers cannot show them
      const u = URL.createObjectURL(new Blob([bytes], { type }));
      urls.push(u);
      return u;
    },
  };
};
function sniff(b) {
  if (!b || b.length < 4) return null;
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49) return 'image/gif';
  if (b[0] === 0x42 && b[1] === 0x4D) return 'image/bmp';
  return null;
}

// Plain text of document blocks (WebMCP, tests)
Office.blocksText = function (blocks) {
  const out = [];
  for (const bl of blocks || []) {
    if (bl.t === 'p') out.push((bl.label ? bl.label + ' ' : '') + bl.runs.map(r => r.text != null ? r.text : r.br ? '\n' : r.tab ? '\t' : '').join(''));
    else if (bl.t === 'table') for (const row of bl.rows) out.push(row.cells.map(c => Office.blocksText(c.blocks).replace(/\n/g, ' ')).join('\t'));
  }
  return out.join('\n');
};
})();
