// Spielzettel: built-in templates, filling in with computed totals (scorecard bonus, tracks, categories), entries
// kept per template and over a reload, clear with undo, editing a built-in makes an own copy, JSON import (also the
// drafts from the issue) and export, faulty files rejected with the place of the error, A4 PDF with several sheets.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, switchLang } from './helpers.mjs';

const URL_ = '/game-sheets/';
const S = 'game-sheets.state.v1', T = 'game-sheets.templates.v1';
const load = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
const cell = (page, id) => page.locator(`#sheet [data-id="${id}"]`);
const calc = (page, id) => page.locator(`#sheet [data-calc="${id}"]`);
const chip = (page, name) => page.locator('#tplChips button').filter({ has: page.getByText(name, { exact: true }) });

async function download(page, button) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: dl.suggestedFilename(), buf: readFileSync(await dl.path()) };
}
const json = (name, data) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });

test.beforeEach(async ({ page }) => { await page.goto(URL_); });

test('four neutral templates; the category grid: name, two tables with points column, a blank column to label yourself', async ({ page }) => {
  await expect(page.locator('#tplChips button')).toHaveText(['Kategorien-Runden', 'Zahlenleisten', 'Runden und Ansagen', 'Würfel-Wertung']);
  await expect(chip(page, 'Kategorien-Runden')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
  await expect(page.locator('#sheet table')).toHaveCount(3);
  await expect(page.locator('#sheet table').first().locator('thead th')).toHaveText(['Stadt', 'Land', 'Fluss', 'Tier', 'Beruf', 'Name', 'Punkte']);
  await expect(page.locator('#sheet table').first().locator('tbody tr')).toHaveCount(9); // 8 rows + sum
  // First row grey, as on the paper sheets
  await expect(page.locator('#sheet table').first().locator('tbody tr').first()).toHaveClass('alt');
  await expect(page.locator('#sheet table').nth(1).locator('thead th')).toHaveText(['Pflanze', 'Sport', 'Haushalt', 'Schule', 'Lebensmittel', '', 'Punkte']);
  await page.getByLabel('Eigene Kategorie', { exact: true }).fill('Farbe');
  await expect(page.getByLabel('Eigene Kategorie, Runde 1')).toBeVisible();
  await expect.poll(async () => (await load(page, S))?.fills?.['b-categories']?.values?.['h1.5']).toBe('Farbe');
  await expect(page.locator('#playersField')).toBeHidden();
});

test('categories: points add up per table and in total; entries survive a reload', async ({ page }) => {
  await page.getByLabel('Stadt, Runde 1').fill('Aachen');
  await cell(page, 'p0.0').fill('10');
  await cell(page, 'p0.1').fill('5');
  await cell(page, 'p1.0').fill('15');
  await expect(calc(page, 'P0')).toHaveText('15');
  await expect(calc(page, 'P1')).toHaveText('15');
  await expect(calc(page, 'T')).toHaveText('30');
  await expect.poll(async () => (await load(page, S))?.fills?.['b-categories']?.values).toEqual({ 'c0.0.0': 'Aachen', 'p0.0': '10', 'p0.1': '5', 'p1.0': '15' });
  await page.reload();
  await expect(page.getByLabel('Stadt, Runde 1')).toHaveValue('Aachen');
  await expect(calc(page, 'T')).toHaveText('30');
});

test('scorecard: games 1–5 of one person with hints, bonus from 63, recap of the upper part above the grand total', async ({ page }) => {
  await chip(page, 'Würfel-Wertung').click();
  await expect(page.locator('#playersField label')).toHaveText('Spiele 5');
  await expect(page.locator('#sheet thead th')).toHaveText(['Spiel 1', 'Spiel 2', 'Spiel 3', 'Spiel 4', 'Spiel 5']);
  await expect(page.locator('#sheet th[scope="row"]')).toHaveText(['Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser', 'Summe',
    'Bonus bei 63 oder mehr', 'Summe Oberer Teil', 'Dreierpasch', 'Viererpasch', 'Volles Haus', 'Kleine Folge', 'Große Folge', 'Fünf Gleiche',
    'Chance', 'Summe Unterer Teil', 'Summe Oberer Teil', 'Endsumme']);
  const hints = page.locator('#sheet td.static');
  await expect(hints.nth(1)).toHaveText('nur Einser zählen');
  await expect(page.locator('#sheet tr', { hasText: 'Bonus bei 63' }).locator('td.static')).toHaveText('plus 35');
  await expect(page.locator('#sheet tr', { hasText: 'Volles Haus' }).locator('td.static')).toHaveText('25 Punkte');
  await page.locator('#players').fill('2');
  await expect(page.locator('#sheet thead th')).toHaveText(['Spiel 1', 'Spiel 2']);
  // Game 1: 3+6+9+12+15+18 = 63 → bonus 35 → 98; chance 20 → total 118
  for (const [i, v] of ['3', '6', '9', '12', '15', '18'].entries()) await cell(page, `s0.${i}.0`).fill(v);
  await page.getByLabel('Chance, Spiel 1').fill('20');
  await cell(page, 's0.0.1').fill('2');
  await expect(calc(page, 'S0.0')).toHaveText('63');
  await expect(calc(page, 'B0.0')).toHaveText('35');
  await expect(calc(page, 'U0.0')).toHaveText(['98', '98']); // part total and its recap above the grand total
  await expect(calc(page, 'S1.0')).toHaveText('20');
  await expect(calc(page, 'T0')).toHaveText('118');
  // Game 2: 2 < 63 → no bonus
  await expect(calc(page, 'B0.1')).toHaveText('0');
  await expect(calc(page, 'T1')).toHaveText('2');
  await page.getByLabel('Name', { exact: true }).fill('Ada');
  await switchLang(page, 'en');
  await expect(page.getByLabel('Chance, Game 1')).toHaveValue('20');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ada');
  await expect(page.locator('#sheet table th[scope="row"]').first()).toHaveText('Ones');
});

test('tracks: crosses score by the tally, misses cost points; tap again takes a cross back', async ({ page }) => {
  await chip(page, 'Zahlenleisten').click();
  for (const id of ['t0.0', 't0.1', 't0.2', 't2.0', 'm0']) await cell(page, id).click();
  await expect(cell(page, 't0.2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Rot 4' })).toHaveAttribute('aria-pressed', 'true');
  // 3 crosses → 6, 1 cross → 1, one miss → −5: 6 + 1 − 5 = 2
  await expect(calc(page, 'ts0')).toHaveText('6');
  await expect(calc(page, 'ts2')).toHaveText('1');
  await expect(calc(page, 'mp')).toHaveText('-5');
  await expect(calc(page, 'T')).toHaveText('2');
  await cell(page, 't0.2').click();
  await expect(calc(page, 'ts0')).toHaveText('3');
  await expect(calc(page, 'T')).toHaveText('-1');
});

