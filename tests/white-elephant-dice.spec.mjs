// Schrottwichteln: three rounds (hand out with a 6, swap, unwrap), the rule for each number, own rules,
// playing time from the first roll, a swap round with a length that ends by itself.
import { test, expect, openMenuAt, closeMenu, menuClosed, onDialog, switchLang } from './helpers.mjs';

const NOTHING = 'Leider nichts – der Nächste ist dran.';
const RULES_DE = {
  1: [NOTHING, NOTHING, NOTHING, NOTHING, NOTHING, 'Nimm dir ein Geschenk aus der Mitte!'],
  2: ['Tausche dein Geschenk mit einer Person deiner Wahl.', 'Alle geben ihr Geschenk im Uhrzeigersinn weiter.',
    'Tausche dein Geschenk mit dem linken Nachbarn.', 'Tausche dein Geschenk mit dem rechten Nachbarn.',
    'Bestimme zwei Spieler, die ihre Geschenke tauschen.', 'Alle geben ihr Geschenk gegen den Uhrzeigersinn weiter.'],
  3: ['Pack dein Geschenk aus!', 'Dein linker Nachbar packt sein Geschenk aus.', 'Dein rechter Nachbar packt sein Geschenk aus.',
    'Bestimme, wer als Nächstes auspackt.', 'Pack dein Geschenk aus – aber nur mit einer Hand!', 'Pack dein Geschenk aus und würfle gleich noch einmal.'],
};
const ROUND_NAMES = { 1: 'Geschenke verteilen', 2: 'Das große Tauschen', 3: 'Das große Auspacken' };
const value = async page => Number(await page.locator('#die').getAttribute('data-v'));
const rollsText = n => (n === 1 ? '1 Wurf' : `${n} Würfe`);
const storedGame = page => page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.game.v1')));
/** Taps "Würfeln" and waits until roll number n is shown */
async function rollOnce(page, n) {
  await page.click('#btnRoll');
  await expect(page.locator('#rolls')).toHaveText(rollsText(n));
}
async function expectRound(page, r) {
  await expect(page.locator('#roundNo')).toHaveText(String(r));
  await expect(page.locator('#roundText')).toHaveText(ROUND_NAMES[r]);
}
/** "Nächste Runde" sits in the menu, so it is not tapped by mistake while rolling */
async function nextRound(page) {
  await openMenuAt(page, '#btnNext');
  await page.click('#btnNext');
  await menuClosed(page); // the menu closes itself (a reload right after must not meet its history step)
}
const shake = page => page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
  accelerationIncludingGravity: { x: 30, y: 10, z: 9.8 }, interval: 16,
})));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/white-elephant-dice/');
});

test('each round shows every number 1…6 with its pips and the rule of that round', async ({ page }) => {
  // Fixed random numbers: the app's generator then yields 1, 2, … 6, 1, 2, … (randomInt(6) = value % 6)
  await page.addInitScript(() => {
    let k = 0;
    const real = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = a => { if (a instanceof Uint32Array && a.length === 1) { a[0] = k++ % 6; return a; } return real(a); };
  });
  await page.reload();
  await expectRound(page, 1);
  await expect(page.locator('#rule')).toHaveText(/Nur wer eine 6 würfelt/);
  await expect(page.locator('#time')).toBeHidden();
  let n = 0;
  for (const r of [1, 2, 3]) {
    if (r > 1) {
      await nextRound(page);
      await expectRound(page, r);
      await expect(page.locator('#die')).toHaveAttribute('data-v', '');
    }
    for (let v = 1; v <= 6; v++) {
      await rollOnce(page, ++n);
      await expect(page.locator('#die')).toHaveAttribute('data-v', String(v));
      await expect(page.locator('#die .pip.on')).toHaveCount(v);
      await expect(page.locator('#rule .txt')).toHaveText(RULES_DE[r][v - 1]);
      await expect(page.locator('#die')).toHaveAccessibleName(`Würfel: ${v} – tippen zum Würfeln`);
    }
  }
  // Last round: no further round in the menu
  await openMenuAt(page, '#btnNew');
  await expect(page.locator('#btnNew')).toBeVisible();
  await expect(page.locator('#btnNext')).toBeHidden();
});

