/* Lebensmittel-Check: matching of product data against the personal profile – no DOM, no page texts.
   window.FoodMatch = { ITEMS, GROUPS, check, fromOff, shownText, gtin, norm, findTerms }

   Product (FoodMatch.fromOff or built by the page for typed ingredients):
     { code, name, brand, source: 'off'|'manual', texts: { de, en, any }, ingredientsTags[], allergens[], traces[],
       analysis[], states[], labels[], updated (ms or null) }
   Profile items: ids from ITEMS plus own terms { id: 'c…', term }.

   check(product, items, lang) → { hasData, incomplete, shown, marks[], results[] }
     results: { id, status, reason?, sources[] } sorted contains → traces → unclear → absent
       status  contains | traces (may contain traces) | unclear (no or incomplete data) | absent (not found in the data)
       sources { field: allergens|traces|analysis|ingredients|tags, tag?, words?[] }
     marks: whole words in `shown` (the ingredient text in the page language) { start, end, status }
   "absent" never means safe: data can be missing or wrong – the page says so every time.

   Text matching: lower case, ß → ss, "_" (Open Food Facts marks allergens as _Milch_) → space. A word that starts with
   "|" must start a word, one that ends with "|" must end one (short English words: "oat" not in "coated"); German
   words match inside compounds (Weizenmehl, Vollmilchpulver). `not` lists longer words that contain a match but mean
   something else (Buchweizen, Kokosmilch, Muskatnuss, Schwein contains "wein"); a match touching one of them is ignored
   ("nüsse" in "Erdnüssen" overlaps the excluded "erdnüss").
   Matches after a traces phrase ("Kann Spuren von …", "may contain …", "Betrieb, der auch …") up to the end of the
   sentence count as traces. */
