// Sprach-Memo: record → transcribe → clipboard, settings, delete/undo, mini window.
// The Whisper model is not downloaded here: worker.js is replaced by a stand-in that answers with a fixed
// text (the real model runs in tests/manual/whisper-e2e.mjs for voice-transcriber, same worker code).
import { test, expect, clipboardText, onDialog, openMenuAt, closeMenu } from './helpers.mjs';

const URL_ = '/voice-memo/';
const BASE = 'onnx-community/whisper-base';

// Fake microphone: a sine tone; amp 0 = silence
async function fakeMic(page, amp = 0.4) {
  await page.addInitScript(amp => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
      osc.frequency.value = 440; gain.gain.value = amp;
      osc.connect(gain).connect(dest); osc.start();
      window.__mic = { ctx, gain, amp };
      window.__micCalls = (window.__micCalls || 0) + 1;
      return dest.stream;
    };
  }, amp);
}

/**
 * Stand-in for voice-memo/worker.js. 'load' and the first 'transcribe' "download" the model (progress, then
 * its files in the cache of transformers.js, as the real worker does). The transcript names the call and the
 * length of the audio: "Memo <n> (<seconds> s)". fail: 'load' or 'transcribe' → error of that stage.
 */
async function fakeWorker(page, { fail = null, text = null } = {}) {
  await page.context().route('**/voice-memo/worker.js', r => r.fulfill({ contentType: 'text/javascript', body: `
    const FAIL = ${JSON.stringify(fail)}, TEXT = ${JSON.stringify(text)};
    let n = 0;
    async function loadModel(id, model) {
      const c = await caches.open('transformers-cache');
      for (const f of ['onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx', 'onnx/encoder_model.onnx', 'onnx/decoder_model_merged_q4.onnx']) {
        const url = 'https://huggingface.co/' + model + '/resolve/main/' + f;
        if (!await c.match(url)) { self.postMessage({ type: 'progress', id, loaded: 10485760, total: 20971520 }); await c.put(url, new Response('x')); }
      }
    }
    self.onmessage = async ({ data }) => {
      const { id } = data;
      if (FAIL === 'load') { self.postMessage({ type: 'error', id, stage: 'load', message: 'fake load error' }); return; }
      await loadModel(id, data.model);
      if (data.type === 'load') { self.postMessage({ type: 'ready', id, device: 'wasm' }); return; }
      if (FAIL === 'transcribe' || (FAIL === 'transcribe-once' && !self.__failed)) { self.__failed = true; self.postMessage({ type: 'error', id, stage: 'transcribe', message: 'fake transcribe error' }); return; }
      self.postMessage({ type: 'status', id, status: 'transcribing', device: 'wasm' });
      n++;
      const secs = Math.round(data.audio.length / 16000 * 10) / 10;
      self.postMessage({ type: 'result', id, device: 'wasm', seconds: 0.1,
        text: TEXT !== null ? TEXT : 'Memo ' + n + ' (' + secs + ' s, ' + (data.language || 'auto') + ')' });
    };
  ` }));
}

// Model files already in the cache (as after an earlier download, also by voice-transcriber)
async function markDownloaded(page, model = BASE) {
  await page.evaluate(async model => {
    const c = await caches.open('transformers-cache');
    for (const f of ['onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx', 'onnx/encoder_model.onnx', 'onnx/decoder_model_merged_q4.onnx'])
      await c.put('https://huggingface.co/' + model + '/resolve/main/' + f, new Response('x'));
  }, model);
}

const rec = page => page.locator('#btnRec');
// Fake microphone on (speaking) or off (pause)
const speak = (page, on) => page.evaluate(on => { window.__mic.gain.gain.value = on ? window.__mic.amp : 0; }, on);

/**
 * Stand-in for the browser's speech recognition (Web Speech API). The test says what the service "hears":
 * __say(text, final) delivers an interim or final result, __srEnd() ends the recognition as Chrome does after
 * a while, __srError(code) fails it. stop() turns a pending interim result into a final one, like Chrome.
 */
