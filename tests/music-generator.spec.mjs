// Musik-Generator: download question, composing flow with progress, stop, errors, history, saving, settings,
// deleting the models, crash notice, sound effects, English – with a stand-in worker (tests/music-generator-fakes.mjs),
// because the real models (680 MB each) are far too big for `npm test`. The arithmetic of the real run (music.js) is checked directly:
// schedule, noise, sampler step, token embeddings, the patch of the text encoder graph and the WAV file.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang } from './helpers.mjs';
import { fakeComposer, markDownloaded, tokenIds, urls, BASE, SFX_BASE, SFX_TAGS, FILES } from './music-generator-fakes.mjs';
import { wavInfo, toneHz } from './audio-files.mjs';

const URL_ = '/music-generator/';
const PROMPT = 'calm solo piano, 80 BPM';
const posted = page => page.evaluate(() => window.__music.posted);
const setReply = (page, reply) => page.evaluate(r => { window.__music.reply = { delay: 10, ...r }; }, reply);

async function ready(page, opts) {
  await fakeComposer(page, opts);
  await page.goto(URL_);
  await expect(page.locator('#modelInfo')).not.toBeEmpty();
}
async function compose(page, prompt = PROMPT) {
  await page.fill('#prompt', prompt);
  await page.click('#btnGo');
}
async function setLength(page, n) {
  await page.locator('#length').evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, n);
}
// The WAV of a piece in the history (0 = newest) – read from Tools.keep; the page's CSP blocks fetching blob: URLs
async function clipWav(page, index = 0) {
  const bytes = await page.evaluate(async i => {
    const e = JSON.parse(localStorage.getItem('music-generator.history.v1'))[i];
    return [...new Uint8Array(await (await Tools.keep.get(`clip-${e.id}.wav`)).arrayBuffer())];
  }, index);
  return wavInfo(Buffer.from(bytes));
}
const clipCount = page => page.evaluate(async () => (await Tools.keep.names()).filter(n => n.startsWith('clip-')).length);
async function download(page, click) {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  const chunks = [];
  for await (const c of await dl.createReadStream()) chunks.push(c);
  return { name: dl.suggestedFilename(), buf: Buffer.concat(chunks) };
}

test('empty description: button off with a reason; an example and the length are kept', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#noGpu')).toBeHidden();
  await expect(page.locator('#btnGo')).toBeDisabled();
  await expect(page.locator('#needs')).toHaveText('Erst eine Beschreibung eingeben.');
  await expect(page.locator('#examples button')).toHaveCount(6);
  await page.locator('#examples button', { hasText: 'Gitarre' }).click();
  await expect(page.locator('#prompt')).toHaveValue('acoustic guitar fingerpicking, folk, sunny, 100 BPM');
  await expect(page.locator('#btnGo')).toBeEnabled();
  await expect(page.locator('#lengthOut')).toHaveText('10 s');
  await setLength(page, 23);
  await expect(page.locator('#lengthOut')).toHaveText('23 s');
  await page.reload();
  await expect(page.locator('#prompt')).toHaveValue('acoustic guitar fingerpicking, folk, sunny, 100 BPM');
  await expect(page.locator('#length')).toHaveValue('23');
  await expect(page.locator('#length')).toHaveAttribute('min', '2');
  await expect(page.locator('#length')).toHaveAttribute('max', '30');
});

test('first piece: asks before the download, declining sends nothing', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#firstHint')).toHaveText('Beim ersten Stück wird das Modell heruntergeladen (ca. 683 MB) – am besten im WLAN.');
  await expect(page.locator('#modelInfo')).toContainText('Musik: Noch nicht heruntergeladen (ca. 683 MB).');
  const asked = [];
  await onDialog(page, d => { asked.push(d.message()); d.dismiss(); }, { once: true });
  await compose(page);
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('ca. 683 MB');
  expect(asked[0]).toContain('Hugging Face');
  expect(await posted(page)).toEqual([]);
  await expect(page.locator('#empty')).toBeVisible();
});

