// Speicher & Daten (storage-manager/): sorts what lies in this browser (models, app data, files, leftovers),
// deletes on request, backs up all apps in one file and estimates which AI apps run on this device.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const JANUS = 'https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX/resolve/04efdf2e36cb07a034b0d94f7322356b292f0418/onnx/gen_head_q4f16.onnx';
const KOKORO_DE = 'https://huggingface.co/crane-local-ai/Kokoro-82M-v1.0-German-ONNX/resolve/eeccb15741604cdc894053e1f4c72bb56c1a59be/model.onnx';
const STRAY = 'https://huggingface.co/someone/retired-model/resolve/main/model.onnx';
const MB = 1024 * 1024;

/** Puts entries into the caches; sizes come from Content-Length, so no large bodies are needed */
async function seed(page, { caches = {}, keys = {} } = {}) {
  await page.evaluate(async ({ caches: list, keys }) => {
    for (const [name, entries] of Object.entries(list)) {
      const c = await caches.open(name);
      for (const [url, bytes] of entries)
        await c.put(url, new Response('x', { headers: { 'Content-Length': String(bytes), 'Content-Type': 'application/octet-stream' } }));
    }
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
  }, { caches, keys });
}
const cacheUrls = (page, name) => page.evaluate(async n => (await caches.has(n)) ? (await (await caches.open(n)).keys()).map(r => r.url) : null, name);
const vendorVersion = (page, name) => page.evaluate(n => window.STORAGE_CATALOG.vendors[n].version, name);
async function rescan(page) {
  await openMenuAt(page, '#btnRescan');
  await page.click('#btnRescan');
  await expect(page.locator('#scanning')).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/storage-manager/');
  await expect(page.locator('#scanning')).toBeHidden();
});

test('a loading overlay covers the cards until the storage has been read', async ({ page }) => {
  // Hold the scan until the test lets it go, so the overlay can be checked in its own state
  await page.addInitScript(() => {
    const keys = CacheStorage.prototype.keys;
    window.releaseScan = null;
    const held = new Promise(r => { window.releaseScan = r; });
    CacheStorage.prototype.keys = function () { return held.then(() => keys.call(this)); };
  });
  await page.reload();
  const overlay = page.locator('#scanning');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('role', 'status');
  expect(await page.locator('main > section').evaluateAll(els => els.every(el => el.inert))).toBe(true);
  // The overlay lies over the cards: the top card cannot be hit
  expect(await page.evaluate(() => { const r = document.getElementById('h-sum').getBoundingClientRect(); return document.elementFromPoint(r.x + 5, r.y + 5).closest('#scanning') !== null; })).toBe(true);
  await page.evaluate(() => window.releaseScan());
  await expect(overlay).toBeHidden();
  expect(await page.locator('main > section').evaluateAll(els => els.some(el => el.inert))).toBe(false);
  await expect(page.locator('#statUsed')).not.toHaveText('–');
});

