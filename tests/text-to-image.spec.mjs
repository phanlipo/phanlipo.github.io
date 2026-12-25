// Text zu Bild: WebGPU check, download question, painting flow with progress, stop, errors, history,
// saving, settings, deleting only our model files, crash notice, English.
// The model itself is replaced by a stand-in worker (tests/text-to-image-fakes.mjs) – the real
// Janus-Pro download (1.1 GB) is far too big for `npm test`.
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang } from './helpers.mjs';
import { fakePainter, markDownloaded, fileUrl, FILES } from './text-to-image-fakes.mjs';

const URL_ = '/text-to-image/';
const posted = page => page.evaluate(() => window.__paint.posted);
const setReply = (page, reply) => page.evaluate(r => { window.__paint.reply = { delay: 10, size: 8, color: [200, 30, 60], ...r }; }, reply);
const PROMPT = 'A lighthouse at sunset, oil painting';

async function ready(page, gpu = 'f16') {
  await fakePainter(page, { gpu });
  await page.goto(URL_);
  await expect(page.locator('#modelInfo')).not.toBeEmpty();
}
async function paint(page, prompt = PROMPT) {
  await page.fill('#prompt', prompt);
  await page.click('#btnGo');
}
/** Colour of the picture's middle pixel */
const middle = page => page.evaluate(() => {
  const c = document.getElementById('canvas');
  return [...c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data];
});
async function download(page, click) {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  const chunks = [];
  for await (const c of await dl.createReadStream()) chunks.push(c);
  return { name: dl.suggestedFilename(), buf: Buffer.concat(chunks) };
}

test('without WebGPU: notice, painting not possible and why', async ({ page }) => {
  await ready(page, 'none');
  await expect(page.locator('#noGpu')).toBeVisible();
  await page.fill('#prompt', PROMPT);
  await expect(page.locator('#btnGo')).toBeDisabled();
  await expect(page.locator('#needs')).toHaveText('Ohne WebGPU kann das Modell nicht laufen.');
  await expect(page.locator('#firstHint')).toBeHidden();
  expect(await posted(page)).toEqual([]);
});

test('empty description: button off with a reason; an example fills it in', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#noGpu')).toBeHidden();
  await expect(page.locator('#btnGo')).toBeDisabled();
  await expect(page.locator('#needs')).toHaveText('Erst eine Beschreibung eingeben.');
  await expect(page.locator('#examples button')).toHaveCount(5);
  await page.locator('#examples button', { hasText: 'Leuchtturm' }).click();
  await expect(page.locator('#prompt')).toHaveValue('A lighthouse on a rocky coast at sunset, oil painting');
  await expect(page.locator('#btnGo')).toBeEnabled();
  await expect(page.locator('#needs')).toBeHidden();
  // The description is kept over a reload
  await page.reload();
  await expect(page.locator('#prompt')).toHaveValue('A lighthouse on a rocky coast at sunset, oil painting');
});

test('first picture: asks before the download, declining sends nothing', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#firstHint')).toHaveText('Beim ersten Bild wird das Modell heruntergeladen (ca. 1,1 GB) – am besten im WLAN.');
  await expect(page.locator('#modelInfo')).toContainText('Noch nicht heruntergeladen (ca. 1,1 GB).');
  const asked = [];
  await onDialog(page, d => { asked.push(d.message()); d.dismiss(); }, { once: true });
  await paint(page);
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('ca. 1,1 GB');
  expect(asked[0]).toContain('Hugging Face');
  expect(await posted(page)).toEqual([]);
  await expect(page.locator('#empty')).toBeVisible();
});

