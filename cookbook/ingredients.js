/* Ingredient lines of the cookbook: parse, scale, format and pick a picture – no DOM, no storage.
   A line is "<amount> <unit> <name>" as written in recipes.js and in own recipes; a line ending in ":" is a group
   heading. Pictures are the symbols in ingredients.svg (own drawings); PICS picks one from the name.
   window.Ingredients = { parse, scale, amountText, pic, PICS, singular } */
(function(){
'use strict';
const FRAC = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 };
// One number: "1 1/2", "1/4", "1,5", "250", "½", "1½"
const NUM = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+\\s*[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔])';
const LINE = new RegExp(`^(${NUM})(?:\\s*[-–]\\s*(${NUM}))?\\s*(.*)$`);
// Units (as written) with their plural; units without one stay the same
const UNITS = {
  g: '', kg: '', mg: '', ml: '', cl: '', l: '', EL: '', TL: '', 'Pck.': '', Bund: '', Becher: '', Stück: '', Würfel: '', Handvoll: '', cm: '',
  Packung: 'Packungen', Prise: 'Prisen', Tasse: 'Tassen', Zehe: 'Zehen', Dose: 'Dosen', Glas: 'Gläser', Tüte: 'Tüten',
  Messerspitze: 'Messerspitzen', Scheibe: 'Scheiben', Liter: '', Päckchen: '', Kugel: 'Kugeln', Blatt: 'Blätter',
  // English (recipes-en.js and own recipes written in English)
  tbsp: '', tsp: '', pack: 'packs', pinch: 'pinches', cup: 'cups', clove: 'cloves', bunch: 'bunches', jar: 'jars', can: 'cans',
  tub: 'tubs', piece: 'pieces', cube: 'cubes', handful: 'handfuls', slice: 'slices', sachet: 'sachets'
};
const UNIT_OF = new Map();
for(const [u, pl] of Object.entries(UNITS)){ UNIT_OF.set(u, u); if(pl) UNIT_OF.set(pl, u); }
// Count nouns and yield units: singular ↔ plural, so "1 Ei" and "2 Eier" read right after scaling
const NOUNS = [['Ei', 'Eier'], ['Zwiebel', 'Zwiebeln'], ['Tomate', 'Tomaten'], ['Avocado', 'Avocados'], ['Limette', 'Limetten'],
  ['Zitrone', 'Zitronen'], ['Vanilleschote', 'Vanilleschoten'], ['Kartoffel', 'Kartoffeln'], ['Apfel', 'Äpfel'],
  ['Portion', 'Portionen'], ['Schale', 'Schalen'], ['Waffel', 'Waffeln'], ['Blech', 'Bleche'], ['Zopf', 'Zöpfe'], ['Brot', 'Brote'],
  ['Form', 'Formen'], ['Cookie', 'Cookies'], ['Glas', 'Gläser'], ['Pancake', 'Pancakes'], ['Crêpe', 'Crêpes'], ['Keks', 'Kekse'], ['Tasse', 'Tassen'], ['Banane', 'Bananen'],
  ['egg', 'eggs'], ['onion', 'onions'], ['tomato', 'tomatoes'], ['avocado', 'avocados'], ['lime', 'limes'], ['lemon', 'lemons'],
  ['pod', 'pods'], ['potato', 'potatoes'], ['apple', 'apples'], ['banana', 'bananas'], ['serving', 'servings'], ['bowl', 'bowls'],
  ['waffle', 'waffles'], ['tray', 'trays'], ['loaf', 'loaves'], ['plait', 'plaits'], ['tin', 'tins'], ['cookie', 'cookies'],
  ['glass', 'glasses'], ['pancake', 'pancakes'], ['crêpe', 'crêpes'], ['roll', 'rolls'], ['flatbread', 'flatbreads'],
  ['biscuit', 'biscuits'], ['cup', 'cups'], ['piece', 'pieces']];
const SING = new Map(NOUNS.map(([s, p]) => [p, s])), PLUR = new Map(NOUNS);

function num(s){
  s = s.trim();
  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if(m) return +m[1] + m[2] / m[3];
  m = s.match(/^(\d+)\/(\d+)$/); if(m) return m[1] / m[2];
  m = s.match(/^(\d+)\s*([½¼¾⅓⅔])$/); if(m) return +m[1] + FRAC[m[2]];
  if(FRAC[s]) return FRAC[s];
  return parseFloat(s.replace(',', '.'));
}
/** "250 g Mehl" → { q: 250, q2: null, unit: 'g', name: 'Mehl' }; "Salz" → { q: null, unit: '', name: 'Salz' };
    "Teig:" → { head: 'Teig' } */