test('models, app data, libraries and leftovers are sorted into their places', async ({ page }) => {
  const tx = await vendorVersion(page, 'transformers');
  await seed(page, {
    caches: {
      'transformers-cache': [[JANUS, 300 * MB], [STRAY, 5 * MB]],
      'text-to-speech-models': [[KOKORO_DE, 80 * MB]],
      'file:text-to-image': [['https://phanlipo.github.io/keep/picture', 2 * MB]],
      [`vendor:transformers@${tx}`]: [['https://phanlipo.github.io/assets/vendor/transformers/transformers.min.js', 1 * MB]],
      'vendor:transformers@0.0.1': [['https://phanlipo.github.io/assets/vendor/transformers/old.js', 3 * MB]],
      'pwa:removed-app:abc123': [['https://phanlipo.github.io/removed-app/', 1 * MB]],
    },
    keys: { 'text-to-image.settings.v1': '{"mark":true}', 'removed-app.data.v1': '[1,2,3]' },
  });
  await rescan(page);

  const models = page.locator('#modelList > li');
  await expect(models).toHaveCount(2);
  // Largest first, with purpose, apps, licence and size
  await expect(models.nth(0)).toContainText('Janus-Pro-1B (ONNX)');
  await expect(models.nth(0)).toContainText('Bilder aus einer Beschreibung malen · Genutzt von Text zu Bild');
  await expect(models.nth(0).locator('.size')).toHaveText('300 MB');
  await expect(models.nth(0).locator('a')).toHaveAttribute('href', 'https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX');
  await expect(models.nth(1)).toContainText('Kokoro-82M German (ONNX)');
  await expect(models.nth(1)).toContainText('Genutzt von Text zu Sprache und Sprachausgabe aller Apps');
  await expect(models.nth(1).locator('.size')).toHaveText('80 MB');
  await expect(page.locator('#statModels')).toHaveText('380 MB');

  const row = page.locator('#appList > li', { hasText: 'Text zu Bild' });
  await expect(row).toContainText(/Daten < 1 KB · Dateien 2,0 MB/);
  await expect(row.locator('a.open')).toHaveAttribute('href', '../text-to-image/');
  await expect(page.locator('#appList')).not.toContainText('removed-app');

  await expect(page.locator('#libList > li')).toHaveCount(1);
  await expect(page.locator('#libList > li')).toContainText('transformers');
  await expect(page.locator('#libList > li')).toContainText('Text zu Bild');

  // Leftovers: old library version, offline copy and data of a removed app, a model file no app uses
  await expect(page.locator('#leftBox')).toBeVisible();
  await expect(page.locator('#leftText')).toHaveText(/^9,0 MB werden nicht mehr gebraucht \(ältere Versionen, Daten entfernter Apps und Modelle, die keine App mehr nutzt\)\.$/);
  await onDialog(page, d => { expect(d.message()).toContain('9,0 MB löschen, die keine App mehr braucht?'); d.accept(); }, { once: true });
  await page.click('#btnClean');
  await expect(page.locator('#leftBox')).toBeHidden();
  expect(await cacheUrls(page, 'transformers-cache')).toEqual([JANUS]);
  expect(await cacheUrls(page, 'vendor:transformers@0.0.1')).toBeNull();
  expect(await cacheUrls(page, 'pwa:removed-app:abc123')).toBeNull();
  expect(await cacheUrls(page, `vendor:transformers@${tx}`)).toHaveLength(1);
  expect(await page.evaluate(() => [localStorage.getItem('removed-app.data.v1'), localStorage.getItem('text-to-image.settings.v1')]))
    .toEqual([null, '{"mark":true}']);
  await expect(models).toHaveCount(2);
});

test('deleting a model asks first, names the apps that need it and leaves the others', async ({ page }) => {
  await seed(page, { caches: { 'transformers-cache': [[JANUS, 300 * MB]], 'text-to-speech-models': [[KOKORO_DE, 80 * MB]] } });
  await rescan(page);
  const del = page.locator('#modelList button[aria-label="Löschen: Kokoro-82M German (ONNX)"]');
  let message = '';
  await onDialog(page, d => { message = d.message(); d.dismiss(); }, { once: true });
  await del.click();
  expect(message).toBe('„Kokoro-82M German (ONNX)“ (80 MB) löschen? Diese Apps laden es beim nächsten Gebrauch neu herunter: Text zu Sprache und Sprachausgabe aller Apps.');
  expect(await cacheUrls(page, 'text-to-speech-models')).toEqual([KOKORO_DE]);
  await onDialog(page, d => d.accept(), { once: true });
  await del.click();
  await expect(page.locator('#modelList > li')).toHaveCount(1);
  expect(await cacheUrls(page, 'text-to-speech-models')).toBeNull();
  expect(await cacheUrls(page, 'transformers-cache')).toEqual([JANUS]);
});

test('deleting an app removes its data, files and maps but nothing of other apps', async ({ page }) => {
  await seed(page, {
    caches: { 'file:text-to-image': [['https://phanlipo.github.io/keep/a', 1 * MB]], 'weather:tiles': [['https://tile.example/1', 1000]] },
    keys: { 'text-to-image.settings.v1': '{}', 'text-to-image.history.v1': '[]', 'weather.places.v1': '[]' },
  });
  await rescan(page);
  await onDialog(page, d => { expect(d.message()).toMatch(/^Daten, Dateien und Karten von „Text zu Bild“ \(1,0 MB\) löschen\?/); d.accept(); }, { once: true });
  await page.click('#appList button[aria-label="Löschen: Text zu Bild"]');
  await expect(page.locator('#appList > li', { hasText: 'Text zu Bild' })).toHaveCount(0);
  expect(await cacheUrls(page, 'file:text-to-image')).toBeNull();
  expect(await cacheUrls(page, 'weather:tiles')).toHaveLength(1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('tools.')).sort()))
    .toEqual(['weather.places.v1']);
  await expect(page.locator('#appList > li', { hasText: 'Wetter' })).toContainText('Karten');
});