test('composing: download, progress by steps, the tokens with style tags, a WAV of the length, history', async ({ page }) => {
  await ready(page);
  await setLength(page, 3);
  await setReply(page, { delay: 80, download: true });
  await onDialog(page, d => d.accept(), { once: true });
  await compose(page);
  await expect(page.locator('#goText')).toHaveText('Stopp');
  await expect(page.locator('#length')).toBeDisabled();
  await expect(page.locator('#status')).toHaveText('Modell wird geladen … 340 MB von 680 MB (Datei 1 von 2)');
  await expect(page.locator('#progress')).toHaveAttribute('max', '680000000');
  await expect(page.locator('#status')).toHaveText(/^Komponiert … Schritt \d von 8$/);
  await expect(page.locator('#status')).toHaveText(/^Fertig in 12,5 s\.$/);
  await expect(page.locator('#goText')).toHaveText('Musik machen');
  await expect(page.locator('#progress')).toBeHidden();
  await expect(page.locator('#resultMeta')).toHaveText('calm solo piano, 80 BPM · 3 s · in 12,5 s berechnet');
  const gen = (await posted(page)).find(m => m.type === 'generate');
  expect(gen).toMatchObject({ seconds: 3, steps: 8, device: 'webgpu', ids: tokenIds(PROMPT) });
  expect(Number.isInteger(gen.seed)).toBe(true);
  await expect(page.locator('#audio')).toHaveAttribute('src', /^blob:/);
  // The piece: 3 s, stereo, 16 bit, the 440 Hz tone of the stand-in
  const info = await clipWav(page);
  expect(info).toMatchObject({ format: 1, channels: 2, rate: 44100, bits: 16, frames: 3 * 44100 });
  expect(toneHz(info.samples, 44100)).toBeCloseTo(440, 0);
  await expect(page.locator('#histCount')).toHaveText('1');
  // Save: the same WAV under a dated name
  const f = await download(page, () => page.click('#btnSave'));
  expect(f.name).toMatch(/^musik-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.wav$/);
  expect(wavInfo(f.buf).frames).toBe(3 * 44100);
});

test('without WebGPU: notice, the processor composes', async ({ page }) => {
  await ready(page, { gpu: false });
  await expect(page.locator('#noGpu')).toBeVisible();
  await markDownloaded(page);
  await page.reload();
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  expect((await posted(page)).find(m => m.type === 'generate').device).toBe('wasm');
});

test('downloaded model: no question; partly downloaded asks for the rest; the test page\'s files count', async ({ page }) => {
  await ready(page);
  await markDownloaded(page, { only: 5 });
  await page.reload();
  // 9 of 14 files missing: the first 5 (tokenizer, number conditioner, text encoder graph and token table) are 135.7 MB of 682.6 MB
  await expect(page.locator('#firstHint')).toHaveText('Das Modell ist teilweise heruntergeladen – beim nächsten Mal geht es weiter (es fehlen ca. 547 MB).');
  const asked = [];
  await onDialog(page, d => { asked.push(d.message()); d.dismiss(); }, { once: true });
  await compose(page);
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toMatch(/^Für das nächste Stück fehlen noch Teile/);
  await page.evaluate(() => caches.delete('music-generator-models'));
  await markDownloaded(page, { cache: 'audio-ai-bench-models' });
  await page.reload();
  await expect(page.locator('#modelInfo')).toContainText('Musik: Heruntergeladen (ca. 683 MB).');
  await expect(page.locator('#firstHint')).toBeHidden();
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  expect(asked).toHaveLength(1);
});

