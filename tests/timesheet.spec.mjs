// Stundenzettel (timesheet/): calculations of logic.js (holidays, planned time, breaks, balance, vacation) and
// the app itself. The clock is fixed: Tuesday, 22 December 2026, 15:10 in Berlin.
import { readFileSync } from 'node:fs';
import { test, expect, axe, onDialog, openMenuAt, closeMenu, switchLang } from './helpers.mjs';
import '../assets/shared/holidays.js';
import '../timesheet/logic.js';

const H = globalThis.Hours;
const NOW = { key: '2026-12-22', min: 15 * 60 + 10 };
const work = (start, end, pause = 0, breaks = []) => ({ type: 'work', start, end, pause, breaks });
const settings = extra => H.cleanSettings({ ...H.defaults(), ...extra });

test.describe('calculations', () => {
  test('public holidays per state', () => {
    // Easter Sundays from the calendar
    expect([2024, 2025, 2026, 2027, 2038].map(H.easter)).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
    expect(Object.keys(H.holidays(2026, 'BY')).sort()).toEqual(['2026-01-01', '2026-01-06', '2026-04-03', '2026-04-06', '2026-05-01', '2026-05-14',
      '2026-05-25', '2026-06-04', '2026-10-03', '2026-11-01', '2026-12-25', '2026-12-26']);
    expect(Object.values(H.holidays(2026, 'NI'))).toContain('reformation');
    expect(H.holidays(2017, 'BY')['2017-10-31']).toBe('reformation');   // once in all of Germany
    expect(H.holidays(2025, 'BE')['2025-05-08']).toBe('liberation');
    // Day of Repentance: Wednesday before 23 November – when the 23rd is a Wednesday itself, a week earlier
    const bub = y => Object.entries(H.holidays(y, 'SN')).find(([, v]) => v === 'repentance')[0];
    expect([2022, 2025, 2026].map(bub)).toEqual(['2022-11-16', '2025-11-19', '2026-11-18']);
    expect(H.holidays(2026, '')).toEqual({});
  });

  test('working time: breaks with and without times, past midnight', () => {
    const net = e => H.times(e).net;
    expect(net(work('08:00', '16:30', 30))).toBe(480);
    expect(net(work('08:00', '17:00', 10, [['12:00', '12:35']]))).toBe(495);
    expect(net(work('22:00', '06:15', 0, [['23:50', '00:20'], ['03:00', '03:15']]))).toBe(450);
  });

  test('checks of an entry', () => {
    expect(H.check(work('08:00', '16:30', 30))).toBeNull();
    expect(H.check(work('22:00', '06:00', 0, [['23:50', '00:20']]))).toBeNull();
    expect(H.check(work('', '16:00'))).toBe('start');
    expect(H.check(work('08:00', '08:00'))).toBe('same');
    expect(H.check(work('08:00', '16:00', 0, [['07:00', '07:30']]))).toBe('breakRange');
    expect(H.check(work('08:00', '16:00', 0, [['12:00', '13:00'], ['12:30', '13:30']]))).toBe('breakRange');
    expect(H.check(work('08:00', '16:00', 0, [['12:00', '']]))).toBe('breakTimes');
    expect(H.check(work('08:00', '', 0, [['12:00', '']]))).toBeNull();   // a running break
    expect(H.check(work('08:00', '09:00', 60))).toBe('pauseLong');
    expect(H.check({ type: 'vacation' })).toBeNull();
    expect(H.check({ type: 'party' })).toBe('type');
  });

  test('planned time follows the model valid on the day and is 0 on holidays', () => {
    const s = settings({ state: 'NI', extra: { '2026-12-24': 'Betriebsferien' }, models: [
      { id: 'a', from: '', days: [480, 480, 480, 480, 480, 0, 0] }, { id: 'b', from: '2026-07-01', days: [300, 300, 300, 0, 0, 0, 0] }] });
    expect(H.planned(s, '2026-06-30')).toBe(480);   // Tuesday
    expect(H.planned(s, '2026-07-01')).toBe(300);
    expect(H.planned(s, '2026-07-02')).toBe(0);
    expect(H.planned(s, '2026-05-01')).toBe(0);
    expect(H.planned(settings({ extra: { '2026-12-22': 'x' } }), '2026-12-22')).toBe(0);
  });

  test('balance by kind of day; open, running and future days do not count', () => {
    const s = settings({ state: 'NI' });
    const E = {
      '2026-12-01': work('08:00', '17:15', 30),                                   // 8:45 → +45
      '2026-12-02': { type: 'sick' },                                             // 0
      '2026-12-03': { type: 'flex' },                                             // −480
      '2026-12-04': { type: 'unpaid' },                                           // 0, no planned time
      '2026-12-05': work('10:00', '12:00'),                                       // Saturday → +120
      '2026-12-07': { type: 'vacation', half: true, start: '08:00', end: '12:30', pause: 0, breaks: [] },   // 4:30 + 4:00 → +30
      '2026-12-08': work('08:00', ''),                                            // forgotten
      '2026-12-22': work('08:00', ''),                                            // running
      '2026-12-23': { type: 'flex' },                                             // future
    };
    const r = H.month(s, E, 2026, 12, NOW);
    expect(r).toMatchObject({ diff: 45 - 480 + 120 + 30, target: 4 * 480, noEnd: 1, missing: 9 });
    expect(r.actual - r.target).toBe(r.diff);
    expect(r.types).toEqual({ sick: 1, flex: 2, unpaid: 1, vacation: 0.5 });
    // Nothing is missing before the first entry; an absence on a holiday uses up no day
    expect(H.month(s, E, 2026, 11, NOW).missing).toBe(0);
    expect(H.month(s, { '2026-12-25': { type: 'vacation' } }, 2026, 12, NOW).types).toEqual({});
  });

  test('carry-over and vacation go on into the next year; own values win', () => {
    const E = { '2025-12-01': work('08:00', '17:30', 30), '2025-12-02': { type: 'vacation' }, '2026-01-05': { type: 'vacation' }, '2026-12-28': { type: 'vacation' } };
    const s = settings({ years: { 2025: { vac: 28, carry: 90 } } });
    expect(H.year(s, E, 2025, NOW)).toMatchObject({ carry: 90, balance: 150, vacLeft: 27 });
    expect(H.year(s, E, 2026, NOW)).toMatchObject({ carry: 150, balance: 150, vac: 28, vacCarry: 27, vacUsed: 2, vacPlanned: 1, vacLeft: 53 });
    const own = settings({ years: { 2025: { vac: 28, carry: 90 }, 2026: { vac: 30, vacCarry: 0, carry: -30 } } });
    expect(H.year(own, E, 2026, NOW)).toMatchObject({ balance: -30, vacLeft: 28 });
  });

  test('clocking: break, resume, coming back later, night shift, forgotten end', () => {
    let e = H.punch(null, 'start', '08:00');
    e = H.punch(e, 'break', '12:00');
    expect(H.punch(e, 'break', '12:10')).toBeNull();
    e = H.punch(e, 'start', '12:30');
    e = H.punch(e, 'end', '16:00');
    expect(H.punch(e, 'end', '16:01')).toBeNull();
    e = H.punch(e, 'start', '18:00');
    e = H.punch(e, 'end', '19:00');
    expect(e).toMatchObject({ start: '08:00', end: '19:00', breaks: [['12:00', '12:30'], ['16:00', '18:00']] });
    expect(H.times(e).net).toBe(8 * 60 + 30);
    const s = settings();
    const E = { '2026-12-21': work('22:00', '') };
    expect(H.currentKey(s, E, { key: '2026-12-22', min: 300 })).toBe('2026-12-21');
    expect(H.day(s, E, '2026-12-21', { key: '2026-12-22', min: 300 }).work).toBe(420);
    expect(H.currentKey(s, E, NOW)).toBe('2026-12-22');   // after more than 16 hours a new day starts
  });

  test('hints of the Working Hours Act', () => {
    const s = settings();
    const h = (e, prev) => H.hints(s, { '2026-12-21': prev, '2026-12-22': e }, '2026-12-22', { key: '2026-12-22', min: 1439 });
    expect(h(work('08:00', '14:00'))).toEqual([]);                                 // exactly 6 hours
    expect(h(work('08:00', '14:30'))).toEqual(['pause30']);
    expect(h(work('08:00', '16:30', 0, [['12:00', '12:10'], ['14:00', '14:20']]))).toEqual(['pause30']);   // 10 minutes are too short
    expect(h(work('08:00', '18:00', 30))).toEqual(['pause45']);
    expect(h(work('08:00', '19:00', 45))).toEqual(['tenHours']);
    expect(h(work('06:30', '10:00'), work('12:00', '20:00', 30))).toEqual(['rest11']);
  });

  test('amounts of time', () => {
    expect(['7:48', '7,8', '7.8', '-3:30', '−0:05', '8', '8:70', 'x'].map(H.parseDur)).toEqual([468, 468, 468, -210, -5, 480, NaN, NaN]);
    expect([468, -5, 0].map(x => H.dur(x, true))).toEqual(['+7:48', '−0:05', '0:00']);
  });
});