async function fakeSpeechRecognition(page) {
  await page.addInitScript(() => {
    class FakeSR {
      constructor() { window.__srObj = this; this.results = []; }
      start() { window.__srStarts = (window.__srStarts || 0) + 1; window.__srLang = this.lang; window.__srContinuous = this.continuous; }
      stop() {
        setTimeout(() => {
          const i = this.results.length - 1;
          if (i >= 0 && !this.results[i].isFinal) { this.results[i].isFinal = true; this.onresult({ resultIndex: i, results: this.results }); }
          this.onend();
        }, 30);
      }
      abort() { this.onend(); }
    }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    window.__say = (text, final) => {
      const r = window.__srObj, last = r.results[r.results.length - 1];
      const item = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: final });
      const i = last && !last.isFinal ? r.results.length - 1 : r.results.length;
      r.results[i] = item;
      r.onresult({ resultIndex: i, results: r.results });
    };
    window.__srEnd = () => { const r = window.__srObj; r.results = []; r.onend(); };
    window.__srError = code => { const r = window.__srObj; r.onerror({ error: code }); r.onend(); };
  });
}
const status = page => page.locator('#status');

// Records until the timer shows one second (enough audio for the app), then taps "Fertig"
async function record(page, until = '0:01') {
  await rec(page).click();
  await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(rec(page)).toHaveText(/^\s*(Fertig|Done)\s*$/);
  await expect(page.locator('#meter')).toBeVisible();
  await expect(rec(page).locator('[data-when="recording"]')).toBeVisible();
  await expect(rec(page).locator('[data-when="idle"]')).toBeHidden();
  await expect(status(page)).toContainText(until);
  await rec(page).click();
}

test('first recording asks before the model download, then the text lands on the clipboard', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await expect(status(page)).toHaveText('Antippen und sprechen.');
  await expect(rec(page)).toHaveText('Aufnehmen');

  // Answers to the download question in turn: declined, then accepted
  const answers = [false, true], asked = [];
  await onDialog(page, d => { asked.push(d.message()); if (answers.shift()) d.accept(); else d.dismiss(); });
  // Declined: no microphone, nothing downloaded
  await rec(page).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toMatch(/einmalig das Modell „Standard – base“ \(ca\. (75|200) MB\)/);
  await expect(rec(page)).toHaveText('Aufnehmen');
  await expect(rec(page)).toBeEnabled();
  expect(await page.evaluate(() => window.__micCalls || 0)).toBe(0);

  await record(page);
  expect(asked.length).toBe(2);
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \(\d+(\.\d)? s, german\)$/);
  await expect(status(page)).toHaveText('Text in der Zwischenablage');
  await expect(status(page)).toHaveClass(/ok/);
  expect(await clipboardText(page)).toBe(await page.locator('#text').inputValue());
  await expect(rec(page)).toHaveText('Aufnehmen');
  await expect(page.locator('#meter')).toBeHidden();

  // Now downloaded: no question any more; a new recording replaces the text
  await record(page);
  expect(asked.length).toBe(2);
  await expect(page.locator('#text')).toHaveValue(/^Memo 2 /);
  expect(await clipboardText(page)).toMatch(/^Memo 2 /);
});

test('length of the recording reaches the worker as 16 kHz audio', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await record(page, '0:02');
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 /);
  const secs = Number((await page.locator('#text').inputValue()).match(/\(([\d.]+) s/)[1]);
  expect(secs).toBeGreaterThan(1);
  expect(secs).toBeLessThan(5);
});

test('silence is not transcribed', async ({ page }) => {
  await fakeMic(page, 0);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await page.evaluate(() => navigator.clipboard.writeText('vorher'));
  await record(page);
  await expect(status(page)).toHaveText(/^Nichts gehört/);
  await expect(page.locator('#text')).toHaveValue('');
  expect(await clipboardText(page)).toBe('vorher');
});