function parse(line){
  const s = String(line || '').trim();
  if(!s) return null;
  if(/:$/.test(s) && s.length <= 40) return { head: s.slice(0, -1).trim() };
  const m = s.match(LINE);
  if(!m || !m[3]) return { q: null, q2: null, unit: '', name: s };
  const q = num(m[1]), q2 = m[2] ? num(m[2]) : null;
  let rest = m[3], unit = '';
  const w = rest.match(/^(\S+)\s+(.+)$/);
  if(w && UNIT_OF.has(w[1])){ unit = UNIT_OF.get(w[1]); rest = w[2]; }
  if(!(q > 0)) return { q: null, q2: null, unit: '', name: s };
  return { q, q2: q2 > q ? q2 : null, unit, name: rest };
}
/** The same ingredient for another number of servings (factor = new / old) */
function scale(item, factor){
  if(!item || item.head || item.q == null) return item;
  return Object.assign({}, item, { q: item.q * factor, q2: item.q2 == null ? null : item.q2 * factor });
}
// Spoons, packs and pieces read better as fractions; weights and volumes as numbers
const FRACTION_UNITS = new Set(['', 'EL', 'TL', 'Pck.', 'Päckchen', 'Packung', 'Prise', 'Tasse', 'Zehe', 'Dose', 'Glas', 'Tüte', 'Messerspitze',
  'Scheibe', 'Bund', 'Becher', 'Stück', 'Würfel', 'Handvoll', 'Kugel', 'Blatt',
  'tbsp', 'tsp', 'pack', 'pinch', 'cup', 'clove', 'bunch', 'jar', 'can', 'tub', 'piece', 'cube', 'handful', 'slice', 'sachet']);
function round(q, unit, fmt){
  if(FRACTION_UNITS.has(unit)){
    const whole = Math.floor(q), rest = q - whole;
    const f = [[0, ''], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']]
      .reduce((a, b) => Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a);
    const w = whole + (f[0] === 1 ? 1 : 0);
    if(!w && !f[1]) return '¼';                                           // never "0 Eier"
    return (w ? fmt(w, 0) : '') + f[1];
  }
  if(unit === 'g' || unit === 'ml' || unit === 'mg'){
    const step = q >= 100 ? 5 : q >= 10 ? 1 : .5;
    const r = Math.max(step, Math.round(q / step) * step);
    return fmt(r, step < 1 ? 1 : 0);
  }
  // kg, l, cl, cm …: up to two decimals
  return fmt(Math.round(q * 100) / 100, q < 10 && q % 1 ? (Math.round(q * 10) === q * 10 ? 1 : 2) : 0);
}
const defaultFmt = (n, d) => n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d });
/** Amount with unit, e.g. "1½ TL", "250 g", "2–3"; '' without amount. fmt(n, decimals) formats numbers. */
function amountText(item, fmt = defaultFmt){
  if(!item || item.q == null) return '';
  // Less than 1 kg or 1 l reads better in g or ml
  const small = { kg: 'g', l: 'ml' }[item.unit];
  if(small && (item.q2 != null ? item.q2 : item.q) < 1)
    item = Object.assign({}, item, { unit: small, q: item.q * 1000, q2: item.q2 == null ? null : item.q2 * 1000 });
  let a = round(item.q, item.unit, fmt);
  if(item.q2 != null) a += '–' + round(item.q2, item.unit, fmt);
  if(!item.unit) return a;
  const many = (item.q2 != null ? item.q2 : item.q) > 1.01;
  return a + ' ' + (many && UNITS[item.unit] ? UNITS[item.unit] : item.unit);
}
/** The name fitting the amount: "Eier" → "Ei" for one (only without a unit, the unit carries the number then) */
function nameFor(item){
  if(!item || item.q == null || item.unit) return item ? item.name : '';
  const many = (item.q2 != null ? item.q2 : item.q) > 1.01;
  return item.name.replace(/[\p{L}-]+/gu, w => many ? (PLUR.get(w) || w) : (SING.get(w) || w));
}
/** Unit word for a yield ("Portionen") fitting n */
function yieldUnit(unit, n){
  const u = String(unit || '');
  return n > 1.01 ? (PLUR.get(u) || u) : (SING.get(u) || u);
}
const singular = w => SING.get(w) || w;