test('painting: progress, picture, meta, history; the worker gets the f16 files', async ({ page }) => {
  await ready(page);
  await setReply(page, { delay: 60, decodeDelay: 1500 });
  await onDialog(page, d => d.accept(), { once: true });
  await paint(page);
  await expect(page.locator('#goText')).toHaveText('Stopp');
  await expect(page.locator('#status')).toHaveText(/Modell wird geladen … 800 MB von 1,6 GB \(Datei 1 von 2\)|Modell wird gestartet …|Malt …/);
  await expect(page.locator('#status')).toHaveText(/^Malt … \d+ %$/);
  await expect(page.locator('#progress')).toBeVisible();
  await expect(page.locator('#status')).toHaveText('Setzt das Bild zusammen …');
  await expect(page.locator('#progress')).toBeHidden();
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  await expect(page.locator('#progress')).toBeHidden();
  await expect(page.locator('#goText')).toHaveText('Bild malen');
  await expect(page.locator('#empty')).toBeHidden();
  await expect(page.locator('#canvas')).toHaveAttribute('aria-label', 'Erzeugtes Bild: ' + PROMPT);
  await expect(page.locator('#resultMeta')).toHaveText(PROMPT + ' · 2,5 s');
  expect(await middle(page)).toEqual([200, 30, 60, 255]);
  await expect(page.locator('#histCount')).toHaveText('1');
  const gen = (await posted(page)).find(m => m.type === 'generate');
  expect(gen.prompt).toBe(PROMPT);
  expect(gen.guidance).toBe(5);
  expect(gen.model).toEqual({
    id: 'onnx-community/Janus-Pro-1B-ONNX', revision: '04efdf2e36cb07a034b0d94f7322356b292f0418', bytes: 1056388503,
    dtypes: { prepare_inputs_embeds: 'q8', language_model: 'q4f16', lm_head: 'q4f16', gen_head: 'fp16', gen_img_embeds: 'fp16', image_decode: 'q8' },
    devices: { prepare_inputs_embeds: 'wasm', language_model: 'webgpu', lm_head: 'webgpu', gen_head: 'webgpu', gen_img_embeds: 'webgpu', image_decode: 'wasm' },
    // Smaller files for two sessions (see ALIASES in worker.js)
    files: { prepare_inputs_embeds: 'embed_tokens_quantized', language_model: 'language_model_q4f16', lm_head: 'gen_head_q4f16', gen_head: 'gen_head_fp16', gen_img_embeds: 'gen_img_embeds_fp16', image_decode: 'image_decode_quantized' },
  });
});

test('graphics card without 16-bit maths: f32 files, 1.2 GB', async ({ page }) => {
  await ready(page, 'f32');
  await expect(page.locator('#firstHint')).toContainText('ca. 1,2 GB');
  await markDownloaded(page, 'f32');
  await page.reload();
  await expect(page.locator('#modelInfo')).toContainText('Heruntergeladen (ca. 1,2 GB)');
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  const gen = (await posted(page)).find(m => m.type === 'generate');
  expect(gen.model.dtypes).toEqual({ prepare_inputs_embeds: 'q8', language_model: 'q4', lm_head: 'q4', gen_head: 'fp32', gen_img_embeds: 'fp32', image_decode: 'q8' });
  expect(gen.model.bytes).toBe(1224412447);
  expect(gen.model.files).toMatchObject({ prepare_inputs_embeds: 'embed_tokens_quantized', lm_head: 'gen_head_q4' });
});

test('downloaded model: no question, no download hint; partly downloaded says so', async ({ page }) => {
  await ready(page);
  await markDownloaded(page, 'f16', { only: 2 });
  await page.reload();
  await expect(page.locator('#firstHint')).toHaveText('Das Modell ist teilweise heruntergeladen – beim nächsten Bild geht es weiter (insgesamt ca. 1,1 GB).');
  await markDownloaded(page, 'f16');
  await page.reload();
  await expect(page.locator('#modelInfo')).toContainText('Heruntergeladen (ca. 1,1 GB) – malt auch ohne Internet.');
  await expect(page.locator('#firstHint')).toBeHidden();
  let asked = 0;
  await onDialog(page, d => { asked++; d.dismiss(); });
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  expect(asked).toBe(0);
});

test('files of an earlier version: asks only for what is missing, removes what is unused', async ({ page }) => {
  await ready(page);
  await markDownloaded(page, 'f16', { only: 5 });
  // Files of earlier versions of the app: decoder in full precision, embedding with image encoder
  const old = [fileUrl('image_decode'), fileUrl('prepare_inputs_embeds_quantized')];
  await page.evaluate(async us => { const c = await caches.open('transformers-cache'); for (const u of us) await c.put(u, new Response('x')); }, old);
  await page.reload();
  await expect(page.locator('#modelInfo')).not.toBeEmpty();
  const asked = [];
  await onDialog(page, d => { asked.push(d.message()); d.accept(); }, { once: true });
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  expect(asked).toEqual(['Für das nächste Bild fehlen noch Teile des KI-Modells (ca. 43 MB), die die App von Hugging Face lädt. Die Beschreibung bleibt auf dem Gerät. Jetzt laden?']);
  // (the stand-in worker downloads nothing) – the unused old files are gone, removed in the background after the picture
  const left = () => page.evaluate(async () => (await (await caches.open('transformers-cache')).keys()).map(r => r.url));
  await expect.poll(async () => (await left()).filter(u => old.includes(u))).toEqual([]);
  expect(await left()).toHaveLength(5);
});

test('stop: cancels the picture, nothing is added', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { delay: 150, steps: 20 });
  await paint(page);
  await expect(page.locator('#status')).toHaveText(/^Malt … \d+ %$/);
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Abgebrochen.');
  expect((await posted(page)).map(m => m.type)).toEqual(['generate', 'stop']);
  await expect(page.locator('#histCount')).toHaveText('0');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#goText')).toHaveText('Bild malen');
});