test('stop: while composing after the step, while downloading at once; nothing is added', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { delay: 150 });
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/Komponiert … Schritt [2-8] von 8/);
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Abgebrochen.');
  expect((await posted(page)).some(m => m.type === 'stop')).toBe(true);
  await expect(page.locator('#histCount')).toHaveText('0');
  await expect(page.locator('#empty')).toBeVisible();
  // Before composing (download, tokenizer) the worker is ended
  await page.evaluate(() => caches.delete('music-generator-models'));
  await page.reload();
  await setReply(page, { download: true, downloadDelay: 5000 });
  await onDialog(page, d => d.accept(), { once: true });
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/Modell wird geladen/);
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Abgebrochen.');
  expect(await page.evaluate(() => window.__music.terminated)).toBe(1);
  await expect(page.locator('#goText')).toHaveText('Musik machen');
});

test('errors: download, storage, memory', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { error: { code: 'download', message: 'HTTP 503' } });
  await compose(page);
  await expect(page.locator('#status')).toHaveText('Das Modell konnte nicht geladen werden. Für den ersten Download ist eine Internetverbindung nötig. (HTTP 503)');
  await setReply(page, { error: { code: 'space', message: 'NO_SPACE' } });
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Nicht genug freier Speicher auf dem Gerät für das Modell (ca. 683 MB). Bitte Platz schaffen.');
  await setReply(page, { error: { code: 'memory', message: 'out of memory' } });
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Fehler beim Komponieren: out of memory Vielleicht reicht der Arbeitsspeicher nicht – andere Apps schließen oder eine kürzere Länge wählen.');
  await expect(page.locator('#histCount')).toHaveText('0');
});

test('closed while composing: notice on the next start, gone after a piece', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { hang: true });
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/Komponiert/);
  await page.reload();
  await expect(page.locator('#crashNote')).toBeVisible();
  await expect(page.locator('#crashText')).toContainText('beim Komponieren beendet');
  await setReply(page, {});
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  await expect(page.locator('#crashNote')).toBeHidden();
});

test('page hidden: the model is let go when idle, kept while composing', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  const hide = () => page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
  });
  await setReply(page, { delay: 100 });
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/Komponiert/);
  await hide();
  expect(await page.evaluate(() => window.__music.terminated)).toBe(0);
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  await hide();
  expect(await page.evaluate(() => window.__music.terminated)).toBe(1);
  // The next piece starts a new worker and fetches the tokenizer again
  await page.click('#btnGo');
  await expect(page.locator('#histCount')).toHaveText('2');
  expect((await posted(page)).filter(m => m.type === 'tokenizer')).toHaveLength(2);
});

test('history: survives a reload, plays an older piece, edit, delete with undo, at most 12, clear', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setLength(page, 2);
  await compose(page, 'first piece');
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  await setReply(page, { tone: 880 });
  await setLength(page, 4);
  await compose(page, 'second piece');
  await expect(page.locator('#histCount')).toHaveText('2');
  await page.reload();
  await expect(page.locator('#resultMeta')).toHaveText('second piece · 4 s · in 12,5 s berechnet');
  await openMenuAt(page, '#hist');
  await expect(page.locator('#hist li')).toHaveCount(2);
  await expect(page.locator('#hist li').first()).toContainText('second piece');
  await expect(page.locator('#hist li').first()).toContainText('4 s ·');
  await page.locator('#hist li', { hasText: 'first piece' }).locator('.open').click();
  await expect(page.locator('#resultMeta')).toHaveText('first piece · 2 s · in 12,5 s berechnet');
  await expect(page.locator('#status')).toHaveText('Aus dem Verlauf');
  expect(toneHz((await clipWav(page, 1)).samples, 44100)).toBeCloseTo(440, 0);
  expect(toneHz((await clipWav(page, 0)).samples, 44100)).toBeCloseTo(880, 0);
  // Edit takes description and length back
  await page.click('#btnReuse');
  await expect(page.locator('#prompt')).toHaveValue('first piece');
  await expect(page.locator('#length')).toHaveValue('2');
  // Delete with undo
  await openMenuAt(page, '#hist');
  await page.locator('#hist li', { hasText: 'second piece' }).locator('.btn.icon').click();
  await expect(page.locator('#histCount')).toHaveText('1');
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#histCount')).toHaveText('2');
  expect(await clipCount(page)).toBe(2);
  // At most 12: older pieces drop out with their files
  await closeMenu(page);
  await setReply(page, { delay: 1 });
  for (let i = 0; i < 11; i++) {
    await compose(page, 'loop ' + i);
    await expect(page.locator('#resultMeta')).toContainText('loop ' + i + ' ·');
  }
  await expect(page.locator('#histCount')).toHaveText('12');
  expect(await clipCount(page)).toBe(12);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('music-generator.history.v1')).some(e => e.prompt === 'first piece'))).toBe(false);
  // Clear asks first
  await openMenuAt(page, '#btnClearHist');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnClearHist');
  await expect(page.locator('#histCount')).toHaveText('0');
  expect(await clipCount(page)).toBe(0);
});