test('entries stay with their template; clear empties the sheet and can be undone', async ({ page }) => {
  await cell(page, 'p0.0').fill('7');
  await chip(page, 'Runden und Ansagen').click();
  // Rounds by number of players as on the paper sheet: 4 → 15, 3 → 20, 5 → 12, 6 → 10
  await expect(page.locator('#sheet tbody tr')).toHaveCount(15);
  for (const [n, rounds] of [[3, 20], [5, 12], [6, 10]]) {
    await page.locator('#players').fill(String(n));
    await expect(page.locator('#sheet tbody tr')).toHaveCount(rounds);
  }
  await page.locator('#players').fill('3');
  // Per player a wide points column and a narrow bid column
  await expect(page.locator('#sheet thead tr').nth(1).locator('th')).toHaveText(['Punkte', 'Ansage', 'Punkte', 'Ansage', 'Punkte', 'Ansage']);
  const w = await page.evaluate(() => ['r0.0.0', 'r0.0.1'].map(id => document.querySelector(`[data-id="${id}"]`).closest('td').offsetWidth));
  expect(w[0]).toBeGreaterThan(w[1]);
  await cell(page, 'r0.0.0').fill('-10');
  await page.getByLabel('Spieler 1, Runde 2, Ansage').fill('3');
  await chip(page, 'Kategorien-Runden').click();
  await expect(cell(page, 'p0.0')).toHaveValue('7');
  await page.click('#btnClear');
  await expect(cell(page, 'p0.0')).toHaveValue('');
  await page.locator('#toast button').click();
  await expect(cell(page, 'p0.0')).toHaveValue('7');
  await chip(page, 'Runden und Ansagen').click();
  await expect(cell(page, 'r0.0.0')).toHaveValue('-10');
  await expect(cell(page, 'r1.0.1')).toHaveValue('3');
});

