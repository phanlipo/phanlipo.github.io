// Führerschein-Theorie: catalogue file, learning rounds with progress, mistakes, topics, exam rules and timer.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang } from './helpers.mjs';

// Small catalogue: 2 basic + 1 additional question, one invalid entry (no correct answer)
const CATALOG = {
  title: 'Testkatalog', version: '2026-10',
  questions: [
    { id: 'a1', topic: 'Vorfahrt', basic: true, points: 5, classes: ['B'], text: 'Frage A',
      answers: [{ text: 'Ja', correct: true }, { text: 'Nein', correct: false }, { text: 'Vielleicht', correct: true }] },
    { id: 'a2', topic: 'Technik', basic: true, points: 3, classes: ['B', 'A'], text: 'Frage B', number: 1.6, unit: 'mm' },
    { id: 'z1', topic: 'Technik', basic: false, points: 5, classes: ['B'], text: 'Frage C',
      answers: [{ text: 'X', correct: true }, { text: 'Y', correct: false }] },
    { id: 'bad', text: 'Ohne richtige Antwort', answers: [{ text: '1', correct: false }, { text: '2', correct: false }] },
  ],
};
const RIGHT = { 'Frage A': ['Ja', 'Vielleicht'], 'Frage B': '1,6', 'Frage C': ['X'] };
const WRONG = { 'Frage A': ['Nein'], 'Frage B': '2', 'Frage C': ['Y'] };

async function loadCatalog(page, value = CATALOG, input = '#fileSetup') {
  await page.setInputFiles(input, { name: 'katalog.json', mimeType: 'application/json', buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)) });
}
async function fill(page, table) {
  const q = await page.locator('#qText').textContent();
  const a = table[q];
  if (Array.isArray(a)) for (const name of a) await page.getByRole('checkbox', { name, exact: true }).check();
  else await page.fill('#qNumber', a);
  return q;
}
const progress = page => page.evaluate(() => JSON.parse(localStorage.getItem('driving-theory.progress.v1') || '{}'));

test.beforeEach(async ({ page }) => { await page.goto('/driving-theory/'); });

test('first start shows only the catalogue form; broken files are explained', async ({ page }) => {
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#home')).toBeHidden();
  await loadCatalog(page, '{nope');
  await expect(page.locator('#setupError')).toHaveText('Die Datei ist kein gültiges JSON.');
  await loadCatalog(page, { title: 'x' });
  await expect(page.locator('#setupError')).toHaveText('In der Datei fehlt die Liste „questions“.');
  await loadCatalog(page, { questions: [{ id: 1, text: 'ohne Antworten' }] });
  await expect(page.locator('#setupError')).toContainText('keine gültige Frage');
  await expect(page.locator('#setup')).toBeVisible();
});

