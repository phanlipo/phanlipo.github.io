// Sprache zu Text: audio decoding (browser + Opus fallback), error handling, share target, history.
// The Whisper model itself is not downloaded here (large, external) – see tests/manual/whisper-e2e.mjs.
import { test, expect, diagText, expectNoHorizontalScroll } from './helpers.mjs';
import { pieceEnd, MAX_S } from '../voice-transcriber/pieces.mjs';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const TONE = fileURLToPath(new URL('fixtures/tone.opus', import.meta.url));
const URL_ = '/voice-transcriber/';

test('decodes an Ogg Opus voice message with the browser decoder', async ({ page }) => {
  await page.goto(URL_);
  await expect(page.locator('#btnRun')).toBeDisabled();
  await expect(page.locator('#runHint')).toHaveText('Erst oben eine Audiodatei wählen.');
  await page.setInputFiles('#file', TONE);
  const info = page.locator('#fileInfo');
  await expect(info).toHaveAttribute('data-decoder', 'browser');
  expect(Number(await info.getAttribute('data-duration'))).toBeCloseTo(2, 0);
  await expect(info).toContainText('tone.opus');
  await expect(page.locator('#player')).toBeVisible();
  await expect(page.locator('#btnRun')).toBeEnabled();
  await expect(page.locator('#runHint')).toBeHidden();
});

test('falls back to the Opus decoder when the browser cannot decode', async ({ page }) => {
  await page.addInitScript(() => {
    OfflineAudioContext.prototype.decodeAudioData = () => Promise.reject(new DOMException('unsupported', 'EncodingError'));
  });
  await page.goto(URL_);
  await page.setInputFiles('#file', TONE);
  const info = page.locator('#fileInfo');
  await expect(info).toHaveAttribute('data-decoder', 'opus');
  expect(Number(await info.getAttribute('data-duration'))).toBeCloseTo(2, 0);
  await expect(info).toContainText('Ersatz-Decoder');
});

test('rejects files that are not audio', async ({ page }) => {
  await page.goto(URL_);
  await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.locator('#status')).toHaveClass(/err/);
  await expect(page.locator('#status')).toContainText('Audioformat');
  await expect(page.locator('#btnRun')).toBeDisabled();
});

test.describe('model not reachable', () => {
  test.use({ allowedProblems: /huggingface\.co|hf\.co|Failed to load resource|ERR_FAILED|Failed to fetch|Unable to fetch model/ });

  test('shows a clear error and allows a retry', async ({ page }) => {
    await page.context().route(/huggingface\.co|hf\.co/, r => r.abort());
    await page.goto(URL_);
    await page.setInputFiles('#file', TONE);
    await page.click('#btnRun');
    await expect(page.locator('#status')).toContainText('Das Modell konnte nicht geladen werden', { timeout: 30000 });
    await expect(page.locator('#status')).toHaveClass(/err/);
    await expect(page.locator('#btnRun')).toBeEnabled();
    await expect(page.locator('#btnRun')).toHaveText('Transkribieren');
  });
});

test('share target: a file shared to the installed app is picked up', async ({ page, request }) => {
  const manifest = await (await request.get(`${URL_}manifest.webmanifest`)).json();
  expect(manifest.share_target).toMatchObject({ action: './share-target', method: 'POST', enctype: 'multipart/form-data' });
  expect(manifest.share_target.params.files[0].accept).toContain('.opus');

  // The service worker must control the page for the POST to be intercepted
  await page.goto(URL_);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // Simulate the share sheet: Android sends a multipart POST to ./share-target, which the service worker
  // intercepts (a <form> in the page would be blocked by the page's CSP – the OS share is not).
  const b64 = readFileSync(TONE).toString('base64');
  const shared = await page.evaluate(async b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const fd = new FormData();
    fd.append('file', new File([bytes], 'tone.opus', { type: 'audio/ogg' }));
    const res = await fetch('share-target', { method: 'POST', body: fd });
    const parked = await (await caches.open('share:voice-transcriber')).match('shared-file');
    return { ok: res.ok, parked: parked ? (await parked.arrayBuffer()).byteLength : 0 };
  }, b64);
  expect(shared).toEqual({ ok: true, parked: readFileSync(TONE).length });
  await page.goto(`${URL_}?shared=1`);
  await expect(page).toHaveURL(/\/voice-transcriber\/$/);   // parameter removed again
  await expect(page.locator('#fileInfo')).toContainText('tone.opus');
  await expect(page.locator('#btnRun')).toBeEnabled();
  // Picked up once: the parked file is gone
  expect(await page.evaluate(async () => !!(await (await caches.open('share:voice-transcriber')).match('shared-file')))).toBe(false);
});

