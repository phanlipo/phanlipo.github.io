// Stimme klonen: recording (stand-in microphone, audio files), saving voices (Tools.keep, survives a reload),
// the voices menu (listen, rename, WAV, delete with undo), the SentencePiece tokenizer against sentencepiece,
// the real worker pipeline (onnxruntime) with tiny stand-in models, download question and errors, offline use,
// deleting models, backup without recordings, English.
// The real Pocket TTS models are not downloaded here (146 MB, external) – see tests/manual/voice-clone-e2e.mjs.
import { test, expect, openMenu, openMenuAt, closeMenu, openDetails, onDialog } from './helpers.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const URL_ = '/voice-clone/';
const HF = /huggingface\.co/;
const HF_PROBLEMS = /huggingface\.co|Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Failed to fetch/;
const TINY_DIR = new URL('fixtures/tiny-pocket/', import.meta.url);
const TINY = Object.fromEntries(readdirSync(TINY_DIR).map(f => [f, readFileSync(new URL(f, TINY_DIR))]));

// Stand-in microphone: 220 Hz sine; window.__mic.gain switches it on and off
async function fakeMic(page, amp = 0.5) {
  await page.addInitScript(amp => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
      osc.frequency.value = 220; gain.gain.value = amp;
      osc.connect(gain).connect(dest); osc.start();
      window.__mic = { ctx, gain };
      return dest.stream;
    };
  }, amp);
}

// 16-bit mono WAV: silence – sine (amplitude amp) – silence
function toneWav({ rate = 16000, before = 0.5, tone = 5, after = 0.5, amp = 0.5 } = {}) {
  const n = Math.round((before + tone + after) * rate);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = i / rate, on = s >= before && s < before + tone;
    buf.writeInt16LE(on ? Math.round(Math.sin(2 * Math.PI * 220 * s) * amp * 32767) : 0, 44 + i * 2);
  }
  return buf;
}
function readWav(buf) {
  expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buf.toString('ascii', 8, 12)).toBe('WAVE');
  const sampleRate = buf.readUInt32LE(24), channels = buf.readUInt16LE(22), bits = buf.readUInt16LE(34);
  const n = buf.readUInt32LE(40) / 2;
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = buf.readInt16LE(44 + i * 2) / 32767;
  return { sampleRate, channels, bits, samples };
}
const rms = s => Math.sqrt(s.reduce((q, x) => q + x * x, 0) / s.length);

// Chooses an audio file, names the take, confirms consent and saves it
async function addVoiceFromFile(page, name, wav = toneWav()) {
  await page.locator('#file').setInputFiles({ name: 'probe.wav', mimeType: 'audio/wav', buffer: wav });
  await expect(page.locator('#take')).toBeVisible();
  await page.fill('#voiceName', name);
  await page.check('#consent');
  await page.click('#btnSaveVoice');
  await expect(page.locator('#textCard')).toBeVisible();
}

// Menu → sub page "Meine Stimmen"
async function openVoices(page) {
  await openMenu(page);
  await openDetails(page.locator('#appMenu'), 'Meine Stimmen');
  await expect(page.locator('#voiceList')).toBeVisible();
}

