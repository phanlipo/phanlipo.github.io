// Objekte erkennen: photo and live camera with a fake detection worker (list, frames, confidence filter,
// download prompt, errors, photo kept over a reload, camera only after a tap) – and the real MediaPipe engine
// with a stand-in model (tests/fixtures/selfie_segmenter.tflite): network guard against the library's usage
// statistics, error message, offline from the caches.
import { test, expect, openMenuAt, closeMenu, switchLang, onDialog } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeCamera } from './camera-fakes.mjs';
import { fakeDetector, markDownloaded, png, URL_, LS, MODEL_URL } from './object-finder-fakes.mjs';

// The app starts its detection worker once the service worker controls the page (so the engine is cached
// for offline use) – wait for that state instead of racing it
const controlled = page => page.waitForFunction(() => !!navigator.serviceWorker.controller);
const go = async page => { await page.goto(URL_); await controlled(page); };
const rows = page => page.locator('#list li');
const choosePhoto = (page, file = png()) => page.locator('#file').setInputFiles(file);
// Colour of the frames canvas at fractions of its size
const framePixel = (page, fx, fy) => page.evaluate(([fx, fy]) => {
  const c = document.getElementById('boxes');
  return [...c.getContext('2d').getImageData(Math.floor(fx * c.width), Math.floor(fy * c.height), 1, 1).data];
}, [fx, fy]);