test('errors: download, storage, memory', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { error: { stage: 'load', message: 'HTTP 503 for onnx/x.onnx' } });
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Das Modell konnte nicht geladen werden. Für den ersten Download ist eine Internetverbindung nötig. (HTTP 503 for onnx/x.onnx)');
  await expect(page.locator('#status')).toHaveClass(/err/);
  await setReply(page, { error: { stage: 'load', message: 'NO_SPACE' } });
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Nicht genug freier Speicher auf dem Gerät für das Modell (ca. 1,1 GB). Bitte Platz schaffen.');
  await setReply(page, { error: { stage: 'generate', message: 'Failed to allocate memory' } });
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Fehler beim Malen: Failed to allocate memory Vielleicht reicht der Arbeitsspeicher nicht – andere Apps schließen und noch einmal versuchen.');
  await expect(page.locator('#histCount')).toHaveText('0');
  // Nothing left that marks a running job (no crash notice next time)
  await page.reload();
  await expect(page.locator('#crashNote')).toBeHidden();
});

test('closed while painting: notice on the next start, gone after a picture', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { hang: true });
  await paint(page);
  await expect(page.locator('#status')).toHaveText(/^Malt … 0 %$/);
  await page.reload();
  await expect(page.locator('#crashNote')).toBeVisible();
  await expect(page.locator('#crashText')).toHaveText(/beim Malen beendet worden – vermutlich reichte der Arbeitsspeicher nicht/);
  await setReply(page, {});
  await page.click('#btnGo');
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  await expect(page.locator('#crashNote')).toBeHidden();
  await page.reload();
  await expect(page.locator('#crashNote')).toBeHidden();
});

test('page hidden: the model is let go when idle, kept while painting', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  const hide = () => page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await setReply(page, { delay: 100, steps: 10 });
  await paint(page);
  await expect(page.locator('#status')).toHaveText(/^Malt … \d+ %$/);
  await hide();
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  expect(await page.evaluate(() => window.__paint.terminated || 0)).toBe(0);
  await hide();
  expect(await page.evaluate(() => window.__paint.terminated)).toBe(1);
  // The next picture starts a new worker
  await setReply(page, {});
  await page.click('#btnGo');
  await expect(page.locator('#histCount')).toHaveText('2');
});

test('AI label: drawn in the corner when switched on, saved and shared with it, history stays clean', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { size: 96, color: [255, 255, 255] });
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  // Pixel in the label's padding (box at the bottom right) and one far from it
  const px = (x, y) => page.evaluate(([x, y]) => [...document.getElementById('canvas').getContext('2d').getImageData(x, y, 1, 1).data], [x, y]);
  await expect(page.locator('#optMark')).not.toBeChecked();
  expect(await px(92, 90)).toEqual([255, 255, 255, 255]);
  await page.locator('label.check', { has: page.locator('#optMark') }).click();
  await expect.poll(async () => (await px(92, 90))[0]).toBeLessThan(150);
  expect(await px(10, 10)).toEqual([255, 255, 255, 255]);
  // The saved file carries the label
  const f = await download(page, () => page.click('#btnSave'));
  const savedPx = await page.evaluate(async b64 => {
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' }));
    const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    return [...g.getImageData(92, 90, 1, 1).data];
  }, f.buf.toString('base64'));
  expect(savedPx[0]).toBeLessThan(150);
  // The picture kept in the history has no label
  const keptPx = await page.evaluate(async () => {
    const c = await caches.open('file:text-to-image'), r = (await c.keys())[0];
    const bmp = await createImageBitmap(await (await c.match(r)).blob());
    const o = new OffscreenCanvas(bmp.width, bmp.height), g = o.getContext('2d'); g.drawImage(bmp, 0, 0);
    return [...g.getImageData(92, 90, 1, 1).data];
  });
  expect(keptPx).toEqual([255, 255, 255, 255]);
  // The choice is kept; after a reload the picture from the history is shown with the label again
  await page.reload();
  await expect(page.locator('#optMark')).toBeChecked();
  await expect.poll(async () => (await px(92, 90))[0]).toBeLessThan(150);
  // Switched off: the clean picture again
  await page.locator('label.check', { has: page.locator('#optMark') }).click();
  await expect.poll(() => px(92, 90)).toEqual([255, 255, 255, 255]);
});

test('save and edit: PNG with the picture, description back in the field', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  const f = await download(page, () => page.click('#btnSave'));
  expect(f.name).toMatch(/^bild-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/);
  expect(f.buf.subarray(1, 4).toString()).toBe('PNG');
  await page.fill('#prompt', 'something else');
  await page.click('#btnReuse');
  await expect(page.locator('#prompt')).toHaveValue(PROMPT);
  await expect(page.locator('#prompt')).toBeFocused();
});

