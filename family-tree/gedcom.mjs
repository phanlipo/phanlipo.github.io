// Stammbaum: GEDCOM reader without DOM – bytes → text → lines → records → people and families.
// Also dates, names, search and relationships (labels in German and English), so the tests can check
// everything here without a browser. Architecture in README.md.

/* ---------- Text: encoding ---------- */
// ANSEL (Z39.47, older GEDCOM files): single characters and combining marks that stand BEFORE their letter
const ANSEL_CHARS = {
  0xA1: 'Ł', 0xA2: 'Ø', 0xA3: 'Đ', 0xA4: 'Þ', 0xA5: 'Æ', 0xA6: 'Œ', 0xA7: 'ʹ', 0xA8: '·', 0xA9: '♭', 0xAA: '®', 0xAB: '±',
  0xAC: 'Ơ', 0xAD: 'Ư', 0xAE: 'ʼ', 0xB0: 'ʻ', 0xB1: 'ł', 0xB2: 'ø', 0xB3: 'đ', 0xB4: 'þ', 0xB5: 'æ', 0xB6: 'œ', 0xB7: 'ʺ',
  0xB8: 'ı', 0xB9: '£', 0xBA: 'ð', 0xBC: 'ơ', 0xBD: 'ư', 0xBE: '□', 0xBF: '■', 0xC0: '°', 0xC1: 'ℓ', 0xC2: '℗', 0xC3: '©',
  0xC4: '♯', 0xC5: '¿', 0xC6: '¡', 0xC7: 'ß', 0xC8: '€', 0xCD: 'e', 0xCE: 'o', 0xCF: 'ß',
};
const ANSEL_MARKS = {
  0xE0: '̉', 0xE1: '̀', 0xE2: '́', 0xE3: '̂', 0xE4: '̃', 0xE5: '̄', 0xE6: '̆', 0xE7: '̇',
  0xE8: '̈', 0xE9: '̌', 0xEA: '̊', 0xEB: '︠', 0xEC: '︡', 0xED: '̕', 0xEE: '̋', 0xEF: '̐',
  0xF0: '̧', 0xF1: '̨', 0xF2: '̣', 0xF3: '̤', 0xF4: '̥', 0xF5: '̳', 0xF6: '̲', 0xF7: '̦',
  0xF8: '̜', 0xF9: '̮', 0xFA: '︢', 0xFB: '︣', 0xFE: '̓',
};
export function decodeAnsel(bytes) {
  let out = '', marks = '';
  for (const b of bytes) {
    if (ANSEL_MARKS[b]) { marks += ANSEL_MARKS[b]; continue; }
    const ch = b < 0x80 ? String.fromCharCode(b) : (ANSEL_CHARS[b] || '�');
    out += ch + marks; marks = '';
  }
  return (out + marks).normalize('NFC');
}

/** Bytes (Uint8Array/ArrayBuffer) → { text, encoding }: BOM, then the header's CHAR, then UTF-8 or Windows-1252 */
export function decode(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const dec = (label, b = bytes, fatal = false) => new TextDecoder(label, { fatal }).decode(b);
  if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return { text: dec('utf-8', bytes.subarray(3)), encoding: 'UTF-8' };
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return { text: dec('utf-16le', bytes.subarray(2)), encoding: 'UTF-16' };
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) return { text: dec('utf-16be', bytes.subarray(2)), encoding: 'UTF-16' };
  if (bytes[0] === 0x30 && bytes[1] === 0) return { text: dec('utf-16le'), encoding: 'UTF-16' };
  if (bytes[0] === 0 && bytes[1] === 0x30) return { text: dec('utf-16be'), encoding: 'UTF-16' };
  let head = '';
  for (let i = 0; i < Math.min(bytes.length, 4096); i++) head += String.fromCharCode(bytes[i] < 0x80 ? bytes[i] : 0x3F);
  const m = head.match(/[\r\n]\s*1\s+CHAR\s+([A-Za-z0-9-]+)/);
  const declared = m ? m[1].toUpperCase() : '';
  if (declared === 'ANSEL') return { text: decodeAnsel(bytes), encoding: 'ANSEL' };
  try { return { text: dec('utf-8', bytes, true), encoding: 'UTF-8' }; } catch (_) {
    return { text: dec('windows-1252'), encoding: 'Windows-1252' };
  }
}

