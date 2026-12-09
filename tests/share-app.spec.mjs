// "App weiterempfehlen" (common.js, menu of every app and the start page): a ready-made text with name,
// description and address of the app – shared with the device's share sheet or copied.
import { test, expect, openMenuAt, privateClipboard, clipboardText, switchLang, expectNoHorizontalScroll } from './helpers.mjs';

async function openShare(page) {
  await openMenuAt(page, '#menuShare > summary');
  await page.locator('#menuShare > summary').click();
  await expect(page.locator('#menuSharePreview')).toBeVisible();
}

test.describe('recommend this app', () => {
  test('text with name, address and description; share and copy', async ({ page }) => {
    await page.addInitScript(() => {
      window.__shared = [];
      navigator.share = async data => { window.__shared.push(data); };
    });
    await privateClipboard(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/business-card/?x=1#y');
    await openShare(page);
    const url = new URL('/business-card/', page.url()).href;
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    const expected = `Probier gerne mal „Visitenkarten“ aus: ${url}\n\n${desc}\n\n`
      + 'Kostenlos und ohne Anmeldung – läuft direkt im Browser und lässt sich als App aufs Handy holen.';
    expect(await page.locator('#menuSharePreview').evaluate(el => el.textContent)).toBe(expected);
    await expectNoHorizontalScroll(page);

    await page.getByRole('button', { name: 'Empfehlung teilen' }).click();
    await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
    const shared = await page.evaluate(() => window.__shared[0]);
    expect(shared.text).toBe(expected);
    expect(shared.url).toBeUndefined();

    await page.getByRole('button', { name: 'Empfehlung kopieren' }).click();
    await expect(page.locator('#toast')).toHaveText('Text kopiert – jetzt einfügen und verschicken.');
    expect(await clipboardText(page)).toBe(expected);
  });

  test('English: English name and description; without Web Share only copying', async ({ page }) => {
    await page.addInitScript(() => { delete Navigator.prototype.share; });
    await page.goto('/business-card/');
    await switchLang(page, 'en');
    await openShare(page);
    await expect(page.locator('#menuShare > summary')).toContainText('Recommend this app');
    await expect(page.locator('#btnAppShare')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Copy recommendation' })).toBeVisible();
    const text = await page.locator('#menuSharePreview').evaluate(el => el.textContent);
    const desc = await page.locator('meta[name="tool:description-en"]').getAttribute('content');
    expect(text).toBe(`Give “Business Cards” a try: ${new URL('/business-card/', page.url()).href}\n\n${desc}\n\n`
      + 'Free and without sign-up – runs right in the browser and can be added to your phone as an app.');
  });

  test('start page recommends the whole collection', async ({ page }) => {
    await page.goto('/');
    await openShare(page);
    const text = await page.locator('#menuSharePreview').evaluate(el => el.textContent);
    expect(text.startsWith(`Schau dir gerne mal das App-Regal an: ${new URL('/', page.url()).href}\n\n`)).toBe(true);
  });
});
