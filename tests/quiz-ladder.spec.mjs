// Quiz-Leiter: question bank, ladder and rules (checked independently), answering right and wrong with a
// known question, safe levels, stopping, the three jokers, statistics, reload, keyboard, English.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const LS = 'quiz-ladder.state.v1';
const ctx = {};
vm.runInNewContext(readFileSync(new URL('../quiz-ladder/quiz.js', import.meta.url), 'utf8'), ctx);
const Q = ctx.QuizLadder;
// Deterministic random numbers for the rules tests
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

const ans = (page, l) => page.locator(`#answers .ans[data-i="${'ABCD'.indexOf(l)}"]`);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
// Starts the page with a known question; order [0,1,2,3] makes A the right answer
async function withGame(page, game, extra = {}) {
  const g = { step: 0, qid: 'spider-legs', order: [0, 1, 2, 3], hidden: [], tried: [], jokers: { cut: true, swap: true, retry: true }, armed: false, used: [], phase: 'ask', result: null, ...game };
  await page.addInitScript(([k, s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } },
    [LS, { recent: [], ...extra, game: g }]);
  await page.goto('/quiz-ladder/');
}

test.describe('rules', () => {
  test('question bank: unique ids, five levels with enough questions, four different answers in both languages', () => {
    const ids = Q.QUESTIONS.map(q => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let lvl = 1; lvl <= 5; lvl++) expect(Q.QUESTIONS.filter(q => q.level === lvl).length, `level ${lvl}`).toBeGreaterThanOrEqual(15);
    for (const q of Q.QUESTIONS) {
      expect(q.level).toBeGreaterThanOrEqual(1); expect(q.level).toBeLessThanOrEqual(5);
      for (const lang of ['de', 'en']) {
        const { q: text, a } = q[lang];
        expect(text, `${q.id}/${lang}`).toMatch(/\S.*\?$/);
        expect(a, `${q.id}/${lang}`).toHaveLength(4);
        for (const x of a) { expect(x.trim(), `${q.id}/${lang}`).toBe(x); expect(x.length).toBeGreaterThan(0); }
        expect(new Set(a).size, `${q.id}/${lang} duplicates`).toBe(4);
      }
    }
  });

  test('ladder, safe levels and difficulty per step', () => {
    expect(Q.STEPS).toBe(15);
    expect([...Q.LADDER]).toEqual([50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000, 15000, 25000, 50000, 75000, 100000]);
    // before question 6 (step 5) question 5 is passed → 500 safe; before question 11 → 10,000 safe
    expect([0, 4, 5, 9, 10, 14].map(Q.safePoints)).toEqual([0, 0, 500, 500, 10000, 10000]);
    expect([0, 1, 5, 14].map(Q.banked)).toEqual([0, 50, 500, 75000]);
    expect([0, 2, 3, 6, 9, 12, 14].map(Q.level)).toEqual([1, 1, 2, 3, 4, 5, 5]);
  });

  test('a game: every question fits its level, never twice; right goes on, the last right one wins', () => {
    const g = Q.create([], seq(0.3, 0.7, 0.1, 0.9, 0.5));
    for (let s = 0; s < 15; s++) {
      expect(g.step).toBe(s);
      expect(Q.byId(g.qid).level).toBe(Math.floor(s / 3) + 1);
      expect([...g.order].sort()).toEqual([0, 1, 2, 3]);
      const r = Q.answer(g, Q.rightButton(g));
      if (s < 14) { expect(r).toBe('right'); expect(g.result.points).toBe(Q.LADDER[s]); Q.next(g, [], seq(0.42, 0.13, 0.77)); }
      else expect(r).toBe('won');
    }
    expect(new Set(g.used).size).toBe(15);
    expect(g.result).toMatchObject({ kind: 'won', points: 100000 });
    expect(() => Q.answer(g, 0)).toThrow('over');
    expect(() => Q.stop(g)).toThrow('over');
  });

  test('wrong answers, stopping and the questions to avoid', () => {
    const g = Q.create();
    g.step = 7; g.qid = 'bones'; g.order = [2, 0, 1, 3];
    expect(() => Q.next(g)).toThrow('not-right');
    expect(Q.answer(g, 0)).toBe('lost');
    expect(g.result).toMatchObject({ kind: 'lost', points: 500, pick: 0 });
    const h = Q.create(); h.step = 3;
    Q.stop(h);
    expect(h.result).toMatchObject({ kind: 'stopped', points: 200 }); // question 4 open → question 3 was the last right one
    // recent questions are avoided while others are left, then allowed again
    const lvl1 = Q.QUESTIONS.filter(q => q.level === 1).map(q => q.id);
    for (let i = 0; i < 20; i++) expect(Q.create(lvl1.slice(1)).qid).toBe(lvl1[0]);
    expect(lvl1).toContain(Q.create(lvl1).qid);
  });

  test('jokers: two away keeps the right answer, swap stays on the level, second try once', () => {
    const g = Q.create([], seq(0.5));
    g.order = [3, 0, 2, 1];
    Q.joker(g, 'cut', [], seq(0.1, 0.9));
    expect(g.hidden).toHaveLength(2);
    expect(g.hidden).not.toContain(1);
    expect(Q.open(g)).toContain(1);
    expect(() => Q.joker(g, 'cut')).toThrow('used');
    const before = g.qid;
    Q.joker(g, 'swap');
    expect(g.qid).not.toBe(before);
    expect(Q.byId(g.qid).level).toBe(1);
    expect(g.hidden).toEqual([]);
    expect(g.used).toEqual([before, g.qid]);
    g.order = [1, 2, 0, 3];
    Q.joker(g, 'retry');
    expect(g.armed).toBe(true);
    expect(Q.answer(g, 0)).toBe('retry');
    expect(() => Q.answer(g, 0)).toThrow('closed');
    expect(Q.answer(g, 3)).toBe('lost'); // the second wrong answer counts
    expect(() => Q.joker(g, 'nope')).toThrow('unknown');
    const h = Q.create(); h.order = [1, 2, 3, 0];
    Q.joker(h, 'retry'); expect(Q.answer(h, 3)).toBe('right'); expect(h.armed).toBe(false);
  });

  test('sane() keeps good stored games and drops broken ones', () => {
    const ok = { step: 4, qid: 'capital-france', order: [1, 0, 3, 2], hidden: [0, 2], tried: [], jokers: { cut: false, swap: true, retry: true }, used: ['spider-legs'], phase: 'ask' };
    const g = Q.sane(ok);
    expect(g).toMatchObject({ step: 4, hidden: [0, 2], phase: 'ask' });
    expect(g.used).toEqual(['spider-legs', 'capital-france']);
    expect(Q.sane({ ...ok, qid: 'gone' })).toBeNull();
    expect(Q.sane({ ...ok, step: 0 })).toBeNull(); // level does not fit
    expect(Q.sane({ ...ok, order: [0, 0, 1, 2] })).toBeNull();
    expect(Q.sane({ ...ok, hidden: [1] }).hidden).toEqual([]); // never hides the right answer
    expect(Q.sane({ ...ok, phase: 'over', result: { kind: 'won', pick: 1 } }).phase).toBe('ask'); // not the last question
    expect(Q.sane({ ...ok, phase: 'over', result: { kind: 'lost', pick: 0 } }).result).toMatchObject({ kind: 'lost', points: 0 });
    expect(Q.sane({ ...ok, phase: 'right', result: { pick: 1 } }).result).toMatchObject({ kind: 'right', points: 500 });
  });
});