test('denied microphone shows a message', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError'); };
  });
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await rec(page).click();
  await expect(status(page)).toHaveText('Kein Zugriff auf das Mikrofon. In den Website-Einstellungen des Browsers erlauben und nochmal versuchen.');
  await expect(status(page)).toHaveClass(/err/);
  await expect(rec(page)).toHaveText('Aufnehmen');
  await expect(rec(page)).toBeEnabled();
});

test.describe('model not reachable', () => {
  test('shows the error; the recording can be converted again', async ({ page }) => {
    await fakeMic(page);
    await fakeWorker(page, { fail: 'transcribe-once', text: 'Zweiter Versuch' });
    await page.goto(URL_);
    await markDownloaded(page);
    await record(page);
    await expect(status(page)).toHaveText('Fehler bei der Umwandlung: fake transcribe error');
    await expect(status(page)).toHaveClass(/err/);
    await expect(rec(page)).toBeEnabled();
    await page.locator('#btnRetry').click();
    await expect(page.locator('#text')).toHaveValue('Zweiter Versuch');
    await expect(status(page)).toHaveText('Text in der Zwischenablage');
    expect(await clipboardText(page)).toBe('Zweiter Versuch');
    await expect(page.locator('#btnRetry')).toBeHidden();
  });

  test('load error is explained', async ({ page }) => {
    await fakeMic(page);
    await fakeWorker(page, { fail: 'load' });
    await page.goto(URL_);
    await markDownloaded(page);
    await record(page);
    await expect(status(page)).toHaveText(/^Das Modell konnte nicht geladen werden\. .*\(fake load error\)$/);
    await expect(page.locator('#btnRetry')).toBeVisible();
  });
});

test('converts while recording: pieces at pauses, the text grows during the recording', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await rec(page).click();
  await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(status(page)).toContainText('0:03');   // the first piece is long enough
  await speak(page, false);
  // The pause ends the first piece; it is converted while the recording goes on
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \((3|4)(\.\d)? s, german\)$/, { timeout: 10000 });
  await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#text')).toHaveJSProperty('readOnly', true);
  await speak(page, true);
  await expect(status(page)).toContainText('0:05');
  await rec(page).click();
  // "Fertig" only converts the rest; both pieces in order, copied together
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \([\d.]+ s, german\) Memo 2 \([\d.]+ s, german\)$/);
  await expect(status(page)).toHaveText('Text in der Zwischenablage');
  expect(await clipboardText(page)).toBe(await page.locator('#text').inputValue());
  await expect(page.locator('#text')).toHaveJSProperty('readOnly', false);
  // One history entry for the whole recording
  await openMenuAt(page, '#histPage summary');
  await page.locator('#histPage summary').click();
  await expect(page.locator('#histList .name')).toHaveText([/^Memo 1 .* Memo 2 /]);
});

test('converting while recording can be switched off: one piece after "Fertig"', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await openMenuAt(page, '#settingsBox summary');
  await page.locator('#settingsBox summary').click();
  await expect(page.locator('#optLive')).toBeChecked();
  await page.locator('#optLive').uncheck();
  await closeMenu(page);
  await rec(page).click();
  await expect(status(page)).toContainText('0:03');
  await speak(page, false);
  await expect(status(page)).toContainText('0:05');
  await expect(page.locator('#text')).toHaveValue('');
  await speak(page, true);
  await expect(status(page)).toContainText('0:06');
  await rec(page).click();
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \((5|6|7)(\.\d)? s, german\)$/);
});

