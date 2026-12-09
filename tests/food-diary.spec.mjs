// Ernährungstagebuch: entries per day, note for the day, summary for the practice (text, CSV), shortcuts, English.
import { readFileSync } from 'node:fs';
import { test, expect, clipboardText, switchLang, openMenuAt, closeMenu } from './helpers.mjs';

const NOW = new Date('2026-12-08T12:00:00+01:00');
test.use({ timezoneId: 'Europe/Berlin' });

const SEED = {
  entries: [
    { id: 'e1', d: '2026-12-07', t: '07:30', k: 'breakfast', food: 'Brot mit Käse, Kaffee', amount: '2 Scheiben' },
    { id: 'e2', d: '2026-12-07', t: '08:00', k: 'drink', food: 'Wasser', ml: 500 },
    { id: 'e3', d: '2026-12-07', t: '09:30', k: 'symptom', sym: ['bloating'], sev: 2 },
    { id: 'e4', d: '2026-12-08', t: '07:00', k: 'breakfast', food: 'Müsli mit Milch' },
    { id: 'e5', d: '2026-12-08', t: '08:00', k: 'drink', food: 'Kaffee', ml: 250 },
    { id: 'e6', d: '2026-12-08', t: '10:00', k: 'symptom', sym: ['bloating', 'pain'], sev: 3, note: 'nach dem Frühstück' },
    // Outside the 7-day period: must not count
    { id: 'e7', d: '2026-11-20', t: '12:00', k: 'lunch', food: 'Pizza' },
  ],
  days: { '2026-12-07': { w: 82.4 }, '2026-12-08': { w: 82, note: '30 min Spaziergang' } },
  settings: { range: '7', visit: '2026-12-10', name: 'Max Muster', birth: '1960-02-01', questions: [{ id: 'q1', text: 'Darf ich Milch trinken?' }], tab: 'diary' },
};
async function seed(page) {
  await page.addInitScript(s => {
    if (localStorage.getItem('food-diary.entries.v1')) return;
    localStorage.setItem('food-diary.entries.v1', JSON.stringify(s.entries));
    localStorage.setItem('food-diary.days.v1', JSON.stringify(s.days));
    localStorage.setItem('food-diary.settings.v1', JSON.stringify(s.settings));
  }, SEED);
}
const stored = (page, what) => page.evaluate(k => JSON.parse(localStorage.getItem(`food-diary.${k}.v1`)), what);

test.beforeEach(async ({ page }) => { await page.clock.install({ time: NOW }); });

test('a meal is logged with the time already set and survives a reload', async ({ page }) => {
  await page.goto('/food-diary/');
  await expect(page.locator('#dayLabel')).toHaveText('Heute, Dienstag, 8. Dezember');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#addTiles [data-add="lunch"]').click();
  await expect(page.locator('#entryDlg')).toBeVisible();
  await expect(page.locator('#fDate')).toHaveValue('2026-12-08');
  await expect(page.locator('#fTime')).toHaveValue('12:00');
  // Empty meal is refused
  await page.locator('#entryForm [type="submit"]').click();
  await expect(page.locator('#entryErr')).toHaveText('Bitte eintragen, was es war.');
  await page.fill('#fFood', 'Nudeln mit Tomatensoße');
  await page.fill('#fAmount', '1 Teller');
  await page.locator('#entryForm [type="submit"]').click();
  await expect(page.locator('#entryDlg')).toBeHidden();
  await expect(page.locator('#entries .name')).toHaveText(['Nudeln mit Tomatensoße']);
  await expect(page.locator('#entries .meta')).toHaveText(['12:00 · Mittagessen · 1 Teller']);
  await expect(page.locator('#daySum')).toHaveText('1 Mahlzeit');
  await page.reload();
  await expect(page.locator('#entries .name')).toHaveText(['Nudeln mit Tomatensoße']);
  const [e] = await stored(page, 'entries');
  expect(e).toMatchObject({ d: '2026-12-08', t: '12:00', k: 'lunch', food: 'Nudeln mit Tomatensoße', amount: '1 Teller' });
});

