// Website-Baukasten: YAML → Vorschau (Shadow Root) → HTML-Export. Allgemeine Prüfungen laufen ohnehin.
import { readFileSync } from 'node:fs';
import { test, expect, openMenu, onDialog, switchLang, axe } from './helpers.mjs';

const URL_ = '/site-builder/';
const EXAMPLE = readFileSync(new URL('../site-builder/examples/hausarztpraxis.yaml', import.meta.url), 'utf8');
const shadow = page => page.locator('#host');   // Playwright-Locators gehen durch offene Shadow Roots
const MINI = `site:
  name: Bäckerei Korn
  tagline: Seit 1950
design:
  primary: "#ffeb3b"
sections:
  - type: hero
    title: Frisches Brot
    buttons:
      - label: Anrufen
        href: tel:+49 123 456
        icon: phone
      - label: Böse
        href: javascript:alert(1)
  - type: text
    title: Über uns
    text: |
      Erste Zeile
      zweite Zeile

      - Punkt **eins**
      - [Link](https://example.org)
      - <b>kein HTML</b>
footer:
  text: Fuß
`;

async function loadExample(page) {
  await page.click('#btnExample');
  await expect(shadow(page).locator('h1')).toHaveText('Kompetent, zuverlässig und freundlich.');
}
async function typeYaml(page, text) {
  await page.evaluate(t => { const ta = document.getElementById('yaml'); ta.value = t; ta.dispatchEvent(new Event('input')); }, text);
}

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-12-02T10:00:00')); });