test('history: survives a reload, open, delete with undo, at most 12, clear', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await setReply(page, { color: [10, 200, 40] });
  await paint(page, 'green');
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  await setReply(page, { color: [20, 40, 220] });
  await paint(page, 'blue');
  await expect(page.locator('#histCount')).toHaveText('2');
  // After a reload the last picture is shown again
  await page.reload();
  await expect(page.locator('#resultMeta')).toHaveText('blue · 2,5 s');
  expect(await middle(page)).toEqual([20, 40, 220, 255]);
  // Open the older one from the menu
  await openMenuAt(page, '#hist');
  await expect(page.locator('#hist li')).toHaveCount(2);
  await expect(page.locator('#hist li').first().locator('.name')).toHaveText('blue');
  await page.locator('#hist li', { hasText: 'green' }).locator('.open').click();
  await expect(page.locator('#resultMeta')).toHaveText('green · 2,5 s');
  expect(await middle(page)).toEqual([10, 200, 40, 255]);
  // Delete one at once, undo brings it back with its picture
  await openMenuAt(page, '#hist');
  await page.locator('#hist li', { hasText: 'green' }).getByRole('button', { name: 'Bild löschen' }).click();
  await expect(page.locator('#hist li')).toHaveCount(1);
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#hist li')).toHaveCount(2);
  await expect(page.locator('#hist li', { hasText: 'green' }).locator('img')).toHaveJSProperty('complete', true);
  expect(await page.locator('#hist li', { hasText: 'green' }).locator('img').evaluate(i => i.naturalWidth)).toBe(8);
  await closeMenu(page);
  // At most 12 pictures; the oldest file goes, too
  await setReply(page, { delay: 0, steps: 1 });
  for (let i = 0; i < 11; i++) {
    await paint(page, 'pic ' + i);
    await expect(page.locator('#histCount')).toHaveText(String(Math.min(12, 3 + i)));
    await expect(page.locator('#goText')).toHaveText('Bild malen');
  }
  const kept = await page.evaluate(async () => (await (await caches.open('file:text-to-image')).keys()).length);
  expect(kept).toBe(12);
  // Clear asks first
  await openMenuAt(page, '#hist');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnClearHist');
  await expect(page.locator('#hist li')).toHaveText(['Noch keine Bilder.']);
  expect(await page.evaluate(async () => (await (await caches.open('file:text-to-image')).keys()).length)).toBe(0);
});

test('setting: closeness to the description is kept and sent', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  await openMenuAt(page, '#guidance');
  await page.locator('#guidance').fill('7.5');
  await expect(page.locator('#guidanceOut')).toHaveText('7,5');
  await closeMenu(page);
  await page.reload();
  await openMenuAt(page, '#guidance');
  await expect(page.locator('#guidance')).toHaveValue('7.5');
  await closeMenu(page);
  await paint(page);
  await expect(page.locator('#status')).toHaveText('Fertig in 2,5 s.');
  expect((await posted(page)).find(m => m.type === 'generate').guidance).toBe(7.5);
});

test('delete model: only the Janus files leave the shared cache', async ({ page }) => {
  await ready(page);
  await markDownloaded(page);
  const other = 'https://huggingface.co/onnx-community/whisper-base/resolve/main/onnx/encoder_model.onnx';
  await page.evaluate(async u => (await caches.open('transformers-cache')).put(u, new Response('w')), other);
  await page.reload();
  await openMenuAt(page, '#btnDeleteModel');
  await expect(page.locator('#modelInfo')).toContainText('Heruntergeladen');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnDeleteModel');
  await expect(page.locator('#modelInfo')).toContainText('Noch nicht heruntergeladen');
  await expect(page.locator('#btnDeleteModel')).toBeDisabled();
  const left = await page.evaluate(async () => (await (await caches.open('transformers-cache')).keys()).map(r => r.url));
  expect(left).toEqual([other]);
  expect(FILES.f16.map(fileUrl).some(u => left.includes(u))).toBe(false);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, examples and file name follow the language', async ({ page }) => {
    await fakePainter(page, { gpu: 'f16' });
    await page.goto(URL_);
    await switchLang(page, 'en');
    await expect(page.locator('#goText')).toHaveText('Paint picture');
    await expect(page.locator('#needs')).toHaveText('Enter a description first.');
    await expect(page.locator('#examples button').first()).toHaveText('Fox in the snow');
    await expect(page.locator('#firstHint')).toHaveText('The model is downloaded with the first picture (approx. 1.1 GB) – preferably over Wi-Fi.');
    await markDownloaded(page);
    await page.reload();
    await paint(page);
    await expect(page.locator('#status')).toHaveText('Done in 2.5 s.');
    await expect(page.locator('#canvas')).toHaveAttribute('aria-label', 'Generated picture: ' + PROMPT);
    const f = await download(page, () => page.click('#btnSave'));
    expect(f.name).toMatch(/^picture-.*\.png$/);
  });
});