test('drink and symptoms, edit, delete with undo', async ({ page }) => {
  await page.goto('/food-diary/');
  await page.locator('#addTiles [data-add="drink"]').click();
  await expect(page.locator('#fMl')).toHaveValue('250');
  await expect(page.locator('#mlChips [data-ml="250"]')).toHaveAttribute('aria-pressed', 'true');
  await page.fill('#fFood', 'Tee');
  await page.locator('#mlChips [data-ml="500"]').click();
  await page.locator('#entryForm [type="submit"]').click();

  await page.locator('#addTiles [data-add="symptom"]').click();
  await expect(page.locator('#fFood')).toBeHidden();
  await page.locator('#entryForm [type="submit"]').click();
  await expect(page.locator('#entryErr')).toContainText('mindestens eine Beschwerde');
  await page.locator('#symChips [data-sym="heartburn"]').click();
  await page.locator('#sevSeg [data-sev="3"]').click();
  await page.fill('#fTime', '13:15');
  await page.locator('#entryForm [type="submit"]').click();

  await expect(page.locator('#entries .name')).toHaveText(['Tee', 'Sodbrennen']);
  await expect(page.locator('#entries .meta')).toHaveText(['12:00 · Getränk · 500 ml', '13:15 · Beschwerden · stark']);
  await expect(page.locator('#daySum')).toHaveText('0 Mahlzeiten · 0,5 l getrunken · Beschwerden 1×');

  // Edit: change the kind of the drink to a snack
  await page.locator('#entries .open').first().click();
  await expect(page.locator('#entryH')).toHaveText('Eintrag ändern');
  await page.locator('#kindChips [data-kind="snack"]').click();
  await page.fill('#fFood', 'Apfel');
  await page.locator('#entryForm [type="submit"]').click();
  await expect(page.locator('#entries .name')).toHaveText(['Apfel', 'Sodbrennen']);
  expect((await stored(page, 'entries')).length).toBe(2);

  // Delete at once, undo brings it back
  await page.getByRole('button', { name: 'Löschen: Sodbrennen' }).click();
  await expect(page.locator('#entries .name')).toHaveText(['Apfel']);
  await page.locator('.toast-action').click();
  await expect(page.locator('#entries .name')).toHaveText(['Apfel', 'Sodbrennen']);
});

test('days can be switched; weight and note for the day are saved per day', async ({ page }) => {
  await seed(page);
  await page.goto('/food-diary/');
  await expect(page.locator('#btnNext')).toBeDisabled();
  await expect(page.locator('#visitText')).toHaveText('Nächster Termin: Do., 10.12. – in 2 Tagen');
  await expect(page.locator('#weight')).toHaveValue('82,0');
  await page.click('#btnPrev');
  await expect(page.locator('#dayLabel')).toHaveText('Gestern, Montag, 7. Dezember');
  await expect(page.locator('#entries .name')).toHaveText(['Brot mit Käse, Kaffee', 'Wasser', 'Blähungen']);
  await expect(page.locator('#weight')).toHaveValue('82,4');
  await page.fill('#weight', '500');
  await page.locator('#weight').blur();
  await expect(page.locator('#weightErr')).toHaveText('Gewicht in kg zwischen 20 und 400 eintragen.');
  await page.fill('#weight', '81,95');
  await page.locator('#weight').blur();
  await expect(page.locator('#weightErr')).toHaveText('');
  await page.fill('#dayNote', 'Schlecht geschlafen');
  expect((await stored(page, 'days'))['2026-12-07']).toEqual({ w: 82, note: 'Schlecht geschlafen' });
  await page.locator('#day').fill('2026-12-01');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#weight')).toHaveValue('');
  await page.click('#btnToday');
  await expect(page.locator('#todayRow')).toBeHidden();
  await expect(page.locator('#dayNote')).toHaveValue('30 min Spaziergang');
});