test('editing an included template saves an own copy with the entries; the original stays', async ({ page }) => {
  await chip(page, 'Würfel-Wertung').click();
  await cell(page, 's0.0.0').fill('4');
  await openMenuAt(page, '#edTitle');
  await expect(page.locator('#edBuiltin')).toBeVisible();
  await page.fill('#edTitle', 'Würfelabend');
  await expect(page.locator('#toast')).toContainText('Als eigene Vorlage „Würfelabend“ gespeichert.');
  await page.fill('#edScores', '# Zahlen\nEinser\nZweier\n# Rest\nChance');
  await expect.poll(async () => (await load(page, T))?.[0]?.sections?.map(s => [s.title, s.categories, !!s.bonus]))
    .toEqual([['Zahlen', ['Einser', 'Zweier'], true], ['Rest', ['Chance'], false]]);
  const own = (await load(page, T))[0];
  expect(own).toMatchObject({ format: 'phanlipo-game-sheet', version: 1, type: 'scorecard', title: 'Würfelabend' });
  expect(own.id).toMatch(/^own-/);
  expect((await load(page, S)).current).toBe(own.id);
  await page.reload();
  await expect(page.locator('#tplChips button')).toHaveText(['Kategorien-Runden', 'Zahlenleisten', 'Runden und Ansagen', 'Würfel-Wertung', 'Würfelabend']);
  await expect(chip(page, 'Würfelabend')).toHaveAttribute('aria-pressed', 'true');
  await expect(cell(page, 's0.0.0')).toHaveValue('4');
  await expect(page.locator('#sheet th[scope="row"]')).toHaveText(['Einser', 'Zweier', 'Summe', 'Bonus bei 63 oder mehr', 'Summe Zahlen', 'Chance', 'Summe Rest', 'Summe Zahlen', 'Endsumme']);
  // A wrong value in the editor is explained and not saved
  await openMenuAt(page, '#edTitle');
  await page.fill('#edMaxP', '12');
  await expect(page.locator('#edError')).toHaveText('„players.max“ muss zwischen 1 und 8 liegen.');
  expect((await load(page, T))[0].players.max).toBe(6);
});