test('real random numbers stay within 1…6', async ({ page }) => {
  for (let i = 1; i <= 20; i++) {
    await rollOnce(page, i);
    const v = await value(page);
    expect(v).toBeGreaterThanOrEqual(1);
    expect(v).toBeLessThanOrEqual(6);
  }
});

test('next round is the first entry of the menu, names the next round and can be undone', async ({ page }) => {
  // Not on the playing screen, where it was tapped by mistake
  await expect(page.locator('.play #btnNext')).toHaveCount(0);
  await openMenuAt(page, '#btnNext');
  await expect(page.locator('#btnNext')).toHaveText('Nächste Runde: Das große Tauschen');
  await expect(page.locator('#btnNext')).toBeInViewport();
  await closeMenu(page);
  await rollOnce(page, 1);
  const v = await value(page);
  await nextRound(page);
  await expectRound(page, 2);
  await expect(page.locator('#rule')).toHaveText(/Jetzt wird getauscht/);
  await page.locator('#toast').getByRole('button').click();
  await expectRound(page, 1);
  await expect(page.locator('#die')).toHaveAttribute('data-v', String(v));
  expect(await storedGame(page)).toMatchObject({ round: 1, rolls: 1, last: v });
});

test('tapping the die and the keyboard roll too', async ({ page }) => {
  await page.click('#die');
  await expect(page.locator('#rolls')).toHaveText('1 Wurf');
  await page.locator('body').press('Space');
  await expect(page.locator('#rolls')).toHaveText('2 Würfe');
});

test('own rules per round apply at once and survive a reload; an empty field brings back the standard rule', async ({ page }) => {
  await nextRound(page); // round 2
  await page.click('#btnRules');
  // Opens the rules of the round being played
  await expect(page.locator('#rulesRound2')).toBeInViewport();
  for (let i = 1; i <= 6; i++) await page.fill(`#rule2-${i}`, `Tauschregel ${i}`);
  await page.fill('#rule3-6', 'Alle packen gleichzeitig aus');
  await closeMenu(page);
  await rollOnce(page, 1);
  const v = await value(page);
  await expect(page.locator('#rule .txt')).toHaveText(`Tauschregel ${v}`);
  await page.reload();
  await expectRound(page, 2);
  await expect(page.locator('#rule .txt')).toHaveText(`Tauschregel ${v}`);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.settings.v1')));
  expect(stored.rules).toEqual([1, 2, 3, 4, 5, 6].map(i => `Tauschregel ${i}`));
  expect(stored.rules3).toEqual(['', '', '', '', '', 'Alle packen gleichzeitig aus']);
  expect(stored.rules1).toEqual(['', '', '', '', '', '']);
  await page.click('#btnRules');
  await page.fill(`#rule2-${v}`, '');
  await page.locator(`#rule2-${v}`).blur();
  await expect(page.locator(`#rule2-${v}`)).toHaveValue(RULES_DE[2][v - 1]);
  // Standard rules for all rounds: asks first because own rules exist
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnDefaults');
  for (const r of [1, 2, 3]) for (let i = 1; i <= 6; i++) await expect(page.locator(`#rule${r}-${i}`)).toHaveValue(RULES_DE[r][i - 1]);
});

test('a game and rules of the first version are taken over as the swap round', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('white-elephant-dice.settings.v1', JSON.stringify({ rules: ['', 'Eigene 2', '', '', '', ''], limit: 0, shake: true, sound: true, vibrate: true }));
    localStorage.setItem('white-elephant-dice.game.v1', JSON.stringify({ start: Date.now() - 5000, rolls: 3, last: 2, ended: false }));
  });
  await page.reload();
  await expectRound(page, 2);
  await expect(page.locator('#rule .txt')).toHaveText('Eigene 2');
  await expect(page.locator('#rolls')).toHaveText('3 Würfe');
});