test('summary for the practice: counts, symptoms, foods before symptoms, questions, text and CSV', async ({ page }) => {
  await seed(page);
  await page.goto('/food-diary/');
  await page.locator('#tab-report').click();
  await expect(page.locator('#from')).toHaveValue('2026-12-02');
  await expect(page.locator('#to')).toHaveValue('2026-12-08');
  await expect(page.locator('#repWho')).toHaveText('Max Muster, geb. 01.02.1960');
  await expect(page.locator('#repPeriod')).toHaveText('Zeitraum: 02.12.2026 – 08.12.2026 (7 Tage)');
  // 2 of 7 days; 2 meals / 2 days; 750 ml / 2 days = 0.375 l; weight first → last
  await expect(page.locator('#repBody .stat-box')).toHaveText([
    '2 von 7Tage mit Einträgen', '1,0Mahlzeiten je Tag (Ø)', '0,4 lGetrunken je Tag (Ø)', '2 von 7Tage mit Beschwerden', '82,4 → 82,0 kgGewicht']);
  await expect(page.locator('#repBody h3 + ul').first()).toHaveText('Blähungen: 2× (1 davon stark)Bauchschmerzen: 1× (1 davon stark)');
  // Coffee came before both symptom episodes (07:30 → 09:30, 08:00 → 10:00); everything else only once
  await expect(page.locator('#repBody h3', { hasText: 'Vor Beschwerden' }).locator('+ ul li')).toHaveText(['Kaffee: 2×']);
  await expect(page.locator('#repBody .day-block h4')).toHaveText(['Mo., 07.12.2026', 'Di., 08.12.2026']);

  // Questions: added, then deleted with undo
  await page.fill('#qIn', 'Brauche ich einen Laktosetest?');
  await page.locator('#qForm [type="submit"]').click();
  await expect(page.locator('#questions .q-text')).toHaveText(['Darf ich Milch trinken?', 'Brauche ich einen Laktosetest?']);

  await page.click('#btnCopy');
  expect(await clipboardText(page)).toBe([
    'Ernährungstagebuch',
    'Max Muster, geb. 01.02.1960',
    'Zeitraum: 02.12.2026 – 08.12.2026 (7 Tage)',
    'Nächster Termin: Do., 10.12.2026',
    '',
    '- Tage mit Einträgen: 2 von 7',
    '- Mahlzeiten je Tag (Ø): 1,0',
    '- Getrunken je Tag (Ø): 0,4 l',
    '- Tage mit Beschwerden: 2 von 7',
    '- Gewicht: 82,4 → 82,0 kg',
    '',
    'Beschwerden:',
    '- Blähungen: 2× (1 davon stark)',
    '- Bauchschmerzen: 1× (1 davon stark)',
    '',
    'Vor Beschwerden oft gegessen (bis 4 Std. vorher):',
    '- Kaffee: 2×',
    'Nur eine Zählung der Einträge – ob ein Zusammenhang besteht, klärt die Praxis.',
    '',
    'Fragen:',
    '- Darf ich Milch trinken?',
    '- Brauche ich einen Laktosetest?',
    '',
    'Tag für Tag:',
    '',
    'Mo., 07.12.2026',
    '07:30 Frühstück: Brot mit Käse, Kaffee (2 Scheiben)',
    '08:00 Getränk: Wasser (500 ml)',
    '09:30 Beschwerden (mittel): Blähungen',
    'Gewicht 82,4 kg',
    '',
    'Di., 08.12.2026',
    '07:00 Frühstück: Müsli mit Milch',
    '08:00 Getränk: Kaffee (250 ml)',
    '10:00 Beschwerden (stark): Blähungen, Bauchschmerzen – nach dem Frühstück',
    'Gewicht 82,0 kg',
    'Tagesnotiz: 30 min Spaziergang',
  ].join('\n'));

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
  expect(dl.suggestedFilename()).toBe('ernaehrungstagebuch-2026-12-02-bis-2026-12-08.csv');
  const csv = readFileSync(await dl.path(), 'utf8');
  expect(csv.split('\r\n')).toEqual([
    '﻿Datum;Uhrzeit;Art;Was;Menge;ml;Beschwerden;Stärke;Notiz',
    '2026-12-07;07:30;Frühstück;Brot mit Käse, Kaffee;2 Scheiben;;;;',
    '2026-12-07;08:00;Getränk;Wasser;;500;;;',
    '2026-12-07;09:30;Beschwerden;;;;Blähungen;mittel;',
    '2026-12-08;07:00;Frühstück;Müsli mit Milch;;;;;',
    '2026-12-08;08:00;Getränk;Kaffee;;250;;;',
    '2026-12-08;10:00;Beschwerden;;;;Blähungen, Bauchschmerzen;stark;nach dem Frühstück',
    '2026-12-07;;Tagesnotiz;;82,4 kg;;;;',
    '2026-12-08;;Tagesnotiz;;82 kg;;;;30 min Spaziergang',
    '',
  ]);

  // Another period: "Alles" starts at the first entry; own dates switch to a custom range
  await page.locator('#rangeChips [data-range="all"]').click();
  await expect(page.locator('#from')).toHaveValue('2026-11-20');
  await page.locator('#from').fill('2026-12-08');
  await expect(page.locator('#repPeriod')).toHaveText('Zeitraum: 08.12.2026 – 08.12.2026 (1 Tage)');
  await expect(page.locator('#rangeChips [aria-pressed="true"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#tab-report')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#from')).toHaveValue('2026-12-08');
});

test('name for the printout is set in the menu', async ({ page }) => {
  await page.goto('/food-diary/');
  await openMenuAt(page, 'summary');
  await page.locator('summary', { hasText: 'Einstellungen' }).first().click();
  await page.fill('#pName', 'Erika Beispiel');
  await closeMenu(page);
  await page.locator('#tab-report').click();
  await expect(page.locator('#repWho')).toHaveText('Erika Beispiel');
  expect((await stored(page, 'settings')).name).toBe('Erika Beispiel');
});

test('shortcuts open a new entry of the right kind', async ({ page }) => {
  await page.goto('/food-diary/?shortcut=meal');
  await expect(page.locator('#entryDlg')).toBeVisible();
  await expect(page.locator('#kindChips [data-kind="lunch"]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/food-diary/?shortcut=symptom');
  await expect(page.locator('#kindChips [data-kind="symptom"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#symChips')).toBeVisible();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts written by the script follow the language', async ({ page }) => {
    await seed(page);
    await page.goto('/food-diary/');
    await expect(page.locator('#dayLabel')).toHaveText('Today, Tuesday 8 December');
    await expect(page.locator('#entries .meta').last()).toHaveText('10:00 · Symptoms · severe · nach dem Frühstück');
    await switchLang(page, 'de');
    await expect(page.locator('#entries .meta').last()).toHaveText('10:00 · Beschwerden · stark · nach dem Frühstück');
    await switchLang(page, 'en');
    await page.locator('#tab-report').click();
    await expect(page.locator('#repBody h3').first()).toHaveText('Symptoms');
    await expect(page.locator('#repBody h3 + ul li').first()).toHaveText('Bloating: 2× (1 of them severe)');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
    expect(readFileSync(await dl.path(), 'utf8').split('\r\n')[0]).toBe('﻿Date,Time,Type,What,Amount,ml,Symptoms,Severity,Note');
  });
});