test('a loaded catalogue survives a reload; removing it asks first', async ({ page }) => {
  await loadCatalog(page);
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#catName')).toHaveText('Testkatalog');
  await expect(page.locator('#catInfo')).toHaveText('3 Fragen · 2 Themen · Stand 2026-10 – 1 ungültige Fragen übersprungen.');
  await expect(page.locator('#stOpen')).toHaveText('3');
  await page.reload();
  await expect(page.locator('#catName')).toHaveText('Testkatalog');
  await onDialog(page, d => d.dismiss(), { once: true });
  await openMenuAt(page, '#btnRemove');
  await page.click('#btnRemove');
  await expect(page.locator('#home')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnRemove');
  await expect(page.locator('#setup')).toBeVisible();
  await page.reload();
  await expect(page.locator('#setup')).toBeVisible();
});

test('learning round: right answers count, a wrong one comes back and is listed under mistakes', async ({ page }) => {
  await loadCatalog(page);
  await page.click('#btnLearn');
  await expect(page.locator('#qCount')).toHaveText('Frage 1 von 3');
  // nothing ticked: a hint instead of a check
  await page.click('#btnCheck');
  await expect(page.locator('#qFeedback')).toHaveText(/Bitte/);
  const wrongQ = await fill(page, WRONG);
  await page.click('#btnCheck');
  await expect(page.locator('#qFeedback')).toHaveText(/^Leider falsch\. Richtig wäre: /);
  await expect(page.locator('#btnCheck')).toBeHidden();
  await page.click('#btnNext');
  // the wrong question is put back into the round: 4 questions now
  await expect(page.locator('#qCount')).toHaveText('Frage 2 von 4');
  const seen = [wrongQ];
  for (let i = 2; i <= 4; i++) {
    seen.push(await fill(page, RIGHT));
    await page.click('#btnCheck');
    await expect(page.locator('#qFeedback')).toHaveText('Richtig!');
    await page.click('#btnNext');
  }
  expect(seen.filter(q => q === wrongQ)).toHaveLength(2);
  await expect(page.locator('#h-result')).toHaveText('Runde beendet');
  await expect(page.locator('#resText')).toHaveText('2 von 3 Fragen auf Anhieb richtig.');
  await expect(page.locator('#resList li')).toHaveCount(1);
  await page.click('#btnBack');
  // only the first answer in a round counts: the repeated question stays "wrong"
  await expect(page.locator('#stWrong')).toHaveText('1');
  await expect(page.locator('#stLearned')).toHaveText('0');
  await expect(page.locator('#btnMistakesLabel')).toHaveText('Fehler wiederholen (1)');
  const p = await progress(page);
  expect(Object.keys(p).sort()).toEqual(['a1', 'a2', 'z1']);
  const ids = { 'Frage A': 'a1', 'Frage B': 'a2', 'Frage C': 'z1' };
  expect(p[ids[wrongQ]]).toEqual({ n: 1, w: 1, s: 0 });

  // mistakes: only that question; right twice in a row = learned
  await page.click('#btnMistakes');
  await expect(page.locator('#qCount')).toHaveText('Frage 1 von 1');
  await expect(page.locator('#qText')).toHaveText(wrongQ);
  await fill(page, RIGHT);
  await page.click('#btnCheck');
  await page.click('#btnNext');
  await page.click('#btnBack');
  await expect(page.locator('#stWrong')).toHaveText('0');
  await expect(page.locator('#btnMistakes')).toBeDisabled();
  await page.click('#btnLearn');
  for (let i = 0; i < 3; i++) { await fill(page, RIGHT); await page.click('#btnCheck'); await page.click('#btnNext'); }
  await page.click('#btnBack');
  // the two right ones: right in round 1 and 3; the wrong one: right in the review and round 3
  await expect(page.locator('#stLearned')).toHaveText('3');
  await expect(page.locator('#allDone')).toBeVisible();
  await page.reload();
  await expect(page.locator('#stLearned')).toHaveText('3');
});

test('topics and licence class narrow the questions', async ({ page }) => {
  await loadCatalog(page);
  await page.locator('#topics button', { hasText: 'Technik' }).click();
  await expect(page.locator('#stOpen')).toHaveText('2');
  await page.click('#btnLearn');
  await expect(page.locator('#qCount')).toHaveText('Frage 1 von 2');
  await expect(page.locator('#qTopic')).toHaveText('Technik');
  await page.click('#btnQuit');
  await openMenuAt(page, '#optClass');
  await page.selectOption('#optClass', 'A');
  await closeMenu(page);
  // class A: only question B, whatever topic was chosen
  await expect(page.locator('#stOpen')).toHaveText('1');
  await page.reload();
  await expect(page.locator('#stOpen')).toHaveText('1');
});

test('exam: two wrong 5-point questions fail even with 10 error points', async ({ page }) => {
  await loadCatalog(page);
  await page.click('#btnExam');
  await expect(page.locator('#qTimer')).toHaveText('45:00');
  await expect(page.locator('#btnCheck')).toBeHidden();
  for (let i = 1; i <= 3; i++) {
    const q = await page.locator('#qText').textContent();
    await fill(page, q === 'Frage B' ? RIGHT : WRONG);
    if (i < 3) await page.click('#btnNext');
  }
  await expect(page.locator('#btnNext')).toBeHidden();
  await expect(page.locator('#qTopic')).toHaveText('3 von 3 beantwortet');
  await page.click('#btnSubmit');
  await expect(page.locator('#h-result')).toHaveText('Nicht bestanden');
  await expect(page.locator('#resText')).toHaveText(/zwei|Zwei/);
  await expect(page.locator('#resErrors')).toHaveText('10');
  await expect(page.locator('#resList li')).toHaveCount(2);
  await page.click('#btnBack');
  await expect(page.locator('#histList li')).toHaveCount(1);
  await expect(page.locator('#histList li')).toContainText('nicht bestanden');
  await expect(page.locator('#histList li')).toContainText('10 Fehlerpunkte · 3 Fragen');
});

test('exam: one wrong 5-point question passes; unanswered questions are asked about; the order is basic first', async ({ page }) => {
  await loadCatalog(page);
  await page.click('#btnExam');
  const order = [];
  for (let i = 1; i <= 3; i++) {
    const q = await fill(page, RIGHT);
    order.push(q);
    if (i < 3) await page.click('#btnNext');
  }
  expect(order[2]).toBe('Frage C');
  // go back and make question 1 wrong (untick everything, tick a wrong one)
  await page.click('#btnPrev');
  await page.click('#btnPrev');
  if (order[0] === 'Frage B') await page.fill('#qNumber', '');
  else for (const cb of await page.locator('#qAnswers input').all()) await cb.uncheck();
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#btnSubmit');
  await expect(page.locator('#quiz')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnSubmit');
  const errors = order[0] === 'Frage A' ? 5 : 3;
  await expect(page.locator('#resErrors')).toHaveText(String(errors));
  await expect(page.locator('#h-result')).toHaveText('Bestanden');
  await expect(page.locator('#resList li')).toContainText('nicht beantwortet');
});

test('exam ends when the time is up', async ({ page }) => {
  await page.clock.install();
  await page.goto('/driving-theory/');
  await loadCatalog(page);
  await page.click('#btnExam');
  await page.clock.runFor(44 * 60 * 1000);
  await expect(page.locator('#qTimer')).toHaveText('1:00');
  await expect(page.locator('#qTimer')).toHaveClass(/low/);
  await page.clock.runFor(61 * 1000);
  await expect(page.locator('#h-result')).toHaveText('Nicht bestanden');
  await expect(page.locator('#resErrors')).toHaveText('13');
  await expect(page.locator('#resList li', { hasText: 'Frage B' })).toContainText('Richtig: 1,6 mm');
  await expect(page.locator('#resList li', { hasText: 'Frage A' })).toContainText('Richtig: Ja · Vielleicht');
});

test('example questions work in German and English; number answers take a comma', async ({ page }) => {
  await page.click('#btnDemo');
  await expect(page.locator('#catName')).toHaveText('Beispielfragen');
  await expect(page.locator('#stOpen')).toHaveText('12');
  await page.locator('#topics button', { hasText: 'Technik' }).click();
  await page.click('#btnLearn');
  await expect(page.locator('#qNumberLabel')).toHaveText('Ihre Antwort in mm');
  await page.fill('#qNumber', '1,6');
  await page.press('#qNumber', 'Enter');
  await expect(page.locator('#qFeedback')).toHaveText('Richtig!');
  await switchLang(page, 'en');
  await expect(page.locator('#qText')).toHaveText('What is the legal minimum tread depth of car tyres?');
  await expect(page.locator('#qFeedback')).toHaveText('Correct!');
  await page.reload();
  await expect(page.locator('#catName')).toHaveText('Example questions');
  await expect(page.locator('#stOpen')).toHaveText('1');
});

test('loading another catalogue from the menu; resetting the progress asks first', async ({ page }) => {
  await page.click('#btnDemo');
  await page.click('#btnLearn');
  if (await page.locator('#qNumber').isVisible()) await page.fill('#qNumber', '1');
  else await page.locator('#qAnswers input').first().check();
  await page.click('#btnCheck');
  expect(Object.keys(await progress(page))).toHaveLength(1);
  await openMenuAt(page, '#btnLoad');
  await loadCatalog(page, CATALOG, '#fileMenu');
  await expect(page.locator('#catName')).toHaveText('Testkatalog');
  await expect(page.locator('#home')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await openMenuAt(page, '#btnReset');
  await page.click('#btnReset');
  await expect.poll(() => progress(page)).toEqual({});
});