async function serveTinyModels(context, seen = []) {
  await context.route(HF, r => {
    const u = r.request().url();
    seen.push(u);
    const f = TINY[u.split('/').pop()];
    if (!/\/KevinAHM\/pocket-tts-onnx\/resolve\/[0-9a-f]{40}\/onnx\/(german|english_2026-04)\//.test(u) || !f) return r.abort();
    return r.fulfill({ contentType: 'application/octet-stream', body: f });
  });
}

/* ---------- Tokenizer (node, no page) ---------- */
test('tokenizer: same ids as sentencepiece (unigram, byte fallback, spaces), decodes back', async () => {
  const ctx = { TextEncoder, TextDecoder, self: {} };
  vm.runInNewContext(readFileSync(new URL('../voice-clone/tokenizer.js', import.meta.url), 'utf8'), ctx);
  const tok = ctx.self.SpmTokenizer.create(new Uint8Array(TINY['tokenizer.model']));
  // Expected ids from sentencepiece 0.2 (python: SentencePieceProcessor(model_file=…).encode(text))
  const cases = [
    ['Hallo Welt.', [285, 274, 271, 271, 262, 287, 295, 261, 265]],
    ['Guten Morgen! Heute ist ein schöner Tag.', [300, 310, 263, 260, 328, 290, 280, 267, 319, 285, 264, 310, 288, 260, 292, 260, 311, 302, 268, 286, 314, 265]],
    ['  Zwei  Leerzeichen.', [260, 260, 260, 323, 315, 264, 278, 260, 260, 80, 264, 268, 283, 264, 278, 338, 279, 263, 265]],
    ['Größe 7 € 😀!', [300, 269, 317, 199, 163, 264, 260, 59, 260, 230, 134, 176, 260, 244, 163, 156, 132, 319]],
    ['The quick brown fox.', [286, 279, 260, 318, 266, 278, 338, 281, 260, 337, 269, 309, 263, 284, 262, 325, 265]],
  ];
  for (const [text, ids] of cases) {
    expect([...tok.encode(text)], text).toEqual(ids);
    expect(tok.decode(ids)).toBe(text);
  }
  expect(tok.size).toBe(340);
});

/* ---------- Recording and voices ---------- */
test('first start shows only the recording form; an audio file becomes a voice that survives a reload', async ({ page }) => {
  await page.goto(URL_);
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#textCard')).toBeHidden();
  await expect(page.locator('#speakCard')).toBeHidden();
  await expect(page.locator('#cancelRow')).toBeHidden();
  const first = await page.locator('#readText').textContent();
  await page.click('#btnOtherText');
  await expect(page.locator('#readText')).not.toHaveText(first);

  // 0.5 s silence, 5 s tone, 0.5 s silence: kept are 0.2 s before and 0.3 s after the sound = 5.5 s
  await page.locator('#file').setInputFiles({ name: 'probe.wav', mimeType: 'audio/wav', buffer: toneWav() });
  await expect(page.locator('#takeInfo')).toHaveText(/^5,[45] s Sprache$/);
  await expect(page.locator('#recStatus')).toHaveText('Aufnahme bereit – anhören, benennen, speichern.');
  await expect(page.locator('#voiceName')).toHaveValue('Meine Stimme');
  // Saving needs the consent
  await expect(page.locator('#btnSaveVoice')).toBeDisabled();
  await page.fill('#voiceName', 'Oma Inge');
  await page.check('#consent');
  await page.click('#btnSaveVoice');
  await expect(page.locator('.toast')).toContainText('Stimme „Oma Inge“ gespeichert');
  await expect(page.locator('#setup')).toBeHidden();
  await expect(page.locator('#voice option')).toHaveText(['Oma Inge']);
  await expect(page.locator('#text')).toBeFocused();

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('voice-clone.voices.v1')));
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ name: 'Oma Inge' });
  expect(stored[0].seconds).toBeGreaterThanOrEqual(5.4);
  expect(stored[0].seconds).toBeLessThanOrEqual(5.5);

  await page.fill('#text', 'Ein Text, der bleibt.');
  await page.waitForTimeout(500);   // text is saved after a short pause in typing
  await page.reload();
  await expect(page.locator('#setup')).toBeHidden();
  await expect(page.locator('#voice option')).toHaveText(['Oma Inge']);
  await expect(page.locator('#text')).toHaveValue('Ein Text, der bleibt.');
});