/* ---------- Lines → tree of nodes ---------- */
const LINE = /^\s*(\d{1,2})\s+(?:(@[^@\s][^@]*@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/;

/** Text → level-0 records { tag, xref, value, children: [nodes] }; CONT/CONC are joined into their parent's value */
export function parseLines(text) {
  const roots = [], stack = [];
  let bad = 0;
  for (let raw of text.replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
    if (!raw.trim()) continue;
    const m = raw.match(LINE);
    if (!m) {
      // A line break inside a value, written by some programs without CONT: keep it as one
      const last = stack[stack.length - 1];
      if (last) last.value = (last.value || '') + '\n' + raw.trim(); else bad++;
      continue;
    }
    const level = +m[1], node = { tag: m[3].toUpperCase(), xref: m[2] || null, value: m[4] ?? '', children: [] };
    while (stack.length > level) stack.pop();
    if (node.tag === 'CONT' || node.tag === 'CONC') {
      const parent = stack[stack.length - 1];
      if (parent) { parent.value = (parent.value || '') + (node.tag === 'CONT' ? '\n' : '') + node.value; continue; }
    }
    if (level === 0) roots.push(node);
    else if (stack.length === level) stack[level - 1].children.push(node);
    else { bad++; continue; }
    stack[level] = node; stack.length = level + 1;
  }
  return { roots, bad };
}

const child = (node, tag) => node.children.find(c => c.tag === tag);
const val = (node, tag) => { const c = node && child(node, tag); return c ? c.value.trim() : ''; };
const all = (node, tag) => node.children.filter(c => c.tag === tag);
const isRef = v => /^@[^@]+@$/.test((v || '').trim());

/* ---------- Model ---------- */
export const INDI_EVENTS = ['BIRT', 'CHR', 'BAPM', 'ADOP', 'BARM', 'BASM', 'CONF', 'FCOM', 'ORDN', 'GRAD', 'EDUC', 'OCCU', 'RELI',
  'TITL', 'NATI', 'RESI', 'CENS', 'EMIG', 'IMMI', 'NATU', 'MILI', '_MILT', 'RETI', 'PROP', 'WILL', 'PROB', 'DEAT', 'BURI', 'CREM',
  'DSCR', 'NCHI', 'NMR', 'SSN', 'IDNO', 'CAST', 'FACT', 'EVEN', '_DEG', '_ELEC', '_MDCL'];
export const FAM_EVENTS = ['ENGA', 'MARB', 'MARC', 'MARL', 'MARS', 'MARR', 'EVEN', 'FACT', 'RESI', 'CENS', 'NCHI', 'ANUL', 'DIVF', 'DIV', '_SEPR'];

function noteText(node, notes) {
  const v = node.value.trim();
  if (isRef(v)) return notes.get(v) || '';
  return node.value;
}
function sourceCites(node, sources) {
  return all(node, 'SOUR').map(s => {
    const v = s.value.trim();
    const title = isRef(v) ? (sources.get(v) || '') : v;
    return { title, page: val(s, 'PAGE') };
  }).filter(s => s.title || s.page);
}
function readEvent(node, ctx) {
  const addr = child(node, 'ADDR');
  return {
    tag: node.tag, type: val(node, 'TYPE'), value: node.value.trim() === 'Y' ? '' : node.value.trim(),
    date: val(node, 'DATE'), place: val(node, 'PLAC') || (addr ? addr.value.replace(/\n/g, ', ').trim() : ''),
    age: val(node, 'AGE'), cause: val(node, 'CAUS'),
    notes: all(node, 'NOTE').map(n => noteText(n, ctx.notes)).filter(Boolean),
    sources: sourceCites(node, ctx.sources),
  };
}
function readMedia(node, objects) {
  const v = node.value.trim();
  if (isRef(v)) return objects.get(v) || [];
  return all(node, 'FILE').map(f => ({ file: f.value.trim(), title: val(node, 'TITL') || val(f, 'TITL'), form: val(f, 'FORM') || val(node, 'FORM') }));
}

/** GEDCOM name "Given /Surname/ Suffix" plus its parts */
export function readName(node) {
  const v = (node.value || '').trim();
  const m = v.match(/^([^/]*)(?:\/([^/]*)\/?)?(.*)$/) || [];
  const given = (val(node, 'GIVN') || (m[1] || '').trim()).replace(/\s+/g, ' ');
  const surname = (val(node, 'SURN') || (m[2] || '').trim()).replace(/\s+/g, ' ');
  const suffix = val(node, 'NSFX') || (m[3] || '').trim();
  return { given, surname, suffix, prefix: val(node, 'NPFX'), nick: val(node, 'NICK'), type: val(node, 'TYPE').toLowerCase(),
    married: all(node, '_MARNM').map(c => c.value.trim()).filter(Boolean) };
}
const joinName = n => [n.prefix, n.given, n.surname, n.suffix].filter(Boolean).join(' ');

/**
 * Text of a GEDCOM file → model:
 * { head: { source, version, charset, date, file, language }, people: Map, families: Map, order: [ids], bad }
 * person: { id, given, surname, name, names: [...], married: [...], sex: 'M'|'F'|'U', events, famc, fams, notes, media, sources }
 * family: { id, husb, wife, children, events, notes, sources }
 */
export function parse(text) {
  const { roots, bad } = parseLines(text);
  const notes = new Map(), sources = new Map(), objects = new Map();
  for (const r of roots) {
    if (!r.xref) continue;
    if (r.tag === 'NOTE' || r.tag === 'SNOTE') notes.set(r.xref, r.value);
    else if (r.tag === 'SOUR') sources.set(r.xref, val(r, 'TITL') || val(r, 'ABBR') || r.value.trim());
    else if (r.tag === 'OBJE') objects.set(r.xref, readMedia(r, objects));
  }
  const ctx = { notes, sources };
  const headNode = roots.find(r => r.tag === 'HEAD');
  const head = headNode ? {
    source: val(child(headNode, 'SOUR') || { children: [] }, 'NAME') || val(headNode, 'SOUR'),
    version: val(child(headNode, 'GEDC') || { children: [] }, 'VERS'),
    charset: val(headNode, 'CHAR'), date: val(headNode, 'DATE'), language: val(headNode, 'LANG'),
  } : {};
  const people = new Map(), families = new Map(), order = [];
  for (const r of roots) {
    if (r.tag === 'INDI' && r.xref) {
      const names = all(r, 'NAME').map(readName);
      const main = names.find(n => !/married|aka|immigrant/.test(n.type)) || names[0] || readName({ value: '', children: [] });
      const married = [...new Set([...names.filter(n => n !== main && n.type === 'married').map(joinName),
        ...names.flatMap(n => n.married)])].filter(Boolean);
      const other = names.filter(n => n !== main && n.type !== 'married').map(joinName).filter(Boolean);
      const sex = (val(r, 'SEX').toUpperCase()[0] || 'U');
      const p = {
        id: r.xref, given: main.given, surname: main.surname, name: joinName(main), nick: main.nick, married, otherNames: other,
        sex: sex === 'M' || sex === 'F' ? sex : 'U',
        events: r.children.filter(c => INDI_EVENTS.includes(c.tag)).map(c => readEvent(c, ctx)),
        famc: all(r, 'FAMC').map(c => ({ fam: c.value.trim(), pedi: val(c, 'PEDI').toLowerCase() })).filter(c => isRef(c.fam)),
        fams: all(r, 'FAMS').map(c => c.value.trim()).filter(isRef),
        notes: all(r, 'NOTE').map(n => noteText(n, notes)).filter(Boolean),
        media: all(r, 'OBJE').flatMap(o => readMedia(o, objects)),
        sources: sourceCites(r, sources),
      };
      people.set(p.id, p); order.push(p.id);
    } else if (r.tag === 'FAM' && r.xref) {
      families.set(r.xref, {
        id: r.xref, husb: val(r, 'HUSB') || null, wife: val(r, 'WIFE') || null,
        children: all(r, 'CHIL').map(c => c.value.trim()).filter(isRef),
        events: r.children.filter(c => FAM_EVENTS.includes(c.tag)).map(c => readEvent(c, ctx)),
        notes: all(r, 'NOTE').map(n => noteText(n, notes)).filter(Boolean),
        sources: sourceCites(r, sources),
      });
    }
  }
  // Links in both directions: some programs write only FAM → CHIL/HUSB/WIFE or only INDI → FAMC/FAMS
  for (const f of families.values()) {
    for (const k of ['husb', 'wife']) if (f[k] && !people.has(f[k])) f[k] = null;
    f.children = [...new Set(f.children)].filter(id => people.has(id));
    for (const k of ['husb', 'wife']) if (f[k] && !people.get(f[k]).fams.includes(f.id)) people.get(f[k]).fams.push(f.id);
    for (const c of f.children) { const p = people.get(c); if (!p.famc.some(x => x.fam === f.id)) p.famc.push({ fam: f.id, pedi: '' }); }
  }
  for (const p of people.values()) {
    p.famc = p.famc.filter(c => families.has(c.fam));
    p.fams = [...new Set(p.fams)].filter(id => families.has(id));
    for (const c of p.famc) { const f = families.get(c.fam); if (!f.children.includes(p.id)) f.children.push(p.id); }
    for (const id of p.fams) { const f = families.get(id); if (f.husb !== p.id && f.wife !== p.id) { if (!f.husb && p.sex !== 'F') f.husb = p.id; else if (!f.wife) f.wife = p.id; } }
  }
  for (const f of families.values()) f.children.sort((a, b) => birthKey(people.get(a)) - birthKey(people.get(b)));
  return { head, people, families, order, bad, records: roots.length };
}

/** Bytes of a .ged file → model plus the encoding found; throws 'empty' or 'notGedcom' */
export function read(bytes) {
  const { text, encoding } = decode(bytes);
  if (!text.trim()) throw new Error('empty');
  if (!/^\s*0\s+(HEAD|@)/.test(text.replace(/^﻿/, ''))) throw new Error('notGedcom');
  const model = parse(text);
  if (!model.people.size) throw new Error('noPeople');
  model.encoding = encoding;
  return model;
}

/* ---------- Relations ---------- */
export const parentsOf = (m, id) => {
  const p = m.people.get(id); if (!p) return [];
  const out = [];
  for (const c of p.famc) { const f = m.families.get(c.fam); for (const x of [f.husb, f.wife]) if (x && !out.includes(x)) out.push(x); }
  return out;
};
/** The family a person was born into (first FAMC that is not adoptive or foster), parents as father/mother */
export function birthFamily(m, id) {
  const p = m.people.get(id); if (!p || !p.famc.length) return null;
  const c = p.famc.find(x => !/adopted|foster/.test(x.pedi)) || p.famc[0];
  return m.families.get(c.fam);
}
/** [{ fam, partner }] for every family where the person is a parent */
export const partnersOf = (m, id) => (m.people.get(id)?.fams || []).map(fid => {
  const f = m.families.get(fid);
  return { fam: f, partner: f.husb === id ? f.wife : f.husb };
});
export const childrenOf = (m, id) => [...new Set(partnersOf(m, id).flatMap(x => x.fam.children))];
/** Siblings with half = shares only one of two known parents */
export function siblingsOf(m, id) {
  const mine = parentsOf(m, id), out = new Map();
  for (const c of m.people.get(id)?.famc || []) for (const s of m.families.get(c.fam).children) if (s !== id) out.set(s, false);
  for (const par of mine) for (const s of childrenOf(m, par)) if (s !== id && !out.has(s)) out.set(s, true);
  const list = [...out].map(([sid, viaParent]) => {
    const theirs = parentsOf(m, sid), shared = theirs.filter(x => mine.includes(x)).length;
    return { id: sid, half: viaParent || (mine.length === 2 && theirs.length === 2 && shared === 1) };
  });
  return list.sort((a, b) => birthKey(m.people.get(a.id)) - birthKey(m.people.get(b.id)));
}

/* ---------- Dates ---------- */
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** One date "[day] [month] year[/yy] [B.C.]" → { y, m, d } or null */
function single(s) {
  const t = s.trim().toUpperCase().replace(/^@#D[A-Z ]+@\s*/, '');
  const m = t.match(/^(?:(\d{1,2})\s+)?(?:([A-Z]{3,4})\.?\s+)?(\d{1,4})(?:\/(\d{1,2}))?(\s*(?:B\.?C\.?|BCE))?$/);
  if (!m) return null;
  const mon = m[2] ? MONTHS.indexOf(m[2].slice(0, 3)) + 1 : 0;
  if (m[2] && !mon) return null;
  let y = +m[3]; if (m[5]) y = -y;
  return { y, m: mon, d: m[1] && mon ? +m[1] : 0 };
}
/** A GEDCOM date value → { kind, a, b, text } (kind: exact|about|calc|est|before|after|between|from|to|fromTo|text) */
export function parseDate(v) {
  const s = (v || '').trim();
  if (!s) return null;
  const u = s.toUpperCase();
  let m;
  if ((m = u.match(/^BET\s+(.+?)\s+AND\s+(.+)$/))) return { kind: 'between', a: single(m[1]), b: single(m[2]), text: s };
  if ((m = u.match(/^FROM\s+(.+?)\s+TO\s+(.+)$/))) return { kind: 'fromTo', a: single(m[1]), b: single(m[2]), text: s };
  if ((m = u.match(/^(ABT|CAL|EST|BEF|AFT|FROM|TO|INT)\.?\s+(.+)$/))) {
    const kind = { ABT: 'about', CAL: 'calc', EST: 'est', BEF: 'before', AFT: 'after', FROM: 'from', TO: 'to', INT: 'exact' }[m[1]];
    const rest = m[1] === 'INT' ? m[2].replace(/\s*\(.*\)\s*$/, '') : m[2];
    return { kind, a: single(rest), text: s };
  }
  const a = single(u);
  if (a) return { kind: 'exact', a, text: s };
  return { kind: 'text', a: null, text: s.replace(/^\((.*)\)$/, '$1') };
}
/** Year of a date value (first year found), or null */
export function yearOf(v) {
  const d = parseDate(v);
  if (!d) return null;
  if (d.a) return d.a.y;
  if (d.b) return d.b.y;
  const m = (v || '').match(/\b(\d{3,4})\b/);
  return m ? +m[1] : null;
}
/** Sort key of a date (year, month, day), Infinity without a usable date */
export function dateKey(v) {
  const d = parseDate(v);
  const x = d && (d.a || d.b);
  return x ? x.y * 10000 + x.m * 100 + x.d : Infinity;
}
const WORDS = {
  de: { about: 'um {a}', calc: 'errechnet {a}', est: 'geschätzt {a}', before: 'vor {a}', after: 'nach {a}', between: 'zwischen {a} und {b}',
    from: 'ab {a}', to: 'bis {a}', fromTo: '{a} bis {b}', bc: '{y} v. Chr.' },
  en: { about: 'about {a}', calc: 'calculated {a}', est: 'estimated {a}', before: 'before {a}', after: 'after {a}', between: 'between {a} and {b}',
    from: 'from {a}', to: 'until {a}', fromTo: '{a} to {b}', bc: '{y} BC' },
};
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
function fmtSingle(x, locale, lang) {
  if (!x) return '?';
  if (x.y <= 0) return fill(WORDS[lang].bc, { y: String(-x.y || 1) });
  if (!x.m) return String(x.y);
  const dt = new Date(Date.UTC(2000, x.m - 1, x.d || 1)); dt.setUTCFullYear(x.y);
  return dt.toLocaleDateString(locale, x.d ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
/** A GEDCOM date for reading, e.g. "23. August 1988", "um 1900", "zwischen 1872 und 1875" */
export function formatDate(v, lang = 'de') {
  const d = parseDate(v);
  if (!d) return '';
  const l = lang === 'en' ? 'en' : 'de', locale = l === 'en' ? 'en-GB' : 'de-DE';
  if (d.kind === 'text' || (!d.a && !d.b)) return d.text;
  const a = fmtSingle(d.a, locale, l), b = fmtSingle(d.b, locale, l);
  return d.kind === 'exact' ? a : fill(WORDS[l][d.kind], { a, b });
}

/* ---------- People: years, search ---------- */
const eventOf = (p, ...tags) => p.events.find(e => tags.includes(e.tag));
export const birthOf = p => eventOf(p, 'BIRT') || eventOf(p, 'CHR', 'BAPM');
export const deathOf = p => eventOf(p, 'DEAT') || eventOf(p, 'BURI', 'CREM');
export const isDead = p => !!(eventOf(p, 'DEAT', 'BURI', 'CREM'));
export function birthKey(p) { const b = p && birthOf(p); return b ? dateKey(b.date) : Infinity; }
/** Life span for lists: "1922–1970", "* 1988", "† 1970", "1922–?" */
export function lifeSpan(p) {
  const b = birthOf(p), d = deathOf(p);
  const by = b ? yearOf(b.date) : null, dy = d ? yearOf(d.date) : null, dead = isDead(p);
  const bs = by == null ? '' : by < 0 ? `${-by} v.` : String(by), ds = dy == null ? '' : dy < 0 ? `${-dy} v.` : String(dy);
  if (bs && ds) return `${bs}–${ds}`;
  if (bs) return dead ? `${bs}–?` : `* ${bs}`;
  if (ds) return `† ${ds}`;
  return dead ? '†' : '';
}
// Same rules as Tools.search (common.js), which this file cannot use: it also runs in Node
export const fold = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[’‘']/g, '');
/** People matching every word of the query (names, married names, years, birth place), sorted by surname, given name, birth */
export function search(m, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const out = [];
  for (const id of m.order) {
    const p = m.people.get(id);
    const b = birthOf(p);
    const hay = fold([p.name, p.nick, ...p.married, ...p.otherNames, lifeSpan(p), b && b.place].join(' '));
    if (words.every(w => hay.includes(w))) out.push(p);
  }
  return out.sort(byName);
}
const coll = new Intl.Collator('de', { sensitivity: 'base' });
export const byName = (a, b) => coll.compare(a.surname || '￿', b.surname || '￿') || coll.compare(a.given, b.given) || birthKey(a) - birthKey(b);
/** Surnames with counts, most frequent first */
export function surnames(m) {
  const n = new Map();
  for (const p of m.people.values()) if (p.surname) n.set(p.surname, (n.get(p.surname) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || coll.compare(a[0], b[0]));
}
/** Generations of ancestors above a person (1 = only the person) */
export function ancestorDepth(m, id, seen = new Set()) {
  if (seen.has(id)) return 0;
  seen.add(id);
  let d = 0;
  for (const p of parentsOf(m, id)) d = Math.max(d, ancestorDepth(m, p, seen));
  seen.delete(id);
  return d + 1;
}

/* ---------- Relationship ---------- */
/** Ancestors with their distance in generations (the person itself with 0) */
function ancestors(m, id) {
  const dist = new Map([[id, 0]]), queue = [id];
  while (queue.length) {
    const x = queue.shift();
    for (const p of parentsOf(m, x)) if (!dist.has(p)) { dist.set(p, dist.get(x) + 1); queue.push(p); }
  }
  return dist;
}
/** Blood relationship of `to` seen from `from`: { up, down, half } (up generations to the closest common ancestor, then down) or null */
export function bloodRelation(m, from, to) {
  if (from === to) return { up: 0, down: 0, half: false };
  const a = ancestors(m, from), b = ancestors(m, to);
  let best = null;
  for (const [id, up] of a) if (b.has(id)) {
    const down = b.get(id);
    if (!best || up + down < best.up + best.down) best = { up, down };
  }
  if (!best) return null;
  best.half = best.up === 1 && best.down === 1 && !!siblingsOf(m, from).find(s => s.id === to)?.half;
  return best;
}
const L = {
  de: {
    self: ['Startperson'], parent: ['Vater', 'Mutter', 'Elternteil'], child: ['Sohn', 'Tochter', 'Kind'],
    grandparent: ['Großvater', 'Großmutter', 'Großelternteil'], grandchild: ['Enkel', 'Enkelin', 'Enkelkind'],
    sibling: ['Bruder', 'Schwester', 'Geschwister'], half: ['Halbbruder', 'Halbschwester', 'Halbgeschwister'],
    uncle: ['Onkel', 'Tante', 'Onkel/Tante'], nephew: ['Neffe', 'Nichte', 'Neffe/Nichte'], cousin: ['Cousin', 'Cousine', 'Cousin/Cousine'],
    spouse: ['Ehemann', 'Ehefrau', 'Ehepartner'], partner: ['Partner', 'Partnerin', 'Partner'],
    childInLaw: ['Schwiegersohn', 'Schwiegertochter', 'Schwiegerkind'], parentInLaw: ['Schwiegervater', 'Schwiegermutter', 'Schwiegerelternteil'],
    siblingInLaw: ['Schwager', 'Schwägerin', 'Schwager/Schwägerin'],
    stepParent: ['Stiefvater', 'Stiefmutter', 'Stiefelternteil'], stepChild: ['Stiefsohn', 'Stieftochter', 'Stiefkind'],
    stepSibling: ['Stiefbruder', 'Stiefschwester', 'Stiefgeschwister'],
    ancestorN: ['Vorfahr in der {n}. Generation', 'Vorfahrin in der {n}. Generation', 'Vorfahr in der {n}. Generation'],
    descendantN: ['Nachkomme in der {n}. Generation', 'Nachkommin in der {n}. Generation', 'Nachkomme in der {n}. Generation'],
    degree: '{w} {n}. Grades', removed: ['{w}, eine Generation versetzt', '{w}, {n} Generationen versetzt'],
    partnerOf: ['Ehemann von: {w}', 'Ehefrau von: {w}', 'Partner von: {w}'], ofPartner: '{w} des Partners / der Partnerin',
  },
  en: {
    self: ['Home person'], parent: ['father', 'mother', 'parent'], child: ['son', 'daughter', 'child'],
    grandparent: ['grandfather', 'grandmother', 'grandparent'], grandchild: ['grandson', 'granddaughter', 'grandchild'],
    sibling: ['brother', 'sister', 'sibling'], half: ['half-brother', 'half-sister', 'half-sibling'],
    uncle: ['uncle', 'aunt', 'uncle/aunt'], nephew: ['nephew', 'niece', 'nephew/niece'], cousin: ['cousin', 'cousin', 'cousin'],
    spouse: ['husband', 'wife', 'spouse'], partner: ['partner', 'partner', 'partner'],
    childInLaw: ['son-in-law', 'daughter-in-law', 'child-in-law'], parentInLaw: ['father-in-law', 'mother-in-law', 'parent-in-law'],
    siblingInLaw: ['brother-in-law', 'sister-in-law', 'sibling-in-law'],
    stepParent: ['stepfather', 'stepmother', 'step-parent'], stepChild: ['stepson', 'stepdaughter', 'stepchild'],
    stepSibling: ['stepbrother', 'stepsister', 'step-sibling'],
    degree: '{n} {w}', removed: ['{w} once removed', '{w} {n} removed'],
    partnerOf: ['husband of: {w}', 'wife of: {w}', 'partner of: {w}'], ofPartner: '{w} of the spouse',
  },
};
const sexIdx = s => (s === 'M' ? 0 : s === 'F' ? 1 : 2);
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const ORD_EN = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/** German "Ur" k times before a word ("Urgroßvater", "Ururenkel"); English "great-" or "2nd great-" */
function greats(lang, k, word) {
  if (k <= 0) return word;
  if (lang === 'de') return 'Ur' + 'ur'.repeat(k - 1) + word.charAt(0).toLowerCase() + word.slice(1);
  return (k === 1 ? 'great-' : ordinal(k) + ' great-') + word;
}
/** Label of a blood relation { up, down, half } for the sex of the target person */
export function bloodLabel(r, sex, lang = 'de') {
  const l = lang === 'en' ? 'en' : 'de', T = L[l], s = sexIdx(sex), w = k => T[k][s];
  const { up, down } = r;
  let out;
  if (!up && !down) out = T.self[0];
  else if (!down) {
    if (up === 1) out = w('parent');
    else if (l === 'de' && up - 2 > 3) out = fill(w('ancestorN'), { n: up });
    else out = greats(l, up - 2, w('grandparent'));
  } else if (!up) {
    if (down === 1) out = w('child');
    else if (l === 'de' && down - 2 > 3) out = fill(w('descendantN'), { n: down });
    else out = greats(l, down - 2, w('grandchild'));
  } else if (up === 1 && down === 1) out = r.half ? w('half') : w('sibling');
  else if (down === 1) out = l === 'de' ? (up === 2 ? w('uncle') : greats(l, up - 3, 'Groß' + w('uncle').toLowerCase())) : greats(l, up - 2, w('uncle'));
  else if (up === 1) out = l === 'de' ? (down === 2 ? w('nephew') : greats(l, down - 3, 'Groß' + w('nephew').toLowerCase())) : greats(l, down - 2, w('nephew'));
  else {
    const n = Math.min(up, down) - 1, removed = Math.abs(up - down);
    out = n === 1 && l === 'de' ? w('cousin') : fill(T.degree, { w: w('cousin'), n: l === 'en' ? (ORD_EN[n] || ordinal(n)) : n });
    if (removed) out = fill(T.removed[removed === 1 ? 0 : 1], { w: out, n: l === 'en' ? (removed === 2 ? 'twice' : removed + ' times') : removed });
  }
  return l === 'en' ? out : cap(out);
}
const married = f => f.events.some(e => /^MAR[RLCS]$/.test(e.tag));
/** How `to` is related to `from` in words (blood, partner, in-law), or '' when no relationship is found */
export function relationship(m, from, to, lang = 'de') {
  const l = lang === 'en' ? 'en' : 'de', T = L[l], target = m.people.get(to);
  if (!target || !m.people.has(from)) return '';
  const s = sexIdx(target.sex);
  const blood = bloodRelation(m, from, to);
  if (blood) return bloodLabel(blood, target.sex, l);
  const mine = partnersOf(m, from).find(x => x.partner === to);
  if (mine) return (married(mine.fam) ? T.spouse : T.partner)[s];
  // Step family: partner of a parent, child of one's partner, child of a parent's partner
  const parents = parentsOf(m, from);
  if (parents.some(p => partnersOf(m, p).some(x => x.partner === to))) return T.stepParent[s];
  if (partnersOf(m, from).some(x => x.partner && childrenOf(m, x.partner).includes(to))) return T.stepChild[s];
  if (parents.some(p => partnersOf(m, p).some(x => x.partner && childrenOf(m, x.partner).includes(to)))) return T.stepSibling[s];
  // Partner of a blood relative: of a child → son-in-law, of a sibling → brother-in-law, else "wife of: cousin"
  for (const { partner } of partnersOf(m, to)) {
    const r = partner && bloodRelation(m, from, partner);
    if (!r) continue;
    if (r.up === 0 && r.down === 1) return T.childInLaw[s];
    if (r.up === 1 && r.down === 1) return T.siblingInLaw[s];
    if (r.up || r.down) return fill(T.partnerOf[s], { w: bloodLabel(r, m.people.get(partner).sex, l) });
  }
  // Blood relative of one's own partner: parent → father-in-law, sibling → brother-in-law, else "aunt of the spouse"
  for (const { partner } of partnersOf(m, from)) {
    const r = partner && bloodRelation(m, partner, to);
    if (!r) continue;
    if (r.up === 1 && r.down === 0) return T.parentInLaw[s];
    if (r.up === 1 && r.down === 1) return T.siblingInLaw[s];
    return fill(T.ofPartner, { w: bloodLabel(r, target.sex, l) });
  }
  return '';
}