test('first start shows only the setup; the example fills editor and preview and survives a reload', async ({ page }) => {
  await page.goto(URL_);
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#editCard')).toBeHidden();
  await expect(page.locator('#previewCard')).toBeHidden();
  await loadExample(page);
  await expect(page.locator('#setup')).toBeHidden();
  expect(await page.inputValue('#yaml')).toBe(EXAMPLE);
  const s = shadow(page);
  await expect(s.locator('.s-brand strong')).toHaveText('Hausarztpraxis am Großen Weghaus');
  await expect(s.locator('.s-nav a')).toHaveText(['Aktuelles', 'Sprechzeiten', 'Leistungen', 'Impfungen & Reisemedizin', 'Unser Team', 'Fragen', 'Kontakt & Anfahrt']);
  await expect(s.locator('#aktuelles .s-item h3')).toHaveText(['Praxisurlaub zwischen den Jahren', 'Grippe- und COVID-Impfung']);
  await expect(s.locator('#aktuelles .s-date')).toHaveText('22. Dezember 2026 – 1. Januar 2027');
  await expect(s.locator('#sprechzeiten tbody tr')).toHaveCount(5);
  await expect(s.locator('#sprechzeiten thead th')).toHaveText(['Tag', 'Sprechstunde', 'Telefon']);
  await expect(s.locator('#sprechzeiten tbody tr').nth(1).locator('td').nth(1)).toHaveText('8:00–10:30\n14:00–18:00', { useInnerText: true });
  await expect(s.locator('#leistungen .s-card')).toHaveCount(9);
  await expect(s.locator('#leistungen .s-card svg.ic')).toHaveCount(9);   // every icon of the example exists
  await expect(s.locator('#team .s-avatar').first()).toHaveText('KB');
  await expect(s.locator('#kontakt a[href="tel:05312601711"]')).toHaveText('0531 26 01 711');
  await expect(s.locator('.s-topbar a[href="tel:116117"]')).toHaveText('116 117');
  // In the app the preview uses no landmarks of its own (the app has header/main/footer)
  await expect(s.locator('header, main, footer')).toHaveCount(0);
  await expect(page.locator('#problems li')).toHaveCount(0);
  await page.reload();
  await expect(shadow(page).locator('h1')).toHaveText('Kompetent, zuverlässig und freundlich.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('site-builder.yaml.v1')))).toBe(EXAMPLE);
});

test('editing updates the preview; text is escaped, unsafe links dropped, colours made readable', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  await typeYaml(page, MINI);
  const s = shadow(page);
  await expect(s.locator('h1')).toHaveText('Frisches Brot');
  await expect(s.locator('.s-btn')).toHaveCount(1);
  await expect(s.locator('.s-btn')).toHaveAttribute('href', 'tel:+49 123 456');
  await expect(s.locator('#ueber-uns p').first()).toHaveJSProperty('innerHTML', 'Erste Zeile<br>zweite Zeile');
  await expect(s.locator('#ueber-uns li strong')).toHaveText('eins');
  await expect(s.locator('#ueber-uns li a')).toHaveAttribute('href', 'https://example.org');
  await expect(s.locator('#ueber-uns li').nth(2)).toHaveText('<b>kein HTML</b>');
  await expect(s.locator('#ueber-uns b')).toHaveCount(0);
  await expect(page.locator('#problems li')).toHaveText(['Knopf „Böse“: Link fehlt oder ist nicht erlaubt (https://, tel:, mailto:, #…).']);
  // Yellow primary: text in the brand colour is darkened to at least 4.5:1 on white
  const ratio = await page.evaluate(() => {
    const css = getComputedStyle(document.getElementById('host').shadowRoot.querySelector('.site'));
    return SiteRender.contrast(css.getPropertyValue('--p-ink').trim(), '#ffffff');
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.reload();
  await expect(shadow(page).locator('h1')).toHaveText('Frisches Brot');
});

test('a YAML error names the line and keeps the last good preview; warnings for unknown things', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  await typeYaml(page, MINI.replace('  tagline: Seit 1950', '  tagline: [Seit 1950'));
  await expect(page.locator('#problems li.form-error')).toContainText('YAML-Fehler in Zeile');
  await expect(page.locator('#problems li.form-error')).toContainText('Die Vorschau zeigt den letzten fehlerfreien Stand.');
  await expect(shadow(page).locator('h1')).toHaveText('Kompetent, zuverlässig und freundlich.');
  await typeYaml(page, 'site:\n  tagline: x\nsections:\n  - type: slider\n  - type: cards\n    items:\n      - icon: unicorn\n        title: A\n');
  await expect(page.locator('#problems li')).toHaveText([
    'Unter site: fehlt name (Name der Website).',
    'Bereich 1: unbekannte Art „slider“ (erlaubt: hero, news, hours, cards, team, text, faq, contact, notice).',
    'Unbekanntes Symbol „unicorn“ – die Liste steht in der Anleitung.',
  ]);
  await expect(shadow(page).locator('.s-card h3')).toHaveText('A');
});

test('expired notices disappear by themselves and are reported', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T10:00:00'));
  await page.goto(URL_);
  await loadExample(page);
  await expect(shadow(page).locator('#aktuelles .s-item h3')).toHaveText(['Grippe- und COVID-Impfung']);
  await expect(page.locator('#problems li')).toHaveText(['Meldung „Praxisurlaub zwischen den Jahren“ ist seit 1.1.2027 abgelaufen und wird nicht angezeigt.']);
});

