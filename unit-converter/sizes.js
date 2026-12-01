/* Einheitenrechner – clothing and shoe sizes without DOM (window.Sizes). Architecture: unit-converter/README.md.
   Sizes have no factors: every type is a table, one row per size, one column per size system. A value is a
   string (letters, inch sizes with ½/¾, the same in every language), a number (formatted in the language,
   e.g. 26,5 cm) or an object { de, en } (ages). The first system of a type is its key: a row is stored by its
   value there. Systems with `approx: true` are body measures or customary values, not size labels.
   These are guide values – brands and cuts differ (the help says so). */
(function (root) {
  'use strict';

  const row = (keys, values) => Object.fromEntries(keys.map((k, i) => [k, values[i]]));
  const rows = (keys, list) => list.map(v => row(keys, v));
  // ages of children's sizes: months below 2 years, then years
  const mo = (a, b) => ({ de: a + '–' + b + ' Monate', en: a + '–' + b + ' months' });
  const yr = (a, b) => ({ de: a + '–' + b + ' Jahre', en: a + '–' + b + ' years' });

  /* Shoes: the EU size counts the length of the last in Paris points (⅔ cm), the UK size counts barleycorns
     (⅓ inch) from 25 at a last of 25/3 inch, US men = UK + 1, US women = UK + 2.5; foot length ≈ last − 1.5 cm.
     UK/US are rounded to half sizes, the foot length to 0.5 cm. */
  const half = x => Math.round(x * 2) / 2;
  const halfStr = x => { const w = Math.floor(x); return (x - w ? (w ? String(w) : '') + '½' : String(w)); };
  const shoe = eu => {
    const last = eu / 1.5, uk = half(3 * last / 2.54 - 25);
    return { eu: String(eu), uk: halfStr(uk), usW: halfStr(uk + 2.5), usM: halfStr(uk + 1), foot: half(last - 1.5) };
  };

  const TYPES = [
    { id: 'women', icon: 'woman', de: 'Damen', en: 'Women',
      hint: { de: 'Oberteile, Kleider, Hosen und Röcke', en: 'Tops, dresses, trousers and skirts' },
      systems: [
        { id: 'de', short: 'DE', de: 'Deutschland (DE, AT, CH, NL)', en: 'Germany (DE, AT, CH, NL)' },
        { id: 'fr', short: 'FR', de: 'Frankreich, Belgien, Spanien', en: 'France, Belgium, Spain' },
        { id: 'it', short: 'IT', de: 'Italien', en: 'Italy' },
        { id: 'uk', short: 'UK', de: 'Großbritannien, Australien', en: 'UK, Australia' },
        { id: 'us', short: 'US', de: 'USA, Kanada', en: 'US, Canada' },
        { id: 'int', short: 'Int.', de: 'International (XS–XXL)', en: 'International (XS–XXL)' },
        { id: 'chest', short: { de: 'Brust cm', en: 'Bust cm' }, de: 'Brustumfang (cm)', en: 'Bust (cm)', approx: true },
      ],
      rows: rows(['de', 'fr', 'it', 'uk', 'us', 'int', 'chest'], [
        ['32', '34', '36', '4', '0', 'XXS', 76], ['34', '36', '38', '6', '2', 'XS', 80], ['36', '38', '40', '8', '4', 'S', 84],
        ['38', '40', '42', '10', '6', 'M', 88], ['40', '42', '44', '12', '8', 'L', 92], ['42', '44', '46', '14', '10', 'XL', 96],
        ['44', '46', '48', '16', '12', 'XXL', 100], ['46', '48', '50', '18', '14', '3XL', 104], ['48', '50', '52', '20', '16', '4XL', 110],
        ['50', '52', '54', '22', '18', '5XL', 116], ['52', '54', '56', '24', '20', '6XL', 122],
      ]), from: 'de', to: 'us', size: '38' },
    // German men's sizes are half the chest in cm; UK/US jacket sizes are the chest in inches
    { id: 'men', icon: 'man', de: 'Herren', en: 'Men',
      hint: { de: 'Sakkos, Anzüge, Mäntel, Pullover', en: 'Jackets, suits, coats, sweaters' },
      systems: [
        { id: 'de', short: 'DE/EU', de: 'Deutschland, EU (auch FR, IT)', en: 'Germany, EU (also FR, IT)' },
        { id: 'ukus', short: 'UK/US', de: 'UK, USA (Brust in Zoll)', en: 'UK, US (chest in inches)' },
        { id: 'int', short: 'Int.', de: 'International (XS–XXL)', en: 'International (XS–XXL)' },
        { id: 'chest', short: { de: 'Brust cm', en: 'Chest cm' }, de: 'Brustumfang (cm)', en: 'Chest (cm)', approx: true },
      ],
      rows: rows(['de', 'ukus', 'int', 'chest'], [
        ['44', '34', 'XS', 88], ['46', '36', 'S', 92], ['48', '38', 'M', 96], ['50', '40', 'L', 100], ['52', '42', 'XL', 104],
        ['54', '44', 'XXL', 108], ['56', '46', '3XL', 112], ['58', '48', '4XL', 116], ['60', '50', '5XL', 120], ['62', '52', '6XL', 124],
      ]), from: 'de', to: 'ukus', size: '50' },
    { id: 'shirt', icon: 'shirt', de: 'Hemden', en: 'Shirts',
      hint: { de: 'Herrenhemden nach Kragenweite', en: 'Men’s shirts by collar size' },
      systems: [
        { id: 'cm', short: { de: 'Kragen cm', en: 'Collar cm' }, de: 'Kragenweite (cm), EU', en: 'Collar (cm), EU' },
        { id: 'in', short: { de: 'Zoll', en: 'Inch' }, de: 'UK, USA (Zoll)', en: 'UK, US (inches)' },
        { id: 'int', short: 'Int.', de: 'International (XS–XXL)', en: 'International (XS–XXL)' },
      ],
      rows: rows(['cm', 'in', 'int'], [
        ['36', '14', 'XS'], ['37', '14½', 'S'], ['38', '15', 'S'], ['39', '15½', 'M'], ['40', '15¾', 'M'], ['41', '16', 'L'], ['42', '16½', 'L'],
        ['43', '17', 'XL'], ['44', '17½', 'XL'], ['45', '17¾', 'XXL'], ['46', '18', 'XXL'], ['47', '18½', '3XL'], ['48', '19', '3XL'],
      ]), from: 'cm', to: 'in', size: '40' },
    // children's sizes in Germany/EU are the body height in cm
    { id: 'kids', icon: 'baby-carriage', de: 'Kinder', en: 'Children',
      hint: { de: 'Größe = Körpergröße in cm', en: 'Size = body height in cm' },
      systems: [
        { id: 'cm', short: { de: 'DE/EU', en: 'DE/EU' }, de: 'Deutschland, EU (Körpergröße cm)', en: 'Germany, EU (height cm)' },
        { id: 'age', short: { de: 'Alter', en: 'Age' }, de: 'Alter (ungefähr)', en: 'Age (approximately)', approx: true },
      ],
      rows: rows(['cm', 'age'], [
        ['50', mo(0, 1)], ['56', mo(1, 2)], ['62', mo(2, 4)], ['68', mo(4, 6)], ['74', mo(6, 9)], ['80', mo(9, 12)], ['86', mo(12, 18)],
        ['92', mo(18, 24)], ['98', yr(2, 3)], ['104', yr(3, 4)], ['110', yr(4, 5)], ['116', yr(5, 6)], ['122', yr(6, 7)], ['128', yr(7, 8)],
        ['134', yr(8, 9)], ['140', yr(9, 10)], ['146', yr(10, 11)], ['152', yr(11, 12)], ['158', yr(12, 13)], ['164', yr(13, 14)],
        ['170', yr(14, 15)], ['176', yr(15, 16)],
      ]), from: 'cm', to: 'age', size: '104' },
    { id: 'shoes', icon: 'shoe', de: 'Schuhe', en: 'Shoes',
      hint: { de: 'Erwachsene', en: 'Adults' },
      systems: [
        { id: 'eu', short: 'EU', de: 'EU (DE, FR, IT …)', en: 'EU (DE, FR, IT …)' },
        { id: 'uk', short: 'UK', de: 'Großbritannien', en: 'UK' },
        { id: 'usW', short: { de: 'US Damen', en: 'US women' }, de: 'USA Damen', en: 'US women' },
        { id: 'usM', short: { de: 'US Herren', en: 'US men' }, de: 'USA Herren', en: 'US men' },
        { id: 'foot', short: { de: 'Fuß cm', en: 'Foot cm' }, de: 'Fußlänge (cm)', en: 'Foot length (cm)', approx: true },
      ],
      rows: Array.from({ length: 14 }, (_, i) => shoe(35 + i)), from: 'eu', to: 'usW', size: '38' },
  ];

  const byId = Object.fromEntries(TYPES.map(t => [t.id, t]));
  const system = (type, id) => byId[type] && byId[type].systems.find(s => s.id === id);
  const keyOf = type => byId[type].systems[0].id;
  const rowOf = (type, size) => byId[type] && byId[type].rows.find(r => r[keyOf(type)] === size);
  const norm = v => String(v).trim().toLowerCase().replace(/\s+/g, '').replace(',', '.').replace(/^xxxl$/, '3xl').replace(/\.5$/, '½').replace(/\.75$/, '¾');
  const text = (v, lang) => (v && typeof v === 'object' ? v[lang === 'en' ? 'en' : 'de'] : String(v));
  /** Finds the row of a size given in one system ("38", "8.5", "8½", "xl"); null when there is none */
  function find(type, from, size) {
    const t = byId[type];
    if (!t || !system(type, from)) return null;
    const want = norm(size);
    return t.rows.find(r => [text(r[from], 'de'), text(r[from], 'en')].some(v => norm(v) === want)) || null;
  }

  root.Sizes = { TYPES, byId, system, keyOf, rowOf, find, text };
})(typeof window !== 'undefined' ? window : globalThis);