test.describe('page', () => {
  test('first start shows the intro; a game starts at question 1', async ({ page }) => {
    await page.goto('/quiz-ladder/');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#play')).toBeHidden();
    await page.locator('#btnStart').click();
    await expect(page.locator('#stepText')).toHaveText('Frage 1 von 15');
    await expect(page.locator('#pointsText')).toHaveText('Um 50 Punkte · sicher 0');
    await expect(page.locator('#answers .ans')).toHaveCount(4);
    await expect(page.locator('#btnAnswer')).toBeDisabled();
    const s = await stored(page);
    expect(Q.byId(s.game.qid).level).toBe(1);
  });

  test('choose, change the choice, answer right, go on; the ladder follows', async ({ page }) => {
    await withGame(page, { step: 4, qid: 'capital-france', used: ['spider-legs', 'moo', 'seven-five', 'h2o'] });
    await expect(page.locator('#question')).toHaveText('Wie heißt die Hauptstadt von Frankreich?');
    await expect(ans(page, 'A')).toHaveAttribute('aria-label', 'A: Paris');
    await expect(page.locator('#pointsText')).toHaveText('Um 500 Punkte · sicher 0');
    await ans(page, 'C').click();
    await expect(ans(page, 'C')).toHaveAttribute('aria-pressed', 'true');
    await ans(page, 'A').click();
    await expect(ans(page, 'C')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#status')).toHaveText('Antwort A gewählt');
    await page.locator('#btnAnswer').click();
    await expect(page.locator('#status')).toHaveText('Richtig!');
    await expect(ans(page, 'A')).toHaveAttribute('data-state', 'right');
    await expect(ans(page, 'A')).toBeDisabled();
    await expect(page.locator('#pointsText')).toHaveText('Um 500 Punkte · sicher 500');
    await expect(page.locator('#jokers [data-j="cut"]')).toBeDisabled();
    await page.locator('#btnNext').click();
    await expect(page.locator('#stepText')).toHaveText('Frage 6 von 15');
    await expect(page.locator('#strip li.done')).toHaveCount(5);
    await expect(page.locator('#strip li.now')).toHaveCount(1);
    const s = await stored(page);
    expect(s.game.step).toBe(5);
    expect(Q.byId(s.game.qid).level).toBe(2);
    expect(['spider-legs', 'moo', 'seven-five', 'h2o', 'capital-france']).not.toContain(s.game.qid);
  });

  test('a wrong answer ends the game with the safe points and shows the right one; statistics count it', async ({ page }) => {
    await withGame(page, { step: 7, qid: 'bones', order: [3, 2, 0, 1] }, { stats: { games: 1, won: 0, best: 200, sum: 200 } });
    // order: A = answer 3 (306), B = answer 2 (226), C = answer 0 (206, right)
    await ans(page, 'B').click();
    await page.locator('#btnAnswer').click();
    await expect(page.locator('#status')).toHaveText('Falsch – richtig war C: 206.');
    await expect(ans(page, 'B')).toHaveAttribute('data-state', 'wrong');
    await expect(ans(page, 'C')).toHaveAttribute('data-state', 'right');
    await expect(page.locator('#resultPoints')).toHaveText('500 Punkte');
    await expect(page.locator('#resultText')).toHaveText('Das Spiel ist vorbei. Die Sicherheitsstufe bleibt dir.');
    await expect(page.locator('#btnNew')).toBeVisible();
    await expect(page.locator('#jokers')).toBeHidden();
    await openMenuAt(page, '#statsCard');
    await expect(page.locator('#stGames')).toHaveText('2');
    await expect(page.locator('#stBest')).toHaveText('500');
    await expect(page.locator('#stAvg')).toHaveText('350');
    await closeMenu(page);
    expect((await stored(page)).recent).toContain('bones');
    await page.locator('#btnNew').click();
    await expect(page.locator('#stepText')).toHaveText('Frage 1 von 15');
  });

  test('stop takes the points of the last right answer after asking', async ({ page }) => {
    await withGame(page, { step: 10, qid: 'teeth' });
    let n = 0;
    await onDialog(page, d => { n++; return n === 1 ? d.dismiss() : d.accept(); });
    await page.locator('#btnStop').click();
    await expect(page.locator('#stepText')).toHaveText('Frage 11 von 15');
    await expect(page.locator('#result')).toBeHidden();
    await page.locator('#btnStop').click();
    await expect(page.locator('#resultPoints')).toHaveText('10.000 Punkte');
    await expect(page.locator('#resultText')).toHaveText('Ausgestiegen – die Punkte gehören dir.');
    // after stopping the game shows what would have been right
    await expect(page.locator('#status')).toHaveText('Richtig wäre A gewesen: 32.');
    await expect(page.locator('#answers .ans[data-state]')).toHaveCount(1);
    await expect(ans(page, 'A')).toHaveAttribute('data-state', 'right');
    expect((await stored(page)).stats).toMatchObject({ games: 1, best: 10000 });
  });

  test('jokers: two away, swap and second try, each once', async ({ page }) => {
    await withGame(page, { step: 0, qid: 'spider-legs', order: [2, 0, 1, 3] }); // B right
    await page.locator('#jokers [data-j="cut"]').click();
    await expect(page.locator('#status')).toHaveText('Zwei falsche Antworten gestrichen');
    await expect(page.locator('#answers .ans[data-state="cut"]')).toHaveCount(2);
    await expect(ans(page, 'B')).not.toHaveAttribute('data-state', 'cut');
    await expect(page.locator('#jokers [data-j="cut"]')).toBeDisabled();
    await expect(page.locator('#jokers [data-j="cut"]')).toHaveAttribute('aria-label', 'Joker: zwei falsche Antworten entfernen – schon eingesetzt');
    await page.locator('#jokers [data-j="swap"]').click();
    await expect(page.locator('#question')).not.toHaveText('Wie viele Beine hat eine Spinne?');
    await expect(page.locator('#answers .ans[data-state]')).toHaveCount(0);
    let s = await stored(page);
    expect(s.game.used).toEqual(['spider-legs', s.game.qid]);
    expect(Q.byId(s.game.qid).level).toBe(1);
    await page.locator('#jokers [data-j="retry"]').click();
    await expect(page.locator('#jokers [data-j="retry"]')).toHaveAttribute('data-armed', 'true');
    const right = s.game.order.indexOf(0), wrong = (right + 1) % 4;
    await ans(page, 'ABCD'[wrong]).click();
    await page.locator('#btnAnswer').click();
    await expect(page.locator('#status')).toHaveText('Leider falsch – du hast noch einen Versuch.');
    await expect(ans(page, 'ABCD'[wrong])).toHaveAttribute('data-state', 'wrong');
    await expect(ans(page, 'ABCD'[wrong])).toBeDisabled();
    await expect(page.locator('#jokers [data-j="retry"]')).toHaveAttribute('data-armed', 'false');
    await ans(page, 'ABCD'[right]).click();
    await page.locator('#btnAnswer').click();
    await expect(page.locator('#status')).toHaveText('Richtig!');
    await page.locator('#btnNext').click();
    await expect(page.locator('#jokers [data-j]:enabled')).toHaveCount(0);
    s = await stored(page);
    expect(s.game.jokers).toEqual({ cut: false, swap: false, retry: false });
  });

  test('the game survives a reload, also after the answer; keyboard plays', async ({ page }) => {
    await withGame(page, { step: 2, qid: 'moo', order: [1, 2, 3, 0] }); // D right
    await page.keyboard.press('4');
    await expect(ans(page, 'D')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('b');
    await expect(ans(page, 'B')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('d');
    await page.keyboard.press('Enter');
    await expect(page.locator('#status')).toHaveText('Richtig!');
    await page.reload();
    await expect(page.locator('#status')).toHaveText('Richtig!');
    await expect(ans(page, 'D')).toHaveAttribute('data-state', 'right');
    await page.keyboard.press('Enter');
    await expect(page.locator('#stepText')).toHaveText('Frage 4 von 15');
    await page.reload();
    await expect(page.locator('#stepText')).toHaveText('Frage 4 von 15');
  });

  test('new game from the menu asks only when a game is under way and does not count it', async ({ page }) => {
    await withGame(page, { step: 3, qid: 'h2o' });
    let asked = 0;
    await onDialog(page, d => { asked++; return d.accept(); });
    await openMenuAt(page, '#btnRestart');
    await page.locator('#btnRestart').click();
    await expect(page.locator('#stepText')).toHaveText('Frage 1 von 15');
    expect(asked).toBe(1);
    const s = await stored(page);
    expect(s.stats.games).toBe(0);
    expect(s.recent).toContain('h2o');
  });

  test('winning the last question', async ({ page }) => {
    await withGame(page, { step: 14, qid: 'symbol-w', jokers: { cut: false, swap: false, retry: false } });
    await expect(page.locator('#pointsText')).toHaveText('Um 100.000 Punkte · sicher 10.000');
    await ans(page, 'A').click();
    await page.locator('#btnAnswer').click();
    await expect(page.locator('#resultPoints')).toHaveText('100.000 Punkte');
    await expect(page.locator('#resultText')).toHaveText('Ganz oben! Alle 15 Fragen richtig.');
    expect((await stored(page)).stats).toMatchObject({ games: 1, won: 1, best: 100000, sum: 100000 });
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('questions, answers and texts switch language in the running game', async ({ page }) => {
    await withGame(page, { step: 6, qid: 'liquid-metal' });
    await expect(page.locator('#question')).toHaveText('Which metal is liquid at room temperature?');
    await expect(ans(page, 'A')).toHaveAttribute('aria-label', 'A: Mercury');
    await expect(page.locator('#pointsText')).toHaveText('For 2,000 points · safe 500');
    await switchLang(page, 'de');
    await expect(page.locator('#question')).toHaveText('Welches Metall ist bei Zimmertemperatur flüssig?');
    await expect(page.locator('#stepText')).toHaveText('Frage 7 von 15');
  });
});