test('standard rules follow the language, own rules stay as typed', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('white-elephant-dice.game.v1', JSON.stringify({ round: 3, start: Date.now(), rolls: 1, last: 2 })));
  await page.reload();
  await expect(page.locator('#rule .txt')).toHaveText(RULES_DE[3][1]);
  await switchLang(page, 'en');
  await expect(page.locator('#rule .txt')).toHaveText('Your left neighbour unwraps their gift.');
  await expect(page.locator('#roundText')).toHaveText('The big unwrapping');
  await expect(page.locator('#rolls')).toHaveText('1 roll');
});

test('playing time starts with the first roll, keeps running across a reload and resets with a new game', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  // Time stands still between the steps: otherwise the real time a reload takes under load counts as playing time
  await page.clock.pauseAt(Date.now() + 10_000);
  await expect(page.locator('#time')).toBeHidden();
  await page.clock.runFor(60_000);
  await rollOnce(page, 1);
  await expect(page.locator('#timeText')).toHaveText('0:00');
  await page.clock.runFor(65_000);
  await expect(page.locator('#timeText')).toHaveText('1:05');
  await nextRound(page);
  await page.reload();
  await page.clock.runFor(1_000);
  await expect(page.locator('#timeText')).toHaveText('1:06');
  await page.clock.runFor(3_600_000);
  await expect(page.locator('#timeText')).toHaveText('1:01:06');
  await onDialog(page, d => d.accept(), { once: true });
  await openMenuAt(page, '#btnNew');
  // "New game" is the first entry of the menu
  await expect(page.locator('#btnNew')).toBeInViewport();
  await page.click('#btnNew');
  await expect(page.locator('#time')).toBeHidden();
  await expectRound(page, 1);
  expect(await storedGame(page)).toEqual({ round: 1, start: null, swapStart: null, rolls: 0, last: null });
});

test('a swap round with a length ends by itself and the unwrapping begins', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  // Time stands still between the steps, so the round starts on a whole second
  await page.clock.pauseAt(Date.now() + 10_000);
  await openMenuAt(page, '#limit');
  await page.fill('#limit', '2');
  await page.locator('#limit').press('Tab');
  await closeMenu(page);
  await rollOnce(page, 1);
  await page.clock.runFor(30_000);
  // Round 1 has no time limit
  await expect(page.locator('#timeText')).toHaveText('0:30');
  await nextRound(page);
  await expect(page.locator('#timeText')).toHaveText('0:30 · Tauschen 0:00 von 2:00');
  await page.clock.runFor(61_000);
  await expect(page.locator('#timeText')).toHaveText('1:31 · Tauschen 1:01 von 2:00');
  await page.clock.runFor(60_000);
  await expect(page.locator('#toast')).toHaveText('Zeit ist um – jetzt wird ausgepackt!');
  await expectRound(page, 3);
  await expect(page.locator('#timeText')).toHaveText('2:31');
  expect(await storedGame(page)).toMatchObject({ round: 3 });
  await rollOnce(page, 2);
  await expect(page.locator('#rule .txt')).toHaveText(RULES_DE[3][(await value(page)) - 1]);
});

test('shaking rolls when the option is on, not when it is off', async ({ page }) => {
  // Like Safari on the iPhone: access to the motion sensors only when asked in a tap
  await page.addInitScript(() => {
    window.__asked = [];
    DeviceMotionEvent.requestPermission = () => {
      const tap = navigator.userActivation.isActive;
      window.__asked.push(tap);
      return tap ? Promise.resolve('granted') : Promise.reject(new DOMException('needs a gesture', 'NotAllowedError'));
    };
  });
  await page.clock.install();
  await page.reload();
  await expect(page.locator('#optShake')).toBeChecked();
  await shake(page);
  await expect(page.locator('#rolls')).toBeHidden();
  // The first tap asks again, now with success
  await rollOnce(page, 1);
  expect(await page.evaluate(() => window.__asked)).toEqual([false, true]);
  await shake(page);
  await expect(page.locator('#rolls')).toHaveText('2 Würfe');
  await openMenuAt(page, '#optShake');
  await page.uncheck('#optShake');
  await closeMenu(page);
  // Past the pause between two shakes, so only the switched-off option can stop this one
  await page.clock.runFor(2_000);
  await shake(page);
  await rollOnce(page, 3);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.settings.v1')).shake)).toBe(false);
});
