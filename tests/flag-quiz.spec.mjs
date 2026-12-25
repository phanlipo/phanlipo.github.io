// Spaß mit Flaggen: country data (complete, files exist), rounds per level and region, answers without twins, playing
// both ways, mistakes, keyboard, reload, lookup, statistics, offline from the first visit, English.
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const LS = 'flag-quiz.state.v1';
const ctx = {};
vm.createContext(ctx);
for (const f of ['countries', 'engine']) vm.runInContext(readFileSync(new URL(`../flag-quiz/${f}.js`, import.meta.url), 'utf8'), ctx);
const { FlagData: D, FlagQuiz: Q } = ctx;
const plain = x => JSON.parse(JSON.stringify(x));
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
const q = (kind, code, options, answer = null) => ({ kind, code, options, answer });
// Starts the page with a known state (only once, so that a reload keeps what the page saved)
async function start(page, state = {}) {
  await page.addInitScript(([k, s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } }, [LS, state]);
  await page.goto('/flag-quiz/');
}
const TWO = () => ({ i: 0, qs: [q('country', 'ie', ['fr', 'ie', 'ci', 'it']), q('flag', 'jp', ['bd', 'pw', 'cn', 'jp'])] });

test.describe('data', () => {
  test('193 UN members + 4: codes, continents, names and flag files', () => {
    expect(D.countries).toHaveLength(197);
    expect(new Set(D.countries.map(c => c.code)).size).toBe(197);
    // UN members per continent: Europe 44 (with Russia and Cyprus), Africa 54, Asia 46, Americas 35, Oceania 14
    const n = r => D.countries.filter(c => c.region === r).length;
    expect([n('europe'), n('africa'), n('asia'), n('america'), n('oceania')]).toEqual([44 + 2, 54, 46 + 2, 35, 14]);
    for (const lang of ['de', 'en']) expect(new Set(D.countries.map(c => c[lang])).size).toBe(197);
    for (const c of D.countries) {
      expect(c.de && c.en && c.capital.de && c.capital.en && [1, 2, 3].includes(c.level), c.code).toBeTruthy();
      expect(existsSync(new URL(`../assets/vendor/flag-icons/${c.code}.svg`, import.meta.url)), c.code).toBe(true);
    }
    for (const c of [...D.twins, ...D.similar, ...D.hints.map(h => h.codes)].flat()) expect(Q.byCode.has(c), c).toBe(true);
  });

  test('rounds: 10 different countries, 4 different answers, never a twin of the right one', () => {
    const random = seeded(), bad = [];
    for (const region of ['world', ...D.regions]) for (const level of [1, 2, 3]) for (let i = 0; i < 30; i++) {
      const r = Q.makeRound({ kind: 'mixed', region, level }, {}, null, random);
      const where = `${region} ${level}`, codes = r.qs.map(x => x.code);
      if (new Set(codes).size !== 10) bad.push(`${where}: not 10 countries`);
      if (!Q.validRound(plain(r))) bad.push(`${where}: not valid`);
      for (const x of r.qs) {
        const at = `${where} ${x.code} ${x.options}`;
        if (new Set(x.options).size !== 4 || !x.options.includes(x.code)) bad.push(`${at}: options`);
        if ([['id', 'mc'], ['ro', 'td'], ['lu', 'nl']].some(g => g.includes(x.code) && g.every(c => x.options.includes(c)))) bad.push(`${at}: twins`);
        if (region !== 'world' && Q.byCode.get(x.code).region !== region) bad.push(`${at}: region`);
        if (level === 2 && x.options.some(o => Q.byCode.get(o).region !== Q.byCode.get(x.code).region)) bad.push(`${at}: continent`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('level: easy asks well-known flags only, hard offers look-alikes', () => {
    const random = seeded(3);
    for (let i = 0; i < 20; i++) for (const x of Q.makeRound({ kind: 'flag', region: 'world', level: 1 }, {}, null, random).qs)
      expect(x.options.every(c => Q.byCode.get(c).level === 1)).toBe(true);
    // Norway: Finland, Sweden, Denmark, Iceland have a Nordic cross too
    for (let i = 0; i < 20; i++) expect(Q.options('no', 'world', 3, random).filter(c => ['fi', 'se', 'dk', 'is'].includes(c))).toHaveLength(3);
  });

  test('missed flags come up more often than known ones', () => {
    const random = seeded(11), known = {};
    for (const c of Q.pool('world', 1)) known[c.code] = { right: 1, wrong: 0, last: true };
    known.jp = { right: 0, wrong: 1, last: false };
    const seen = { jp: 0, fr: 0 };
    for (let i = 0; i < 400; i++) for (const x of Q.makeRound({ kind: 'flag', region: 'world', level: 1 }, known, null, random).qs) if (x.code in seen) seen[x.code]++;
    expect(seen.jp).toBeGreaterThan(seen.fr * 2);
  });

  test('search: accents, umlauts, capitals, both languages', () => {
    const codes = (s, r = 'world') => plain(Q.search(s, r, 'de').map(c => c.code));
    expect(codes('osterreich')).toEqual(['at']);
    expect(codes('sao tome')).toEqual(['st']);
    expect(codes('Tokyo')).toEqual(['jp']);
    expect(codes('ivory')).toEqual(['ci']);
    expect(codes('tokio japan')).toEqual(['jp']); // every word, capital and country
    expect(codes('st. lucia')).toEqual(['lc']);
    expect(codes('guinea', 'oceania')).toEqual(['pg']);
    expect(codes('')).toHaveLength(197);
  });
});

test('a round both ways: wrong with a hint, right, result, practise the mistake', async ({ page }) => {
  await start(page, { round: TWO() });
  await expect(page.locator('#h-q')).toHaveText('Welches Land ist das?');
  await expect(page.locator('#qFlag')).toHaveAttribute('alt', 'Gesuchte Flagge'); // gives nothing away
  await expect.poll(() => page.locator('#qFlag').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  await page.click('.answer[data-code="ci"]');
  await expect(page.locator('#feedback')).toContainText('Leider falsch. Richtig ist: Irland.');
  await expect(page.locator('#feedback')).toContainText('Irland beginnt links mit Grün');
  await expect(page.locator('.answer.right')).toHaveText('Irland');
  await expect(page.locator('.answer.wrong')).toHaveText('Elfenbeinküste');
  await expect(page.locator('.answer').first()).toBeDisabled();
  await page.click('#btnNext');
  await expect(page.locator('#h-q')).toHaveText('Welche Flagge gehört zu: Japan?');
  await expect(page.locator('#qFlag')).toBeHidden();
  await expect(page.locator('.answer')).toHaveText(['Flagge 1', 'Flagge 2', 'Flagge 3', 'Flagge 4']);
  await page.click('.answer[data-code="jp"]');
  await expect(page.locator('#feedback')).toHaveText('Richtig!Hauptstadt: Tokio');
  await expect(page.locator('#nextText')).toHaveText('Zum Ergebnis');
  await page.click('#btnNext');
  await expect(page.locator('#score')).toHaveText('1 von 2');
  await expect(page.locator('#missedList')).toHaveText('Irland');
  expect((await stored(page)).known).toEqual({ ie: { right: 0, wrong: 1, last: false }, jp: { right: 1, wrong: 0, last: true } });
  await page.click('#btnRetry');
  await expect(page.locator('#pos')).toHaveText('Frage 1 von 1 · 0 richtig');
  await page.click('.answer[data-code="ie"]');
  await page.click('#btnNext');
  await expect(page.locator('#btnRetry')).toBeHidden();
  await page.click('#btnSetup');
  await expect(page.locator('#knownText')).toHaveText('Du erkennst 2 von 197 Flaggen.');
  await expect(page.locator('#btnMissed')).toBeHidden();
});

test('settings are kept; start gives 10 questions of the region', async ({ page }) => {
  await start(page);
  await page.click('#kind [data-kind="flag"]');
  await page.click('#level [data-level="3"]');
  await page.click('#region [data-region="oceania"]');
  await page.reload();
  await expect(page.locator('#kind [data-kind="flag"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnStart');
  const { round } = await stored(page);
  expect(round.qs).toHaveLength(10);
  for (const x of round.qs) { expect(x.kind).toBe('flag'); expect(Q.byCode.get(x.code).region).toBe('oceania'); }
});

test('keyboard, reload in the middle, quitting asks first', async ({ page }) => {
  await start(page, { round: TWO() });
  await page.keyboard.press('2');
  await expect(page.locator('#feedback')).toContainText('Richtig!');
  await page.reload();
  await expect(page.locator('#feedback')).toContainText('Richtig!');
  await page.keyboard.press('Enter');
  await expect(page.locator('#pos')).toHaveText('Frage 2 von 2 · 1 richtig');
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#btnQuit');
  await expect(page.locator('#play')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnQuit');
  await expect(page.locator('#setup')).toBeVisible();
  expect((await stored(page)).round).toBe(null);
});

test('a damaged round is dropped', async ({ page }) => {
  await start(page, { level: 9, region: 'moon', round: { i: 0, qs: [q('country', 'ie', ['fr', 'zz', 'ci', 'it'])] } });
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#level [data-level="1"]')).toHaveAttribute('aria-pressed', 'true');
});

test('tricky flags can be practised on their own', async ({ page }) => {
  await start(page, { known: { bt: { right: 0, wrong: 2, last: false }, fr: { right: 1, wrong: 0, last: true } } });
  await expect(page.locator('#btnMissed')).toHaveText('1 schwierige Flagge üben');
  await page.click('#btnMissed');
  expect((await stored(page)).round.qs.map(x => x.code)).toEqual(['bt']);
});

test('all flags: search, region, details with look-alikes', async ({ page }) => {
  await start(page);
  await page.click('#view [data-view="all"]');
  await expect(page.locator('#gallery li')).toHaveCount(197);
  await page.click('#allRegion [data-region="europe"]');
  await expect(page.locator('#count')).toHaveText('46 Länder');
  await page.fill('#q', 'oslo');
  await expect(page.locator('#gallery li')).toHaveText(['Norwegen']);
  await page.click('#gallery button');
  await expect(page.locator('#dlgH')).toHaveText('Norwegen');
  await expect(page.locator('#dlgFacts')).toHaveText('HauptstadtOsloKontinentEuropa');
  await expect(page.locator('#dlgHints')).toContainText('Island ein rotes Kreuz auf Blau');
  await page.click('#dlgClose');
  await page.fill('#q', 'xyz');
  await expect(page.locator('#none')).toBeVisible();
});

test('statistics in the menu, reset asks first', async ({ page }) => {
  await start(page, { known: { fr: { right: 1, wrong: 0, last: true }, ke: { right: 1, wrong: 0, last: true }, it: { right: 3, wrong: 1, last: false } } });
  await openMenuAt(page, '#stats');
  await expect(page.locator('#stats .stat-box').nth(0)).toHaveText('2Weltvon 197');
  await expect(page.locator('#stats .stat-box').nth(1)).toHaveText('1Europavon 46');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnReset');
  await expect(page.locator('#stats .stat-box').nth(0)).toHaveText('0Weltvon 197');
  expect((await stored(page)).known).toEqual({});
});

test('offline after the first visit: flags never looked at are there', async ({ page, context }) => {
  await start(page);
  // All 197 files are fetched through the service worker in the background
  await expect.poll(() => page.evaluate(async codes => {
    let n = 0;
    for (const c of codes) if (await caches.match(`../assets/vendor/flag-icons/${c}.svg`)) n++;
    return n;
  }, plain(D.countries.map(c => c.code))), { timeout: 25000 }).toBe(197);
  await context.setOffline(true);
  await page.reload();
  await page.click('#view [data-view="all"]');
  await page.fill('#q', 'Bhutan');
  await page.click('#gallery button');
  await expect.poll(() => page.locator('#dlgFlag').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  await context.setOffline(false);
});

test('switching the language in the middle of a question', async ({ page }) => {
  await start(page, { round: TWO() });
  await switchLang(page, 'en');
  await expect(page.locator('#h-q')).toHaveText('Which country is this?');
  await expect(page.locator('.answer')).toHaveText(['France', 'Ireland', 'Ivory Coast', 'Italy']);
});