test('pieces: cut in the pause, never longer than the window of the model, nothing lost', () => {
  const RATE = 16000;
  const loud = s => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => Math.sin(i / 5) * 0.5);
  // Short audio stays in one piece
  expect(pieceEnd(loud(12), 0)).toBe(12 * RATE);
  // A pause from 22.0 to 22.6 s: the cut lies in it
  const a = loud(70);
  a.fill(0, 22 * RATE, 22.6 * RATE);
  const cut = pieceEnd(a, 0) / RATE;
  expect(cut).toBeGreaterThan(22);
  expect(cut).toBeLessThan(22.6);
  // A pause shortly before the end does not leave a tiny rest
  const b = loud(30);
  b.fill(0, 27 * RATE, 28 * RATE);
  expect(30 - pieceEnd(b, 0) / RATE).toBeGreaterThan(7);
  // Without any pause (or with silence only) it still advances and ends exactly at the end
  for (const x of [a, loud(29.1), new Float32Array(100 * RATE)]) {
    let from = 0;
    while (from < x.length) {
      const next = pieceEnd(x, from);
      expect((next - from) / RATE).toBeGreaterThan(7);   // no tiny rest
      expect((next - from) / RATE).toBeLessThanOrEqual(MAX_S);
      from = next;
    }
    expect(from).toBe(x.length);
  }
});

/**
 * Stand-in for worker.js: two pieces, each half of the audio ("Teil 1", "Teil 2"). It waits for a message on the
 * BroadcastChannel 'fake' before each answer: 'go' = piece done, 'lost' = the graphics card is gone.
 */
async function fakeWorker(page) {
  await page.context().route('**/voice-transcriber/worker.js', r => r.fulfill({ contentType: 'text/javascript', body: `
    const ch = new BroadcastChannel('fake');
    const order = () => new Promise(r => { ch.onmessage = e => r(e.data); ch.postMessage('ready'); });
    self.onmessage = async ({ data: { id, audio, from } }) => {
      const half = Math.round(audio.length / 2), device = 'webgpu';
      self.postMessage({ type: 'status', id, status: 'loading', device });
      self.postMessage({ type: 'status', id, status: 'transcribing', device });
      for (let at = from; at < audio.length;) {
        if (await order() === 'lost') {
          self.postMessage({ type: 'error', id, stage: 'transcribe', device, message: 'failed to call OrtRun(). /mnt/' + 'x'.repeat(200) + ' mapAsync' });
          return;
        }
        const n = at ? 2 : 1, next = at ? audio.length : half;
        self.postMessage({ type: 'piece', id, device, next, seconds: 1, text: 'Teil ' + n, chunks: [{ from: n - 1, to: n, text: 'Teil ' + n }] });
        at = next;
      }
      self.postMessage({ type: 'result', id, device });
    };
  ` }));
  await page.addInitScript(() => {
    const ch = new BroadcastChannel('fake');
    let ready = 0, wake = null;
    ch.onmessage = () => { ready++; if (wake) wake(); };
    window.__order = async what => {
      while (!ready) await new Promise(r => { wake = r; });
      ready--; ch.postMessage(what);
    };
    // Switching to another app and back
    let hidden = false;
    Object.defineProperty(Document.prototype, 'hidden', { get: () => hidden, configurable: true });
    window.__hide = on => { hidden = on; document.dispatchEvent(new Event('visibilitychange')); };
  });
}
const order = (page, what) => page.evaluate(w => window.__order(w), what);
const hide = (page, on) => page.evaluate(v => window.__hide(v), on);
async function start(page) {
  await page.goto(URL_);
  await page.setInputFiles('#file', TONE);
  await page.click('#btnRun');
}
// Stand-in for the picture-in-picture window, which headless Chromium does not have
const mockPip = page => page.addInitScript(() => {
  let el = null;
  Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => true, configurable: true });
  Object.defineProperty(Document.prototype, 'pictureInPictureElement', { get: () => el, configurable: true });
  HTMLVideoElement.prototype.requestPictureInPicture = async function () {
    window.__pip = { ready: this.readyState, tracks: this.srcObject.getVideoTracks().length, paused: this.paused };
    el = this; this.dispatchEvent(new Event('enterpictureinpicture'));
  };
  Document.prototype.exitPictureInPicture = async () => { const v = el; el = null; v.dispatchEvent(new Event('leavepictureinpicture')); };
  window.__drawn = [];
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...r) { window.__drawn.push(text); return fill.call(this, text, ...r); };
});
const mockNotifications = page => page.addInitScript(() => {
  let permission = 'default';
  window.__notes = [];
  Object.defineProperty(Notification, 'permission', { get: () => permission, configurable: true });
  Notification.requestPermission = async () => (permission = 'granted');
  ServiceWorkerRegistration.prototype.showNotification = async (title, o) => { window.__notes.push([title, o.body]); };
});