test('design presets change preview and export; apply writes the design block into the YAML', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  const primary = () => page.evaluate(() => getComputedStyle(document.getElementById('host').shadowRoot.querySelector('.site')).getPropertyValue('--p').trim());
  expect(await primary()).toBe('#0f766e');
  await expect(page.locator('#presetChips [data-preset=""]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#presetChips [data-preset="classic"]');
  expect(await primary()).toBe('#1e3a5f');
  await expect(page.locator('#presetNote')).toBeVisible();
  expect(await page.inputValue('#yaml')).toBe(EXAMPLE);   // only the preview changed
  await page.reload();
  await expect(page.locator('#presetChips [data-preset="classic"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnApplyPreset');
  const yaml = await page.inputValue('#yaml');
  expect(yaml).toContain('design:\n  preset: classic\n  primary: "#1e3a5f"\n  accent: "#b08d57"\n  font: serif\n  corners: square\n  hero: solid\n\ntopbar:');
  expect(yaml).not.toContain('preset: fresh');
  expect(yaml.split('\n').length).toBe(EXAMPLE.split('\n').length);   // 7 lines replaced by 7 lines, the rest untouched
  await expect(page.locator('#presetChips [data-preset=""]')).toHaveAttribute('aria-pressed', 'true');
  expect(await primary()).toBe('#1e3a5f');
  // A file without design: gets the block after site:
  await typeYaml(page, 'site:\n  name: A\n\nsections:\n  - type: text\n    text: x\n');
  await page.click('#presetChips [data-preset="warm"]');
  await page.click('#btnApplyPreset');
  expect(await page.inputValue('#yaml')).toBe('site:\n  name: A\n\ndesign:\n  preset: warm\n  primary: "#b4532a"\n  accent: "#e9b44c"\n  font: rounded\n  corners: round\n  hero: light\n\nsections:\n  - type: text\n    text: x\n');
});

test('device switch sets the preview width and scales it down to fit', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(URL_);
  await loadExample(page);
  await expect(page.locator('#deviceSeg [data-device="desktop"]')).toHaveAttribute('aria-pressed', 'true');
  const frameW = await page.locator('#frame').evaluate(el => el.clientWidth);
  await expect(page.locator('#scaleNote')).toHaveText(`Breite 1.280 px, verkleinert auf ${Math.round(frameW / 1280 * 100)} %`);
  await page.click('#deviceSeg [data-device="mobile"]');
  await expect(page.locator('#scaleNote')).toHaveText('Breite 390 px');
  expect(await page.locator('#host').evaluate(el => el.style.width)).toBe('390px');
  // Layout follows the preview width (container queries), not the app's window: cards in one column on a phone, three on a computer
  const cols = () => page.locator('#host').evaluate(el => getComputedStyle(el.shadowRoot.querySelector('#leistungen .s-grid')).gridTemplateColumns.split(' ').length);
  expect(await cols()).toBe(1);
  await page.click('#deviceSeg [data-device="tablet"]');
  expect(await cols()).toBe(2);
  await page.click('#deviceSeg [data-device="desktop"]');
  expect(await cols()).toBe(3);
  await page.reload();
  await expect(page.locator('#deviceSeg [data-device="desktop"]')).toHaveAttribute('aria-pressed', 'true');
});

test('anchor links scroll inside the preview', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  await shadow(page).locator('.s-nav a[href="#kontakt"]').click();
  await expect.poll(() => page.locator('#host').evaluate(el => el.scrollTop)).toBeGreaterThan(1000);
  expect(new URL(page.url()).hash).toBe('');
});

test('export: one HTML file without scripts, with landmarks, inline icons and the design', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
  expect(dl.suggestedFilename()).toBe('hausarztpraxis-am-grossen-weghaus.html');
  const html = readFileSync(await dl.path(), 'utf8');
  expect(html).toMatch(/^<!DOCTYPE html>\n<html lang="de">/);
  expect(html).toContain('<title>Hausarztpraxis am Großen Weghaus</title>');
  expect(html).toContain('<meta name="description" content="Hausarztpraxis Dr. med. Katharina Blonski');
  expect(html).not.toMatch(/<script|<link|<use |src=|@import|url\(/i);
  expect(html).toContain('<header class="s-head">');
  expect(html).toContain('<main>');
  expect(html).toContain('<footer class="s-foot">');
  expect(html).toContain('<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path');
  expect(html).toContain('--p:#0f766e');
  expect(html).toContain('© 2026 Hausarztpraxis am Großen Weghaus');
  // The exported file works on its own
  await page.setContent(html);
  await expect(page.locator('h1')).toHaveText('Kompetent, zuverlässig und freundlich.');
  await expect(page.locator('#kontakt')).toBeVisible();
});