test.describe('browser speech recognition', () => {
  test('only after asking; text appears while speaking, goes on after the service stops, lands on the clipboard', async ({ page }) => {
    await fakeMic(page);
    await fakeWorker(page);
    await fakeSpeechRecognition(page);
    await page.goto(URL_);
    await openMenuAt(page, '#settingsBox summary');
    await page.locator('#settingsBox summary').click();
    await expect(page.locator('#engine')).toHaveValue('whisper');
    await expect(page.locator('#engineInfo')).toHaveText(/verlässt das Gerät nicht/);
    const answers = [false, true], asked = [];
    await onDialog(page, d => { asked.push(d.message()); if (answers.shift()) d.accept(); else d.dismiss(); });
    // Declined: stays on the device
    await page.selectOption('#engine', 'browser');
    await expect.poll(() => asked.length).toBe(1);
    expect(asked[0]).toMatch(/^Mit dem Browser-Dienst schickt der Browser deine Aufnahmen .* an Google/);
    await expect(page.locator('#engine')).toHaveValue('whisper');
    await expect(page.locator('#model')).toBeVisible();
    await page.selectOption('#engine', 'browser');
    await expect(page.locator('#engine')).toHaveValue('browser');
    await expect(page.locator('#model')).toBeHidden();
    await expect(page.locator('#optLive')).toBeHidden();
    await expect(page.locator('#engineInfo')).toHaveText(/Chrome: Google/);
    await closeMenu(page);
    await page.reload();
    // No model download needed, no microphone of the page
    await rec(page).click();
    await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
    expect(asked.length).toBe(2);
    await expect(status(page)).toHaveText(/^Höre zu 0:0\d – zum Beenden nochmal tippen$/);
    await expect(page.locator('#meter')).toBeHidden();
    expect(await page.evaluate(() => [window.__srLang, window.__srContinuous, window.__micCalls || 0])).toEqual(['de-DE', true, 0]);
    await page.evaluate(() => window.__say('Hallo', false));
    await expect(page.locator('#text')).toHaveValue('Hallo');
    await page.evaluate(() => window.__say('Hallo Welt', true));
    // The service ends on its own: the app listens on
    await page.evaluate(() => window.__srEnd());
    await expect.poll(() => page.evaluate(() => window.__srStarts)).toBe(2);
    await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => window.__say('wie geht es', false));
    await expect(page.locator('#text')).toHaveValue('Hallo Welt wie geht es');
    await rec(page).click();
    await expect(status(page)).toHaveText('Text in der Zwischenablage');
    await expect(page.locator('#text')).toHaveValue('Hallo Welt wie geht es');
    expect(await clipboardText(page)).toBe('Hallo Welt wie geht es');
    await openMenuAt(page, '#histPage summary');
    await page.locator('#histPage summary').click();
    await expect(page.locator('#histList .name')).toHaveText(['Hallo Welt wie geht es']);
  });

  test('errors of the service are explained; the old text stays', async ({ page }) => {
    await fakeSpeechRecognition(page);
    await page.goto(URL_);
    await page.evaluate(() => localStorage.setItem('voice-memo.settings.v1', JSON.stringify({ engine: 'browser' })));
    await page.reload();
    await page.fill('#text', 'Alter Text');
    for (const [code, msg] of [['network', /nicht erreichbar/], ['not-allowed', /^Kein Zugriff auf das Mikrofon\./], ['service-not-allowed', /bietet die Spracherkennung nicht an/]]) {
      await rec(page).click();
      await expect(rec(page)).toHaveAttribute('aria-pressed', 'true');
      await page.evaluate(code => window.__srError(code), code);
      await expect(status(page)).toHaveText(msg);
      await expect(status(page)).toHaveClass(/err/);
      await expect(rec(page)).toHaveText('Aufnehmen');
      await expect(page.locator('#btnRetry')).toBeHidden();
      await expect(page.locator('#text')).toHaveValue('Alter Text');
    }
  });

  test('not offered where the browser has none (Firefox)', async ({ page }) => {
    await page.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
    await page.goto(URL_);
    await page.evaluate(() => localStorage.setItem('voice-memo.settings.v1', JSON.stringify({ engine: 'browser' })));
    await page.reload();
    await openMenuAt(page, '#settingsBox summary');
    await page.locator('#settingsBox summary').click();
    await expect(page.locator('#engine')).toHaveValue('whisper');
    expect(await page.locator('#engine option[value="browser"]').evaluate(o => o.hidden && o.disabled)).toBe(true);
    await expect(page.locator('#model')).toBeVisible();
  });
});

