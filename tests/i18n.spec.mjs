// German/English: language choice (shared by all apps), start page, translated apps, manifests.
// German is the default and is covered by all other tests; here the English side.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, tools, apps, translatedApps, VIEWPORTS, expectNoHorizontalScroll, openMenu, openSettings, switchLang } from './helpers.mjs';
import { ROOT, meta } from '../scripts/lib.mjs';

const translated = translatedApps().map(a => a.folder);
const untranslated = apps().filter(a => !translated.includes(a.folder));
const html = folder => readFileSync(join(ROOT, folder, 'index.html'), 'utf8');
const storedLang = page => page.evaluate(() => localStorage.getItem('tools.lang.v1'));

test.describe('browser language English', () => {
  test.use({ locale: 'en-US' });

  test('start page is English: texts, cards, filter', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.mobile);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('phanlipo – App Shelf');
    await expect(page.locator('h1')).toHaveText('App Shelf');
    await expect(page.locator('footer .footer-common')).toContainText('AI-generated');
    await expect(page.locator('#menuLang [data-set-lang="en"]')).toHaveAttribute('aria-pressed', 'true');
    // Nothing chosen yet: the browser language is used, nothing is stored
    expect(await storedLang(page)).toBeNull();

    const list = tools();
    for (const t of list) {
      const item = page.locator(`.app[data-folder="${t.folder}"]`);
      await expect(item.locator('p')).toHaveText(t.descriptionEn);
      await expect(item.getByRole('link', { name: t.titleEn, exact: true })).toHaveAttribute('href', `${t.folder}/`);
    }
    // Area switch and filter in English; the German values behind them stay the same
    await expect(page.locator('.seg.area button')).toHaveText(['Everyday', 'Work', 'Leisure', 'Games']);
    await expect(page.locator('.group[data-group="Alltag"] h2')).toContainText('Everyday');
    // Group "Games" = the Leisure apps with the topic Spiele
    const games = t => t.tags[0] === 'Freizeit' && t.tags.includes('Spiele');
    await page.locator('.seg.area').getByRole('button', { name: 'Games', exact: true }).click();
    for (const t of list)
      await expect(page.locator(`.app[data-folder="${t.folder}"]`)).toBeVisible({ visible: games(t) });
    await expect(page.locator('.filter-status')).toHaveText(`${list.filter(games).length} of ${list.length} apps`);
    // A topic chip in English on top
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('button', { name: 'Kids', exact: true }).click();
    await expect(page.locator('.filter-status')).toHaveText(`${list.filter(t => games(t) && t.tags.includes('Kinder')).length} of ${list.length} apps`);
    await expectNoHorizontalScroll(page);
  });

  test('?lang=de in the address wins over the browser language', async ({ page }) => {
    await page.goto('/?lang=de');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('h1')).toHaveText('App-Regal');
  });

  for (const folder of translated) {
    test(`${folder}: every text has an English version; the language is not part of the app’s data`, async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.mobile);
      await page.goto(`/${folder}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page).toHaveTitle(meta(html(folder), 'tool:title-en'));
      await expect(page.locator('meta[name="apple-mobile-web-app-title"]'))
        .toHaveAttribute('content', meta(html(folder), 'tool:short-name-en'));
      expect(await page.evaluate(() => Tools.i18nMissing()), 'texts without English translation').toEqual([]);
      // Help: only the English block, German summary translated
      const help = page.locator('details.help');
      await expect(help.locator('summary')).toHaveText('Help & troubleshooting');
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveAttribute('title', 'Menu');
      await openMenu(page);
      await expect(page.getByRole('heading', { name: 'Menu', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
      await help.locator('summary').click();
      // Every language block (the app's own and generated ones such as "AI agents")
      for (const en of await help.locator('[data-lang="en"]').all()) await expect(en).toBeVisible();
      for (const de of await help.locator('[data-lang="de"]').all()) await expect(de).toBeHidden();
      expect(await help.locator('[data-lang="en"]').count()).toBeGreaterThan(0);
      await expect(page.locator('details.data summary')).toHaveText('Back up & transfer data');
      await expectNoHorizontalScroll(page);

      // Switching inside the menu translates it too; the choice belongs to all apps: not in the backup of this app,
      // still there after its data is deleted
      expect(await storedLang(page)).toBeNull();
      await openSettings(page);
      await page.getByRole('button', { name: 'Deutsch' }).click();
      await expect(page.getByRole('heading', { name: 'Menü', exact: true })).toBeVisible();
      await expect(page.locator('.menu-btn')).toHaveAttribute('aria-label', 'Menü');
      const exported = await page.evaluate(() => Tools.data.exportData());
      expect(Object.keys(exported.data)).not.toContain('tools.lang.v1');
      await page.evaluate(() => Tools.data.clearData());
      expect(await storedLang(page)).toBe('"de"');
    });
  }

  for (const app of untranslated) {
    test(`${app.folder}: not translated yet – stays German, no language switch`, async ({ page }) => {
      await page.goto(`/${app.folder}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
      await expect(page.locator('.lang-switch')).toBeHidden();
      await expect(page.locator('footer .footer-common')).toContainText('KI-generiert');
    });
  }
});

test.describe('language switch', () => {
  test('choice is shared by all apps and survives a reload', async ({ page }) => {
    const app = translated[0];
    expect(app, 'at least one translated app').toBeTruthy();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await switchLang(page, 'en');
    await expect(page.locator('h1')).toHaveText('App Shelf');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await storedLang(page)).toBe('"en"');
    await page.reload();
    await expect(page.locator('h1')).toHaveText('App Shelf');

    await page.goto(`/${app}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await openSettings(page); // the language switch is in the menu (Settings)
    await page.getByRole('button', { name: 'Deutsch' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('details.help summary')).toHaveText('Hilfe & Fehlersuche');
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('App-Regal');
  });

  test('an explicit choice replaces ?lang= in the address', async ({ page }) => {
    await page.goto('/?lang=en');
    await expect(page.locator('h1')).toHaveText('App Shelf');
    await openSettings(page);
    await page.getByRole('button', { name: 'Deutsch' }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.reload();
    await expect(page.locator('h1')).toHaveText('App-Regal');
  });

  test('the switch meets the touch-target size', async ({ page }) => {
    await page.goto('/');
    await openSettings(page);
    for (const name of ['Deutsch', 'English', 'Hell', 'Dunkel', 'System']) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test('manifests carry the English names', async ({ request }) => {
  for (const app of apps()) {
    const m = await (await request.get(`/${app.folder}/manifest.webmanifest`)).json();
    const page = html(app.folder);
    expect(m.lang).toBe('de');
    expect(m.name_localized, app.folder).toEqual({ en: meta(page, 'tool:title-en') });
    expect(m.description_localized, app.folder).toEqual({ en: meta(page, 'tool:description-en') });
    expect(m.short_name_localized.en.length, `${app.folder} English short name`).toBeLessThanOrEqual(12);
  }
});

test('every listed tool has an English title and description', async () => {
  // Needed by the start page and the manifest (build.mjs stops without them)
  for (const t of tools()) {
    expect(t.titleEn, t.folder).toBeTruthy();
    expect(t.descriptionEn, t.folder).toBeTruthy();
  }
});

