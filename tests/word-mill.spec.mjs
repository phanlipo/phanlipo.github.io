// Wortmühle: puzzles, rules (money, storm, calm, shield, vowels, solving, rounds), the computer, and the page:
// spinning, keys, solving, strikes alone, group with names, reload, broken state, English.
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const LS = 'word-mill.state.v1';
const ctx = {};
vm.createContext(ctx);
for (const f of ['puzzles.js', 'game.js']) vm.runInContext(readFileSync(new URL('../word-mill/' + f, import.meta.url), 'utf8'), ctx);
const W = ctx.WordMill, P = ctx.WordMillPuzzles;
const FIELD = v => [...W.WHEEL].indexOf(v);
const land = v => () => (FIELD(v) + .5) / 16; // random number that stops on this field

// "EIN KORB VOLLER PILZE": N1 K1 R2 B1 V1 L3 P1 Z1, E3 I2 O2
const TEXT = 'EIN KORB VOLLER PILZE';
const game = (extra = {}, players = 2) => ({
  lang: 'de', mode: players === 1 ? 'solo' : 'party', rounds: 3, round: 1, turn: 0, phase: 'spin', text: TEXT, cat: 'food', guessed: [],
  field: null, strikes: 0, winner: null, used: [TEXT],
  players: Array.from({ length: players }, () => ({ name: '', cpu: false, total: 0, purse: 0, shield: false })), ...extra,
});
const purses = g => g.players.map(p => p.purse);

test.describe('rules', () => {
  test('every puzzle fits the wall and is unique', () => {
    for (const lang of ['de', 'en']) {
      const all = [...W.CATEGORIES].flatMap(c => [...P[lang][c]]);
      expect(all.length).toBeGreaterThanOrEqual(80);
      expect(new Set(all).size).toBe(all.length);
      for (const p of all) {
        expect(p).toMatch(lang === 'de' ? /^[A-ZÄÖÜ]+( [A-ZÄÖÜ]+)*$/ : /^[A-Z]+( [A-Z]+)*$/);
        expect(p.length, p).toBeLessThanOrEqual(44);
        for (const w of p.split(' ')) expect(w.length, w).toBeLessThanOrEqual(12);
      }
    }
  });

  test('a hit pays per letter and keeps the turn, a miss passes it on', () => {
    const g = game();
    expect(W.spin(g, land(400))).toMatchObject({ value: 400, saved: false });
    expect(() => W.spin(g)).toThrow('phase');
    expect(() => W.consonant(g, 'E')).toThrow('letter');
    expect(W.consonant(g, 'l')).toEqual({ count: 3, gain: 1200 });
    expect([g.turn, g.phase, ...purses(g)]).toEqual([0, 'spin', 1200, 0]);
    W.spin(g, land(1000));
    expect(() => W.consonant(g, 'L')).toThrow('guessed');
    expect(W.consonant(g, 'T')).toEqual({ count: 0, gain: 0 });
    expect([g.turn, g.phase, ...purses(g)]).toEqual([1, 'spin', 1200, 0]);
  });

  test('storm takes the round money only, calm just the turn; the shield catches one of them', () => {
    let g = game(); g.players[0].purse = 900; g.players[0].total = 700;
    W.spin(g, land('storm'));
    expect([g.turn, g.players[0].purse, g.players[0].total]).toEqual([1, 0, 700]);
    g = game(); g.players[0].purse = 900;
    W.spin(g, land('calm'));
    expect([g.turn, g.players[0].purse]).toEqual([1, 900]);
    g = game();
    W.spin(g, land('tailwind'));
    expect(W.consonant(g, 'R').gain).toBe(600);
    expect(W.spin(g, land('storm')).saved).toBe(true);
    expect([g.turn, g.players[0].purse, g.players[0].shield]).toEqual([0, 600, false]);
    W.spin(g, land('storm'));
    expect([g.turn, g.players[0].purse]).toEqual([1, 0]);
  });

  test('vowels cost 250 once, need the money, and a wrong one ends the turn', () => {
    const g = game();
    expect(() => W.vowel(g, 'E')).toThrow('money');
    g.players[0].purse = 600;
    expect(W.vowel(g, 'E').count).toBe(3);
    expect([g.turn, g.players[0].purse]).toEqual([0, 350]);
    expect(() => W.vowel(g, 'K')).toThrow('letter');
    expect(W.vowel(g, 'Ä').count).toBe(0);
    expect([g.turn, g.players[0].purse]).toEqual([1, 100]);
  });

  test('solving: spelling is forgiving, the solver alone keeps money, at least 500', () => {
    const g = game(); g.players[0].purse = 800; g.players[1].purse = 1500;
    expect(W.solve(g, 'Ein Korb voller Pilz')).toBe(false);
    expect(W.solve(g, ' ein korb, voller PILZE! ')).toBe(true);
    expect([g.phase, g.winner, ...g.players.map(p => p.total)]).toEqual(['roundOver', 1, 0, 1500]);
    W.nextRound(g);
    expect([g.round, g.turn, ...purses(g)]).toEqual([2, 1, 0, 0]);
    expect(g.text).not.toBe(TEXT);
    const u = game({ text: 'WÄSCHE AUFHÄNGEN', cat: 'everyday', round: 3 });
    expect(W.solve(u, 'Waesche aufhaengen')).toBe(true);
    expect([u.phase, u.players[0].total]).toEqual(['gameOver', 500]);
  });

  test('the last open letter ends the round; no spin without hidden consonants', () => {
    const g = game({ guessed: [...'NKRBVLPZEI'] }); g.players[0].purse = 300;
    expect(W.canSpin(g)).toBe(false);
    expect(() => W.spin(g)).toThrow('noConsonants');
    expect(W.vowel(g, 'O').count).toBe(2);
    expect([g.phase, g.winner, g.players[0].total]).toEqual(['roundOver', 0, 500]);
  });

  test('alone, the fifth mistake loses the round', () => {
    const g = game({}, 1);
    for (let i = 0; i < 5; i++) { expect(g.phase).toBe('spin'); W.solve(g, 'nein'); }
    expect([g.phase, g.winner, g.strikes, g.players[0].total]).toEqual(['roundOver', null, 5, 0]);
  });

  test('computers always finish a game with legal moves', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) {
      const g = W.create({ lang: i % 2 ? 'de' : 'en', mode: 'computer', rounds: 3, players: [{ cpu: true }, { cpu: true }] }, rnd);
      let n = 0;
      while (g.phase !== 'gameOver') {
        expect(++n).toBeLessThan(1000);
        if (g.phase === 'roundOver') { W.nextRound(g, rnd); continue; }
        const m = W.cpuMove(g, rnd);
        if (m.type === 'spin') W.spin(g, rnd); else if (m.type === 'solve') W.solve(g, m.right ? g.text : 'X'); else W[m.type](g, m.letter);
      }
    }
  });
});

