// Audio-KI-Test (audio-ai-bench/, hidden test page): the page itself – device facts, options, the question
// before the 680 MB download and nothing loaded without it. The model run needs the real files (manual).
// Hidden pages get no general checks, so layout, contrast and English are checked here.
import { test, expect, onDialog, switchLang, axe, expectNoHorizontalScroll } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.goto('/audio-ai-bench/'); });

test('shows the device facts and switches the options', async ({ page }) => {
  await expect(page.locator('#facts dt')).toHaveCount(5);
  await expect(page.locator('#facts')).toContainText('Prozessorkerne');
  await page.locator('#segSec [data-v="10"]').click();
  await expect(page.locator('#segSec [data-v="10"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#segSec [data-v="5"]')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#segSteps [data-v="4"]').click();
  await expect(page.locator('#segSteps [data-v="4"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#segDev [data-v="wasm"]').click();
  await expect(page.locator('#segDev [data-v="wasm"]')).toHaveAttribute('aria-pressed', 'true');
});

test('an empty description is refused', async ({ page }) => {
  await page.fill('#prompt', '  ');
  await page.click('#btnRun');
  await expect(page.locator('#error')).toHaveText('Bitte eine Beschreibung eingeben.');
});

test('asks before the download; cancel loads nothing', async ({ page }) => {
  // The fixture fails on any request to another site – so cancelling must not start the download
  let asked = '';
  await onDialog(page, d => { asked = d.message(); return d.dismiss(); }, { once: true });
  await page.click('#btnRun');
  await expect.poll(() => asked).toContain('680 MB');
  await expect(page.locator('#btnRun')).toBeEnabled();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#progress')).toBeHidden();
});

test('375 px without side scrolling, accessible in light, dark and English', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await expectNoHorizontalScroll(page);
  expect((await axe(page).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect((await axe(page).analyze()).violations).toEqual([]);
  await switchLang(page, 'en');
  await expect(page.locator('#btnRun')).toHaveText('Generate & measure');
  await expect(page.locator('#facts')).toContainText('Processor cores');
  expect((await axe(page).analyze()).violations).toEqual([]);
});
