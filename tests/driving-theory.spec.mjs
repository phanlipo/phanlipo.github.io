// Führerschein-Theorie: catalogue file, learning rounds with progress, mistakes, topics, exam rules and timer.
import { deflateRawSync } from 'node:zlib';
import { test, expect, openMenuAt, closeMenu, menuClosed, onDialog, switchLang } from './helpers.mjs';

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
  await menuClosed(page);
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

/* ---------- ZIP catalogue with pictures and films, questions by date ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// Minimal ZIP writer: entries [{ name, data, deflate }]
function zip(entries) {
  const parts = [], dir = [];
  let offset = 0;
  for (const { name, data, deflate } of entries) {
    const n = Buffer.from(name), body = deflate ? deflateRawSync(data) : data;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(deflate ? 8 : 0, 8);
    h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(deflate ? 8 : 0, 10);
    c.writeUInt32LE(crc32(data), 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(offset, 42);
    parts.push(h, n, body); dir.push(c, n); offset += 30 + n.length + body.length;
  }
  const cd = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, e]);
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ans = (t1 = 'Bremsen') => [{ text: t1, correct: true }, { text: 'Hupen', correct: false }];
const MEDIA = {
  title: 'Mit Film', version: '2026-12',
  questions: [
    { id: 'v1', topic: 'Gefahrenlehre', basic: true, points: 5, text: 'Film-Frage', answers: ans(),
      image: 'bilder/v1_start.png', imageAlt: 'Ein Radfahrer von rechts', video: 'videos/v1.mp4', validFrom: '2024-04-01' },
    { id: 'p1', topic: 'Gefahrenlehre', basic: true, points: 4, text: 'Bild-Frage', answers: ans(),
      image: 'bilder/p1_start.png', imageEnd: 'bilder/p1_end.png', imageEndAlt: 'Die Ampel ist rot', removedOn: '2027-04-01', replacedBy: 'v2' },
    { id: 'v2', topic: 'Gefahrenlehre', basic: true, points: 4, text: 'Neue Frage', answers: ans(), validFrom: '2027-04-01' },
    { id: 'old', topic: 'Gefahrenlehre', basic: true, points: 4, text: 'Alte Frage', answers: ans(), removedOn: '2025-10-01' },
    { id: 'miss', topic: 'Gefahrenlehre', basic: true, points: 3, text: 'Film fehlt', answers: ans(), video: 'videos/fehlt.mp4' },
  ],
};
const MEDIA_ZIP = () => zip([
  { name: 'fragenkatalog.json', data: Buffer.from(JSON.stringify(MEDIA)), deflate: true },
  { name: 'bilder/v1_start.png', data: PNG },
  { name: 'bilder/p1_start.png', data: PNG },
  { name: 'bilder/p1_end.png', data: PNG, deflate: true },
  { name: 'videos/v1.mp4', data: Buffer.from('not really a film') },
  { name: 'liesmich.txt', data: Buffer.from('extra') },
]);

test.describe('ZIP catalogue', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-15T10:00:00'));
    await page.reload();
  });

  test('pictures and films come from the ZIP, survive a reload; removed questions are left out', async ({ page }) => {
    await page.setInputFiles('#fileSetup', { name: 'fragenkatalog.zip', mimeType: 'application/zip', buffer: MEDIA_ZIP() });
    await expect(page.locator('#home')).toBeVisible();
    // removed questions are not counted, as on the overview
    await expect(page.locator('#toast')).toHaveText('Katalog geladen: 4 Fragen');
    await expect(page.locator('#catInfo')).toHaveText('4 Fragen · 1 Themen · Stand 2026-12 · 1 kommen noch · 1 gestrichen – 1 Bilder/Filme fehlen in der ZIP-Datei.');
    await expect(page.locator('#stOpen')).toHaveText('4');
    for (const pass of [1, 2]) {
      if (pass === 2) { await page.reload(); await expect(page.locator('#home')).toBeVisible(); }
      await page.click('#btnLearn');
      const seen = [];
      for (let i = 0; i < 4; i++) {
        const q = await page.locator('#qText').textContent();
        seen.push(q);
        const media = page.locator('#qMedia');
        if (q === 'Film-Frage') {
          const video = media.locator('video');
          await expect(video).toHaveAttribute('src', /^blob:/);
          await expect(video).toHaveAttribute('poster', /^blob:/);
          await expect(video).toHaveAccessibleName('Film zur Frage: Ein Radfahrer von rechts');
          await expect(media.locator('figcaption')).toHaveText('Ein Radfahrer von rechts');
          await expect(page.locator('#qState')).toBeHidden();
        } else if (q === 'Bild-Frage') {
          await expect(media.getByRole('img', { name: 'Startbild' })).toHaveAttribute('src', /^blob:/);
          await expect(media.getByRole('img', { name: 'Die Ampel ist rot' })).toHaveAttribute('src', /^blob:/);
          expect(await media.locator('img').evaluateAll(l => l.map(i => i.naturalWidth))).toEqual([1, 1]);
          await expect(page.locator('#qState')).toHaveText(/zum 01\.04\.2027 aus der Prüfung gestrichen und durch v2 ersetzt/);
        } else if (q === 'Neue Frage') {
          await expect(media).toBeHidden();
          await expect(page.locator('#qState')).toHaveText(/erst ab 01\.04\.2027/);
        } else {
          await expect(media.locator('.form-error')).toHaveText(/fehlt/);
        }
        await page.getByRole('checkbox', { name: 'Bremsen', exact: true }).check();
        await page.click('#btnCheck');
        await page.click('#btnNext');
      }
      expect(seen.sort()).toEqual(['Bild-Frage', 'Film fehlt', 'Film-Frage', 'Neue Frage']);
      await expect(page.locator('#result')).toBeVisible();
      await page.click('#btnBack');
    }
    // the exam leaves out questions that are not yet in the test
    await page.click('#btnExam');
    await expect(page.locator('#qCount')).toHaveText('Frage 1 von 3');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnQuit');
    // removing the catalogue also removes its pictures and films
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnRemove');
    await page.click('#btnRemove');
    await expect(page.locator('#setup')).toBeVisible();
    expect(await page.evaluate(() => Tools.keep.names())).toEqual([]);
  });

  test('a removal date that has passed takes the question out', async ({ page }) => {
    await page.setInputFiles('#fileSetup', { name: 'fragenkatalog.zip', mimeType: 'application/zip', buffer: MEDIA_ZIP() });
    await expect(page.locator('#catInfo')).toContainText('4 Fragen');
    await page.clock.setFixedTime(new Date('2027-04-01T08:00:00'));
    await page.reload();
    await expect(page.locator('#catInfo')).toHaveText('3 Fragen · 1 Themen · Stand 2026-12 · 2 gestrichen – 1 Bilder/Filme fehlen in der ZIP-Datei.');
    // v2 (from 1 April 2027) now counts for the exam: v1, v2, miss
    await page.click('#btnExam');
    await expect(page.locator('#qCount')).toHaveText('Frage 1 von 3');
  });

  test('broken ZIP files are explained', async ({ page }) => {
    const set = buffer => page.setInputFiles('#fileSetup', { name: 'x.zip', mimeType: 'application/zip', buffer });
    await set(zip([{ name: 'bilder/a.png', data: PNG }]));
    await expect(page.locator('#setupError')).toHaveText('Im ZIP fehlt die Datei fragenkatalog.json.');
    await set(MEDIA_ZIP().subarray(0, 200));
    await expect(page.locator('#setupError')).toHaveText('Die ZIP-Datei ist beschädigt.');
    await expect(page.locator('#setup')).toBeVisible();
  });
});
