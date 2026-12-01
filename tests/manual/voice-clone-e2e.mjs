#!/usr/bin/env node
// Manual end-to-end check of "Stimme klonen" with the REAL Pocket TTS models.
// Not part of `npm test`: it downloads about 146 MB per language from Hugging Face, and it needs a recording
// of a voice (no real voices in the repository, privacy).
//
//   node tests/manual/voice-clone-e2e.mjs ~/meine-stimme.wav [out.wav]
//   VC_TEXT="…" VC_LANG=en …           other text / language (default: the German sample text)
//   VC_PROFILE=/tmp/profil …           reuse a browser profile (models stay downloaded)
//   VC_MODELS=/tmp/pocket-de …         serve the model files from a folder (bundle.json, tokenizer.model, *_int8.onnx,
//                                      bos_before_voice.npy of one language) instead of downloading them in the browser
//
// Starts the local test server, adds the recording as a voice (like "Audiodatei wählen"), reads the text,
// prints the status with computing time and saves the result as WAV (to listen to, or to check with
// tests/manual/whisper-e2e.mjs).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [voiceFile, out = join(mkdtempSync(join(tmpdir(), 'voice-clone-')), 'result.wav')] = process.argv.slice(2);
if (!voiceFile) { console.error('usage: node tests/manual/voice-clone-e2e.mjs <recording.wav|mp3|…> [out.wav]'); process.exit(2); }

const PORT = 4186;
const server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url)), String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const profile = process.env.VC_PROFILE || mkdtempSync(join(tmpdir(), 'voice-clone-profile-'));
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.PW_CHROMIUM_PATH || undefined, locale: 'de-DE', acceptDownloads: true, proxy,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  if (process.env.VC_MODELS) {
    await browser.route(/huggingface\.co/, r => {
      const f = join(process.env.VC_MODELS, r.request().url().split('/').pop());
      return existsSync(f) ? r.fulfill({ body: readFileSync(f) }) : r.abort();
    });
  }
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('pageerror:', e.message));
  page.on('dialog', d => d.accept());
  await page.goto(`http://localhost:${PORT}/voice-clone/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await page.reload();
  if (await page.locator('#setup').isHidden()) {
    await page.evaluate(() => Tools.menu.open('voicesPage'));
    await page.click('#btnAddVoice');
  }
  await page.locator('#file').setInputFiles(resolve(voiceFile));
  await page.waitForFunction(() => !document.getElementById('take').hidden || document.getElementById('recStatus').classList.contains('err'));
  console.log('Aufnahme:', await page.textContent('#recStatus'), await page.textContent('#takeInfo'));
  await page.check('#consent');
  await page.fill('#voiceName', 'E2E');
  await page.click('#btnSaveVoice');
  if (process.env.VC_LANG === 'en') await page.click('#lang [data-lang-opt=en]');
  if (process.env.VC_TEXT) await page.fill('#text', process.env.VC_TEXT);
  else await page.click('#btnSample');
  const t0 = Date.now();
  await page.click('#btnSpeak');
  // Download question (Tools.confirm, the app's own dialog) – appears only while the model is not cached
  const ask = page.locator('dialog.tools-ask .btn.primary');
  await ask.click({ timeout: 3000 }).catch(() => {});
  let last = '';
  const ticker = setInterval(async () => {
    const st = await page.textContent('#status').catch(() => '');
    if (st && st !== last) { last = st; console.log(`  ${Math.round((Date.now() - t0) / 1000)} s: ${st}`); }
  }, 2000);
  await page.waitForFunction(() => /Fertig|nicht|schief/.test(document.getElementById('status').textContent), null, { timeout: 30 * 60 * 1000, polling: 500 });
  clearInterval(ticker);
  console.log(`${await page.textContent('#status')} (${Math.round((Date.now() - t0) / 1000)} s gesamt)`);
  // The result bar appears once playback has ended
  if (/Fertig/.test(await page.textContent('#status'))) {
    await page.locator('#resultBar').waitFor({ timeout: 10 * 60 * 1000 });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveWav')]);
    await dl.saveAs(out);
    console.log('→ ' + out);
  }
} finally {
  await browser.close();
  server.kill();
}