test('files: silence and too short recordings are refused, unreadable files too', async ({ page }) => {
  await page.goto(URL_);
  await page.locator('#file').setInputFiles({ name: 'still.wav', mimeType: 'audio/wav', buffer: toneWav({ amp: 0 }) });
  await expect(page.locator('#recStatus')).toHaveText('Kaum etwas zu hören. Bitte näher ans Mikrofon und noch einmal.');
  await expect(page.locator('#take')).toBeHidden();
  await page.locator('#file').setInputFiles({ name: 'kurz.wav', mimeType: 'audio/wav', buffer: toneWav({ tone: 2 }) });
  await expect(page.locator('#recStatus')).toHaveText('Zu kurz – bitte mindestens 3 Sekunden sprechen.');
  await page.locator('#file').setInputFiles({ name: 'kaputt.wav', mimeType: 'audio/wav', buffer: Buffer.from('kein audio') });
  await expect(page.locator('#recStatus')).toHaveText('Diese Datei lässt sich nicht als Audio lesen.');
  await expect(page.locator('#take')).toBeHidden();
});

test('microphone: recording with level and time; too short first, then long enough', async ({ page }) => {
  test.setTimeout(60000);
  await fakeMic(page);
  await page.goto(URL_);
  await page.click('#btnRec');
  await expect(page.locator('#btnRec')).toHaveText('Aufnahme beenden');
  await expect(page.locator('#recStatus')).toHaveText('Aufnahme läuft – lies den Text vor.');
  await expect.poll(() => page.locator('#meter i').evaluate(i => parseFloat(i.style.width))).toBeGreaterThan(50);
  await page.waitForTimeout(1000);
  await page.click('#btnRec');
  await expect(page.locator('#recStatus')).toHaveText('Zu kurz – bitte mindestens 3 Sekunden sprechen.');
  await expect(page.locator('#btnRec')).toHaveText('Aufnahme starten');

  await page.click('#btnRec');
  await expect.poll(() => page.locator('#recTime').textContent().then(s => parseFloat(s.replace(',', '.'))), { timeout: 15000 }).toBeGreaterThanOrEqual(3.6);
  await page.click('#btnRec');
  await expect(page.locator('#take')).toBeVisible();
  const secs = await page.locator('#takeInfo').textContent().then(s => parseFloat(s.replace(',', '.')));
  expect(secs).toBeGreaterThanOrEqual(3.4);
  expect(secs).toBeLessThan(6);
  await page.check('#consent');
  await page.click('#btnSaveVoice');
  await expect(page.locator('#voice option')).toHaveText(['Meine Stimme']);
});

test('microphone not allowed: message, file still possible', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError'); }; });
  await page.goto(URL_);
  await page.click('#btnRec');
  await expect(page.locator('#recStatus')).toHaveText('Kein Zugriff auf das Mikrofon. In den Website-Einstellungen des Browsers erlauben und nochmal versuchen. Du kannst stattdessen eine Audiodatei wählen.');
  await expect(page.locator('#recStatus')).toHaveClass(/err/);
  await expect(page.locator('#btnRec')).toHaveText('Aufnahme starten');
  await addVoiceFromFile(page, 'Datei');
});

