// Website-Baukasten: YAML → Vorschau (Shadow Root) → HTML-Export. Allgemeine Prüfungen laufen ohnehin.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, switchLang, axe } from './helpers.mjs';

const URL_ = '/site-builder/';
// The built-in example (example.js) for the fixed test date 2 Dec 2026: holiday 22 Dec – 1 Jan
const exampleCtx = {};
vm.runInNewContext(readFileSync(new URL('../site-builder/example.js', import.meta.url), 'utf8'), exampleCtx);
const EXAMPLE = exampleCtx.SiteExample.yaml(new Date(2026, 11, 2, 10));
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
  await expect(s.locator('.s-brand strong')).toHaveText('Hausarztpraxis am Lindenplatz');
  await expect(s.locator('.s-nav a')).toHaveText(['Aktuelles', 'Sprechzeiten', 'Leistungen', 'Impfungen & Reisemedizin', 'Unser Team', 'Fragen', 'Kontakt & Anfahrt']);
  await expect(s.locator('#aktuelles .s-item h3')).toHaveText(['Praxisurlaub', 'Grippe- und COVID-Impfung']);
  await expect(s.locator('#aktuelles .s-date')).toHaveText('22. Dezember 2026 – 1. Januar 2027');
  await expect(s.locator('#sprechzeiten tbody tr')).toHaveCount(5);
  await expect(s.locator('#sprechzeiten thead th')).toHaveText(['Tag', 'Sprechstunde', 'Telefon']);
  await expect(s.locator('#sprechzeiten tbody tr').nth(1).locator('td').nth(1)).toHaveText('8:00–11:00\n15:00–17:30', { useInnerText: true });
  await expect(s.locator('#leistungen .s-card')).toHaveCount(9);
  await expect(s.locator('#leistungen .s-card svg.ic')).toHaveCount(9);   // every icon of the example exists
  await expect(s.locator('#team .s-avatar').first()).toHaveText('AB');
  await expect(s.locator('#kontakt a[href="tel:01234567890"]')).toHaveText('01234 56 78 90');
  await expect(s.locator('#kontakt .s-lines svg.ic')).toHaveCount(6);   // address, phone, fax, mail, bus, car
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
    'Bereich 1: unbekannte Art „slider“ (erlaubt: hero, news, hours, cards, team, text, gallery, faq, contact, notice).',
    'Unbekanntes Symbol „unicorn“ – die Liste steht in der Anleitung.',
  ]);
  await expect(shadow(page).locator('.s-card h3')).toHaveText('A');
});

test('expired notices disappear by themselves and are reported', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T10:00:00'));
  await page.goto(URL_);
  await page.click('#btnBlank');
  await typeYaml(page, 'site:\n  name: A\nsections:\n  - type: news\n    items:\n      - title: Urlaub\n        date: 22.12.2026\n        until: 2027-01-01\n      - title: Bleibt\n        until: 2027-01-05\n');
  await expect(shadow(page).locator('.s-item h3')).toHaveText(['Bleibt']);
  await expect(page.locator('#problems li')).toHaveText(['Meldung „Urlaub“ ist seit 1.1.2027 abgelaufen und wird nicht angezeigt.']);
});

test('the built-in example keeps its holiday notice 20–30 days ahead', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-30T10:00:00'));
  await page.goto(URL_);
  await loadExample(page);
  await expect(shadow(page).locator('#aktuelles .s-date')).toHaveText('19. April 2027 – 29. April 2027');
  await expect(page.locator('#problems li')).toHaveCount(0);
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
  expect(dl.suggestedFilename()).toBe('hausarztpraxis-am-lindenplatz.html');
  const html = readFileSync(await dl.path(), 'utf8');
  expect(html).toMatch(/^<!DOCTYPE html>\n<html lang="de">/);
  expect(html).toContain('<title>Hausarztpraxis am Lindenplatz</title>');
  expect(html).toContain('<meta name="description" content="Hausarztpraxis Dr. med. Anna Beispiel');
  expect(html).not.toMatch(/<script|<link|<use |src=|@import|url\(/i);
  expect(html).toContain('<header class="s-head">');
  expect(html).toContain('<main>');
  expect(html).toContain('<footer class="s-foot">');
  expect(html).toContain('<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path');
  expect(html).toContain('--p:#0f766e');
  expect(html).toContain('© 2026 Hausarztpraxis am Lindenplatz');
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
  expect(dl.suggestedFilename()).toBe('hausarztpraxis-am-lindenplatz.yaml');
  expect(readFileSync(await dl.path(), 'utf8')).toBe(EXAMPLE);
});