test('shows finished pieces and the progress, then the whole text', async ({ page }) => {
  await fakeWorker(page);
  await start(page);
  await order(page, 'go');
  await expect(page.locator('#text')).toHaveValue('Teil 1');
  await expect(page.locator('#text')).toHaveJSProperty('readOnly', true);
  await expect(page.locator('#status')).toContainText('50 %');
  await expect(page.locator('#progress')).toHaveJSProperty('value', 50);
  await order(page, 'go');
  await expect(page.locator('#status')).toHaveText('Fertig.');
  await expect(page.locator('#text')).toHaveValue('Teil 1 Teil 2');
  await expect(page.locator('#text')).toHaveJSProperty('readOnly', false);
  await expect(page.locator('#chunks li')).toHaveCount(2);
  await expect(page.locator('#histCount')).toHaveText('1');
});

test('graphics card lost in the background: waits, then goes on after the finished piece', async ({ page }) => {
  await fakeWorker(page);
  await mockNotifications(page);
  await page.goto(URL_);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.setInputFiles('#file', TONE);
  await page.check('#notify');
  await page.click('#btnRun');
  await order(page, 'go');
  await expect(page.locator('#text')).toHaveValue('Teil 1');
  await hide(page, true);
  await order(page, 'lost');
  await expect(page.locator('#status')).toContainText('Im Hintergrund angehalten');
  await expect.poll(() => page.evaluate(() => window.__notes)).toEqual([['Sprache zu Text', 'Angehalten – zum Weitermachen die App öffnen.']]);
  await hide(page, false);
  await expect(page.locator('#status')).toContainText('50 %');
  await hide(page, true);
  await order(page, 'go');
  await expect(page.locator('#status')).toHaveText('Fertig.');
  await expect(page.locator('#text')).toHaveValue('Teil 1 Teil 2');
  await expect.poll(() => page.evaluate(() => window.__notes.at(-1))).toEqual(['Sprache zu Text', 'Der Text ist fertig.']);
});

test('graphics card lost, noticed only after coming back: goes on at once', async ({ page }) => {
  await fakeWorker(page);
  await start(page);
  // More often than the retries allowed for an app that stays in front
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('#status')).toContainText('Transkribiere mit');
    await hide(page, true);
    await hide(page, false);
    await order(page, 'lost');
  }
  await order(page, 'go');
  await order(page, 'go');
  await expect(page.locator('#text')).toHaveValue('Teil 1 Teil 2');
});

test('graphics card keeps failing in front: clear message, the finished text stays, technical details only in the diagnosis', async ({ page }) => {
  await fakeWorker(page);
  await start(page);
  await order(page, 'go');
  for (let i = 0; i < 3; i++) await order(page, 'lost');
  await expect(page.locator('#status')).toHaveText('Die Grafikkarte hat die Umwandlung abgebrochen. Nochmal versuchen oder bei „Rechnen mit“ den Prozessor wählen.');
  await expect(page.locator('#text')).toHaveValue('Teil 1');
  await expect(page.locator('#btnRun')).toBeEnabled();
  expect(await diagText(page)).toContain('mapAsync');
});

