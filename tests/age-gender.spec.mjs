// Alter & Geschlecht: download prompt (declined: nothing loaded), estimates from the tiny stand-in model through the
// real ONNX worker for two faces in the fake camera picture (crop and tensor checked through the values the model
// gives for each colour), numbering left to right also when mirrored, gender on/off, pause, camera switch and
// background, offline after the download, failed download, deleting the AI, English, axe, the logic of estimate.js
// – and the real MediaPipe face detector (tests/fixtures/blaze_face_short_range.tflite) with its network guard.
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, switchLang, onDialog, axe } from './helpers.mjs';
import { URL_, LS, HF, FACE_MODEL_URL, PROBLEMS, fakeCamera, fakeModel, fakeFaces, RED, GREEN, EXPECT, rows } from './age-gender-fakes.mjs';

test.use({ allowedProblems: PROBLEMS });
const preset = (page, s) => page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [LS, JSON.stringify(s)]);
async function startCamera(page) {
  await page.click('#btnStart');
  await expect(page.locator('#overlay')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.getElementById('out').width)).toBe(320);
}
// Waits until every face has an estimate, then checks the values (the video path changes colours a little: ±2 years, ±3 %)
async function expectEstimates(page, want) {
  await expect.poll(async () => (await rows(page)).map(r => r.age === null ? '-' : 'ok').join(','), { timeout: 20000 })
    .toBe(want.map(() => 'ok').join(','));
  const got = await rows(page);
  want.forEach((w, i) => {
    expect(got[i].n).toBe(i + 1);
    expect(Math.abs(got[i].age - w.age), `age of face ${i + 1}: ${got[i].age}`).toBeLessThanOrEqual(2);
    if (w.sex) {
      expect(got[i].sex).toBe(w.sex);
      expect(Math.abs(got[i].pct - w.pct), `confidence of face ${i + 1}: ${got[i].pct}`).toBeLessThanOrEqual(3);
    } else expect(got[i].sex).toBe('');
  });
}
const red = { age: EXPECT.red.age, sex: 'männlich', pct: EXPECT.red.male };
const green = { age: EXPECT.green.age, sex: 'weiblich', pct: EXPECT.green.female };