// The four drafts from the issue (#417), unchanged
const DRAFTS = { draftTemplateExamples: [
  { id: 'category-grid', type: 'category-grid', title: 'Kategorienrunden', playerNameFields: 1, scoreColumn: true, rowCount: 8,
    sections: [{ categories: ['Stadt', 'Land', 'Fluss', 'Tier', 'Beruf', 'Name'] }, { categories: ['Pflanze', 'Sport', 'Haushalt', 'Schule', 'Lebensmittel', 'Eigene Kategorie'] }],
    style: { alternateRowFill: true, headerIllustrations: false } },
  { id: 'number-track', type: 'number-track', title: 'Zahlenleisten',
    tracks: [
      { id: 'track-1', color: 'red', numbers: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], direction: 'ascending', endMarker: 'lock' },
      { id: 'track-2', color: 'yellow', numbers: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], direction: 'ascending', endMarker: 'lock' },
      { id: 'track-3', color: 'green', numbers: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2], direction: 'descending', endMarker: 'lock' },
      { id: 'track-4', color: 'blue', numbers: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2], direction: 'descending', endMarker: 'lock' }],
    crossTally: { values: [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78] }, misses: { slots: 4, penaltyPerMiss: 5 },
    result: { formula: 'sum(trackScores) - misses * penaltyPerMiss' } },
  { id: 'round-matrix', type: 'round-matrix', title: 'Runden und Ansagen', playerNameFields: 'selected-player-count', rounds: { from: 1, to: 20 },
    playerCountLayouts: [{ players: 3, roundCount: 20 }, { players: 4, roundCount: 15 }, { players: 5, roundCount: 12 }],
    cellType: 'handwritten-entry', layout: 'stair-step-by-player-count' },
  { id: 'dice-category-scorecard', type: 'category-scorecard', title: 'Würfel-Wertung', playerCount: { min: 1, max: 5 }, playerNameFields: 'one-per-player',
    sections: [
      { id: 'upper', title: 'Oberer Bereich', categories: ['Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'], subtotal: true, bonus: { threshold: 63, points: 35 }, total: true },
      { id: 'lower', title: 'Unterer Bereich', categories: ['Dreierpasch', 'Viererpasch', 'Volles Haus', 'Kleine Folge', 'Große Folge', 'Fünferpasch', 'Chance'], subtotal: true }],
    finalTotal: true, scoreCells: 'handwritten-entry' },
] };

test('JSON import: the drafts of the issue load as four own templates and work', async ({ page }) => {
  await page.setInputFiles('#pickJson', json('entwuerfe.json', DRAFTS));
  await expect(page.locator('#toast')).toContainText('4 Vorlage(n) geladen.');
  await expect(page.locator('#tplChips button')).toHaveCount(8);
  const own = await load(page, T);
  expect(own.map(t => [t.type, t.title])).toEqual([['categories', 'Kategorienrunden'], ['tracks', 'Zahlenleisten'], ['rounds', 'Runden und Ansagen'], ['scorecard', 'Würfel-Wertung']]);
  expect(own[1].tracks.map(t => [t.label, t.color, t.lock])).toEqual([['A', 'red', true], ['B', 'yellow', true], ['C', 'green', true], ['D', 'blue', true]]);
  expect(own[1].misses).toEqual({ slots: 4, penalty: 5 });
  expect(own[2]).toMatchObject({ rounds: 20, roundsByPlayers: { 3: 20, 4: 15, 5: 12 }, players: { min: 3, max: 5 } });
  // The last one is shown: scorecard with up to 5 players
  await expect(page.locator('#players')).toHaveAttribute('max', '5');
  await expect(page.locator('#sheet th[scope="colgroup"]')).toHaveText(['Oberer Bereich', 'Unterer Bereich']);
});