test('a long error message without spaces stays inside the screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.context().route('**/voice-transcriber/worker.js', r => r.fulfill({ contentType: 'text/javascript', body: `
    self.onmessage = ({ data: { id } }) => self.postMessage({ type: 'error', id, stage: 'transcribe', device: 'wasm', message: '/mnt/azure/_work/' + 'onnxruntime/core/'.repeat(20) });` }));
  await start(page);
  await expect(page.locator('#status')).toContainText('Fehler bei der Transkription: /mnt/');
  await expectNoHorizontalScroll(page);
});

test('mini window shows the progress and keeps going while the app is in the background', async ({ page }) => {
  await fakeWorker(page);
  await mockPip(page);
  const drawn = () => page.evaluate(() => window.__drawn.slice(-2));
  await page.goto(URL_);
  await page.setInputFiles('#file', TONE);
  await expect(page.locator('#btnPip')).toBeHidden();
  await page.click('#btnRun');
  await order(page, 'go');
  await expect(page.locator('#status')).toContainText('50 %');
  await page.click('#btnPip');
  await expect(page.locator('#btnPip')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.__pip)).toMatchObject({ tracks: 1, paused: false });
  await expect.poll(drawn).toEqual(['Transkribiere …', '50 %']);
  // With the mini window it does not wait for the app to come back
  await hide(page, true);
  await order(page, 'lost');
  await order(page, 'go');
  await expect(page.locator('#text')).toHaveValue('Teil 1 Teil 2');
  await expect.poll(drawn).toEqual(['Fertig', '100 %']);
  await hide(page, false);
  await page.click('#btnPip');
  await expect(page.locator('#btnPip')).toBeHidden();
});

test('mini window shows the download of the model, then the time until the first piece', async ({ page }) => {
  await mockPip(page);
  // Stand-in for worker.js: sends what the test tells it to
  await page.context().route('**/voice-transcriber/worker.js', r => r.fulfill({ contentType: 'text/javascript', body: `
    self.onmessage = ({ data: { id } }) => {
      new BroadcastChannel('say').onmessage = e => self.postMessage({ id, ...e.data });
      self.postMessage({ type: 'status', id, status: 'loading', device: 'wasm' });
    };` }));
  await start(page);
  await expect(page.locator('#status')).toHaveText('Modell wird vorbereitet …');
  const say = m => page.evaluate(m => { (window.__say ||= new BroadcastChannel('say')).postMessage(m); }, m);
  const drawn = () => page.evaluate(() => window.__drawn.slice(-2).join(' | '));
  await page.click('#btnPip');
  // Size of the model not known yet: the time runs
  await expect.poll(drawn).toMatch(/^Modell wird geladen … \| 0:0[1-9]$/);
  await say({ type: 'progress', loaded: 30e6, total: 75e6 });
  await expect.poll(drawn).toBe('Modell wird geladen … | 40 %');
  await say({ type: 'progress', loaded: 60e6, total: 75e6 });
  await expect.poll(drawn).toBe('Modell wird geladen … | 80 %');
  await say({ type: 'progress', loaded: 75e6, total: 75e6 });
  await expect.poll(drawn).toMatch(/^Modell wird vorbereitet … \| 0:\d\d$/);
  await say({ type: 'status', status: 'transcribing', device: 'wasm' });
  await expect.poll(drawn).toMatch(/^Transkribiere … \| 0:\d\d$/);
});

test('history shows, opens and deletes transcripts', async ({ page }) => {
  await page.goto(URL_);
  await page.evaluate(() => localStorage.setItem('voice-transcriber.history.v1', JSON.stringify([
    { t: Date.now(), file: 'a.opus', duration: 12, model: 'onnx-community/whisper-base', text: 'Hallo Welt', chunks: [{ from: 0, to: 2, text: 'Hallo Welt' }] },
  ])));
  await page.reload();
  await expect(page.locator('#histCount')).toHaveText('1');
  await page.locator('#hist .open').click();
  await expect(page.locator('#text')).toHaveValue('Hallo Welt');
  await expect(page.locator('#chunkBox')).toBeVisible();
  await page.locator('#hist .btn.danger').click();
  await expect(page.locator('#histCount')).toHaveText('0');
});

test('model list shows the download size for the chosen device', async ({ page }) => {
  await page.goto(URL_);
  // Use the page's own WebGPU detection (adapter availability can differ between calls)
  await expect(page.locator('#device')).toHaveAttribute('data-gpu', /yes|no/);
  const gpu = (await page.locator('#device').getAttribute('data-gpu')) === 'yes';
  const base = page.locator('#model option[value="onnx-community/whisper-base"]');
  const small = page.locator('#model option[value="onnx-community/whisper-small"]');
  // Automatisch: base on the graphics card if available, small on the processor
  await expect(base).toHaveText(gpu ? 'Standard – base (ca. 200 MB)' : 'Standard – base (ca. 75 MB)');
  await expect(small).toHaveText('Genauer – small (ca. 240 MB, langsamer)');
  // Prozessor: smallest downloads, and the choice is remembered
  await page.selectOption('#device', 'cpu');
  await expect(base).toHaveText('Standard – base (ca. 75 MB)');
  await page.reload();
  await expect(page.locator('#device')).toHaveAttribute('data-gpu', gpu ? 'yes' : 'no');
  await expect(page.locator('#device')).toHaveValue('cpu');
  // Grafikkarte: only offered when WebGPU exists
  const gpuOption = page.locator('#device option[value="gpu"]');
  if (gpu) {
    await page.selectOption('#device', 'gpu');
    await expect(small).toHaveText('Genauer – small (ca. 560 MB, langsamer)');
  } else {
    expect(await gpuOption.evaluate(o => o.disabled && o.hidden)).toBe(true);
  }
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });

  test('texts in English; the recognition language follows the app until chosen', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#btnRun')).toHaveText('Transcribe');
    await expect(page.locator('#language')).toHaveValue('english');
    await expect(page.locator('#model option').first()).toHaveText(/^Standard – base \(approx\. \d+ MB\)$/);
    await page.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.locator('#status')).toHaveText('The browser cannot read this audio format.');
    // A saved choice wins over the app language
    await page.selectOption('#language', 'german');
    await page.reload();
    await expect(page.locator('#language')).toHaveValue('german');
  });
});