test.describe('with the fake face worker and the tiny model', () => {
  test('asks before the download; declined loads nothing; then two faces estimated as computed', async ({ page, context }) => {
    const asked = await fakeModel(context);
    await fakeFaces(context, [GREEN, RED]);
    await fakeCamera(page);
    await preset(page, { mirror: false });
    await page.goto(URL_);
    await expect(page.locator('#panel')).toBeHidden();

    const questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.dismiss(); }, { once: true });
    await startCamera(page);
    await expect(page.locator('#dlBox')).toBeVisible();
    await expect(page.locator('#dlText')).toHaveText(/^Für die Schätzung braucht die App eine KI \(einmalig ca\. 3\d\d MB, danach offline\)\.$/);
    expect(questions).toEqual([expect.stringMatching(/^Für die Schätzung lädt die App einmalig ca\. 3\d\d MB herunter: das KI-Modell von Hugging Face/)]);
    expect(asked.n).toBe(0);
    // No worker started (the service worker fetches the worker files for offline use, but nothing runs them)
    expect(page.workers().map(w => w.url()).filter(u => /age-gender\/(face|age)-worker/.test(u))).toEqual([]);
    await expect(page.locator('#faces li')).toHaveCount(0);

    // Accepted: progress, then the faces numbered from left to right (red left, green right) with the values of the tiny model
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnLoad');
    await expectEstimates(page, [red, green]);
    await expect(page.locator('#dlBox')).toBeHidden();
    expect(asked.n).toBe(1);
    await expect(page.locator('#faces li').first()).toHaveText(/^1Gesicht 1: ca\. \d+ Jahremännlich \(\d+ %\)$/);
    await expect(page.locator('#out')).toHaveAttribute('aria-label', 'Kamerabild mit 2 erkannten Gesichtern');
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).toContain('models ready {"device":"wasm"}');
    expect(diag).toMatch(/faces: 2/);
    // No estimate in the diagnostics (personal data)
    expect(diag).not.toMatch(/Jahre|männlich|weiblich/);
    // The frames are drawn into the picture: the left edge of the red box (x = 60) is no longer red, its middle still is
    const px = await page.evaluate(() => {
      const c = document.getElementById('out').getContext('2d');
      return [60, 80].map(x => [...c.getImageData(x, 60, 1, 1).data.slice(0, 3)]);
    });
    expect(px[0][0] < 200 || px[0][1] > 100, `frame pixel ${px[0]}`).toBe(true);
    expect(px[1][0] > 200 && px[1][1] < 60 && px[1][2] < 60, `inside ${px[1]}`).toBe(true);

    // Settings: in the menu, the AI is listed as downloaded
    await openMenuAt(page, '#modelsInfo');
    await expect(page.locator('#modelsInfo')).toHaveText(/^Heruntergeladen: \d+ MB\.$/);
    await closeMenu(page);
  });

  test('mirrored selfie: numbers follow the screen; gender off; pause and resume', async ({ page, context }) => {
    await fakeModel(context);
    await fakeFaces(context, [RED, GREEN]);
    await fakeCamera(page);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    // Mirrored: the green face (right in the camera) is on the left of the screen
    await expectEstimates(page, [green, red]);

    await openMenuAt(page, '#optGender');
    await page.uncheck('#optGender');
    await closeMenu(page);
    await expectEstimates(page, [{ age: EXPECT.green.age }, { age: EXPECT.red.age }]);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS)).toEqual({ facing: 'user', mirror: true, gender: false });

    const pause = page.locator('#btnPause');
    await expect(pause).toHaveAttribute('aria-label', 'Anhalten');
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(pause).toHaveAttribute('aria-label', 'Weiter');
    await expect(page.locator('#out')).toHaveAttribute('aria-label', 'Kamerabild mit 2 erkannten Gesichtern – angehalten');
    expect(await page.evaluate(() => document.getElementById('video').paused)).toBe(true);
    // The estimates stay while paused (longer than the 1 s after which unseen faces are dropped)
    await page.waitForTimeout(1300);
    await expect(page.locator('#faces li')).toHaveCount(2);
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => document.getElementById('video').paused)).toBe(false);

    // Reload: gender stays off, the AI is not asked for again
    const questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.accept(); });
    await page.reload();
    await startCamera(page);
    await expectEstimates(page, [{ age: EXPECT.green.age }, { age: EXPECT.red.age }]);
    expect(questions).toEqual([]);
  });

  test('camera switch, background, no face', async ({ page, context }) => {
    await fakeModel(context);
    await fakeFaces(context, []);
    await fakeCamera(page);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#faces li.empty')).toHaveText('Kein Gesicht im Bild.');
    await expect(page.locator('#out')).toHaveAttribute('aria-label', 'Kamerabild');
    await page.click('#btnFlip');
    await expect.poll(() => page.evaluate(() => window.__gum.map(c => c.video.facingMode.ideal))).toEqual(['user', 'environment']);
    const setHidden = h => page.evaluate(h => {
      Object.defineProperty(document, 'hidden', { value: h, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
    await expect.poll(() => page.evaluate(() => window.__tracks[1].readyState)).toBe('live');
    await setHidden(true);
    expect(await page.evaluate(() => window.__tracks[1].readyState)).toBe('ended');
    await setHidden(false);
    await expect.poll(() => page.evaluate(() => window.__gum.length)).toBe(3);
    expect(await page.evaluate(() => window.__gum[2].video.facingMode.ideal)).toBe('environment');
  });

  test('offline after the download: engine and model from the cache', async ({ page, context }) => {
    const asked = await fakeModel(context);
    await fakeFaces(context, [RED]);
    await fakeCamera(page);
    await preset(page, { mirror: false });
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    await expectEstimates(page, [red]);
    await context.setOffline(true);
    await page.reload();
    await startCamera(page);
    await expectEstimates(page, [red]);
    await context.setOffline(false);
    expect(asked.n).toBe(1);
  });

  test('download failed: message and the button to try again; deleting the AI asks again', async ({ page, context }) => {
    await fakeModel(context, { fail: true });
    await fakeFaces(context, [RED]);
    await fakeCamera(page);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#message')).toHaveText(/Download fehlgeschlagen/);
    await expect(page.locator('#dlBox')).toBeVisible();
    expect(await page.evaluate(() => Tools.diag.text())).toContain('model error {"code":"download"');

    await context.unroute(HF);
    await fakeModel(context);
    await page.click('#btnLoad');
    await expectEstimates(page, [red]);

    const questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.accept(); });
    await openMenuAt(page, '#btnDelModels');
    await page.click('#btnDelModels');
    await expect(page.locator('#modelsInfo')).toHaveText('Noch nichts heruntergeladen.');
    expect(await page.evaluate(async () => (await caches.keys()).includes('age-gender-models'))).toBe(false);
    await closeMenu(page);
    await expect(page.locator('#faces li')).toHaveCount(0);
    await expect(page.locator('#dlBox')).toBeVisible();
    expect(questions).toEqual(['Heruntergeladene KI löschen? Beim nächsten Gebrauch wird sie neu geladen.']);
  });

  test('camera denied: message and try again', async ({ page }) => {
    await fakeCamera(page, { deny: 'NotAllowedError' });
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('#ovText')).toContainText('Kein Zugriff auf die Kamera. In den Website-Einstellungen des Browsers erlauben und nochmal versuchen.');
    await expect(page.locator('#btnStart')).toHaveText('Nochmal versuchen');
    await expect(page.locator('#btnPause')).toBeDisabled();
    await page.click('#btnStart');
    await expect.poll(() => page.evaluate(() => window.__gum.length)).toBe(2);
  });

  test('axe in light and dark with estimates', async ({ page, context }) => {
    await fakeModel(context);
    await fakeFaces(context, [RED, GREEN]);
    await fakeCamera(page);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    await expectEstimates(page, [green, red]);
    await axe(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await axe(page);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts and estimates in English, also after switching back', async ({ page, context }) => {
      await fakeModel(context);
      await fakeFaces(context, [RED]);
      await fakeCamera(page);
      await preset(page, { mirror: false });
      const questions = [];
      await onDialog(page, d => { questions.push(d.message()); d.accept(); });
      await page.goto(URL_);
      await expect(page.locator('#btnStart')).toHaveText('Start camera');
      await startCamera(page);
      await expectEstimates(page, [{ age: EXPECT.red.age, sex: 'male', pct: EXPECT.red.male }]);
      await expect(page.locator('#faces li').first()).toHaveText(/^1Face 1: about \d+ yearsmale \(\d+ %\)$/);
      expect(questions).toEqual([expect.stringMatching(/^For the estimate the app downloads about 3\d\d MB once/)]);
      await expect(page.locator('#btnPause')).toHaveAttribute('aria-label', 'Pause');
      await switchLang(page, 'de');
      await expectEstimates(page, [red]);
      await expect(page.locator('#btnPause')).toHaveAttribute('aria-label', 'Anhalten');
    });
  });
});