test('start over in the menu asks first and returns to the setup', async ({ page }) => {
  await page.goto(URL_);
  await loadExample(page);
  await onDialog(page, d => d.dismiss(), { once: true });
  await openMenuAt(page, '#mReset');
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

/* ---------- Bilder ---------- */
// Test-Bild im Browser gezeichnet: zwei Farbflächen, als PNG oder JPEG
async function makeImage(page, w, h, type = 'image/png') {
  const b64 = await page.evaluate(([w, h, type]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#0f766e'; x.fillRect(0, 0, w, h); x.fillStyle = '#f59e0b'; x.fillRect(0, 0, w / 2, h);
    return c.toDataURL(type, 0.9).split(',')[1];
  }, [w, h, type]);
  return Buffer.from(b64, 'base64');
}
const IMG_YAML = `site:
  name: Galerie Test
  logo: logo.png
sections:
  - type: hero
    title: Willkommen
    background: foto.jpg
  - type: cards
    title: Kacheln
    items:
      - title: Eins
        image: foto.jpg
        imageAlt: Ein Foto
  - type: team
    members:
      - name: Dr. A
        text: Hallo
        photo: logo.png
  - type: gallery
    title: Galerie
    items:
      - image: foto.jpg
        caption: Wartezimmer
      - image: fehlt.jpg
      - image: "ftp://x/y.png"
footer:
  text: Fuß
`;

test('images: upload (scaled, unique names), use by name everywhere, survive a reload, embedded in the export', async ({ page }) => {
  await page.goto(URL_);
  await page.click('#btnBlank');
  await expect(page.locator('#imgList li')).toHaveText(['Noch keine Bilder hochgeladen.']);
  const jpg = await makeImage(page, 2400, 1200, 'image/jpeg');
  const png = await makeImage(page, 300, 200);
  await page.setInputFiles('#imgFile', [
    { name: 'Foto.JPG', mimeType: 'image/jpeg', buffer: jpg },
    { name: 'logo.png', mimeType: 'image/png', buffer: png },
    { name: 'kaputt.png', mimeType: 'image/png', buffer: Buffer.from('nope') },
  ]);
  await expect(page.locator('#imgList .name')).toHaveText(['foto.jpg', 'logo.png']);
  await expect(page.locator('#imgList .meta').first()).toContainText('1.600 × 800 px');   // longest side 1600
  await expect(page.locator('#imgList .meta').nth(1)).toContainText('300 × 200 px');       // small: unchanged
  await typeYaml(page, IMG_YAML);
  const s = shadow(page);
  await expect(s.locator('.s-card-img')).toHaveAttribute('src', /^blob:/);
  await expect(s.locator('.s-card-img')).toHaveAttribute('alt', 'Ein Foto');
  await expect(s.locator('.s-logo img')).toHaveAttribute('src', /^blob:/);
  await expect(s.locator('img.s-photo')).toHaveCount(1);
  await expect(s.locator('.s-hero.photo')).toHaveCount(1);
  await expect(s.locator('.s-gallery figure')).toHaveCount(1);
  await expect(s.locator('.s-gallery figcaption')).toHaveText('Wartezimmer');
  expect(await s.locator('.s-card-img').evaluate(im => im.complete && im.naturalWidth)).toBe(1600);
  await expect(page.locator('#problems li')).toHaveText([
    'Bild „fehlt.jpg“ ist noch nicht hochgeladen (unter „Bilder“ hinzufügen).',
    'Bild „ftp://x/y.png“: Angabe nicht erkannt – Name eines hochgeladenen Bildes (z. B. praxis.jpg) oder Adresse mit https://.',
  ]);
  // Same name again: a new, unique name
  await page.setInputFiles('#imgFile', { name: 'logo.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#imgList .name')).toHaveText(['foto.jpg', 'logo.png', 'logo-2.png']);
  await page.reload();
  await expect(page.locator('#imgList .name')).toHaveText(['foto.jpg', 'logo-2.png', 'logo.png']);
  await expect(shadow(page).locator('.s-card-img')).toHaveAttribute('src', /^blob:/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
  const html = readFileSync(await dl.path(), 'utf8');
  expect(html).not.toContain('blob:');
  expect(html).toContain('class="s-card-img" src="data:image/jpeg;base64,');
  expect(html).toMatch(/--hero-img:url\(&quot;data:image\/jpeg;base64,[^&]+&quot;\)/);
  expect(html.match(/data:image\/png;base64,/g).length).toBe(2);   // logo and team photo
  expect(html).not.toContain('logo-2.png');                        // only used images are embedded
  await page.setContent(html);
  expect(await page.locator('.s-card-img').evaluate(async im => { await im.decode(); return im.naturalWidth; })).toBe(1600);
});

test('images: tapping inserts the name at the cursor; deleting offers undo', async ({ page }) => {
  await page.goto(URL_);
  await page.click('#btnBlank');
  await page.setInputFiles('#imgFile', { name: 'bild.png', mimeType: 'image/png', buffer: await makeImage(page, 40, 30) });
  await typeYaml(page, 'site:\n  name: A\n  logo: \nsections:\n  - type: text\n    text: x\n');
  await page.locator('#yaml').evaluate(ta => { ta.focus(); ta.setSelectionRange(24, 24); });
  await page.click('#imgList [data-insert="bild.png"]');
  expect(await page.inputValue('#yaml')).toBe('site:\n  name: A\n  logo: bild.png\nsections:\n  - type: text\n    text: x\n');
  await expect(shadow(page).locator('.s-logo img')).toHaveCount(1);
  await page.click('#imgList [data-del="bild.png"]');
  await expect(page.locator('#imgList li')).toHaveText(['Noch keine Bilder hochgeladen.']);
  await expect(page.locator('#problems li')).toHaveText(['Bild „bild.png“ ist noch nicht hochgeladen (unter „Bilder“ hinzufügen).']);
  await page.locator('#toast button').click();
  await expect(page.locator('#imgList .name')).toHaveText(['bild.png']);
  await expect(shadow(page).locator('.s-logo img')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#imgList .name')).toHaveText(['bild.png']);
});

test.describe('images from the web', () => {
  test.use({ allowedProblems: /external request: https:\/\/img\.example\.org\/|Failed to load resource: net::ERR_FAILED/ });
  test('loaded only after tapping, without cookies; unreachable or blocking servers are reported; the export keeps the address', async ({ page }) => {
    const png = await (async () => { await page.goto(URL_); return makeImage(page, 64, 48); })();
    const seen = [];
    await page.route('https://img.example.org/**', route => {
      const req = route.request();
      seen.push({ url: req.url(), cookie: req.headers().cookie || null });
      // A server without CORS looks to fetch() like a network error (Playwright's fulfill skips the CORS check)
      if (!req.url().endsWith('/ok.png')) return route.abort('failed');
      return route.fulfill({ status: 200, headers: { 'content-type': 'image/png', 'access-control-allow-origin': '*' }, body: png });
    });
    await page.click('#btnBlank');
    await typeYaml(page, 'site:\n  name: Web\nsections:\n  - type: gallery\n    items:\n      - image: https://img.example.org/ok.png\n        alt: Gut\n      - image: https://img.example.org/nocors.png\n');
    const s = shadow(page);
    await expect(s.locator('.s-ph')).toHaveText(['Bild aus dem Netz – erscheint nach „Bilder laden“', 'Bild aus dem Netz – erscheint nach „Bilder laden“']);
    await expect(page.locator('#remoteText')).toHaveText('Die Datei nutzt 2 Bild(er) aus dem Netz. Die Vorschau lädt sie erst nach Tippen – der fremde Server erfährt dabei deine IP-Adresse.');
    expect(seen).toEqual([]);   // nothing loaded before the tap
    await page.click('#btnLoadRemote');
    await expect(s.locator('.s-gallery img')).toHaveAttribute('src', /^blob:/);
    await expect(s.locator('.s-gallery img')).toHaveAttribute('alt', 'Gut');
    await expect(s.locator('.s-ph')).toHaveText(['Bild ließ sich nicht laden']);
    await expect(page.locator('#remoteNote')).toBeHidden();
    await expect(page.locator('#remoteFailedText')).toContainText('1 Bild(er) aus dem Netz ließen sich nicht laden');
    expect(seen.map(x => x.url).sort()).toEqual(['https://img.example.org/nocors.png', 'https://img.example.org/ok.png']);
    expect(seen.every(x => x.cookie === null)).toBe(true);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
    const html = readFileSync(await dl.path(), 'utf8');
    expect(html).toContain('<img src="https://img.example.org/ok.png" alt="Gut" loading="lazy" decoding="async">');
    expect(html).toContain('<img src="https://img.example.org/nocors.png" alt="" loading="lazy" decoding="async">');
  });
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
    await expect(page.locator('#problems li')).toHaveText(['Section 2: unknown type “x” (allowed: hero, news, hours, cards, team, text, gallery, faq, contact, notice).']);
    await expect(shadow(page).locator('thead th').first()).toHaveText('Day');
    await expect(shadow(page).locator('td.closed')).toHaveText('closed');
    await switchLang(page, 'de');
    await expect(page.locator('#problems li')).toHaveText(['Bereich 2: unbekannte Art „x“ (erlaubt: hero, news, hours, cards, team, text, gallery, faq, contact, notice).']);
    await expect(page.locator('#presetChips [data-preset=""]')).toHaveText('Aus der Datei');
  });
});