test.describe('photo', () => {
  test('asks once, lists the objects with place and confidence, frames them, filters by minimum confidence', async ({ page }) => {
    await fakeDetector(page);
    const dialogs = [];
    await onDialog(page, d => { dialogs.push(d.message()); d.accept(); });
    await go(page);
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#picBox')).toBeHidden();
    await choosePhoto(page, png(640, 480));
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    // Engine 14.5 MB + model 4.6 MB
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toContain('ca. 19,1 MB');
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(0)).toHaveText(/1\s*Person\s*links · 91 %/);
    await expect(rows(page).nth(1)).toHaveText(/2\s*Tasse\s*unten rechts · 45 % · unsicher/);
    await expect(rows(page).nth(1)).toHaveClass(/unsure/);
    await expect(page.locator('#note')).toBeVisible();
    await expect(page.locator('#pic')).toHaveAttribute('aria-label', 'Foto mit 2 markierten Gegenständen');
    await expect(page.locator('#drop')).toBeHidden();
    // Frame of the person (left edge at x = 0.05, colour 1 = #be123c), nothing where nothing was found
    const c = await framePixel(page, 0.05, 0.5);
    expect(c[3]).toBeGreaterThan(200);
    expect((await framePixel(page, 0.5, 0.5))[3]).toBe(0);

    // Lower minimum confidence: the dog (30 %) appears, sorted by confidence
    await openMenuAt(page, '#optMin');
    await page.locator('#optMin').fill('30');
    await expect(page.locator('#minOut')).toHaveText('30 %');
    await closeMenu(page);
    await expect(page.locator('#status')).toHaveText('3 Gegenstände: Person, Tasse, Hund');
    await expect(rows(page).nth(2)).toHaveText(/3\s*Hund\s*oben · 30 % · unsicher/);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).min, LS)).toBe(30);

    // A second photo: no new question
    await page.locator('#file').setInputFiles(png(40, 80, [10, 10, 10]));
    await expect(page.locator('#status')).toHaveText('3 Gegenstände: Person, Tasse, Hund');
    expect(dialogs).toHaveLength(1);
    await expect.poll(() => page.evaluate(() => document.getElementById('pic').width)).toBe(40);
  });

  test('the photo survives a reload; discarding removes it', async ({ page }) => {
    await fakeDetector(page);
    await onDialog(page, d => d.accept());
    await go(page);
    await markDownloaded(page);
    await choosePhoto(page, png(80, 60));
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await page.reload(); await controlled(page);
    // Kept photo and downloaded detection: detected again without a question
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await expect.poll(() => page.evaluate(() => document.getElementById('pic').width)).toBe(80);
    expect(await page.evaluate(() => Tools.diag.text())).toContain('kept photo restored');
    await page.click('#btnDiscard');
    await expect(page.locator('#drop')).toBeVisible();
    await expect(page.locator('#empty')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await page.reload(); await controlled(page);
    await expect(page.locator('#drop')).toBeVisible();
    await expect(page.locator('#picBox')).toBeHidden();
  });

  test('without the detection downloaded a reload asks nothing and offers to load it', async ({ page }) => {
    await fakeDetector(page);
    const dialogs = [];
    await onDialog(page, d => { dialogs.push(d.message()); d.dismiss(); });
    await go(page);
    await choosePhoto(page);
    // Declined: the picture is shown, the detection can be loaded later
    await expect(page.locator('#status')).toHaveText('Erkennung nicht geladen.');
    await expect(page.locator('#btnLoad')).toBeVisible();
    await expect(page.locator('#pic')).toBeVisible();
    expect(dialogs).toHaveLength(1);
    await page.reload(); await controlled(page);
    await expect(page.locator('#status')).toHaveText('Für die Erkennung lädt die App einmalig ca. 19,1 MB herunter.');
    expect(dialogs).toHaveLength(1);
    await onDialog(page, d => { dialogs.push(d.message()); d.accept(); });
    await page.click('#btnLoad');
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await expect(page.locator('#loadRow')).toBeHidden();
  });

  test('download and engine errors are explained and can be retried', async ({ page }) => {
    const hits = await fakeDetector(page, 'fail');
    await onDialog(page, d => d.accept());
    await go(page);
    await choosePhoto(page);
    await expect(page.locator('#status')).toHaveText('Download fehlgeschlagen – Internetverbindung prüfen und nochmal versuchen.');
    await expect(page.locator('#btnLoad')).toHaveText('Nochmal versuchen');
    expect(hits.n).toBe(1);
    expect(await page.evaluate(() => Tools.diag.text())).toContain('model error {"code":"download"');
    await page.click('#btnLoad');
    await expect.poll(() => page.evaluate(() => Tools.diag.text())).toMatch(/model error[\s\S]*model error/);
    await expect(page.locator('#status')).toHaveText(/Download fehlgeschlagen/);
  });

  test('engine error', async ({ page }) => {
    await fakeDetector(page, 'engine');
    await onDialog(page, d => d.accept());
    await go(page);
    await choosePhoto(page);
    await expect(page.locator('#status')).toHaveText('Die Erkennung ließ sich auf diesem Gerät nicht starten.');
  });

  test('a file that is no picture is refused', async ({ page }) => {
    await fakeDetector(page);
    await go(page);
    await choosePhoto(page, { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a png') });
    await expect(page.locator('#message')).toHaveText('Das Bild ließ sich nicht öffnen.');
    await expect(page.locator('#drop')).toBeVisible();
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('names, places and status in English', async ({ page }) => {
      await fakeDetector(page);
      await onDialog(page, d => d.accept());
      await go(page);
      await choosePhoto(page);
      await expect(page.locator('#status')).toHaveText('2 objects: Person, Cup');
      await expect(rows(page).nth(1)).toHaveText(/2\s*Cup\s*bottom right · 45 % · unsure/);
      await openMenuAt(page, '#kinds');
      await expect(page.locator('#kinds li')).toHaveCount(80);
      await expect(page.locator('#kinds li').first()).toHaveText('Aeroplane');
      await closeMenu(page);
      await switchLang(page, 'de');
      await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
      await expect(rows(page).nth(1)).toHaveText(/Tasse/);
    });
  });
});

test.describe('camera', () => {
  test.beforeEach(async ({ page }) => {
    await fakeCamera(page);
    await fakeDetector(page);
    await onDialog(page, d => d.accept());
    await go(page);
  });

  test('starts only after a tap, detects live, pauses, switches and stops', async ({ page }) => {
    await page.click('[data-mode="camera"]');
    await expect(page.locator('#overlay')).toBeVisible();
    await expect(page.locator('#btnStart')).toBeVisible();
    expect(await page.evaluate(() => window.__gum.length)).toBe(0);
    await page.click('#btnStart');
    await expect(page.locator('#overlay')).toBeHidden();
    await expect(page.locator('#live')).toBeVisible();
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await expect(page.locator('#pic')).toHaveAttribute('aria-label', 'Kamerabild mit 2 markierten Gegenständen');
    expect(await page.evaluate(() => window.__gum[0].video.facingMode)).toEqual({ ideal: 'environment' });
    // Frames keep coming
    const frames = () => page.evaluate(async () => Number(/frames: (\d+)/.exec(await Tools.diag.text())[1]));
    const f0 = await frames();
    await expect.poll(frames).toBeGreaterThan(f0 + 2);

    await page.click('#btnPause');
    await expect(page.locator('#btnPause')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btnPause')).toHaveAttribute('aria-label', 'Bild weiterlaufen lassen');
    await expect(page.locator('#status')).toHaveText('Angehalten – 2 Gegenstände: Person, Tasse');
    await expect(page.locator('#live')).toBeHidden();
    const f1 = await frames();
    await page.waitForTimeout(300);
    expect(await frames()).toBe(f1);
    await page.click('#btnPause');
    await expect(page.locator('#live')).toBeVisible();
    await expect.poll(frames).toBeGreaterThan(f1);

    // Front camera: shown mirrored, so the person (left in the camera picture) is on the right
    await page.click('#btnFlip');
    await expect.poll(() => page.evaluate(() => window.__gum.length)).toBe(2);
    expect(await page.evaluate(() => window.__gum[1].video.facingMode)).toEqual({ ideal: 'user' });
    await expect(page.locator('#video')).toHaveClass(/mirror/);
    await expect(rows(page).nth(0)).toHaveText(/Person\s*rechts/);
    expect(await page.evaluate(() => window.__tracks[0].readyState)).toBe('ended');

    await page.click('#btnStop');
    await expect.poll(() => page.evaluate(() => window.__tracks.every(t => t.readyState === 'ended'))).toBe(true);
    await expect(page.locator('#overlay')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS)).toMatchObject({ mode: 'camera', facing: 'user' });
  });

  test('camera mode after a reload still waits for a tap; back to the photo', async ({ page }) => {
    await markDownloaded(page);
    await choosePhoto(page);
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await page.click('[data-mode="camera"]');
    await expect(rows(page)).toHaveCount(0);
    await page.reload(); await controlled(page);
    await expect(page.locator('[data-mode="camera"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btnStart')).toBeVisible();
    expect(await page.evaluate(() => window.__gum.length)).toBe(0);
    // The kept photo comes back with its result when switching to "Photo"
    await page.click('[data-mode="photo"]');
    await expect(page.locator('#status')).toHaveText('2 Gegenstände: Person, Tasse');
    await expect(page.locator('#photoTools')).toBeVisible();
  });

  test('turns off in the background and on again', async ({ page }) => {
    await page.click('[data-mode="camera"]');
    await page.click('#btnStart');
    await expect(page.locator('#live')).toBeVisible();
    const setHidden = hidden => page.evaluate(h => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await setHidden(true);
    await expect.poll(() => page.evaluate(() => window.__tracks.every(t => t.readyState === 'ended'))).toBe(true);
    await setHidden(false);
    await expect.poll(() => page.evaluate(() => window.__gum.length)).toBe(2);
    await expect(page.locator('#live')).toBeVisible();
  });

  test('camera access denied', async ({ page, context }) => {
    await context.clearCookies();
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
    await page.reload(); await controlled(page);
    await page.click('[data-mode="camera"]');
    await page.click('#btnStart');
    await expect(page.locator('#ovText')).toHaveText(/Kein Zugriff auf die Kamera/);
    await expect(page.locator('#btnStart')).toHaveText('Nochmal versuchen');
  });
});

test.describe('real detection engine (MediaPipe, stand-in model)', () => {
  // The small segmenter model stands in for EfficientDet (4.6 MB): the engine starts, the detector refuses the model
  const MODEL = readFileSync(fileURLToPath(new URL('fixtures/selfie_segmenter.tflite', import.meta.url)));
  test.use({ allowedProblems: /storage\.googleapis\.com\/mediapipe-models\/object_detector|ERR_INTERNET_DISCONNECTED|Failed to fetch|StartGraph failed: INVALID_ARGUMENT: Expected a model with 2 or 4 output tensors/ });

  test('usage statistics blocked, model error explained, works offline from the caches, can be deleted', async ({ page, context }) => {
    test.setTimeout(90000);
    const external = [];
    await context.route(/^https:\/\//, r => {
      const u = r.request().url();
      external.push(u);
      if (u === MODEL_URL) return r.fulfill({ body: MODEL, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' } });
      return r.abort();
    });
    const dialogs = [];
    await onDialog(page, d => { dialogs.push(d.message()); d.accept(); });
    await go(page);
    await choosePhoto(page);
    await expect(page.locator('#status')).toHaveText('Die Erkennung ließ sich auf diesem Gerät nicht starten.', { timeout: 30000 });
    expect(dialogs).toHaveLength(1);
    expect(await page.evaluate(() => Tools.diag.text())).toContain('model error {"code":"engine"');

    // The worker may only fetch its own files and the model file
    const worker = page.workers().find(w => w.url().endsWith('/object-finder/detect-worker.mjs'));
    expect(worker).toBeTruthy();
    const tries = await worker.evaluate(async () => {
      const out = {};
      out.fetch = await fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST', body: 'x' }).then(() => 'sent', e => e.message);
      try { const x = new XMLHttpRequest(); x.open('POST', 'https://example.org/'); out.xhr = 'opened'; } catch (e) { out.xhr = e.message; }
      out.own = (await fetch('detect-worker.mjs')).ok;
      return out;
    });
    expect(tries.fetch).toMatch(/blocked/);
    expect(tries.xhr).toMatch(/blocked/);
    expect(tries.own).toBe(true);
    expect(external.filter(u => u !== MODEL_URL)).toEqual([]);

    // Offline: engine (service worker cache) and model (own cache) come from the device – no question, same engine error
    await context.setOffline(true);
    await page.reload(); await controlled(page);
    await expect(page.locator('#status')).toHaveText('Die Erkennung ließ sich auf diesem Gerät nicht starten.', { timeout: 30000 });
    expect(dialogs).toHaveLength(1);
    expect(await page.evaluate(() => Tools.diag.text())).not.toContain('"code":"download"');
    await context.setOffline(false);

    await openMenuAt(page, '#modelsInfo');
    await expect(page.locator('#modelsInfo')).toHaveText(/Modell EfficientDet-Lite0, Rechenprogramm/);
    await page.click('#btnDelModels');
    expect(dialogs[1]).toContain('löschen');
    await expect(page.locator('#modelsInfo')).toHaveText('Noch nichts heruntergeladen.');
    expect(await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('vendor:mediapipe') || k === 'object-finder-models'))).toEqual([]);
  });
});