test('logic: crop, tensor, tracking and smoothing', async ({ page }) => {
  await page.goto(URL_);
  const r = await page.evaluate(() => {
    const A = AgeGender;
    const crop = A.crop({ x: 100, y: 50, w: 40, h: 50 });
    // 2 crops of 224 × 224: the first all red, the second all (0, 255, 0) – planar and normalised
    const px = new Uint8ClampedArray(2 * 224 * 224 * 4);
    for (let i = 0; i < 224 * 224; i++) { px[4 * i] = 255; px[4 * (224 * 224 + i) + 1] = 255; }
    const tns = A.toTensor(px, 2), P = 224 * 224;
    const tensor = [tns[0], tns[P], tns[2 * P], tns[3 * P], tns[4 * P], tns[5 * P], tns.length];
    // Tracking: a face that moved a little keeps its number, a new one gets the next
    let s = A.track([], [{ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }], 1);
    const first = s.tracks.map(t => t.id);
    s = A.track(s.tracks, [{ x: 0.6, y: 0.1, w: 0.2, h: 0.2 }, { x: 0.12, y: 0.1, w: 0.2, h: 0.2 }], s.nextId);
    const second = s.tracks.map(t => [t.id, t.box.x]).sort((a, b) => a[0] - b[0]);
    // Five faces: only the four biggest
    const many = A.track([], [0.05, 0.06, 0.07, 0.08, 0.09].map((w, i) => ({ x: i * 0.2, y: 0, w, h: w })), 1).tracks.map(t => t.box.w);
    // Smoothing: the first three estimates are averaged, then each new one counts 30 %
    let t = { id: 1, box: {}, age: null, female: null, n: 0 };
    const ages = [];
    for (const a of [30, 40, 50, 10]) { t = A.update(t, { age: a, female: 1 }); ages.push(Math.round(t.age * 100) / 100); }
    return { crop, tensor: tensor.map(v => Math.round(v * 1e4) / 1e4), first, second, many, ages, read: [A.read(120, 2), A.read(-3, -1), A.read(NaN, NaN)] };
  });
  // side = max(40, 50) · 1.6 = 80; centre (120, 75 − 0.05 · 50 = 72.5) → (80, 32.5)
  expect(r.crop).toEqual({ x: 80, y: 32.5, side: 80 });
  // red: R (1 − 0.485) / 0.229, G −0.456 / 0.224, B −0.406 / 0.225; green: R −0.485 / 0.229, G (1 − 0.456) / 0.224
  expect(r.tensor).toEqual([2.2489, -2.0357, -1.8044, -2.1179, 2.4286, -1.8044, 2 * 3 * 224 * 224]);
  expect(r.first).toEqual([1]);
  expect(r.second).toEqual([[1, 0.12], [2, 0.6]]);
  expect(r.many).toEqual([0.09, 0.08, 0.07, 0.06]);
  // 30 → (30 + 40) / 2 = 35 → 35 + (50 − 35) / 3 = 40 → 40 + 0.3 · (10 − 40) = 31
  expect(r.ages).toEqual([30, 35, 40, 31]);
  expect(r.read).toEqual([{ age: 100, female: 1 }, { age: 0, female: 0 }, { age: 0, female: 0.5 }]);
});