test.describe('app', () => {
  test.use({ timezoneId: 'Europe/Berlin' });
  const at = (page, time, day = '2026-12-22') => page.clock.setFixedTime(new Date(`${day}T${time}:00+01:00`));
  const entries = page => page.evaluate(() => JSON.parse(localStorage.getItem('timesheet.entries.v1')));
  const seed = (page, E, S) => page.addInitScript(([e, s]) => {
    if (localStorage.getItem('timesheet.entries.v1')) return;
    localStorage.setItem('timesheet.entries.v1', JSON.stringify(e));
    if (s) localStorage.setItem('timesheet.settings.v1', JSON.stringify(s));
  }, [E, S || null]);
  test.beforeEach(async ({ page }) => { await at(page, '15:10'); });

  test('a day with the clock: in, break, resume, out – survives a reload; undo', async ({ page }) => {
    await at(page, '08:00');
    await page.goto('/timesheet/');
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#btnEnd')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#state')).toHaveText('Arbeit seit 08:00 Uhr');
    await at(page, '12:00');
    await page.click('#btnBreak');
    await expect(page.locator('#state')).toHaveText('Pause seit 12:00 Uhr');
    await at(page, '12:30');
    await page.reload();
    await expect(page.locator('#big')).toHaveText('4:00');
    await expect(page.locator('#btnStart')).toHaveText('Weiter');
    await page.click('#btnStart');
    await expect(page.locator('#leave')).toHaveText('Soll 8:00 erreicht um 16:30 Uhr');
    await at(page, '17:00');
    await page.click('#btnEnd');
    await expect(page.locator('#state')).toHaveText('Feierabend um 17:00 Uhr');
    await expect(page.locator('#big')).toHaveText('8:30');
    await expect(page.locator('#overStats .stat-box').nth(1)).toContainText('+0:30');
    expect((await entries(page))['2026-12-22']).toEqual({ type: 'work', start: '08:00', end: '17:00', pause: 0, breaks: [['12:00', '12:30']] });
    await page.click('.toast-action');
    await expect(page.locator('#state')).toHaveText('Arbeit seit 08:00 Uhr');
  });

  test('app shortcut clocks in once, not again on reload', async ({ page }) => {
    await page.goto('/timesheet/?shortcut=start');
    await expect(page.locator('#state')).toHaveText('Arbeit seit 15:10 Uhr');
    await page.reload();
    await expect(page.locator('#state')).toHaveText('Arbeit seit 15:10 Uhr');
    expect(Object.keys(await entries(page))).toEqual(['2026-12-22']);
  });

  test('clocking in on a vacation day asks first', async ({ page }) => {
    await seed(page, { '2026-12-22': { type: 'vacation' } });
    await page.goto('/timesheet/');
    await expect(page.locator('#state')).toHaveText('Urlaub');
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnStart');
    expect((await entries(page))['2026-12-22'].type).toBe('vacation');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnStart');
    await expect(page.locator('#state')).toHaveText('Arbeit seit 15:10 Uhr');
  });

  test('fill in a day: suggestion, breaks, errors, delete with undo', async ({ page }) => {
    await page.goto('/timesheet/');
    await page.click('#tab-month');
    const row = page.locator('#days [data-day="2026-12-21"]');
    await row.click();
    await expect(page.locator('#dStart')).toHaveValue('08:00');
    await expect(page.locator('#dLive')).toHaveText('Arbeit 8:00 · Pause 0:30 · Saldo 0:00');
    await page.fill('#dEnd', '');
    await page.click('#dayForm [type=submit]');
    await expect(page.locator('#dErr')).toHaveText('Ende eintragen.');
    await page.fill('#dEnd', '19:00');
    await page.fill('#dPause', '');
    await page.click('#btnBreakAdd');
    const times = page.locator('#breaks input');
    await times.nth(0).fill('07:00');
    await times.nth(1).fill('07:30');
    await page.click('#dayForm [type=submit]');
    await expect(page.locator('#dErr')).toContainText('Pausen müssen');
    await times.nth(0).fill('12:00');
    await times.nth(1).fill('12:30');
    await expect(page.locator('#dHints .notice')).toHaveCount(2);   // over 10 hours, only 30 minutes of break
    await page.fill('#dNote', '<b>Inventur</b>');
    await page.click('#dayForm [type=submit]');
    await expect(row).toContainText('08:00–19:00 · 30 min Pause · <b>Inventur</b>');
    await expect(row).toContainText('+2:30');
    await expect(row).toBeFocused();
    await expect(page.locator('#monthStats')).toContainText('10:30');
    await row.click();
    await page.click('#btnDayDel');
    await expect(row).not.toContainText('Arbeit');
    await page.click('.toast-action');
    await expect(row).toContainText('+2:30');
  });

  test('vacation for a period skips weekends, holidays and existing entries', async ({ page }) => {
    await seed(page, { '2026-12-23': { type: 'sick' } }, { state: 'NI', years: { 2026: { vac: 30 } } });
    await page.goto('/timesheet/');
    await page.click('#tab-month');
    await page.click('#btnAbsence');
    await page.fill('#aFrom', '2026-12-23');
    await page.fill('#aTo', '2027-01-04');
    // 24, 28–31 December, 4 January (25/26 December and 1 January are public holidays)
    await expect(page.locator('#aLive')).toHaveText('6 Tage werden eingetragen');
    await page.click('#btnAbsSave');
    expect(Object.keys(await entries(page))).toEqual(['2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04']);
    await page.click('#tab-year');
    await expect(page.locator('#yearStats .stat-box').nth(2)).toHaveText('25Resturlaub');
  });

  test('forgotten end and missing days are shown and lead to the day', async ({ page }) => {
    await seed(page, { '2026-12-17': work('08:00', '') });
    await page.goto('/timesheet/');
    await expect(page.locator('#forgotten')).toContainText('Am Donnerstag, 17. Dezember fehlt das Ende.');
    await expect(page.locator('#forgotten')).toContainText('Offene Tage im Dezember: 2');
    await page.click('#forgotten [data-day]');
    await page.fill('#dEnd', '16:00');
    await page.click('#dayForm [type=submit]');
    await expect(page.locator('#forgotten')).not.toContainText('fehlt das Ende');
  });

  test('settings: state, new working time, day off; carry-over of the year', async ({ page }) => {
    await page.goto('/timesheet/');
    await openMenuAt(page, '#sState');
    await page.selectOption('#sState', 'SN');
    await page.click('#btnModelAdd');
    await page.fill('#mFrom', '2026-12-01');
    for (const [i, v] of ['7,8', '7:48', '7.8', '0', '30'].entries()) await page.fill(`#mD${i}`, v);
    await page.click('#modelForm [type=submit]');
    await expect(page.locator('#mErr')).toContainText('zwischen 0 und 24');
    await page.fill('#mD4', '');
    await expect(page.locator('#mLive')).toHaveText('23,4 Stunden pro Woche');
    await page.click('#modelForm [type=submit]');
    await expect(page.locator('#modelList li')).toHaveCount(2);
    await page.fill('#xDate', '2026-12-28');
    await page.fill('#xName', 'Betriebsruhe');
    await page.click('#extraForm [type=submit]');
    await expect(page.locator('#extraList')).toContainText('Betriebsruhe');
    await closeMenu(page);
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#leave')).toHaveText('Soll heute: 7:48');
    await page.click('#tab-month');
    await expect(page.locator('#days [data-day="2026-12-28"]')).toContainText('Betriebsruhe');
    await page.click('#tab-year');
    await page.click('#btnYearEdit');
    await page.fill('#yCarry', 'viel');
    await page.click('#yearForm [type=submit]');
    await expect(page.locator('#yErr')).toContainText('Stunden:Minuten');
    await page.fill('#yCarry', '-3:30');
    await page.fill('#yVac', '27,5');
    await page.click('#yearForm [type=submit]');
    await expect(page.locator('#yearStats')).toContainText('−3:30');
    await expect(page.locator('#yearStats')).toContainText('27,5');
  });

  test('CSV follows the language, printout adds up', async ({ page }) => {
    await seed(page, { '2026-12-01': { ...work('08:00', '16:45', 30), note: '=SUMME(A1)' }, '2026-12-23': { type: 'vacation' } }, { name: 'Alex Beispiel' });
    await page.goto('/timesheet/');
    await page.click('#tab-month');
    const csv = async () => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]); return [d.suggestedFilename(), readFileSync(await d.path(), 'utf8').split('\r\n')]; };
    let [name, lines] = await csv();
    expect(name).toBe('stundenzettel-2026-12.csv');
    expect(lines).toHaveLength(33);   // head, 31 days, end
    expect(lines[1]).toBe("2026-12-01;Di;Arbeit;08:00;16:45;30;8,25;8,25;8,00;0,25;;;'=SUMME(A1)");
    expect(lines[2]).toMatch(/^2026-12-02;Mi;fehlt;/);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await expect(page.locator('#printOut h1')).toHaveText('Stundenzettel Dezember 2026');
    await expect(page.locator('#printOut tr').last()).toHaveText(/Summe0:308:158:158:00\+0:15/);
    await switchLang(page, 'en');
    [name, lines] = await csv();
    expect(name).toBe('timesheet-2026-12.csv');
    expect(lines[1]).toBe("2026-12-01,Tue,Work,08:00,16:45,30,8.25,8.25,8.00,0.25,,,'=SUMME(A1)");
  });

  for (const colorScheme of ['light', 'dark']) {
    test(`views and dialogs are accessible (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await seed(page, { '2026-12-17': work('08:00', ''), '2026-12-18': work('08:00', '19:30', 30), '2026-12-22': work('08:00', '', 0, [['12:00', '12:30']]) });
      await page.goto('/timesheet/');
      const ok = async () => expect((await axe(page).analyze()).violations.map(v => v.id + ' ' + v.nodes.map(n => n.target).join(' '))).toEqual([]);
      await ok();
      await page.click('#tab-year'); await ok();
      await page.click('#tab-month'); await ok();
      await page.click('#days [data-day="2026-12-18"]'); await ok();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});