test('YAML: open a file (also replacing after asking), save and copy', async ({ page }) => {
  await page.goto(URL_);
  await page.setInputFiles('#file', { name: 'kaputt.yaml', mimeType: 'text/yaml', buffer: Buffer.from('a: [1') });
  await expect(page.locator('#setupError')).toContainText('Das sieht nicht nach einer YAML-Datei aus');
  await expect(page.locator('#setup')).toBeVisible();
  await page.setInputFiles('#file', { name: 'baeckerei.yaml', mimeType: 'text/yaml', buffer: Buffer.from('﻿' + MINI) });
  await expect(shadow(page).locator('h1')).toHaveText('Frisches Brot');
  expect(await page.inputValue('#yaml')).toBe(MINI);
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.setInputFiles('#file', { name: 'x.yaml', mimeType: 'text/yaml', buffer: Buffer.from(EXAMPLE) });
  await expect(page.locator('#dialog, dialog[open]')).toHaveCount(0);
  await expect(shadow(page).locator('h1')).toHaveText('Frisches Brot');
  await onDialog(page, d => d.accept(), { once: true });
  await page.setInputFiles('#file', { name: 'x.yaml', mimeType: 'text/yaml', buffer: Buffer.from(EXAMPLE) });
  await expect(shadow(page).locator('h1')).toHaveText('Kompetent, zuverlässig und freundlich.');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveYaml')]);
  expect(dl.suggestedFilename()).toBe('hausarztpraxis-am-grossen-weghaus.yaml');
  expect(readFileSync(await dl.path(), 'utf8')).toBe(EXAMPLE);
});

test('start over in the menu asks first and returns to the setup', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  await onDialog(page, d => d.dismiss(), { once: true });
  await openMenu(page);
  await page.click('#mReset');
  await expect(page.locator('#mReset')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#mReset');
  await expect(page.locator('#setup')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('site-builder.yaml.v1'))).toBeNull();
});

test('empty template opens the editor on a phone and renders without warnings', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(URL_);
  await page.click('#btnBlank');
  await expect(page.locator('#editCard')).toBeVisible();
  await expect(page.locator('#previewCard')).toBeHidden();
  await expect(page.locator('#problems li')).toHaveCount(0);
  await page.click('#viewSeg [data-view="preview"]');
  await expect(page.locator('#previewCard')).toBeVisible();
  await expect(shadow(page).locator('h1')).toHaveText('Herzlich willkommen!');
});

test('works offline: the example and the icons come from the cache', async ({ page, context }) => {
  await page.goto(URL_);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await loadExample(page);
  await expect(shadow(page).locator('#leistungen .s-card svg.ic')).toHaveCount(9);
  await context.setOffline(false);
});

for (const scheme of ['light', 'dark']) {
  test(`accessible with the example loaded, all presets and open details (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(URL_);
    await loadExample(page);
    await page.locator('#host').evaluate(el => { for (const d of el.shadowRoot.querySelectorAll('details')) d.open = true; });
    for (const preset of ['', 'fresh', 'warm', 'classic', 'calm', 'bold']) {
      await page.click(`#presetChips [data-preset="${preset}"]`);
      await page.locator('#host').evaluate(el => { for (const d of el.shadowRoot.querySelectorAll('details')) d.open = true; });
      const { violations } = await axe(page).analyze();
      expect(violations.map(v => `${preset}: ${v.id} ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    }
  });
}

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('UI texts and warnings in English; a site with lang: en uses English labels', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#btnExample')).toHaveText('Load example: GP practice');
    await page.click('#btnBlank');
    await typeYaml(page, 'site:\n  name: Shop\n  lang: en\nsections:\n  - type: hours\n    columns: [Open]\n    rows:\n      - day: Sunday\n        times: [closed]\n  - type: x\n');
    await expect(page.locator('#problems li')).toHaveText(['Section 2: unknown type “x” (allowed: hero, news, hours, cards, team, text, faq, contact, notice).']);
    await expect(shadow(page).locator('thead th').first()).toHaveText('Day');
    await expect(shadow(page).locator('td.closed')).toHaveText('closed');
    await switchLang(page, 'de');
    await expect(page.locator('#problems li')).toHaveText(['Bereich 2: unbekannte Art „x“ (erlaubt: hero, news, hours, cards, team, text, faq, contact, notice).']);
    await expect(page.locator('#presetChips [data-preset=""]')).toHaveText('Aus der Datei');
  });
});