test('backup of all apps: one file, loading it restores only the chosen apps', async ({ page }, info) => {
  await seed(page, { keys: {
    'text-to-image.settings.v1': '{"mark":true}', 'weather.places.v1': '["Berlin"]', 'tools.theme.v1': '"dark"', 'tools.song-favorites.v1': '["stille-nacht"]', 'removed-app.x.v1': '1',
  } });
  await page.reload();
  await expect(page.locator('#lastBackup')).toHaveText('Noch keine Gesamtsicherung gespeichert.');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnBackup')]);
  expect(download.suggestedFilename()).toMatch(/^alle-apps-sicherung-\d{4}-\d\d-\d\d\.json$/);
  const file = info.outputPath('all.json');
  await download.saveAs(file);
  const backup = JSON.parse(readFileSync(file, 'utf8'));
  expect(backup).toMatchObject({ format: 'phanlipo-tools-backup', formatVersion: 1, app: 'all', title: 'Speicher & Daten' });
  expect(backup.apps['text-to-image']).toEqual({ title: 'Text zu Bild', data: { 'text-to-image.settings.v1': '{"mark":true}' } });
  expect(backup.apps.weather.data).toEqual({ 'weather.places.v1': '["Berlin"]' });
  expect(backup.apps['storage-manager']).toBeUndefined();   // the date of this backup is saved right after the file
  expect(backup.common.data['tools.theme.v1']).toBe('"dark"');
  expect(backup.common.data['tools.song-favorites.v1']).toBe('["stille-nacht"]');   // shared by songbook, karaoke, piano
  expect(JSON.stringify(backup)).not.toContain('removed-app');
  await expect(page.locator('#lastBackup')).toHaveText(/^Letzte Gesamtsicherung: /);

  // Everything changes, then only weather and the general settings come back
  await page.evaluate(() => {
    localStorage.setItem('text-to-image.settings.v1', '{"mark":false}');
    localStorage.setItem('weather.places.v1', '[]');
    localStorage.setItem('weather.extra.v1', 'new');
    localStorage.setItem('tools.theme.v1', '"light"');
  });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#btnRestore')]);
  await chooser.setFiles(file);
  const dlg = page.locator('#restoreDlg');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('label.check')).toHaveText(['Text zu Bild 1 Eintrag', 'Wetter & Radar 1 Eintrag', /^Allgemeine Einstellungen \d Einträge$/]);   // theme and "recently used" (this page)
  await dlg.locator('label.check', { hasText: 'Text zu Bild' }).locator('input').uncheck();
  await Promise.all([page.waitForEvent('load'), dlg.locator('#btnRestoreGo').click()]);
  expect(await page.evaluate(() => [
    localStorage.getItem('text-to-image.settings.v1'), localStorage.getItem('weather.places.v1'),
    localStorage.getItem('weather.extra.v1'), localStorage.getItem('tools.theme.v1'),
  ])).toEqual(['{"mark":false}', '["Berlin"]', null, '"dark"']);
  await page.evaluate(() => localStorage.removeItem('removed-app.x.v1'));
});

test('a backup that is no backup of this site is refused with a message', async ({ page }, info) => {
  const file = info.outputPath('other.json');
  for (const [content, msg] of [
    ['not json', 'Das ist keine Sicherungsdatei (kein JSON).'],
    ['{"format":"other"}', 'Das ist keine Sicherung dieser Seite.'],
    ['{"format":"phanlipo-tools-backup","formatVersion":1,"app":"all","apps":{"removed-app":{"data":{"removed-app.x":"1"}}}}', 'In der Sicherung ist nichts, was sich hier laden lässt.'],
  ]) {
    (await import('node:fs')).writeFileSync(file, content);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#btnRestore')]);
    await chooser.setFiles(file);
    await expect(page.locator('#restoreErr')).toHaveText(msg);
    await expect(page.locator('#restoreDlg')).toBeHidden();
  }
});

test('an app loads its own part from the backup of all apps', async ({ page }, info) => {
  const file = info.outputPath('all.json');
  (await import('node:fs')).writeFileSync(file, JSON.stringify({
    format: 'phanlipo-tools-backup', formatVersion: 1, app: 'all', title: 'Speicher & Daten', exportedAt: '2026-12-01T10:00:00Z',
    apps: { 'text-to-image': { title: 'Text zu Bild', data: { 'text-to-image.settings.v1': '{"guidance":3,"mark":true}' } },
      weather: { title: 'Wetter', data: { 'weather.places.v1': '[]' } } },
    common: { data: {} },
  }));
  await page.goto('/text-to-image/');
  await openMenuAt(page, 'details.data [data-data="import"]');
  await onDialog(page, d => d.accept(), { once: true });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('details.data [data-data="import"]')]);
  await Promise.all([page.waitForEvent('load'), chooser.setFiles(file)]);
  expect(await page.evaluate(() => [localStorage.getItem('text-to-image.settings.v1'), localStorage.getItem('weather.places.v1')]))
    .toEqual(['{"guidance":3,"mark":true}', null]);

  // An app that is not in the file says so
  await page.evaluate(() => localStorage.removeItem('text-to-image.settings.v1'));
  await page.goto('/timer/');
  await openMenuAt(page, 'details.data [data-data="import"]');
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), page.click('details.data [data-data="import"]')]);
  await chooser2.setFiles(file);
  await expect(page.locator('details.data [data-data="info"]')).toHaveText('In dieser Sicherung aller Apps sind keine Daten dieser App.');
});

