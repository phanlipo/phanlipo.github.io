// Kaminfeuer: settings, sleep timer (burns down, a log lights it again), bars that hide, language.
import { test, expect, openMenuAt, switchLang } from './helpers.mjs';

const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fireplace.settings.v1')));

test('settings in the menu are saved and survive a reload', async ({ page }) => {
  await page.goto('/fireplace/');
  await openMenuAt(page, '#sizes');
  await page.locator('#sizes [data-size="small"]').click();
  await page.uncheck('#optSparks');
  await page.locator('#volume').fill('35');
  await page.locator('#timers [data-min="60"]').click();
  await page.uncheck('#optAwake');
  await expect(page.locator('#volumeOut')).toHaveText('35 %');
  expect(await stored(page)).toEqual({ size: 'small', sparks: false, sound: false, volume: 35, timer: 60, awake: false, autoHide: true });
  await page.reload();
  await openMenuAt(page, '#sizes');
  await expect(page.locator('#sizes [data-size="small"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sizes [data-size="medium"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#optSparks')).not.toBeChecked();
  await expect(page.locator('#volume')).toHaveValue('35');
  await expect(page.locator('#timers [data-min="60"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#optAwake')).not.toBeChecked();
  // the saved timer length starts again with the fire
  await expect(page.locator('#timerLabel')).toHaveText('60 min');
});

test('timer button cycles through the lengths', async ({ page }) => {
  await page.goto('/fireplace/');
  const label = page.locator('#timerLabel');
  await expect(label).toHaveText('Timer');
  await expect(page.locator('#btnTimer')).toHaveAttribute('aria-pressed', 'false');
  for (const m of ['15 min', '30 min', '60 min', '90 min']) {
    await page.click('#btnTimer');
    await expect(label).toHaveText(m);
  }
  await expect(page.locator('#btnTimer')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnTimer');
  await expect(label).toHaveText('Timer');
  expect((await stored(page)).timer).toBe(0);
});

test('sleep timer lets the fire burn down; a log lights it again', async ({ page }) => {
  await page.clock.install();
  await page.goto('/fireplace/');
  await page.click('#btnTimer');                       // 15 min
  await expect(page.locator('#timerLabel')).toHaveText('15 min');
  await page.clock.fastForward('14:30');
  await expect(page.locator('#timerLabel')).toHaveText('1 min');
  await page.clock.fastForward('01:00');
  await expect(page.locator('#outNote')).toBeVisible();
  await expect(page.locator('#outNote')).toContainText('Das Feuer ist aus');
  await expect(page.locator('#timerLabel')).toHaveText('Timer');
  await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
  await page.click('#btnLog');
  await expect(page.locator('#outNote')).toBeHidden();
  await expect(page.locator('#timerLabel')).toHaveText('15 min');
});

test('tapping the fire hides and shows the bars; they also hide by themselves', async ({ page }) => {
  await page.clock.install();
  await page.goto('/fireplace/');
  const body = page.locator('body');
  await expect(body).not.toHaveClass(/bars-hidden/);
  await page.locator('#fire').click({ position: { x: 180, y: 300 } });
  await expect(body).toHaveClass(/bars-hidden/);
  await page.locator('#fire').click({ position: { x: 180, y: 300 } });
  await expect(body).not.toHaveClass(/bars-hidden/);
  await page.clock.fastForward(6000);
  await expect(body).toHaveClass(/bars-hidden/);
});

test('crackling button switches the sound and is remembered', async ({ page }) => {
  await page.goto('/fireplace/');
  const b = page.locator('#btnSound');
  await expect(b).toHaveAttribute('aria-pressed', 'false');
  await b.click();
  await expect(b).toHaveAttribute('aria-pressed', 'true');
  await expect(b.locator('use')).toHaveAttribute('href', '../assets/icons.svg#volume');
  expect((await stored(page)).sound).toBe(true);
  await page.reload();
  await expect(page.locator('#btnSound')).toHaveAttribute('aria-pressed', 'true');
});

test('switching the language re-renders texts written by the script', async ({ page }) => {
  await page.goto('/fireplace/');
  await page.click('#btnTimer');
  await switchLang(page, 'en');
  await expect(page.locator('#btnLog')).toHaveText('Add log');
  await expect(page.locator('#btnTimer')).toHaveAttribute('title', 'Sleep timer: 15 min left');
  await openMenuAt(page, '#timers');
  await expect(page.locator('#timers [data-min="0"]')).toHaveText('off');
});