test('copy, delete with undo, text survives a reload', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page, { text: 'Einkaufen: Milch' });
  await page.goto(URL_);
  await markDownloaded(page);
  await page.locator('#btnCopy').click();
  await expect(status(page)).toHaveText('Noch kein Text');
  await record(page);
  await expect(page.locator('#text')).toHaveValue('Einkaufen: Milch');
  // Corrected by hand, then copied
  await page.fill('#text', 'Einkaufen: Milch, Brot');
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.locator('#btnCopy').click();
  await expect(status(page)).toHaveText('Text in der Zwischenablage');
  expect(await clipboardText(page)).toBe('Einkaufen: Milch, Brot');
  await page.reload();
  await expect(page.locator('#text')).toHaveValue('Einkaufen: Milch, Brot');
  // Delete at once, undo brings it back
  await page.locator('#btnClear').click();
  await expect(page.locator('#text')).toHaveValue('');
  await page.locator('.toast button').click();
  await expect(page.locator('#text')).toHaveValue('Einkaufen: Milch, Brot');
  await page.locator('#btnClear').click();
  await expect(page.locator('#text')).toHaveValue('');
  await page.reload();
  await expect(page.locator('#text')).toHaveValue('');
});

test('history: every text is kept, a tap brings it back and copies it, entries can be deleted', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await openMenuAt(page, '#histPage summary');
  await page.locator('#histPage summary').click();
  await expect(page.locator('#histList li')).toHaveText(['Noch keine Texte.']);
  await expect(page.locator('#btnClearHist')).toBeHidden();
  await closeMenu(page);
  await record(page);
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 /);
  await record(page);
  await expect(page.locator('#text')).toHaveValue(/^Memo 2 /);
  // "Löschen" below the field leaves the history alone
  await page.locator('#btnClear').click();
  await page.reload();
  await openMenuAt(page, '#histPage summary');
  await page.locator('#histPage summary').click();
  const names = page.locator('#histList .name');
  await expect(names).toHaveText([/^Memo 2 /, /^Memo 1 /]);
  await expect(page.locator('#histList .meta').first()).toHaveText(/\d{2}\.\d{2}\.\d{2}, \d{1,2}:\d{2}/);
  // Tap: back into the field and on the clipboard, menu closed
  const first = await names.nth(1).textContent();
  await names.nth(1).click();
  await expect(page.locator('#text')).toHaveValue(first);
  await expect(status(page)).toHaveText('Aus dem Verlauf – in der Zwischenablage');
  expect(await clipboardText(page)).toBe(first);
  await expect(page.locator('#histPage')).toBeHidden();
  // Delete one entry at once, undo brings it back
  await openMenuAt(page, '#histPage summary');
  await page.locator('#histPage summary').click();
  await page.locator('#histList li').first().getByRole('button', { name: 'Eintrag löschen' }).click();
  await expect(names).toHaveText([/^Memo 1 /]);
  await page.locator('.toast button').click();
  await expect(names).toHaveText([/^Memo 2 /, /^Memo 1 /]);
  // Clear all after asking
  await onDialog(page, d => { expect(d.message()).toBe('Alle 2 Texte im Verlauf löschen?'); d.accept(); }, { once: true });
  await page.locator('#btnClearHist').click();
  await expect(page.locator('#histList li')).toHaveText(['Noch keine Texte.']);
  expect(await page.evaluate(() => localStorage.getItem('voice-memo.history.v1'))).toBeNull();
});