test('settings: compute steps are kept and sent', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await openMenuAt(page, '#segSteps');
  await page.locator('#segSteps [data-v="4"]').click();
  await expect(page.locator('#segSteps [data-v="4"]')).toHaveAttribute('aria-pressed', 'true');
  await closeMenu(page);
  await page.reload();
  await expect(page.locator('#segSteps [data-v="4"]')).toHaveAttribute('aria-pressed', 'true');
  await compose(page);
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  expect((await posted(page)).find(m => m.type === 'generate').steps).toBe(4);
});

test('delete model: asks first, removes the model caches only', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await markDownloaded(page, { cache: 'audio-ai-bench-models' });
  await page.evaluate(() => caches.open('transformers-cache').then(c => c.put('https://example.org/other', new Response('x'))));
  await page.reload();
  await expect(page.locator('#modelInfo')).toContainText('Heruntergeladen');
  await openMenuAt(page, '#btnDeleteModel');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnDeleteModel');
  await expect(page.locator('#modelInfo')).toContainText('Noch nicht heruntergeladen');
  const keys = await page.evaluate(() => caches.keys());
  expect(keys).not.toContain('music-generator-models');
  expect(keys).not.toContain('audio-ai-bench-models');
  expect(await page.evaluate(() => caches.has('transformers-cache'))).toBe(true);
});