(function (root) {
'use strict';

/* ---------- word lists (de + en) ---------- */
const MILK = ['milch', 'molke', 'sahne', 'rahm', 'butter', 'joghurt', 'jogurt', 'käse', 'quark', 'kasein', 'kefir', 'schmand',
  'ghee', 'laktose', 'lactose', 'milchzucker', '|milk', '|cream', '|cheese', 'whey', '|butter', 'buttermilk', 'yoghurt', 'yogurt',
  'casein', 'mascarpone', 'mozzarella', 'ricotta', 'parmesan'];
const MILK_NOT = ['kokosmilch', 'mandelmilch', 'hafermilch', 'sojamilch', 'reismilch', 'milchsäure', 'milchsaure', 'kakaobutter',
  'erdnussbutter', 'sheabutter', 'shea butter', 'cocoa butter', 'peanut butter', 'nut butter', 'leberkäse', 'fleischkäse',
  'coconut milk', 'almond milk', 'oat milk', 'soy milk', 'soya milk', 'rice milk', 'cream of tartar', 'kokosrahm', 'coconut cream',
  'milk thistle', 'mariendistel', 'lactic', 'butternut'];
const EGG = ['hühnerei', 'vollei', 'eigelb', 'eidotter', 'eiklar', 'eiweiss', 'eipulver', 'trockenei', 'flüssigei', 'eier', '|ei|',
  'lysozym', '|egg', 'albumen'];
const EGG_NOT = ['milcheiweiss', 'molkeneiweiss', 'sojaeiweiss', 'weizeneiweiss', 'erbseneiweiss', 'pflanzeneiweiss',
  'kartoffeleiweiss', 'reiseiweiss', 'hafereiweiss', 'lupineneiweiss', 'eggplant'];
const FISH = ['fisch', 'sardelle', 'anchovis', 'sardine', 'lachs', 'kabeljau', 'seelachs', 'hering', 'makrele', 'forelle', 'dorsch',
  'scholle', 'thunfisch', '|fish', 'anchov', 'salmon', '|tuna', '|cod|', 'herring', 'mackerel', 'trout', 'pollock', 'haddock'];
const FISH_NOT = ['tintenfisch', 'lachsschinken'];
const CRUST = ['krebstier', 'garnele', 'shrimp', 'krabbe', 'hummer', 'languste', 'scampi', 'flusskrebs', 'krill', '|crab', 'lobster',
  'prawn', 'crayfish', 'crustacean', 'langoustine'];
const MOLL = ['weichtier', 'muschel', 'auster', 'tintenfisch', 'kalmar', 'sepia', 'oktopus', 'krake', 'schnecke', '|mussel',
  '|oyster', '|squid', 'octopus', 'mollus', '|clam', 'scallop', 'cuttlefish', '|snail', 'calamari'];
const MOLL_NOT = ['zimtschnecke', 'nussschnecke', 'mohnschnecke', 'puddingschnecke', 'schneckennudel'];
// Short German words that hide in other words are anchored: "|ente|" (not Fermente), "|lamm" (not Flammkuchen)
const MEAT = ['fleisch', 'schwein', 'rind', 'kalb', 'huhn', 'hühnchen', 'hähnchen', '|pute', 'truthahn', 'speck', 'schinken', 'wurst',
  'gelatine', '|lamm', '|ente|', 'entenbrust', 'gänse', '|gans', 'hirsch', 'schmalz', 'talg', 'knochen', 'tierisches lab', '|meat',
  '|pork', '|beef', '|veal', 'chicken', 'turkey', 'bacon', '|ham|', 'gelatin', '|lard', 'tallow', '|lamb', 'mutton', '|duck',
  '|goose', 'rennet', /\be[ -]?120\b/, 'karmin', 'carmine', 'cochenille'];
const MEAT_NOT = ['butterschmalz', 'wurstgewürz', 'gelatinefrei', 'gelatin-free', 'gelatine-free', 'rinde'];
const VEGAN_EXTRA = ['honig', '|honey', 'bienenwachs', 'beeswax', 'schellack', 'shellac', 'lanolin', /\be[ -]?90[14]\b/];

// Profile items. tags: allergen tags of Open Food Facts (allergens_tags / traces_tags); analysis: ingredients_analysis_tags
// (hit = contains, unknown = status not known); words / not: see above
const ITEMS = [
  { id: 'gluten', group: 'allergen', tags: ['en:gluten'],
    words: ['weizen', 'gerste', 'roggen', 'hafer', 'dinkel', 'emmer', 'einkorn', 'kamut', 'grünkern', 'triticale', 'gluten', 'malz',
      '|wheat', '|barley', '|rye|', '|oat', '|spelt', '|semolina', '|malt', '|couscous', '|bulgur', 'seitan'],
    not: ['buchweizen', 'buckwheat', 'glutenfrei', 'gluten-free', 'gluten free', 'glutenfree', 'malzdextrin', 'maltodextrin', 'maltose', 'maltit'] },
  { id: 'crustaceans', group: 'allergen', tags: ['en:crustaceans'], words: CRUST },
  { id: 'eggs', group: 'allergen', tags: ['en:eggs'], words: EGG, not: EGG_NOT },
  { id: 'fish', group: 'allergen', tags: ['en:fish'], words: FISH, not: FISH_NOT },
  { id: 'peanuts', group: 'allergen', tags: ['en:peanuts'], words: ['erdnuss', 'erdnüss', '|peanut', 'arachis', 'groundnut'] },
  { id: 'soy', group: 'allergen', tags: ['en:soybeans'], words: ['soja', '|soy', 'edamame', 'tofu', 'tempeh', '|miso|'] },
  { id: 'milk', group: 'allergen', tags: ['en:milk'], words: MILK, not: MILK_NOT },
  { id: 'nuts', group: 'allergen', tags: ['en:nuts'],
    words: ['mandel', 'haselnuss', 'haselnüss', 'walnuss', 'walnüss', 'cashew', 'pekannuss', 'pekan', 'paranuss', 'paranüss',
      'pistazie', 'macadamia', 'queenslandnuss', 'schalenfrucht', 'schalenfrücht', 'nuss', 'nüsse', 'tree nut', '|almond', 'hazelnut', 'walnut', '|pecan', 'brazil nut',
      'pistachio', '|nut|', '|nuts|', 'marzipan', 'nougat'],
    not: ['erdnuss', 'erdnüss', 'kokosnuss', 'kokosnüss', 'muskatnuss', 'muskatnüss', 'nutmeg', 'peanut', 'coconut',
      'butternut', 'tigernuss', 'tigernüss', 'tiger nut', 'erdmandel'] },
  { id: 'celery', group: 'allergen', tags: ['en:celery'], words: ['sellerie', '|celery', 'celeriac'] },
  { id: 'mustard', group: 'allergen', tags: ['en:mustard'], words: ['senf', '|mustard'] },
  { id: 'sesame', group: 'allergen', tags: ['en:sesame-seeds'], words: ['sesam', '|sesame', 'tahin'] },
  { id: 'sulphites', group: 'allergen', tags: ['en:sulphur-dioxide-and-sulphites'],
    words: ['sulfit', 'sulphit', 'schwefeldioxid', 'schweflige', 'sulfite', 'sulphite', 'sulfur dioxide', 'sulphur dioxide',
      /\be[ -]?22[0-8]\b/] },
  { id: 'lupin', group: 'allergen', tags: ['en:lupin'], words: ['lupine', '|lupin'] },
  { id: 'molluscs', group: 'allergen', tags: ['en:molluscs'], words: MOLL, not: MOLL_NOT },
  { id: 'lactose', group: 'diet', tags: ['en:milk'], words: MILK.concat(['laktose', 'lactose', 'milchzucker']),
    not: MILK_NOT.concat(['laktosefrei', 'lactose-free', 'lactose free', 'lactosefree']) },
  { id: 'fructose', group: 'diet',
    words: ['fruktose', 'fructose', 'fruchtzucker', 'invertzucker', 'isoglukose', 'honig', '|honey', 'agave', 'apfeldicksaft',
      'birnendicksaft', 'fruchtsüsse', 'invert sugar', 'fruit sugar', 'sorbit', /\be[ -]?420\b/] },
  { id: 'sorbitol', group: 'diet', words: ['sorbit', /\be[ -]?420\b/] },
  { id: 'alcohol', group: 'diet',
    words: ['alkohol', 'alcohol', 'wein', '|wine', '|rum|', 'likör', 'liqueur', 'liquor', 'bier', '|beer', 'branntwein', 'weinbrand',
      '|sekt', 'ethanol', 'whisky', 'whiskey', 'brandy', 'cognac', 'wodka', 'vodka', 'kirschwasser', 'amaretto', 'marsala', 'portwein'],
    not: ['zuckeralkohol', 'sugar alcohol', 'weinsäure', 'weinsaure', 'weinstein', 'weinessig', 'wine vinegar', 'schwein',
      'bierhefe', "brewer's yeast", 'alkoholfrei', 'alcohol-free', 'alcohol free', 'non-alcoholic', 'weinbeere', 'weintraube'] },
  { id: 'vegetarian', group: 'diet', tags: ['en:fish', 'en:crustaceans', 'en:molluscs'],
    analysis: { hit: ['en:non-vegetarian'], unknown: ['en:vegetarian-status-unknown', 'en:maybe-vegetarian'] },
    words: MEAT.concat(FISH, CRUST, MOLL), not: MEAT_NOT.concat(FISH_NOT, MOLL_NOT) },
  { id: 'vegan', group: 'diet', tags: ['en:milk', 'en:eggs', 'en:fish', 'en:crustaceans', 'en:molluscs'],
    analysis: { hit: ['en:non-vegan', 'en:non-vegetarian'], unknown: ['en:vegan-status-unknown', 'en:maybe-vegan'] },
    words: MEAT.concat(FISH, CRUST, MOLL, MILK, EGG, VEGAN_EXTRA), not: MEAT_NOT.concat(FISH_NOT, MOLL_NOT, MILK_NOT, EGG_NOT) },
  { id: 'palmoil', group: 'diet',
    analysis: { hit: ['en:palm-oil'], unknown: ['en:palm-oil-content-unknown', 'en:may-contain-palm-oil'] },
    words: ['palmöl', 'palmfett', 'palmkern', 'palmin', 'palm oil', 'palm fat', 'palm kernel', 'palmolein', 'palm olein'],
    not: ['palmölfrei', 'palm oil free', 'palm-oil-free'] },
];
const GROUPS = ['allergen', 'diet', 'custom'];
const BY_ID = new Map(ITEMS.map(i => [i.id, i]));

/* ---------- normalising (keeps a map back to the original text for highlighting) ---------- */
function norm(s) {
  const src = String(s || '');
  let out = '';
  const map = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    let n = c === 'ß' || c === 'ẞ' ? 'ss' : c === '_' || c === ' ' ? ' ' : c.toLowerCase();
    if (n === 'ı') n = 'i';
    for (let k = 0; k < n.length; k++) { out += n[k]; map.push(i); }
  }
  map.push(src.length);
  return { s: out, map };
}
const normWord = w => norm(w).s;
const isLetter = c => !!c && /\p{L}/u.test(c);

// Compiled matchers per word list (cached): { re, start, end } – plain words become indexOf searches
const compiled = new WeakMap();
function compile(list) {
  if (compiled.has(list)) return compiled.get(list);
  const out = (list || []).map(w => {
    if (w instanceof RegExp) return { re: new RegExp(w.source, 'gu') };
    let s = String(w);
    const start = s.startsWith('|'), end = s.endsWith('|') && s.length > 1;
    s = s.replace(/^\||\|$/g, '');
    return { w: normWord(s), start, end };
  }).filter(m => m.re || m.w);
  compiled.set(list, out);
  return out;
}
function rangesOf(text, list) {
  const out = [];
  for (const m of compile(list)) {
    if (m.re) {
      m.re.lastIndex = 0;
      let r;
      while ((r = m.re.exec(text))) { out.push([r.index, r.index + r[0].length]); if (!r[0].length) m.re.lastIndex++; }
      continue;
    }
    let i = text.indexOf(m.w);
    while (i >= 0) {
      const e = i + m.w.length;
      if ((!m.start || !isLetter(text[i - 1])) && (!m.end || !isLetter(text[e]))) out.push([i, e]);
      i = text.indexOf(m.w, i + 1);
    }
  }
  return out;
}
/** Matches of a word list in a normalised text, without those inside an exclusion; overlapping matches merged */
function findTerms(text, words, not) {
  const ex = not ? rangesOf(text, not) : [];
  const hits = rangesOf(text, words).filter(([a, b]) => !ex.some(([x, y]) => a < y && b > x)).sort((p, q) => p[0] - q[0] || q[1] - p[1]);
  const merged = [];
  for (const h of hits) {
    const last = merged[merged.length - 1];
    if (last && h[0] < last[1]) last[1] = Math.max(last[1], h[1]); else merged.push(h.slice());
  }
  return merged;
}

// Parts of the text that only list possible traces: from the phrase to the end of its sentence
const TRACE_RE = /\bspuren\b|\bkann\b[^.;:]{0,60}?\benthalten\b|\bmay (?:also )?contain\b|\btraces?\b|\bbetrieb\b|\bfacility\b|\bfactory\b|\bverarbeitet auch\b/gu;
function traceRanges(text) {
  const out = [];
  TRACE_RE.lastIndex = 0;
  let r;
  while ((r = TRACE_RE.exec(text))) {
    let start = r.index;
    // "Kann … enthalten": the whole phrase is traces, so start at "kann"
    const end = text.slice(start).search(/\.(?!\d)|\n/);
    const stop = end < 0 ? text.length : start + end;
    // "Kann Spuren von X enthalten" is found twice (kann … enthalten and spuren) – merge
    const last = out[out.length - 1];
    if (last && start <= last[1]) { last[1] = Math.max(last[1], stop); start = last[0]; } else out.push([start, stop]);
    TRACE_RE.lastIndex = Math.max(TRACE_RE.lastIndex, r.index + 1);
  }
  return out;
}

// The whole word around a match in the original text (Weizenmehl for "weizen"), at most 40 characters more
function wordRange(orig, a, b) {
  let s = a, e = b;
  const part = c => isLetter(c) || c === '-' || c === '\'';
  while (s > 0 && part(orig[s - 1]) && b - s < 40) s--;
  while (e < orig.length && part(orig[e]) && e - a < 40) e++;
  while (s < a && /[-'_]/.test(orig[s])) s++;
  while (e > b && /[-'_]/.test(orig[e - 1])) e--;
  return [s, e];
}
const wordAround = (orig, a, b) => { const [s, e] = wordRange(orig, a, b); return orig.slice(s, e).replace(/_/g, ''); };

/* ---------- product data ---------- */
const str = (v, max = 5000) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const arr = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length < 120).slice(0, 300) : [];

/** Open Food Facts API v2 answer → product, or { error: 'notFound' | 'invalid' } */
function fromOff(json, code) {
  if (!json || typeof json !== 'object') return { error: 'invalid' };
  if (json.status === 0 || json.status === 'failure') return { error: 'notFound' };
  const p = json.product;
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { error: 'invalid' };
  const brand = str(p.brands, 200).split(',')[0].trim();
  const updated = Number(p.last_modified_t);
  return {
    code: /^\d{8,14}$/.test(String(json.code || '')) ? String(json.code) : String(code || ''),
    name: str(p.product_name_de, 200) || str(p.product_name, 200) || str(p.product_name_en, 200),
    nameEn: str(p.product_name_en, 200),
    brand,
    source: 'off',
    texts: { de: str(p.ingredients_text_de), en: str(p.ingredients_text_en), any: str(p.ingredients_text) },
    ingredientsTags: arr(p.ingredients_tags),
    allergens: arr(p.allergens_tags),
    traces: arr(p.traces_tags),
    analysis: arr(p.ingredients_analysis_tags),
    states: arr(p.states_tags),
    labels: arr(p.labels_tags),
    updated: Number.isFinite(updated) && updated > 0 ? updated * 1000 : null,
  };
}

/** The ingredient text to show: the page language first, then the main text, then the other language */
function shownText(product, lang) {
  const t = (product && product.texts) || {};
  return (lang === 'en' ? t.en || t.any || t.de : t.de || t.any || t.en) || '';
}

const ORDER = { contains: 0, traces: 1, unclear: 2, absent: 3 };

/** Matches the product against the active profile items (ids of ITEMS and own terms { id, term }) */
function check(product, items, lang) {
  product = product || {};
  const shown = shownText(product, lang);
  const t = product.texts || {};
  const texts = [...new Set([shown, t.de, t.en, t.any].filter(Boolean))];
  const tagText = (product.ingredientsTags || []).map(x => x.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(', ');
  const has = v => Array.isArray(v) && v.length > 0;
  const hasData = texts.length > 0 || !!tagText;
  const incomplete = (product.states || []).includes('en:ingredients-to-be-completed');
  const prepared = texts.map(x => { const n = norm(x); return { orig: x, n, traces: traceRanges(n.s) }; });
  const tagN = tagText ? norm(tagText) : null;
  const marks = [];
  const results = [];
  for (const entry of items || []) {
    const def = typeof entry === 'string' ? BY_ID.get(entry) : entry && entry.term ? { id: entry.id, words: [entry.term] } : null;
    if (!def) continue;
    const contains = [], traces = [];
    for (const tag of def.tags || []) {
      if ((product.allergens || []).includes(tag)) contains.push({ field: 'allergens', tag });
      if ((product.traces || []).includes(tag)) traces.push({ field: 'traces', tag });
    }
    const an = def.analysis;
    if (an && an.hit.some(x => (product.analysis || []).includes(x))) contains.push({ field: 'analysis', tag: an.hit.find(x => product.analysis.includes(x)) });
    const inText = { contains: new Set(), traces: new Set() };
    prepared.forEach((p, idx) => {
      for (const [a, b] of findTerms(p.n.s, def.words, def.not)) {
        const kind = p.traces.some(([x, y]) => a >= x && a < y) ? 'traces' : 'contains';
        const [oa, ob] = wordRange(p.orig, p.n.map[a], p.n.map[b]);
        inText[kind].add(p.orig.slice(oa, ob).replace(/_/g, ''));
        if (idx === 0) marks.push({ start: oa, end: ob, status: kind });
      }
    });
    if (tagN) for (const [a, b] of findTerms(tagN.s, def.words, def.not)) inText.contains.add(wordAround(tagText, tagN.map[a], tagN.map[b]));
    // Same word from two texts or the tags (Butter, butter) only once
    const uniq = set => { const m = new Map(); for (const w of set) if (!m.has(w.toLowerCase())) m.set(w.toLowerCase(), w); return [...m.values()].slice(0, 8); };
    if (inText.contains.size) contains.push({ field: 'ingredients', words: uniq(inText.contains) });
    if (inText.traces.size) traces.push({ field: 'ingredients', words: uniq(inText.traces) });
    const unknown = an && an.unknown.some(x => (product.analysis || []).includes(x));
    let status, reason;
    if (contains.length) status = 'contains';
    else if (traces.length) status = 'traces';
    else if (!hasData) { status = 'unclear'; reason = 'noData'; }
    else if (incomplete) { status = 'unclear'; reason = 'incomplete'; }
    else if (unknown && product.source === 'off') { status = 'unclear'; reason = 'unknown'; }
    else status = 'absent';
    results.push({ id: def.id, status, ...(reason ? { reason } : {}), sources: status === 'contains' ? contains : status === 'traces' ? traces : [] });
    // Traces shown too when the item is also contained (e.g. milk listed as ingredient and as trace)
    if (status === 'contains' && traces.length) results[results.length - 1].alsoTraces = traces;
  }
  results.sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  // Highlighting: overlapping marks merged, "contains" wins over "traces"
  marks.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [];
  for (const m of marks) {
    const last = merged[merged.length - 1];
    if (last && m.start < last.end) { last.end = Math.max(last.end, m.end); if (m.status === 'contains') last.status = 'contains'; }
    else merged.push({ ...m });
  }
  return { hasData: hasData || has(product.allergens), incomplete, shown, marks: merged, results };
}

/* ---------- barcodes ---------- */
// UPC-E (8 digits, number system 0/1) → UPC-A (12 digits)
function upcEtoA(e) {
  if (!/^[01]\d{7}$/.test(e)) return null;
  const d = e.slice(1, 7), last = d[5];
  let body;
  if ('012'.includes(last)) body = d.slice(0, 2) + last + '0000' + d.slice(2, 5);
  else if (last === '3') body = d.slice(0, 3) + '00000' + d.slice(3, 5);
  else if (last === '4') body = d.slice(0, 4) + '00000' + d[4];
  else body = d.slice(0, 5) + '0000' + last;
  return e[0] + body + e[7];
}
function checkDigitOk(code) {
  const ds = code.split('').map(Number), check = ds.pop();
  let sum = 0;
  ds.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - sum % 10) % 10 === check;
}
/** Typed or scanned number → { code } in the form Open Food Facts uses (UPC-A as EAN-13) or { error: 'format'|'check' } */
function gtin(raw, format) {
  let s = String(raw || '').replace(/[\s.-]/g, '');
  if (!/^\d+$/.test(s)) return { error: 'format' };
  if (format === 'UPC-E' || format === 'UPCE') { const a = upcEtoA(s); if (!a) return { error: 'format' }; s = a; }
  if (![8, 12, 13, 14].includes(s.length)) return { error: 'format' };
  if (!checkDigitOk(s)) {
    // An 8-digit UPC-E typed by hand: try it as UPC-E before giving up
    const a = s.length === 8 ? upcEtoA(s) : null;
    if (a && checkDigitOk(a)) s = a; else return { error: 'check' };
  }
  if (s.length === 12) s = '0' + s;
  if (s.length === 14 && s[0] === '0') s = s.slice(1);
  return { code: s };
}

root.FoodMatch = { ITEMS, GROUPS, check, fromOff, shownText, gtin, norm, findTerms };
})(typeof window !== 'undefined' ? window : globalThis);