test.describe('page', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } }); // the wheel stops at once
  const seed = async (page, g, extra = {}) => {
    await page.addInitScript(([k, s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } },
      [LS, { mode: 'solo', rounds: 3, ...extra, game: g }]);
    await page.goto('/word-mill/');
  };
  const fix = (page, v) => page.evaluate(x => { Math.random = () => x; }, land(v)());
  const key = (page, l) => page.locator(`#keys [data-l="${l}"]`);
  const shown = page => page.locator('#wall .tile').evaluateAll(els => els.map(e => e.textContent || '_').join(''));

  test('spin, guess, buy a vowel and solve; the state survives a reload', async ({ page }) => {
    await seed(page, game({}, 1));
    await expect(page.locator('#btnVowel')).toBeDisabled();
    await fix(page, 400);
    await page.click('#btnSpin');
    await expect(page.locator('#event')).toHaveText('400 Taler je Buchstabe');
    await key(page, 'L').click();
    await expect(page.locator('#event')).toHaveText('3 × L: +1.200 Taler');
    expect(await shown(page)).toBe('_________LL____L__');
    await page.click('#btnVowel');
    await expect(page.locator('#keys .key')).toHaveCount(8);
    await page.keyboard.press('e');
    await expect(page.locator('#players b')).toHaveText('950');
    await page.reload();
    expect(await shown(page)).toBe('E________LLE___L_E');
    await page.click('#btnSolve');
    const box = await page.locator('#solveDlg .wall-box').boundingBox(), field = await page.locator('#answer').boundingBox();
    expect(Math.abs(box.width - field.width)).toBeLessThanOrEqual(1); // the wall fills the dialog
    await page.click('#btnAnswer');
    await expect(page.locator('#solveErr')).toBeVisible();
    await page.fill('#answer', 'ein korb voller pilze');
    await page.click('#btnAnswer');
    await expect(page.locator('#event')).toHaveText('Du: gelöst! +950 Taler');
    expect(await shown(page)).toBe(TEXT.replaceAll(' ', ''));
    await page.reload();
    await expect(page.locator('#event')).toHaveText('Du: gelöst! +950 Taler');
    await page.click('#btnNext');
    await expect(page.locator('#round')).toHaveText('Runde 2 von 3');
  });

  test('the wheel stops with the drawn field under the pointer', async ({ page }) => {
    await seed(page, game({}, 1));
    await fix(page, 800);
    await page.click('#btnSpin');
    await expect(page.locator('#keys')).toBeVisible();
    const deg = await page.locator('#wheel .rot').evaluate(e => Number(/rotate\(([-\d.]+)deg/.exec(e.style.transform)[1]));
    const under = ((-deg % 360) + 360) % 360; // angle on the wheel that is at the top now
    expect(Math.round(under / 22.5) % 16).toBe(FIELD(800));
  });

  test('best result alone is kept and shown before the next game', async ({ page }) => {
    const g = game({ round: 3 }, 1); g.players[0].total = 2000; g.players[0].purse = 700;
    await seed(page, g);
    await page.click('#btnSolve');
    await page.fill('#answer', TEXT);
    await page.keyboard.press('Enter');
    await expect(page.locator('#prompt')).toHaveText('Neuer Bestwert: 2.700 Taler!');
    await page.click('#btnNext');
    await expect(page.locator('#best')).toHaveText('Dein Bestwert allein über 3 Runden: 2.700 Taler');
  });

  test('group with names; a wrong solution passes the turn; ending a game asks', async ({ page }) => {
    await page.goto('/word-mill/');
    await page.click('#mode [data-v="party"]');
    await page.click('#count [data-v="3"]');
    await page.fill('#name0', 'Ada');
    await page.fill('#name1', 'Ben');
    await page.click('#btnStart');
    await expect(page.locator('#players .nm')).toHaveText(['Ada', 'Ben', 'Spieler 3']);
    await page.click('#btnSolve');
    await page.fill('#answer', 'Quatsch');
    await page.click('#btnAnswer');
    await expect(page.locator('#prompt')).toHaveText('Am Zug: Ben');
    await openMenuAt(page, '#btnNew');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnNew');
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#name1')).toHaveValue('Ben');
  });

  test('the computer plays its turn by itself', async ({ page }) => {
    const g = game({ mode: 'computer', turn: 1 }); g.players[1].cpu = true;
    await page.clock.install();
    await seed(page, g);
    await expect(page.locator('#btnSpin')).toBeDisabled();
    await fix(page, 'calm');
    await page.clock.runFor(2000);
    await expect(page.locator('#event')).toHaveText('Flaute! Der Zug ist vorbei.');
    await expect(page.locator('#prompt')).toHaveText('Am Zug: Du');
    await expect(page.locator('#btnSpin')).toBeEnabled();
  });

  test('a broken stored game leads to the start form; English', async ({ page }) => {
    await seed(page, game({ text: 'FREMD' }));
    await expect(page.locator('#setup')).toBeVisible();
    await switchLang(page, 'en');
    await page.click('#btnStart');
    await expect(page.locator('#round')).toHaveText('Round 1 of 3');
    await expect(page.locator('#event')).toHaveText('Turn: You');
  });
});

test('with motion, the result stays hidden until the wheel has stopped', async ({ page }) => {
  await page.goto('/word-mill/');
  await page.click('#btnStart');
  await page.click('#btnSpin');
  await expect(page.locator('#event')).toHaveText('Das Rad dreht sich …');
  await expect(page.locator('#btnSpin')).toBeDisabled();
  await expect(page.locator('#event')).not.toHaveText('Das Rad dreht sich …', { timeout: 8000 });
});