test('keep permanently: asks the browser, shows when it said yes or no', async ({ page }) => {
  await page.addInitScript(() => {
    let granted = false;
    window.__answer = false;
    navigator.storage.persisted = async () => granted;
    navigator.storage.persist = async () => (granted = window.__answer);
  });
  await page.reload();
  await expect(page.locator('#persistAsk')).toBeVisible();
  await expect(page.locator('#persistOk')).toBeHidden();
  await page.click('#btnPersist');
  await expect(page.locator('#persistNo')).toBeVisible();
  await page.evaluate(() => { window.__answer = true; });
  await page.click('#btnPersist');
  await expect(page.locator('#persistOk')).toBeVisible();
  await expect(page.locator('#persistAsk')).toBeHidden();
});

test('device check: without WebGPU the large AI apps do not run, the others only slower', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true });
    delete Navigator.prototype.gpu;
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 8, configurable: true });
  });
  await page.reload();
  await expect(page.locator('#facts')).toContainText('Grafik (WebGPU)nicht verfügbar');
  await expect(page.locator('#facts')).toContainText('Arbeitsspeicher8 GB oder mehr');
  const verdict = name => page.locator('#aiList > li', { hasText: name }).locator('.verdict');
  await expect(verdict('Text zu Bild')).toHaveText('läuft hier nicht – braucht WebGPU');
  await expect(verdict('KI-Chat')).toHaveText('läuft hier nicht – braucht WebGPU');
  await expect(verdict('Übersetzer')).toHaveText('läuft, ohne WebGPU langsamer');
});

test('device check: with WebGPU and little memory the large AI apps are tight', async ({ page }) => {
  await page.addInitScript(() => {
    const adapter = { features: new Set(['shader-f16']), info: { vendor: 'test', architecture: 'gpu' }, limits: {} };
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => ({ requestAdapter: async () => adapter }), configurable: true });
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 2, configurable: true });
  });
  await page.reload();
  await expect(page.locator('#facts')).toContainText('verfügbar, mit 16-Bit-Rechnung (test gpu)');
  await expect(page.locator('#facts')).toContainText('etwa 2 GB');
  const verdict = name => page.locator('#aiList > li', { hasText: name }).locator('.verdict');
  await expect(verdict('Text zu Bild')).toHaveText('knapp – wenig Arbeitsspeicher');
  await expect(verdict('Übersetzer')).toHaveText('sollte laufen');
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('lists and verdicts follow the language', async ({ page }) => {
    await seed(page, { caches: { 'text-to-speech-models': [[KOKORO_DE, 80 * MB]] } });
    await rescan(page);
    await expect(page.locator('#modelList > li')).toContainText('AI voices German · Used by Text to Speech and speech output of all apps');
    await expect(page.locator('#h-device')).toHaveText('Device check for AI apps');
    await switchLang(page, 'de');
    await expect(page.locator('#modelList > li')).toContainText('KI-Stimmen Deutsch · Genutzt von Text zu Sprache und Sprachausgabe aller Apps');
  });
});

test('restoring several apps rolls back all selections on quota failure and keeps device data', async ({ page }) => {
  await page.goto('/storage-manager/');
  const keys = { 'weather.places.v1': '["Berlin"]', 'weather.local.id': 'device', 'text-to-image.settings.v1': '{}' };
  await seed(page, { keys });
  const backup = { format: 'phanlipo-tools-backup', formatVersion: 1, app: 'all', apps: {
    weather: { data: { 'weather.places.v1': '["Bonn"]', 'weather.local.id': 'foreign' } },
    'text-to-image': { data: { 'text-to-image.settings.v1': '{"mark":false}' } },
  } };
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'text-to-image.settings.v1') throw new DOMException('Full', 'QuotaExceededError');
      return write.call(this, k, v);
    };
  });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#btnRestore')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.click('#btnRestoreGo');
  await expect(page.locator('#restoreErr')).toContainText('Speicher');
  await expect(page.locator('#toast')).not.toBeVisible();
  expect(await page.evaluate(() => ({ ...localStorage }))).toMatchObject(keys);
});
