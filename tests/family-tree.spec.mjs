// Stammbaum: the reader (gedcom.mjs: encodings, CONT/CONC, names, dates, links, relationships) without a browser,
// and the page: sample, family / ancestors / descendants / list, details, home person, copy, errors, kept file,
// open-with launch, offline, English, axe. WebMCP in webmcp.spec.mjs. All people here are invented.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, menuClosed, switchLang, switchTheme, axe, mockLaunchQueue, clipboardText } from './helpers.mjs';
import * as G from '../family-tree/gedcom.mjs';

const SAMPLE = readFileSync('family-tree/demo/beispiel.ged');
const sample = () => G.read(SAMPLE);
const byName = (m, name) => [...m.people.values()].find(p => p.name === name).id;
const ged = body => `0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n${body}\n0 TRLR\n`;
const file = (name, text) => ({ name, mimeType: 'application/x-gedcom', buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) });
const opened = page => expect(page.locator('#chartCard')).toBeVisible();

/* ---------- Reader (no browser) ---------- */
test.describe('reader', () => {
  test('the sample: header, people, families and both directions of the links', () => {
    const m = sample();
    expect(m.encoding).toBe('UTF-8');
    expect(m.head).toMatchObject({ source: 'Stammbaum-Beispiel', version: '5.5.1', charset: 'UTF-8' });
    expect([m.people.size, m.families.size, m.bad]).toEqual([24, 11, 0]);
    const lena = m.people.get('@I1@');
    expect(lena).toMatchObject({ given: 'Lena', surname: 'Sommer', name: 'Lena Sommer', sex: 'F', married: ['Klein'] });
    expect(G.parentsOf(m, '@I1@')).toEqual(['@I2@', '@I3@']);
    // siblings sorted by birth; Marco shares only the father
    expect(G.siblingsOf(m, '@I1@')).toEqual([{ id: '@I6@', half: true }, { id: '@I4@', half: false }]);
    expect(G.childrenOf(m, '@I2@')).toEqual(['@I6@', '@I4@', '@I1@']);
    expect(G.partnersOf(m, '@I2@').map(x => x.partner)).toEqual(['@I5@', '@I3@']);
    expect(G.ancestorDepth(m, '@I1@')).toBe(5);
    expect(G.surnames(m)[0]).toEqual(['Sommer', 12]);
  });

  test('line endings: LF, CRLF and CR give the same family', () => {
    const lf = SAMPLE.toString('utf8');
    expect(lf).not.toContain('\r');
    for (const eol of ['\r\n', '\r']) expect(G.read(Buffer.from(lf.replaceAll('\n', eol)))).toEqual(sample());
  });

  test('CONT and CONC, shared notes, sources, events with type, age and cause', () => {
    const m = sample();
    const fr = m.people.get('@I18@');
    expect(fr.notes).toEqual(['Friedrich übernahm 1925 die Werkstatt seines Vaters. Nach seiner Einberufung führte Maria den Betrieb weiter.\nBriefe aus dieser Zeit liegen im Familienarchiv.']);
    expect(fr.events.find(e => e.tag === 'BIRT').sources).toEqual([{ title: 'Kirchenbuch St. Martin, Kassel', page: 'Taufen 1899, Nr. 112' }]);
    expect(fr.events.find(e => e.tag === 'DEAT')).toMatchObject({ date: '1944', place: 'Italien', cause: 'gefallen' });
    const jo = m.people.get('@I20@');
    expect(jo.notes).toEqual(['Johann kam als Geselle aus Wolfhagen nach Kassel.\nDie Werkstatt bestand bis 1998.']);
    expect(jo.events.find(e => e.tag === 'EVEN')).toMatchObject({ type: 'Gründung der Werkstatt', date: '1896' });
    expect(m.people.get('@I11@')).toMatchObject({ nick: 'Heini' });
    expect(m.people.get('@I24@').events).toEqual([expect.objectContaining({ tag: 'BIRT' }), expect.objectContaining({ tag: 'DEAT', value: '', date: '' })]);
    expect(G.lifeSpan(m.people.get('@I24@'))).toBe('1908–?');
  });

  test('encodings: UTF-8 with BOM, UTF-16 (both orders), ANSEL and Windows-1252', () => {
    const text = ged('0 @I1@ INDI\n1 NAME Jürgen /Größer/\n1 SEX M');
    const check = (bytes, enc) => {
      const m = G.read(bytes);
      expect(m.encoding, enc).toBe(enc);
      expect(m.people.get('@I1@').name, enc).toBe('Jürgen Größer');
    };
    check(Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(text)]), 'UTF-8');
    check(Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(text, 'utf16le')]), 'UTF-16');
    const be = Buffer.from(text, 'utf16le'); be.swap16();
    check(Buffer.concat([Buffer.from([0xFE, 0xFF]), be]), 'UTF-16');
    check(Buffer.from(text, 'utf16le'), 'UTF-16');
    check(Buffer.from(text.replace('CHAR UTF-8', 'CHAR ANSI'), 'latin1'), 'Windows-1252');
    // ANSEL: the umlaut mark 0xE8 stands before its letter, ß is 0xCF
    const ansel = Buffer.from(ged('0 @I1@ INDI\n1 NAME J\u00e8urgen /Gr\u00e8o\u00cfer/').replace('CHAR UTF-8', 'CHAR ANSEL'), 'latin1');
    check(ansel, 'ANSEL');
    expect(G.decodeAnsel(Buffer.from([0xE2, 0x65, 0xF0, 0x63, 0xA5]))).toBe('éçÆ');
  });

  test('names: GIVN/SURN, surname in the middle, married names, no name', () => {
    const m = G.read(Buffer.from(ged([
      '0 @I1@ INDI', '1 NAME Anna Maria /von Berg/ Jr.', '1 NAME Anna /Weber/', '2 TYPE married',
      '0 @I2@ INDI', '1 NAME /Lang/', '0 @I3@ INDI', '1 SEX F', '0 @I4@ INDI', '1 NAME Karl', '2 GIVN Carl', '2 SURN Schmidt',
    ].join('\n'))));
    expect(m.people.get('@I1@')).toMatchObject({ given: 'Anna Maria', surname: 'von Berg', name: 'Anna Maria von Berg Jr.', married: ['Anna Weber'] });
    expect(m.people.get('@I2@')).toMatchObject({ given: '', surname: 'Lang', name: 'Lang' });
    expect(m.people.get('@I3@')).toMatchObject({ name: '', sex: 'F' });
    expect(m.people.get('@I4@')).toMatchObject({ given: 'Carl', surname: 'Schmidt' });
  });

  test('links written only on one side are completed; broken references are dropped', () => {
    const m = G.read(Buffer.from(ged([
      '0 @I1@ INDI', '1 SEX M', '0 @I2@ INDI', '1 SEX F', '1 FAMS @F1@', '0 @I3@ INDI', '1 FAMC @F1@', '1 FAMC @F9@',
      '0 @F1@ FAM', '1 HUSB @I1@', '1 CHIL @I4@', '1 CHIL @I99@', '0 @I4@ INDI',
    ].join('\n'))));
    const f = m.families.get('@F1@');
    expect(f).toMatchObject({ husb: '@I1@', wife: '@I2@' });
    expect(f.children.sort()).toEqual(['@I3@', '@I4@']);
    expect(m.people.get('@I1@').fams).toEqual(['@F1@']);
    expect(m.people.get('@I3@').famc).toEqual([{ fam: '@F1@', pedi: '' }]);
    expect(G.siblingsOf(m, '@I3@')).toEqual([{ id: '@I4@', half: false }]);
  });

  test('dates in German and English, years and sort keys', () => {
    const cases = [
      ['23 AUG 1988', '23. August 1988', '23 August 1988'], ['MAR 1900', 'März 1900', 'March 1900'], ['1871', '1871', '1871'],
      ['ABT 1900', 'um 1900', 'about 1900'], ['CAL 1850', 'errechnet 1850', 'calculated 1850'], ['EST 1700', 'geschätzt 1700', 'estimated 1700'],
      ['BEF 3 MAR 1900', 'vor 3. März 1900', 'before 3 March 1900'], ['AFT 1950', 'nach 1950', 'after 1950'],
      ['BET 1872 AND 1875', 'zwischen 1872 und 1875', 'between 1872 and 1875'], ['FROM 1896 TO 1932', '1896 bis 1932', '1896 to 1932'],
      ['FROM 1900', 'ab 1900', 'from 1900'], ['TO 1910', 'bis 1910', 'until 1910'], ['INT 1900 (laut Grabstein)', '1900', '1900'],
      ['(Sommer nach dem Krieg)', 'Sommer nach dem Krieg', 'Sommer nach dem Krieg'], ['@#DJULIAN@ 12 FEB 1700', '12. Februar 1700', '12 February 1700'],
      ['44 B.C.', '44 v. Chr.', '44 BC'], ['5 JAN 0099', '5. Januar 99', '5 January 99'],
    ];
    for (const [v, d, e] of cases) expect([G.formatDate(v), G.formatDate(v, 'en')], v).toEqual([d, e]);
    expect([G.yearOf('BET 1872 AND 1875'), G.yearOf('ABT 1900'), G.yearOf('(Ostern 1923)'), G.yearOf('')]).toEqual([1872, 1900, 1923, null]);
    expect(G.dateKey('23 AUG 1988')).toBe(19880823);
    expect(G.dateKey('1988')).toBeLessThan(G.dateKey('JAN 1988'));
    expect(G.dateKey('')).toBe(Infinity);
  });

  test('search: every word, diacritics and ß folded, married names, years and places', () => {
    const m = sample();
    const ids = q => G.search(m, q).map(p => p.id);
    expect(ids('sommer lena')).toEqual(['@I1@']);
    expect(ids('KLEIN')).toEqual(['@I7@', '@I8@', '@I1@']); // David, Mia, and Lena by her married name
    expect(ids('gertrud 1934')).toEqual(['@I12@']);
    expect(ids('munden')).toEqual(['@I12@']); // Hann. Münden
    expect(ids('grosser')).toEqual([]);
    expect(G.search(m, '').length).toBe(24);
  });

  test('relationships from the home person, in German and English', () => {
    const m = sample(), rel = (to, lang) => G.relationship(m, '@I1@', byName(m, to), lang);
    const cases = [
      ['Lena Sommer', 'Startperson', 'Home person'], ['Thomas Sommer', 'Vater', 'father'], ['Sabine Winter', 'Mutter', 'mother'],
      ['Jonas Sommer', 'Bruder', 'brother'], ['Marco Sommer', 'Halbbruder', 'half-brother'], ['Mia Klein', 'Tochter', 'daughter'],
      ['Heinrich Karl Sommer', 'Großvater', 'grandfather'], ['Ilse Hoffmann', 'Großmutter', 'grandmother'],
      ['Friedrich Wilhelm Sommer', 'Urgroßvater', 'great-grandfather'], ['Katharina Vogt', 'Ururgroßmutter', '2nd great-grandmother'],
      ['Klaus Sommer', 'Onkel', 'uncle'], ['Wilhelm Sommer', 'Großonkel', 'great-uncle'], ['Paul Sommer', 'Neffe', 'nephew'],
      ['Tobias Sommer', 'Cousin', 'first cousin'], ['Emma Sommer', 'Cousine, eine Generation versetzt', 'first cousin once removed'],
      ['David Klein', 'Ehemann', 'husband'], ['Anna Berger', 'Schwägerin', 'sister-in-law'], ['Petra Lang', 'Stiefmutter', 'stepmother'],
    ];
    for (const [to, d, e] of cases) expect([rel(to), rel(to, 'en')], to).toEqual([d, e]);
    // seen the other way round
    expect(G.relationship(m, '@I15@', '@I1@')).toBe('Cousine, eine Generation versetzt');
    expect(G.relationship(m, '@I7@', '@I2@')).toBe('Schwiegervater');
    expect(G.relationship(m, '@I2@', '@I7@')).toBe('Schwiegersohn');
    expect(G.relationship(m, '@I10@', '@I20@', 'en')).toBe('3rd great-grandfather');
    expect(G.relationship(m, '@I1@', '@I24@')).toBe('Urgroßmutter');
    // no relationship: the parents of the father's first wife are not in the tree, Petra's family is unknown
    expect(G.relationship(m, '@I6@', '@I9@')).toBe('Schwägerin'); // wife of his half-brother
  });

  test('blood relationship labels further out', () => {
    const l = (up, down, sex = 'M', lang = 'de') => G.bloodLabel({ up, down, half: false }, sex, lang);
    expect([l(5, 0), l(6, 0), l(7, 0, 'F'), l(0, 5), l(0, 7)]).toEqual(['Urururgroßvater', 'Vorfahr in der 6. Generation', 'Vorfahrin in der 7. Generation', 'Urururenkel', 'Nachkomme in der 7. Generation']);
    expect([l(3, 3), l(3, 2, 'F'), l(4, 1), l(1, 4, 'F'), l(4, 2, 'U')]).toEqual(['Cousin 2. Grades', 'Cousine, eine Generation versetzt', 'Urgroßonkel', 'Urgroßnichte', 'Cousin/Cousine, 2 Generationen versetzt']);
    expect([l(3, 3, 'M', 'en'), l(5, 3, 'F', 'en'), l(4, 1, 'M', 'en'), l(0, 4, 'U', 'en')]).toEqual(['second cousin', 'second cousin twice removed', '2nd great-uncle', '2nd great-grandchild']);
  });

  test('not GEDCOM, empty, or without people', () => {
    expect(() => G.read(Buffer.from(''))).toThrow('empty');
    expect(() => G.read(Buffer.from('Name;Geburt\nAnna;1900\n'))).toThrow('notGedcom');
    expect(() => G.read(Buffer.from(ged('0 @F1@ FAM')))).toThrow('noPeople');
  });
});