test('JSON import rejects faulty files and says where; export gives back the same template', async ({ page }) => {
  await page.setInputFiles('#pickJson', json('kaputt.json', '{"title": "x",'));
  await expect(page.locator('#message')).toContainText('Die Datei enthält keine gültige Vorlage. Kein gültiges JSON.');
  await page.setInputFiles('#pickJson', json('falsch.json', { title: 'Leisten', type: 'tracks', tracks: [{ label: 'A', numbers: [1] }] }));
  await expect(page.locator('#message')).toContainText('„tracks[0].numbers“: 2 bis 13 Einträge.');
  await page.setInputFiles('#pickJson', json('farbe.json', { title: 'Leisten', type: 'tracks', tracks: [{ label: 'A', color: 'pink', numbers: [1, 2] }] }));
  await expect(page.locator('#message')).toContainText('„tracks[0].color“: Farbe aus red, yellow, green, blue, purple, orange, gray.');
  expect(await load(page, T)).toBeNull();

  const tpl = { format: 'phanlipo-game-sheet', version: 1, title: 'Abendrunde', type: 'rounds', players: { min: 2, max: 4 }, rounds: 5, subColumns: [], total: true };
  await page.setInputFiles('#pickJson', json('runde.json', tpl));
  await expect(chip(page, 'Abendrunde')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sheet tbody tr')).toHaveCount(6);
  await openMenuAt(page, '#btnExport');
  const { name, buf } = await download(page, '#btnExport');
  expect(name).toBe('abendrunde.json');
  expect(JSON.parse(buf.toString('utf8'))).toEqual({ ...tpl, sumColumn: 1 });
});

test('own template: delete in the menu with undo; included templates cannot be deleted', async ({ page }) => {
  await openMenuAt(page, '#btnDelete');
  await expect(page.locator('#btnDelete')).toBeHidden();
  await page.click('#btnDuplicate');
  await expect(chip(page, 'Kategorien-Runden (eigene)')).toHaveAttribute('aria-pressed', 'true');
  await openMenuAt(page, '#btnDelete');
  await page.click('#btnDelete');
  await expect(page.locator('#tplChips button')).toHaveCount(4);
  await expect(page.locator('#toast')).toContainText('Vorlage „Kategorien-Runden (eigene)“ gelöscht.');
  await page.locator('#toast button').click();
  await expect(chip(page, 'Kategorien-Runden (eigene)')).toHaveAttribute('aria-pressed', 'true');
});

/** Pages of the PDF (saved without object streams) with their size and the number of drawn images */
function pdfPages(buf) {
  const s = buf.toString('latin1');
  expect(s.startsWith('%PDF-')).toBe(true);
  return [...s.matchAll(/\/Type \/Page\b(?!s)[\s\S]*?\/MediaBox \[([^\]]+)\]/g)].map(m => m[1].trim().split(/\s+/).map(Number).slice(2));
}

test('A4 PDF: copies over several pages, orientation, small-text note', async ({ page }) => {
  await expect(page.locator('input[name="per"][value="4"]')).toBeChecked();
  await expect(page.locator('#btnPdfLabel')).toHaveText('PDF herunterladen (1 Seite)');
  await page.fill('#copies', '6');
  await expect(page.locator('#btnPdfLabel')).toHaveText('PDF herunterladen (2 Seiten)');
  const a = await download(page, '#btnPdf');
  expect(a.name).toBe('spielzettel.pdf');
  // A4 portrait in points: 595.28 × 841.89
  const pages = pdfPages(a.buf);
  expect(pages).toHaveLength(2);
  for (const [w, h] of pages) { expect(w).toBeCloseTo(595.28, 1); expect(h).toBeCloseTo(841.89, 1); }
  await expect(page.locator('#status')).toHaveText('PDF gespeichert (6 Zettel).');

  await page.click('label:has(input[name="orient"][value="landscape"])');
  await expect(page.locator('#info')).toContainText('4 je Seite (quer) · 2 Seiten');
  const b = pdfPages((await download(page, '#btnPdf')).buf);
  expect(b[0][0]).toBeCloseTo(841.89, 1);
  // 8 category sheets per page get too small to read
  await page.click('label:has(input[name="per"][value="8"])');
  await expect(page.locator('#status')).toHaveText('Hinweis: Die Schrift ist sehr klein – weniger Zettel je Seite wählen.');
  await page.click('label:has(input[name="per"][value="1"])');
  await expect(page.locator('#status')).toHaveText('');
  await page.reload();
  await expect(page.locator('input[name="per"][value="1"]')).toBeChecked();
  await expect(page.locator('input[name="orient"][value="landscape"]')).toBeChecked();
});

test('printed entries: the preview shows filled-in values in pen blue only with "Einträge mitdrucken"', async ({ page }) => {
  await page.click('label:has(input[name="per"][value="1"])');
  const blue = () => page.evaluate(() => {
    const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i] > 40) n++; // pen blue (also smoothed into white); the category sheet has no other colour
    return n;
  });
  expect(await blue()).toBe(0);
  await page.getByLabel('Name', { exact: true }).fill('Bertha');
  await cell(page, 'p0.0').fill('10');
  await expect.poll(blue).toBeGreaterThan(20);
  await page.uncheck('#optFilled');
  await expect.poll(blue).toBe(0);
});