test('sounds: own texts, examples, description and length; kept over a reload', async ({ page }) => {
  await ready(page);
  await page.fill('#prompt', 'my piano');
  await expect(page.locator('#segKind [data-k="music"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#segKind [data-k="sfx"]').click();
  await expect(page.locator('#segKind [data-k="sfx"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#promptLabel')).toHaveText('Welches Geräusch?');
  await expect(page.locator('#goText')).toHaveText('Geräusch machen');
  await expect(page.locator('#resultTitle')).toHaveText('Geräusch');
  await expect(page.locator('#emptyText')).toHaveText('Noch kein Geräusch. Beschreibung eingeben und „Geräusch machen“ tippen.');
  await expect(page.locator('#prompt')).toHaveValue('');
  await expect(page.locator('#lengthOut')).toHaveText('5 s');
  await expect(page.locator('#length')).toHaveAttribute('min', '1');
  await expect(page.locator('#examples button')).toHaveText(['Hund', 'Gewitter', 'Tür', 'Schritte', 'Laser', 'Applaus']);
  await page.locator('#examples button', { hasText: 'Tür' }).click();
  await expect(page.locator('#prompt')).toHaveValue('heavy wooden door slamming shut in an empty hall');
  await setLength(page, 2);
  await expect(page.locator('#firstHint')).toHaveText('Beim ersten Geräusch wird das Geräusch-Modell heruntergeladen (ca. 683 MB) – am besten im WLAN.');
  await page.reload();
  await expect(page.locator('#segKind [data-k="sfx"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#prompt')).toHaveValue('heavy wooden door slamming shut in an empty hall');
  await expect(page.locator('#lengthOut')).toHaveText('2 s');
  // Back to music: its own description and length
  await page.locator('#segKind [data-k="music"]').click();
  await expect(page.locator('#prompt')).toHaveValue('my piano');
  await expect(page.locator('#lengthOut')).toHaveText('10 s');
  await expect(page.locator('#length')).toHaveAttribute('min', '2');
  await expect(page.locator('#examples button').first()).toHaveText('Klavier');
});

test('sounds: download question counts only what is missing; files shared with music are not asked again', async ({ page }) => {
  await ready(page);
  await page.locator('#segKind [data-k="sfx"]').click();
  const asked = [];
  await onDialog(page, d => { asked.push(d.message()); d.dismiss(); });
  await compose(page, 'door');
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toBe('Für das erste Geräusch lädt die App einmalig das KI-Modell Stable Audio 3 SFX von Hugging Face (ca. 683 MB). Die Beschreibung bleibt auf dem Gerät. Jetzt laden? Am besten im WLAN.');
  // With the music model there: tokenizer, text encoder weights and decoder (293 MB) are shared – 390 MB remain
  await markDownloaded(page);
  await page.reload();
  await expect(page.locator('#modelInfo')).toContainText('Musik: Heruntergeladen (ca. 683 MB). Geräusche: teilweise heruntergeladen (ca. 683 MB). Beide teilen sich ca. 293 MB');
  await expect(page.locator('#firstHint')).toHaveText('Das Modell ist teilweise heruntergeladen – beim nächsten Mal geht es weiter (es fehlen ca. 390 MB).');
  await page.click('#btnGo');
  await expect.poll(() => asked.length).toBe(2);
  expect(asked[1]).toMatch(/^Für Geräusche fehlen noch Teile des KI-Modells Stable Audio 3 SFX \(ca\. 390 MB\)/);
  expect(await posted(page)).toEqual([]);
  // The other way round: music after sounds asks for the music's own 389 MB
  await page.evaluate(() => caches.delete('music-generator-models'));
  await markDownloaded(page, { kind: 'sfx' });
  await page.reload();
  await page.locator('#segKind [data-k="music"]').click();
  await compose(page);
  await expect.poll(() => asked.length).toBe(3);
  expect(asked[2]).toMatch(/^Für das nächste Stück fehlen noch Teile des KI-Modells \(ca\. 389 MB\)/);
});

test('sounds: made with the SFX tags, kept in the history as sound, saved as "geraeusch", edit switches back', async ({ page }) => {
  await ready(page);
  await markDownloaded(page, { kind: 'sfx' });
  await page.locator('#segKind [data-k="sfx"]').click();
  await setLength(page, 2);
  await setReply(page, { delay: 60 });
  await compose(page, 'door slam');
  await expect(page.locator('#status')).toHaveText(/^Erzeugt das Geräusch … Schritt \d von 8$/);
  await expect(page.locator('#segKind [data-k="music"]')).toBeDisabled();
  await expect(page.locator('#status')).toHaveText(/^Fertig/);
  await expect(page.locator('#segKind [data-k="music"]')).toBeEnabled();
  const msgs = await posted(page);
  expect(msgs.find(m => m.type === 'tokenizer')).toMatchObject({ kind: 'sfx' });
  expect(msgs.find(m => m.type === 'generate')).toMatchObject({ kind: 'sfx', seconds: 2, ids: tokenIds('door slam', SFX_TAGS) });
  await expect(page.locator('#resultMeta')).toHaveText('door slam · 2 s · in 12,5 s berechnet');
  expect((await clipWav(page)).frames).toBe(2 * 44100);
  const f = await download(page, () => page.click('#btnSave'));
  expect(f.name).toMatch(/^geraeusch-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.wav$/);
  // Music next; the sound stays in the history with its kind
  await page.locator('#segKind [data-k="music"]').click();
  await expect(page.locator('#resultTitle')).toHaveText('Geräusch');   // still showing the sound
  await openMenuAt(page, '#hist');
  await expect(page.locator('#hist li .meta').first()).toHaveText(/^Geräusch · 2 s · /);
  await page.locator('#hist li .open').first().click();
  await page.click('#btnReuse');
  await expect(page.locator('#segKind [data-k="sfx"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#prompt')).toHaveValue('door slam');
  await expect(page.locator('#lengthOut')).toHaveText('2 s');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('music-generator.history.v1'))[0].kind)).toBe('sfx');
});