/* ---------- Pictures: first match wins (more specific words first: Buttermilch before Butter, Olivenöl before Olive …) ---------- */
const W = '(?:^|[^a-zäöüß])', E = '(?:$|[^a-zäöüß])';
const PICS = [
  ['chocolate', /schoko|nougat|nutella|chocolate/],
  ['cocoa', /kakao|cocoa/],
  ['cheese', /käse|feta|mozzarella|parmesan|gouda|cheese/],
  ['yogurt', /joghurt|quark|schmand|sahne|crème|creme|skyr|yoghurt|yogurt|cream/],
  ['milk', /milch|kefir|milk/],
  ['butter', /butter|margarine/],
  ['honey', /sirup|honig|syrup|honey/],
  ['vanilla', /vanille|vanilla/],
  ['sugar', /zucker|sugar/],
  ['baking', /backpulver|natron|gelatine|puddingpulver|wackelpudding|baking powder|baking soda|bicarbonate|jelly/],
  ['yeast', /hefe|yeast/],
  ['cinnamon', /zimt|cinnamon/],
  ['mustard', /senf|mustard/],
  ['soda', /ginger ale/],
  ['spice', /curry|paprika|muskat|gewürz|chili|peperoni|ingwer|nutmeg|spice|ginger/],
  ['salt', /salz|salt/],
  ['pepper', /pfeffer|pepper/],
  ['broth', /brühe|fond|bouillon|stock|broth/],
  ['tomato', /tomate|tomato/],
  ['olive', /olive(?!nöl| oil)/],
  ['oil', /öl|balsamico|essig|fett|oil|vinegar|balsamic|fat/],
  ['egg', new RegExp(`${W}(ei|eier|eigelb|eiweiß|eiklar|eggs?|egg yolks?|egg whites?)${E}`)],
  ['potato', /kartoffel|potato/],
  ['flour', /mehl|grieß|stärke|flour|semolina|starch|locust bean/],
  ['garlic', /knoblauch|garlic/],
  ['onion', /zwiebel|lauch|schalotte|onion|leek|shallot/],
  ['avocado', /avocado/],
  ['apple', /apfel|äpfel|apple/],
  ['lemon', /zitrone|limette|orange|lemon|lime/],
  ['berry', /kirsch|beere|früchte|obst|cherr|berr|fruit/],
  ['raisins', /rosine|traube|raisin|grape/],
  ['nut', /nuss|nüsse|mandel|pinienkern|almond|nuts?\b/],
  ['seeds', /kern|samen|sesam|seed/],
  ['oats', /hafer|quinoa|müsli|reis|treber|oat|muesli|rice|spent grain/],
  ['pasta', /nudel|penne|spaghetti|pasta|lasagne|maccheroni|macaroni|noodle/],
  ['bread', /brot|baguette|crouton|brötchen|toast|bread|rolls?\b/],
  ['cabbage', /kohl|brokkoli|cabbage|broccoli|kale/],
  ['herb', /rucola|salat|petersilie|basilikum|oregano|thymian|rosmarin|salbei|liebstöckel|schnittlauch|dill|kräuter|minze|spinat|rocket|arugula|lettuce|salad|parsley|basil|thyme|rosemary|sage|lovage|chives|herb|mint|spinach/],
  ['ham', new RegExp(`schinken|speck|salami|wurst|bacon|sausage|${W}ham${E}`)],
  ['meat', /hack|gehacktes|fleisch|hähnchen|huhn|rind|schwein|mince|meat|beef|pork|chicken/],
  ['mushroom', /champignon|pilz|mushroom/],
  ['soda', /ginger ale|limonade|cola|sprudel|saft|bier|lemonade|juice|beer/],
  ['water', /wasser|water/],
  ['ice', new RegExp(`crushed ice|eiswürfel|ice cubes?|${W}(eis|ice)${E}`)],
];
/** Picture (symbol id in ingredients.svg) for an ingredient name; 'bowl' when nothing fits */
function pic(name){
  const s = String(name || '').toLowerCase();
  for(const [id, re] of PICS) if(re.test(s)) return id;
  return 'bowl';
}

window.Ingredients = { parse, scale, amountText, nameFor, yieldUnit, pic, singular, PICS };
})();
