// Shared speech output (assets/shared/speech-ui.js): one choice of voice and speed for every app that reads aloud,
// the same settings block and help section everywhere, AI voices only where a worker can run them.
// Reading in the single apps (lines, highlights, downloads) is tested in their own spec files.
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';

const APPS = ['poems', 'treasure-hunt', 'weather', 'translator', 'text-to-speech', 'reflex-party', 'move-play'];
const DEVICE_ONLY = ['reflex-party', 'move-play'];   // games: a round must not wait for an AI model
const KERSTIN = 'piper:de/de_DE/kerstin/low/de_DE-kerstin-low';

// Device voices that record what is spoken and end each utterance right away
async function mockSpeech(page) {
  await page.addInitScript(() => {
    window.__spoken = [];
    const voices = [
      { name: 'Anna', lang: 'de-DE', voiceURI: 'anna', localService: true, default: true },
      { name: 'Petra', lang: 'de-DE', voiceURI: 'petra', localService: true, default: false },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true, default: false },
    ];
    const synth = {
      paused: false, getVoices: () => voices, addEventListener: () => {}, resume: () => {}, cancel: () => {},
      speak: u => { window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice ? u.voice.name : null }); setTimeout(() => u.onend && u.onend(), 20); },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = ''; } };
  });
}
const setShared = (page, v) => page.addInitScript(x => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('tools.speech.v1', JSON.stringify(x)); } }, v);

for (const app of APPS) {
  test(`${app}: the shared settings block and help section`, async ({ page }) => {
    await mockSpeech(page);
    await setShared(page, { de: 'petra', en: '', rate: 1.2 });
    await page.goto(`/${app}/`);
    const set = page.locator('.speech-set');
    await expect(set).toHaveCount(1);
    // inside the one settings area of the app (menu, "Allgemein" comes after it)
    await expect(page.locator('[data-icon="settings"] .speech-set')).toHaveCount(1);
    await expect(set.locator('h3')).toHaveText('Sprachausgabe');
    await expect(set.locator('select[data-lang="de"]')).toHaveValue('petra');
    await expect(set.locator('select[data-lang="en"]')).toHaveValue('');
    await expect(set.locator('output')).toHaveText('120 %');
    await expect(set.locator('button[data-test]')).toHaveCount(2);
    if (DEVICE_ONLY.includes(app)) {
      await expect(set).toContainText('Diese App liest immer mit einer Stimme des Geräts');
      await expect(page.locator('.speech-models')).toHaveCount(0);
    } else {
      await expect(set).toContainText('Gilt für alle Apps auf dieser Seite');
      await expect(page.locator('.speech-models li')).toHaveCount(3);   // Supertonic, Piper, Kokoro
      await expect(page.locator('.speech-models li').first()).toContainText('nicht geladen');
    }
    // generated help section (scripts/partials/help-speech.html), AI part only where AI voices can run
    const help = page.locator('details.help [data-lang="de"]').filter({ has: page.locator('h3', { hasText: /^Sprachausgabe$/ }) });
    await expect(help).toHaveCount(1);
    await expect(help).toContainText(DEVICE_ONLY.includes(app) ? 'immer mit einer Stimme des Geräts' : 'huggingface.co');
  });
}

test('a voice chosen in Text zu Sprache reads in the other apps, with the shared speed', async ({ page }) => {
  await mockSpeech(page);
  await page.goto('/text-to-speech/');
  await page.check('input[name=engine][value=browser]');
  await page.selectOption('#lang', 'de');
  await page.selectOption('#voice', 'petra');
  const use = page.getByRole('button', { name: 'Diese Stimme für alle Apps verwenden, die vorlesen' });
  await expect(use).toHaveAttribute('aria-pressed', 'false');
  await use.click();
  await expect(page.getByText('Petra liest jetzt in allen Apps (Deutsch)')).toBeVisible();
  await expect(use).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tools.speech.v1')))).toEqual({ de: 'petra', en: '', rate: 1 });

  // the speed set in Gedichte …
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'tools.speech.v1') localStorage.removeItem(k); });
  await page.goto('/poems/');
  await openMenuAt(page, '#speechSet select[data-lang="de"]');
  await expect(page.locator('#speechSet select[data-lang="de"]')).toHaveValue('petra');
  await page.locator('#speechSet input[type=range]').fill('0.8');
  // … and both read in the Übersetzer; other languages with the device voice for the language
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'tools.speech.v1') localStorage.removeItem(k); });
  await page.goto('/translator/');
  await page.evaluate(() => localStorage.setItem('translator.draft.v1', JSON.stringify({ text: 'Hallo', result: 'Hallo Welt.', from: 'en', to: 'de' })));
  await page.reload();
  await page.click('#btnSpeak');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
  expect((await page.evaluate(() => window.__spoken))[0]).toEqual({ text: 'Hallo Welt.', lang: 'de-DE', rate: 0.8, voice: 'Petra' });
  await page.evaluate(() => localStorage.setItem('translator.draft.v1', JSON.stringify({ text: 'Hallo', result: 'Bonjour.', from: 'de', to: 'fr' })));
  await page.reload();
  await page.click('#btnSpeak');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
  expect((await page.evaluate(() => window.__spoken))[0]).toEqual({ text: 'Bonjour.', lang: 'fr', rate: 0.8, voice: null });
});

test('an earlier choice of an app is taken over only while nothing is shared yet', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.seeded) return;
    sessionStorage.seeded = 1;
    localStorage.setItem('poems.settings.v1', JSON.stringify({ voiceDe: 'piper:de/de_DE/thorsten/medium/de_DE-thorsten-medium', rate: 70 }));
  });
  await page.goto('/poems/');
  // the voices, not the slow speed for children of the old Gedichte setting
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tools.speech.v1'))))
    .toEqual({ de: 'piper:de/de_DE/thorsten/medium/de_DE-thorsten-medium', en: '', rate: 1 });
  await page.evaluate(k => localStorage.setItem('tools.speech.v1', JSON.stringify({ de: k, en: '', rate: 1 })), KERSTIN);
  await page.reload();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('tools.speech.v1')))).de).toBe(KERSTIN);
});

test('games read with a device voice even when an AI voice is chosen: no question, no download', async ({ page }) => {
  await mockSpeech(page);
  await setShared(page, { de: KERSTIN, en: '', rate: 1 });
  let asked = false;
  await onDialog(page, d => { asked = true; d.dismiss(); });
  await page.goto('/reflex-party/');
  await openMenuAt(page, '.speech-set button[data-test="de"]');
  await page.click('.speech-set button[data-test="de"]');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBeGreaterThan(0);
  expect((await page.evaluate(() => window.__spoken))[0]).toMatchObject({ lang: 'de-DE', voice: 'Anna' });
  expect(asked).toBe(false);
});