/* ---------- Page ---------- */
test.describe('page', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/family-tree/'); });

  test('the sample: family view, tapping a person, details with relationship, events and notes', async ({ page }) => {
    await expect(page.locator('#start')).toBeVisible();
    await expect(page.locator('#btnHome')).toBeHidden();
    await page.click('[data-example="sample"]');
    await opened(page);
    const chart = page.locator('#chart');
    await expect(chart.locator('.pbox.focus')).toContainText('Lena Sommer');
    await expect(chart.locator('.fam-parents .pbox')).toHaveText([/Heinrich Karl Sommer/, /Gertrud Brandt/, /Thomas Sommer/, /Werner Winter/, /Ilse Hoffmann/, /Sabine Winter/]);
    await expect(chart.locator('.fam-list').first().locator('.pbox')).toHaveText([/Marco Sommer\s*\* 1986 · halb/, /Jonas Sommer/]);
    await expect(chart.locator('.fam-partner')).toContainText('⚭ verheiratet 12. Juni 2021 in Göttingen');
    await expect(chart.locator('.fam-partner .fam-list .pbox')).toHaveText([/Mia Klein/]);
    await expect(page.locator('#pRel')).toHaveText('Das ist die Startperson.');
    await expect(page.locator('#pSub')).toHaveText('Ehename: Klein');
    await expect(page.locator('#btnSetHome')).toBeDisabled();

    await chart.locator('.pbox', { hasText: 'Heinrich Karl Sommer' }).click();
    await expect(chart.locator('.pbox.focus')).toContainText('Heinrich Karl Sommer');
    await expect(page.locator('#pName')).toHaveText('Heinrich Karl Sommer');
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Lena Sommer: Großvater');
    await expect(page.locator('#pSub')).toHaveText('genannt „Heini“');
    await expect(page.locator('#pFacts dt')).toHaveText(['Geburt', 'Beruf', 'Tod', 'Beerdigung']);
    await expect(page.locator('#pFacts dd').nth(2)).toHaveText('9. November 2009 · KasselAlter: 78');
    // great-grandfather: note with line break, source, cause of death
    await chart.locator('.pbox', { hasText: 'Friedrich Wilhelm Sommer' }).click();
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Lena Sommer: Urgroßvater');
    await expect(page.locator('#pFacts dd').nth(1)).toHaveText('1944 · ItalienUrsache: gefallen');
    await expect(page.locator('#pNotes .p-note')).toHaveText(/Betrieb weiter\.\nBriefe/);
    await expect(page.locator('#pSources li')).toHaveText(['Kirchenbuch St. Martin, Kassel, Taufen 1899, Nr. 112']);
    await page.click('#btnHome');
    await expect(page.locator('#pName')).toHaveText('Lena Sommer');
  });

  test('ancestors and descendants with 3 to 6 generations; the choice is saved', async ({ page }) => {
    await page.click('[data-example="sample"]');
    await opened(page);
    await expect(page.locator('#gens')).toBeHidden();
    await page.click('[data-view="ancestors"]');
    await expect(page.locator('#gens [data-gens="4"]')).toHaveAttribute('aria-pressed', 'true');
    const ped = page.locator('.pedigree');
    // 1 + 2 + 4 + 4 known great-grandparents (Winter side unknown: no gaps shown)
    await expect(ped.locator('.pbox:not(.empty)')).toHaveCount(11);
    await expect(ped.locator('.pbox.empty')).toHaveCount(0);
    await page.click('[data-gens="5"]');
    await expect(ped.locator('.pbox:not(.empty)')).toHaveCount(13);
    // Johann and Katharina above Friedrich; Maria's parents unknown: gaps only next to a known parent
    await expect(ped.locator('.ped-cell', { hasText: 'Johann Sommer' })).toHaveCSS('grid-column-start', '5');
    await expect(ped.locator('.pbox.empty')).toHaveCount(0);
    await page.click('[data-gens="3"]');
    await expect(ped.locator('.pbox')).toHaveCount(7);

    // descendants of the great-great-grandfather: 3 generations, then a count of the rest
    await ped.locator('.pbox', { hasText: 'Heinrich Karl Sommer' }).click();
    await page.click('[data-view="descendants"]');
    const desc = page.locator('.desc');
    await expect(desc.locator('.pbox.focus')).toContainText('Heinrich Karl Sommer');
    await expect(desc.locator('.dpart .pbox').first()).toContainText('Gertrud Brandt');
    await expect(desc.locator(':scope > li > ul > li > .drow > .pbox')).toHaveText([/Klaus Sommer/, /Thomas Sommer/]);
    await expect(page.locator('.more-gens')).toHaveText(['+ 1 weitere Nachkommen – tippen, um weiterzugehen', '+ 1 weitere Nachkommen – tippen, um weiterzugehen', '+ 1 weitere Nachkommen – tippen, um weiterzugehen']);
    await page.click('[data-gens="6"]');
    await expect(desc.locator('.pbox', { hasText: 'Mia Klein' })).toBeVisible();
    await expect(page.locator('.more-gens')).toHaveCount(0);
    await page.reload();
    await opened(page);
    await expect(page.locator('#views [data-view="descendants"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#pName')).toHaveText('Heinrich Karl Sommer');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('family-tree.settings.v1')))).toEqual({ keep: true, view: 'descendants', gens: 6 });
  });

  test('list with search; header search; surnames in the overview; home person and copy', async ({ page }) => {
    await page.click('[data-example="sample"]');
    await opened(page);
    await page.click('#btnSearch');
    await expect(page.locator('#q')).toBeFocused();
    await expect(page.locator('#listSum')).toHaveText('24 von 24 Personen');
    await expect(page.locator('#list .name').first()).toHaveText('Berger, Anna');
    await page.fill('#q', 'winter');
    await expect(page.locator('#list .name')).toHaveText(['Hoffmann, Ilse', 'Winter, Sabine', 'Winter, Werner']);
    await page.fill('#q', 'xyz');
    await expect(page.locator('#list li')).toHaveText('Niemand gefunden.');
    await page.fill('#q', 'paul');
    await page.click('#list [data-id]');
    await expect(page.locator('#views [data-view="family"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Lena Sommer: Neffe');

    await page.click('#btnSetHome');
    await expect(page.locator('#pRel')).toHaveText('Das ist die Startperson.');
    await page.click('#btnSearch');
    await page.fill('#q', 'lena');
    await page.click('#list [data-id]');
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Paul Sommer: Tante');

    await page.click('#btnCopy');
    expect(await clipboardText(page)).toBe('Lena Sommer\nEhename: Klein\nGeburt: 14. März 1995 · Kassel, Hessen, Deutschland\nBeruf: Tierärztin · Göttingen\nVater: Thomas Sommer\nMutter: Sabine Winter');

    await openMenuAt(page, '#overview summary');
    await page.locator('#overview summary').click();
    await expect(page.locator('#ovStats .stat-box')).toHaveText(['24Personen', '11Familien', '10Nachnamen', '5Generationen über der Startperson', '1870früheste Geburt']);
    await expect(page.locator('#ovFile')).toContainText('beispiel.ged');
    await page.locator('#ovNames [data-surname="Brandt"]').click();
    await menuClosed(page);
    await expect(page.locator('#list .name')).toHaveText(['Brandt, Ernst', 'Brandt, Gertrud', 'Lohmann, Frieda']);
  });

  test('errors: not GEDCOM and without people; a good file afterwards', async ({ page }) => {
    await page.setInputFiles('#fileIn', file('liste.ged', 'Name;Geburt\nAnna;1900\n'));
    await expect(page.locator('#openErrText')).toHaveText('Das ist keine GEDCOM-Datei (sie muss mit „0 HEAD“ beginnen).');
    await page.setInputFiles('#fileIn', file('leer.ged', ged('0 @F1@ FAM')));
    await expect(page.locator('#openErrText')).toHaveText('In der Datei stehen keine Personen.');
    await switchLang(page, 'en');
    await expect(page.locator('#openErrText')).toHaveText('The file contains no people.');
    await page.setInputFiles('#fileIn', file('ok.ged', ged('0 @I1@ INDI\n1 NAME Erika /Muster/\n1 SEX F\n1 BIRT\n2 DATE ABT 1900')));
    await opened(page);
    await expect(page.locator('#openErr')).toBeHidden();
    await expect(page.locator('#pFacts dd')).toHaveText('about 1900');
    await expect(page.locator('#chart')).toContainText('No parents recorded.');
  });

  test('photos are links, never loaded; local paths are only text', async ({ page }) => {
    const requests = [];
    page.on('request', r => requests.push(r.url()));
    await page.setInputFiles('#fileIn', file('fotos.ged', ged([
      '0 @I1@ INDI', '1 NAME Erika /Muster/', '1 OBJE', '2 FILE https://photos.example.org/a.jpg', '2 TITL Hochzeit',
      '1 OBJE @O1@', '0 @O1@ OBJE', '1 FILE C:\\Fotos\\b.jpg', '2 FORM jpg'].join('\n'))));
    await opened(page);
    const link = page.locator('#pMedia a');
    await expect(link).toHaveText('Hochzeit');
    await expect(link).toHaveAttribute('href', 'https://photos.example.org/a.jpg');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.locator('#pMedia li').nth(1)).toHaveText('Foto 2: C:\\Fotos\\b.jpg');
    expect(requests.filter(u => new URL(u).hostname === 'photos.example.org')).toEqual([]);
  });

  test('the opened file, person and home person survive a reload; closing removes them', async ({ page }) => {
    await page.setInputFiles('#fileIn', file('familie.ged', SAMPLE));
    await opened(page);
    await page.locator('#chart .pbox', { hasText: 'Jonas Sommer' }).click();
    await expect(page.locator('#pName')).toHaveText('Jonas Sommer');
    await page.click('#btnSetHome');
    await page.locator('#chart .pbox', { hasText: 'Paul Sommer' }).click();
    await expect.poll(() => page.evaluate(async () => (await caches.open('file:family-tree')).keys().then(k => k.length))).toBe(2);
    await page.reload();
    await opened(page);
    await expect(page.locator('#pName')).toHaveText('Paul Sommer');
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Jonas Sommer: Sohn');
    await openMenuAt(page, '#mClose');
    await page.click('#mClose');
    await menuClosed(page);
    await expect(page.locator('#start')).toBeVisible();
    await expect.poll(() => page.evaluate(async () => (await caches.open('file:family-tree')).keys().then(k => k.length))).toBe(0);
    await page.reload();
    await expect(page.locator('#start')).toBeVisible();
    // the sample is kept as a flag only
    await page.click('[data-example="sample"]');
    await opened(page);
    await expect.poll(() => page.evaluate(async () => (await caches.open('file:family-tree')).keys().then(k => k.map(r => new URL(r.url).pathname.split('/').pop())))).toEqual(['state']);
    await page.reload();
    await opened(page);
    await expect(page.locator('#pName')).toHaveText('Lena Sommer');
  });

  test('a broken kept file is dropped instead of failing again; keeping can be switched off', async ({ page }) => {
    await page.evaluate(async () => {
      const c = await caches.open('file:family-tree');
      await c.put('file', new Response('kaputt', { headers: { 'Content-Type': 'application/x-gedcom' } }));
      await c.put('state', new Response('{"focus":"@I1@","home":"@I1@","example":false}'));
    });
    await page.reload();
    await expect(page.locator('#start')).toBeVisible();
    await expect(page.locator('#openErr')).toBeHidden();
    await expect.poll(() => page.evaluate(async () => (await caches.open('file:family-tree')).keys().then(k => k.length))).toBe(0);
    await openMenuAt(page, '#setPage summary');
    await page.locator('#setPage summary').click();
    await page.locator('#optKeep').uncheck();
    await page.goto('/family-tree/');
    await page.setInputFiles('#fileIn', file('familie.ged', SAMPLE));
    await opened(page);
    await page.reload();
    await expect(page.locator('#start')).toBeVisible();
  });

  test('works offline: the sample is part of the app', async ({ page, context }) => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await page.click('[data-example="sample"]');
    await opened(page);
    await expect(page.locator('#pName')).toHaveText('Lena Sommer');
    await context.setOffline(false);
  });

  test('accessible in light and dark mode with a tree open, in every view (axe)', async ({ page }) => {
    await page.click('[data-example="sample"]');
    await opened(page);
    await page.locator('#chart .pbox', { hasText: 'Heinrich Karl Sommer' }).click();
    for (const theme of ['light', 'dark']) {
      await switchTheme(page, theme);
      for (const view of ['family', 'ancestors', 'descendants', 'list']) {
        await page.click(`[data-view="${view}"]`);
        const { violations } = await axe(page).analyze();
        expect(violations.map(v => `${theme} ${view}: ${v.id} ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
      }
    }
  });
});

test('opened with the installed app (file handler)', async ({ page }) => {
  await mockLaunchQueue(page, [{ name: 'familie.ged', mimeType: 'application/x-gedcom', buffer: SAMPLE }]);
  await page.goto('/family-tree/?opened=1');
  await opened(page);
  await expect(page.locator('#pName')).toHaveText('Lena Sommer');
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts written by the script, dates and relationships', async ({ page }) => {
    await page.goto('/family-tree/');
    await page.click('[data-example="sample"]');
    await opened(page);
    await expect(page.locator('#chart h3')).toHaveText(['Parents & grandparents', 'Siblings', 'Partners & children']);
    await expect(page.locator('.fam-partner .marr')).toHaveText('⚭ married 12 June 2021 in Göttingen');
    await page.locator('#chart .pbox', { hasText: 'Heinrich Karl Sommer' }).click();
    await page.locator('#chart .pbox', { hasText: 'Klaus Sommer' }).click();
    await expect(page.locator('#pRel')).toHaveText('Relationship to Lena Sommer: uncle');
    await expect(page.locator('#pFacts dt')).toHaveText(['Birth']);
    await switchLang(page, 'de');
    await expect(page.locator('#pRel')).toHaveText('Verwandtschaft zu Lena Sommer: Onkel');
    await expect(page.locator('#pFacts dt')).toHaveText(['Geburt']);
  });
});
