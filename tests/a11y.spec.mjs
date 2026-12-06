// Accessibility (WCAG 2.1 A/AA) with axe-core – every page, light and dark, with help and data sections open.
import { test, expect, axe, apps, translatedApps } from './helpers.mjs';

const pages = [{ folder: '', title: 'Startseite' }, ...apps()];
// English too where a page is translated (texts of other length, lang attributes) – in light mode only: the colours
// are the same as in German (checked light and dark), the texts the same as in light mode, so English in dark mode
// found nothing the other three runs miss (about 110 runs of 2 s saved)
const english = new Set(['', ...translatedApps().map(a => a.folder)]);

for (const p of pages) {
  for (const [scheme, lang] of [['light', 'de'], ['dark', 'de'], ...(english.has(p.folder) ? [['light', 'en']] : [])]) {
    test(`${p.folder || 'start page'} has no accessibility violations (${scheme}${lang === 'en' ? ', English' : ''})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`/${p.folder ? p.folder + '/' : ''}?lang=${lang}`);
      // Check the content of collapsible sections too
      await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
      const check = async () => {
        const { violations } = await axe(page).analyze();
        return violations.map(v => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
      };
      expect(await check()).toEqual([]);
      // Once more with the menu open (help, data backup, settings and footer are in it)
      if (await page.locator('.menu-btn').count()) {
        await page.locator('.menu-btn').click();
        await expect(page.locator('#appMenu')).toBeVisible();
        // Wait for the opening animation (colours are measured with half opacity otherwise)
        await page.locator('#appMenu').evaluate(d => Promise.all(d.getAnimations().map(a => a.finished)));
        expect(await check(), 'menu open').toEqual([]);
      }
    });
  }
}

// The check itself must find problems (guards against a setting that silently checks nothing)
test('the accessibility check finds planted violations', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const p = document.createElement('p');
    p.textContent = 'Kaum lesbar';
    p.style.cssText = 'color:#ccc;background:#fff';
    const b = document.createElement('button');
    b.className = 'planted';
    document.querySelector('main').append(p, b);
  });
  const { violations } = await axe(page).analyze();
  expect(violations.map(v => v.id).sort()).toEqual(['button-name', 'color-contrast']);
});

// A message that is fading out while axe measures is not seen half transparent (file-transfer and site-builder were
// flaky because of the toast): transitions are off during the check, the toast is gone at once
test('an element in the middle of fading out is not measured half transparent', async ({ page }) => {
  await page.goto('/dice-coin/');
  await page.evaluate(() => Tools.toast('Kurze Meldung', 60000));
  await expect(page.locator('#toast')).toHaveCSS('opacity', '1');
  await page.evaluate(() => {
    const t = document.querySelector('#toast');
    t.style.transition = 'opacity 4s linear';
    t.classList.remove('show'); // axe waits up to 2 s for running animations: without the switch-off it measures 50 %
  });
  const { violations } = await axe(page).analyze();
  expect(violations.map(v => v.id)).toEqual([]);
  // afterwards the page has its transitions again
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#toast')).transitionDuration)).toBe('4s');
});