/* ---------- The real face detector (MediaPipe) ---------- */
test.describe('real face worker (MediaPipe)', () => {
  const MODEL = readFileSync(new URL('fixtures/blaze_face_short_range.tflite', import.meta.url));
  test.use({ allowedProblems: /huggingface\.co|storage\.googleapis\.com\/mediapipe-models\/face_detector|ERR_INTERNET_DISCONNECTED|Failed to fetch/ });

  test('loads the engine from this site, finds no face in a colour picture and blocks usage statistics', async ({ page, context }) => {
    test.setTimeout(90000);
    const external = [];
    await context.route(/^https:\/\//, r => {
      const u = r.request().url();
      external.push(u);
      if (u === FACE_MODEL_URL) return r.fulfill({ body: MODEL, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' } });
      return r.abort();
    });
    await fakeModel(context);
    await fakeCamera(page);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#faces li.empty')).toHaveText('Kein Gesicht im Bild.', { timeout: 60000 });
    expect(await page.evaluate(() => Tools.diag.text())).toContain('face: model ready');

    const worker = page.workers().find(w => w.url().endsWith('/age-gender/face-worker.mjs'));
    expect(worker).toBeTruthy();
    const tries = await worker.evaluate(async () => {
      const out = {};
      out.fetch = await fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST', body: 'x' }).then(() => 'sent', e => e.message);
      try { const x = new XMLHttpRequest(); x.open('POST', 'https://example.org/'); out.xhr = 'opened'; } catch (e) { out.xhr = e.message; }
      out.own = (await fetch('face-worker.mjs')).ok;
      return out;
    });
    expect(tries).toEqual({ fetch: expect.stringMatching(/blocked/), xhr: expect.stringMatching(/blocked/), own: true });
    expect(await page.evaluate(() => Tools.diag.text())).toContain('face: blocked request {"host":"odml.pa.googleapis.com"}');
    expect(external.filter(u => u !== FACE_MODEL_URL && !HF.test(u))).toEqual([]);
  });
});