test('voices menu: choose, rename, save as WAV (level evened out), delete with undo, add another', async ({ page }) => {
  await page.goto(URL_);
  await addVoiceFromFile(page, 'Erste');
  // A second voice from the menu; cancelling goes back to the content
  await openVoices(page);
  await page.click('#btnAddVoice');
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#textCard')).toBeHidden();
  await page.click('#btnCancelSetup');
  await expect(page.locator('#textCard')).toBeVisible();
  await openVoices(page);
  await page.click('#btnAddVoice');
  await expect(page.locator('#take')).toBeHidden();
  await page.locator('#file').setInputFiles({ name: 'zwei.wav', mimeType: 'audio/wav', buffer: toneWav({ amp: 0.05, tone: 4 }) });
  await expect(page.locator('#voiceName')).toHaveValue('Stimme 2');
  await page.check('#consent');
  await page.click('#btnSaveVoice');
  await expect(page.locator('#voice option')).toHaveText(['Erste', 'Stimme 2']);
  await expect(page.locator('#voice')).toHaveValue(await page.evaluate(() => JSON.parse(localStorage.getItem('voice-clone.voices.v1'))[1].id));

  await openVoices(page);
  const rows = page.locator('#voiceList li');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toHaveClass(/current/);
  await expect(rows.nth(0).locator('.meta')).toHaveText(/^5,[45] s · /);
  // Choosing a voice in the list closes the menu
  await rows.nth(0).locator('.open').click();
  await expect(page.locator('#appMenu')).toBeHidden();
  await expect(page.locator('#voice')).toHaveValue(await page.evaluate(() => JSON.parse(localStorage.getItem('voice-clone.voices.v1'))[0].id));

  // Rename
  await openVoices(page);
  await onDialog(page, d => d.accept('Zweite'), { once: true });
  await rows.nth(1).getByRole('button', { name: 'Stimme 2 umbenennen' }).click();
  await expect(rows.nth(1).locator('.name')).toHaveText('Zweite');

  // WAV: 24 kHz, mono; quiet and loud recordings both come out at RMS 0.1 over the whole kept clip
  for (const [i, name] of [[0, 'Erste'], [1, 'Zweite']]) {
    const [dl] = await Promise.all([page.waitForEvent('download'), rows.nth(i).getByRole('button', { name: `${name} als WAV speichern` }).click()]);
    expect(dl.suggestedFilename()).toBe(name.toLowerCase() + '.wav');
    const wav = readWav(readFileSync(await dl.path()));
    expect(wav).toMatchObject({ sampleRate: 24000, channels: 1, bits: 16 });
    expect(rms(wav.samples)).toBeGreaterThan(0.099);
    expect(rms(wav.samples)).toBeLessThan(0.101);
  }

  // Delete one without asking, undo brings it back with its recording
  await rows.nth(0).getByRole('button', { name: 'Erste löschen' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('.toast')).toContainText('„Erste“ gelöscht');
  await page.locator('.toast button', { hasText: 'Rückgängig' }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('.name')).toHaveText('Erste');
  await expect(rows.nth(0).getByRole('button', { name: 'Erste anhören' })).toBeVisible();
  // Deleting all voices brings back the recording form
  await rows.nth(1).getByRole('button', { name: 'Zweite löschen' }).click();
  await expect(rows).toHaveCount(1);
  await rows.nth(0).getByRole('button', { name: 'Erste löschen' }).click();
  await expect(rows).toHaveText(['Noch keine Stimme gespeichert.']);
  await closeMenu(page);
  await expect(page.locator('#setup')).toBeVisible();
  await page.reload();
  await expect(page.locator('#setup')).toBeVisible();
  expect(await page.evaluate(() => caches.open('file:voice-clone').then(c => c.keys()).then(k => k.length))).toBe(0);
});

test('backup brings only the names: a voice without its recording is marked and cannot be chosen', async ({ page }) => {
  await page.goto(URL_);
  await addVoiceFromFile(page, 'Hier');
  await page.evaluate(() => {
    const list = JSON.parse(localStorage.getItem('voice-clone.voices.v1'));
    list.unshift({ id: 'fremd1', name: 'Von woanders', seconds: 8, created: Date.now() });
    localStorage.setItem('voice-clone.voices.v1', JSON.stringify(list));
  });
  await page.reload();
  await expect(page.locator('#voice option')).toHaveText(['Hier']);
  await openVoices(page);
  const row = page.locator('#voiceList li', { hasText: 'Von woanders' });
  await expect(row).toHaveClass(/missing/);
  await expect(row.locator('.meta')).toHaveText('Aufnahme fehlt');
  await expect(row.locator('.open')).toBeDisabled();
  await expect(row.getByRole('button', { name: 'Von woanders anhören' })).toBeHidden();
  await row.getByRole('button', { name: 'Von woanders löschen' }).click();
  await expect(page.locator('#voiceList li')).toHaveCount(1);
});

/* ---------- Reading aloud with the real worker and tiny models ---------- */
test.describe('worker pipeline', () => {
  test.use({ allowedProblems: HF_PROBLEMS });

  test('asks before the download, generates all sentences, then plays them as one piece; WAV = frames + pause; offline afterwards; models can be deleted', async ({ page, context }) => {
    test.setTimeout(180000);
    const seen = [];
    await serveTinyModels(context, seen);
    // Count what is played: duration of each buffer started on the speakers
    await page.addInitScript(() => {
      window.__played = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (!(this.context instanceof OfflineAudioContext)) window.__played.push(this.buffer ? this.buffer.duration : 0);   // not the decoding of the voice
        return start.apply(this, args);
      };
    });
    await page.goto(URL_);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();                                   // page now controlled → onnxruntime goes through the offline cache
    await addVoiceFromFile(page, 'Test');

    // Cancelled download: nothing requested
    let declined = false;
    await onDialog(page, d => { expect(d.message()).toBe('KI-Modell Pocket TTS (Deutsch) einmalig herunterladen (ca. 146 MB)? Am besten im WLAN.'); d.dismiss(); declined = true; }, { once: true });
    await page.fill('#text', 'Hallo Welt, wie geht es dir heute an diesem Tag? Ja, gut.');
    await page.click('#btnGenerate');
    await expect.poll(() => declined).toBe(true);
    await expect(page.locator('#btnGenerate')).toBeEnabled();
    await expect(page.locator('#resultBar')).toBeHidden();
    expect(seen).toEqual([]);

    await onDialog(page, d => d.accept(), { once: true });
    await page.evaluate(() => { window.__played = []; });
    await page.click('#btnGenerate');
    await expect(page.locator('#status')).toHaveText(/^Fertig · 1,6 s Audio in [\d,]+ s erzeugt$/, { timeout: 60000 });
    expect(seen.every(u => u.includes('/onnx/german/'))).toBe(true);
    await expect(page.locator('#resultBar')).toBeVisible();
    await expect(page.locator('#btnCancelGen')).toBeHidden();
    await expect(page.locator('#progress')).toBeHidden();
    // Played automatically, once, as one piece of 8 + 10 frames and the pause (not sentence by sentence)
    const full = (8 * 1920 + Math.round(0.15 * 24000) + 10 * 1920) / 24000;
    await expect.poll(() => page.evaluate(() => window.__played.length)).toBe(1);
    expect(await page.evaluate(() => window.__played[0])).toBeCloseTo(full, 3);
    // While it plays the button stops it; afterwards it plays it again
    const replay = page.locator('#btnReplay');
    await expect(replay).toHaveAccessibleName('Audio noch einmal anhören', { timeout: 10000 });
    await expect(replay).toHaveText('Anhören');
    await replay.click();
    await expect.poll(() => page.evaluate(() => window.__played.length)).toBe(2);
    await expect(page.locator('#btnSaveWav')).toHaveText('Herunterladen');

    // Two parts: "Hallo Welt, … Tag?" (10 words: end of speech at frame 6, then 1 + 2 frames → 8 frames) and
    // "Ja, gut." (2 words: 3 + 2 frames after the end → 10 frames), 1920 samples per frame, 0.15 s pause between
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveWav')]);
    expect(dl.suggestedFilename()).toBe('test.wav');
    const wav = readWav(readFileSync(await dl.path()));
    expect(wav).toMatchObject({ sampleRate: 24000, channels: 1, bits: 16 });
    const a = 8 * 1920, pause = Math.round(0.15 * 24000), b = 10 * 1920;
    expect(wav.samples.length).toBe(a + pause + b);
    // Every latent is 0.5 after the flow step, the decoder plays it back as 0.5
    const q = x => Math.round(x * 100) / 100;
    expect(new Set([...wav.samples.subarray(0, a)].map(q))).toEqual(new Set([0.5]));
    expect(new Set([...wav.samples.subarray(a, a + pause)].map(q))).toEqual(new Set([0]));
    expect(new Set([...wav.samples.subarray(a + pause)].map(q))).toEqual(new Set([0.5]));

    // English: the English bundle
    await page.click('#lang [data-lang-opt=en]');
    await onDialog(page, d => { expect(d.message()).toContain('(Englisch)'); d.accept(); }, { once: true });
    await page.fill('#text', 'Hello there.');
    await page.click('#btnGenerate');
    await expect(page.locator('#status')).toHaveText(/^Fertig · 0,8 s Audio/, { timeout: 60000 });
    expect(seen.some(u => u.includes('/onnx/english_2026-04/flow_lm_main_int8.onnx'))).toBe(true);

    // Offline: models from the shared cache, worker and onnxruntime from the offline cache, no question
    await context.unroute(HF);
    await context.setOffline(true);
    await page.reload();
    await page.click('#lang [data-lang-opt=de]');
    await page.fill('#text', 'Hallo Welt.');
    await page.click('#btnGenerate');
    await expect(page.locator('#status')).toHaveText(/^Fertig · 0,8 s Audio/, { timeout: 60000 });
    await context.setOffline(false);

    // Delete the models: asked first, then they are gone and the next time asks again
    await openMenuAt(page, '#btnDeleteModels');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnDeleteModels');
    await expect(page.locator('.toast')).toContainText('Modelle gelöscht');
    expect(await page.evaluate(() => caches.open('text-to-speech-models').then(c => c.keys()).then(k => k.filter(r => r.url.includes('pocket-tts')).length))).toBe(0);
    let asked = false;
    await onDialog(page, d => { asked = true; d.dismiss(); }, { once: true });
    await page.click('#btnGenerate');
    await expect.poll(() => asked).toBe(true);

    // Diagnostics: no text, no voice names
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).not.toContain('Hallo');
    expect(diag).not.toContain('Test');
    expect(diag).toContain('voices');
  });

  test('model not loadable: message, button usable again', async ({ page, context }) => {
    await context.route(HF, r => r.abort());
    await page.goto(URL_);
    await addVoiceFromFile(page, 'Test');
    await page.fill('#text', 'Hallo Welt.');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnGenerate');
    await expect(page.locator('#status')).toHaveText(/^Das Modell ließ sich nicht laden \(.+\)\. Internetverbindung prüfen und noch einmal versuchen\.$/, { timeout: 30000 });
    await expect(page.locator('#status')).toHaveClass(/err/);
    await expect(page.locator('#btnGenerate')).toBeEnabled();
    await expect(page.locator('#resultBar')).toBeHidden();
  });

  test('no text: hint instead of a download question', async ({ page }) => {
    await page.goto(URL_);
    await addVoiceFromFile(page, 'Test');
    await page.click('#btnGenerate');
    await expect(page.locator('#status')).toHaveText('Bitte zuerst einen Text eingeben.');
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, read text and default name in English', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('h1')).toHaveText('Voice Clone');
    await expect(page.locator('#btnRec')).toHaveText('Start recording');
    await expect(page.locator('#readText')).toHaveText(/^The quick brown fox/);
    await page.locator('#file').setInputFiles({ name: 'probe.wav', mimeType: 'audio/wav', buffer: toneWav() });
    await expect(page.locator('#takeInfo')).toHaveText(/^5\.[45] s of speech$/);
    await expect(page.locator('#voiceName')).toHaveValue('My voice');
    await page.check('#consent');
    await page.click('#btnSaveVoice');
    await expect(page.locator('#lang [aria-pressed=true]')).toHaveText('English');
    await page.click('#btnSample');
    await expect(page.locator('#text')).toHaveValue(/^Good morning!/);
  });
});