test('music.js: schedule, noise, sampler step, prompt tags', async ({ page }) => {
  await page.goto(URL_);
  const r = await page.evaluate(() => {
    const M = window.MusicGen;
    const a = M.noise(7)(10000), b = M.noise(7)(10000), c = M.noise(8)(4);
    const mean = a.reduce((s, v) => s + v, 0) / a.length, sd = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length);
    return {
      sched: M.schedule(8), sched4: M.schedule(4), lat: [M.latents(5), M.latents(10), M.latents(30), M.latents(2)],
      same: a.every((v, i) => v === b[i]), differs: c[0] !== a[0], mean, sd,
      step: [...M.step(new Float32Array([1, 2]), new Float32Array([0.5, -1]), 0.8, 0.5, new Float32Array([2, 0]))],
      last: [...M.step(new Float32Array([1, 2]), new Float32Array([0.5, -1]), 0.8, 0, null)],
      p1: M.prompt('  calm piano '), p2: M.prompt('TrackType: SFX, door slam'),
      p3: M.prompt(' door slam ', 'sfx'),
      files: Object.fromEntries(M.KINDS.map(k => [k, M.files(k)])),
    };
  });
  // Values from Stability's schedule (LogSNR shift, anchor −6.2, end 2.0), computed independently in Python: 1 / (1 + exp(2 − t·8.2))
  const expected = [1, 0.99438, 0.98448, 0.95791, 0.89090, 0.74555, 0.51250, 0.27389, 0];
  r.sched.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 4));
  expect(r.sched4.map(v => +v.toFixed(4))).toEqual([1, 0.9845, 0.8909, 0.5125, 0]);
  expect(r.lat).toEqual([54, 108, 323, 22]);   // 5 s and 10 s as measured on the phone
  expect(r.same).toBe(true);
  expect(r.differs).toBe(true);
  expect(Math.abs(r.mean)).toBeLessThan(0.05);
  expect(r.sd).toBeGreaterThan(0.95);
  expect(r.sd).toBeLessThan(1.05);
  // denoised = x − 0.8·v = [0.6, 2.8]; next = 0.5·denoised + 0.5·noise = [1.3, 1.4]
  r.step.forEach((v, i) => expect(v).toBeCloseTo([1.3, 1.4][i], 5));
  r.last.forEach((v, i) => expect(v).toBeCloseTo([0.6, 2.8][i], 5));
  expect(r.p1).toBe('TrackType: Music, VocalType: Instrumental. calm piano');
  expect(r.p2).toBe('TrackType: SFX, door slam');
  expect(r.p3).toBe('TrackType: SFX. door slam');
  // Same 14 files for both kinds; the 7 shared ones come from the music repository, sizes as on Hugging Face
  expect(r.files.music.map(f => f.url).sort()).toEqual(urls('music').sort());
  expect(r.files.sfx.map(f => f.url).sort()).toEqual(urls('sfx').sort());
  const sum = l => l.reduce((n, f) => n + f.size, 0);
  expect(sum(r.files.music)).toBe(682554572);
  expect(sum(r.files.sfx)).toBe(683340935);
  expect(sum(r.files.sfx.filter(f => f.url.startsWith(BASE)))).toBe(293443614);
  expect(r.files.sfx.filter(f => f.url.startsWith(SFX_BASE))).toHaveLength(7);
});