test('settings: no automatic copy, append, language and model persist', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page);
  await page.goto(URL_);
  await markDownloaded(page);
  await openMenuAt(page, 'summary');
  await page.locator('summary', { hasText: 'Einstellungen' }).click();
  await expect(page.locator('#language')).toHaveValue('german');
  await page.locator('#optCopy').uncheck();
  await page.locator('#optAppend').check();
  await page.selectOption('#language', 'english');
  await expect(page.locator('#modelInfo')).toHaveText(/^Modell ist heruntergeladen/);
  await page.selectOption('#model', 'onnx-community/whisper-small');
  await expect(page.locator('#modelInfo')).toHaveText(/^Modell noch nicht heruntergeladen/);
  await page.selectOption('#model', BASE);
  await closeMenu(page);
  await page.reload();
  await page.evaluate(() => navigator.clipboard.writeText('vorher'));
  await record(page);
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \([\d.]+ s, english\)$/);
  await expect(status(page)).toHaveText('Fertig');
  expect(await clipboardText(page)).toBe('vorher');
  await record(page);
  await expect(page.locator('#text')).toHaveValue(/^Memo 1 \([\d.]+ s, english\) Memo 2 \([\d.]+ s, english\)$/);
  await openMenuAt(page, 'summary');
  await page.locator('summary', { hasText: 'Einstellungen' }).click();
  await expect(page.locator('#optCopy')).not.toBeChecked();
  await expect(page.locator('#optAppend')).toBeChecked();
  await expect(page.locator('#language')).toHaveValue('english');
});

test('mini window: the memo moves into it, records there and comes back when it closes', async ({ page }) => {
  await fakeMic(page);
  await fakeWorker(page, { text: 'Aus dem Mini-Fenster' });
  // Stand-in for Document Picture-in-Picture: a same-origin popup (Chrome's real window cannot be driven in tests).
  await page.addInitScript(() => {
    window.documentPictureInPicture = {
      requestWindow: async ({ width, height }) => {
        const w = window.open('', '', `popup,width=${width},height=${height}`);
        window.__pip = w;
        return w;
      },
    };
  });
  await page.goto(URL_);
  await markDownloaded(page);
  const btn = page.locator('#btnPip');
  await expect(btn).toBeVisible();
  const [popup] = await Promise.all([page.waitForEvent('popup'), btn.click()]);
  await expect(page.locator('#memo')).toHaveCount(0);
  await expect(page.locator('#pipNote')).toBeVisible();
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  const pRec = popup.locator('#btnRec');
  await expect(pRec).toHaveText('Aufnehmen');
  // Styles came along: the record button has the accent colour
  expect(await pRec.evaluate(b => getComputedStyle(b).backgroundColor)).toBe('rgb(109, 40, 217)');
  // The popup shares the page's private clipboard and fake microphone
  await popup.evaluate(() => {
    Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => opener.navigator.clipboard, configurable: true });
    navigator.mediaDevices.getUserMedia = (...a) => opener.navigator.mediaDevices.getUserMedia(...a);
  });
  await pRec.click();
  await expect(pRec).toHaveText('Fertig');
  await expect(popup.locator('#status')).toContainText('0:01');
  await pRec.click();
  await expect(popup.locator('#text')).toHaveValue('Aus dem Mini-Fenster');
  await expect(popup.locator('#status')).toHaveText('Text in der Zwischenablage');
  expect(await clipboardText(page)).toBe('Aus dem Mini-Fenster');
  // "Zurück in dieses Fenster" closes it; the memo is back in the page
  await page.locator('#btnPipBack').click();
  await expect(page.locator('#memo #text')).toHaveValue('Aus dem Mini-Fenster');
  await expect(page.locator('#pipNote')).toBeHidden();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
});

test('mini window button only where the browser has it', async ({ page }) => {
  await page.addInitScript(() => { delete window.documentPictureInPicture; });
  await page.goto(URL_);
  await expect(page.locator('#btnPip')).toBeHidden();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });

  test('texts in English; the spoken language follows the app until chosen', async ({ page }) => {
    await fakeMic(page);
    await fakeWorker(page);
    await page.goto(URL_);
    await expect(rec(page)).toHaveText('Record');
    await expect(status(page)).toHaveText('Tap and speak.');
    const asked = [];
    await onDialog(page, d => { asked.push(d.message()); d.accept(); });
    await record(page);
    expect(asked).toEqual([expect.stringMatching(/downloads the model “Standard – base” \(approx\. (75|200) MB\)/)]);
    await expect(page.locator('#text')).toHaveValue(/, english\)$/);
    await expect(status(page)).toHaveText('Text is on the clipboard');
  });
});
