// Schrottwichteln: die with the rule for each number, own rules, playing time from the first roll, game length.
import { test, expect, openMenu, closeMenu, onDialog, switchLang } from './helpers.mjs';

const RULES_DE = ['Tausche dein Geschenk mit einer Person deiner Wahl.', 'Alle geben ihr Geschenk im Uhrzeigersinn weiter.',
  'Tausche dein Geschenk mit dem linken Nachbarn.', 'Tausche dein Geschenk mit dem rechten Nachbarn.',
  'Bestimme zwei Spieler, die ihre Geschenke tauschen.', 'Nimm dir ein Geschenk aus der Mitte – ausgepackt wird erst am Ende!'];
const value = async page => Number(await page.locator('#die').getAttribute('data-v'));
const rollsText = n => (n === 1 ? '1 Wurf' : `${n} Würfe`);
/** Taps "Würfeln" and waits until roll number n is shown */
async function rollOnce(page, n) {
  await page.click('#btnRoll');
  await expect(page.locator('#rolls')).toHaveText(rollsText(n));
}
const shake = page => page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
  accelerationIncludingGravity: { x: 30, y: 10, z: 9.8 }, interval: 16,
})));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/white-elephant-dice/');
});

test('every roll shows a number 1…6, its pips and the matching standard rule', async ({ page }) => {
  await expect(page.locator('#rule')).toHaveText('Tippe auf „Würfeln“ – die Spielzeit startet mit dem ersten Wurf.');
  await expect(page.locator('#time')).toBeHidden();
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    await rollOnce(page, i + 1);
    const v = await value(page);
    expect(v).toBeGreaterThanOrEqual(1);
    expect(v).toBeLessThanOrEqual(6);
    seen.add(v);
    await expect(page.locator('#die .pip.on')).toHaveCount(v);
    await expect(page.locator('#rule .txt')).toHaveText(RULES_DE[v - 1]);
    await expect(page.locator('#die')).toHaveAccessibleName(`Würfel: ${v} – tippen zum Würfeln`);
  }
  // 40 fair rolls miss a number with a probability of about 6·(5/6)^40 ≈ 0.4 %
  expect(seen.size).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#rolls')).toHaveText('40 Würfe');
});

test('tapping the die and the keyboard roll too', async ({ page }) => {
  await page.click('#die');
  await expect(page.locator('#rolls')).toHaveText('1 Wurf');
  await page.locator('body').press('Space');
  await expect(page.locator('#rolls')).toHaveText('2 Würfe');
});

test('own rules apply at once, survive a reload; an empty field brings back the standard rule', async ({ page }) => {
  await openMenu(page);
  await page.locator('#rulesPage > summary').click();
  for (let i = 1; i <= 6; i++) await page.fill(`#rule${i}`, `Eigene Regel ${i}`);
  await closeMenu(page);
  await rollOnce(page, 1);
  const v = await value(page);
  await expect(page.locator('#rule .txt')).toHaveText(`Eigene Regel ${v}`);
  await page.reload();
  await expect(page.locator('#rule .txt')).toHaveText(`Eigene Regel ${v}`);
  await expect(page.locator('#rolls')).toHaveText('1 Wurf');
  await page.click('#btnRules');
  await expect(page.locator(`#rule${v}`)).toBeVisible();
  await page.fill(`#rule${v}`, '');
  await page.locator(`#rule${v}`).blur();
  await expect(page.locator(`#rule${v}`)).toHaveValue(RULES_DE[v - 1]);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.settings.v1')).rules);
  expect(stored[v - 1]).toBe('');
  // Standard rules for all: asks first because own rules exist
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnDefaults');
  for (let i = 1; i <= 6; i++) await expect(page.locator(`#rule${i}`)).toHaveValue(RULES_DE[i - 1]);
});

test('standard rules follow the language, own rules stay as typed', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('white-elephant-dice.settings.v1', JSON.stringify({ rules: ['', '', '', '', '', ''] })));
  await page.evaluate(() => localStorage.setItem('white-elephant-dice.game.v1', JSON.stringify({ start: Date.now(), rolls: 1, last: 2 })));
  await page.reload();
  await expect(page.locator('#rule .txt')).toHaveText(RULES_DE[1]);
  await switchLang(page, 'en');
  await expect(page.locator('#rule .txt')).toHaveText('Everyone passes their gift on clockwise.');
  await expect(page.locator('#rolls')).toHaveText('1 roll');
});

test('playing time starts with the first roll, keeps running across a reload and resets with a new game', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await expect(page.locator('#time')).toBeHidden();
  await page.clock.runFor(60_000);
  await rollOnce(page, 1);
  await expect(page.locator('#timeText')).toHaveText('0:00');
  await page.clock.runFor(65_000);
  await expect(page.locator('#timeText')).toHaveText('1:05');
  await page.reload();
  await page.clock.runFor(1_000);
  await expect(page.locator('#timeText')).toHaveText('1:06');
  await page.clock.runFor(3_600_000);
  await expect(page.locator('#timeText')).toHaveText('1:01:06');
  await onDialog(page, d => d.accept(), { once: true });
  await openMenu(page);
  await page.click('#btnNew');
  await expect(page.locator('#time')).toBeHidden();
  await expect(page.locator('#rule')).toHaveText(/startet mit dem ersten Wurf/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.game.v1'))))
    .toEqual({ start: null, rolls: 0, last: null, ended: false });
});

test('a game length announces the end once and marks the time', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await openMenu(page);
  await page.fill('#limit', '2');
  await page.locator('#limit').press('Tab');
  await closeMenu(page);
  await rollOnce(page, 1);
  await expect(page.locator('#timeText')).toHaveText('0:00 von 2:00');
  await page.clock.runFor(121_000);
  await expect(page.locator('#toast')).toHaveText('Zeit ist um – jetzt wird ausgepackt!');
  await expect(page.locator('#time')).toHaveClass(/over/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.game.v1')).ended)).toBe(true);
  // Rolling still works after the end
  await page.click('#btnRoll');
  await expect(page.locator('#rolls')).toHaveText('2 Würfe');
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
  await openMenu(page);
  await page.uncheck('#optShake');
  await closeMenu(page);
  // Past the pause between two shakes, so only the switched-off option can stop this one
  await page.clock.runFor(2_000);
  await shake(page);
  await rollOnce(page, 3);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('white-elephant-dice.settings.v1')).shake)).toBe(false);
});