test('music.js: token embeddings from the 4-bit table and the text encoder patch', async ({ page }) => {
  await page.goto(URL_);
  const r = await page.evaluate(() => {
    const M = window.MusicGen;
    // Table of 3 rows: row 2 has the nibbles (low, high) = (1, 15) in every byte → values 1 and −1;
    // scales: row 2 block 0 = 0.5, all other blocks 2
    const q4 = new Uint8Array(3 * 384), scales = new Float32Array(3 * 48).fill(2);
    q4.fill(0xF1, 2 * 384, 3 * 384); scales[2 * 48] = 0.5;
    const ids = new Int32Array(256); ids[0] = 2;
    const e = M.embed(ids, q4, scales);
    // A small ModelProto: graph(7) with node(1) GatherBlockQuantized, a Mul node, two initializers(5), inputs(11)
    const enc = new TextEncoder();
    const v = n => { const b = []; while (n > 127) { b.push((n % 128) | 128); n = Math.floor(n / 128); } b.push(n); return b; };
    const len = (f, body) => new Uint8Array([...v(f * 8 + 2), ...v(body.length), ...body]);
    const str = (f, s) => len(f, enc.encode(s));
    const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
    const node = (op, out) => len(1, cat(str(1, 'x'), str(2, out), str(4, op)));
    const init = name => len(5, cat(new Uint8Array([8, 2]), str(8, name)));
    const input = name => len(11, str(1, name));
    const graph = cat(node('GatherBlockQuantized', 'embedding'), node('Mul', 'y'), init('encoder.encoder.embed_tokens.weight_Q4'),
      init('encoder.encoder.embed_tokens.weight_scales'), init('other.weight'), input('input_ids'), input('attention_mask'));
    const model = cat(new Uint8Array([8, 10]), len(7, graph), str(14, 'opset'));
    const out = M.patchTextEncoder(model);
    const text = new TextDecoder('latin1').decode(out);
    let refused = null;
    try { M.patchTextEncoder(cat(new Uint8Array([8, 10]), len(7, node('Mul', 'y')))); } catch (err) { refused = err.message; }
    return { first: [...e.slice(0, 18)], rest: e.slice(768).every(x => x === 0), text, ir: [out[0], out[1]], refused };
  });
  // Block 0 (values 0–15) scaled by 0.5, block 1 by 2; ids 0 rows are zero in this table
  expect(r.first).toEqual([0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 2, -2]);
  expect(r.rest).toBe(true);
  expect(r.text).not.toContain('GatherBlockQuantized');
  expect(r.text).not.toContain('embed_tokens');
  expect(r.text).not.toContain('input_ids');
  expect(r.text).toContain('Mul');
  expect(r.text).toContain('other.weight');
  expect(r.text).toContain('embedding');
  expect(r.text).toContain('attention_mask');
  expect(r.text).toContain('opset');
  expect(r.ir).toEqual([8, 10]);
  expect(r.refused).toBe('text encoder layout changed');
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, examples, meta and file name follow the language', async ({ page }) => {
    await ready(page);
    await markDownloaded(page);
    await page.reload();
    await expect(page.locator('#goText')).toHaveText('Make music');
    await expect(page.locator('#examples button').first()).toHaveText('Piano');
    await compose(page);
    await expect(page.locator('#status')).toHaveText('Done in 12.5 s.');
    await expect(page.locator('#resultMeta')).toHaveText('calm solo piano, 80 BPM · 10 s · computed in 12.5 s');
    const f = await download(page, () => page.click('#btnSave'));
    expect(f.name).toMatch(/^music-.*\.wav$/);
    await switchLang(page, 'de');
    await expect(page.locator('#resultMeta')).toHaveText('calm solo piano, 80 BPM · 10 s · in 12,5 s berechnet');
  });
});

test('the real page starts without loading anything of the model', async ({ page }) => {
  // No stand-ins: the fixture fails on any request to another site, and no worker may start before the first piece
  const workers = [];
  page.on('worker', w => workers.push(w.url()));
  await page.goto(URL_);
  await expect(page.locator('#modelInfo')).toContainText('Noch nicht heruntergeladen');
  expect(workers.filter(u => u.includes('music-generator'))).toEqual([]);
  expect(FILES.map(f => BASE + f).every(u => u.startsWith('https://huggingface.co/'))).toBe(true);
});
