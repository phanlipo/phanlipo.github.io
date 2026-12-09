// Timer: countdown with alarm, stopwatch with laps, and the mini window (picture in picture) fed by a canvas video.
// Time is faked with page.clock; the tick worker runs in real time but reads the page's (fake) Date.
import { test, expect, switchLang, openSettings } from './helpers.mjs';

const NOW = new Date('2026-11-02T10:00:00+01:00').getTime();
const KEY = 'timer.state.v1';

test.use({ timezoneId: 'Europe/Berlin' });

// Counts the beeps (oscillators) and remembers what the mini-window canvas drew
async function spies(page) {
  await page.addInitScript(() => {
    window.__beeps = 0;
    const osc = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { window.__beeps++; return osc.call(this); };
    window.__drawn = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (txt, ...rest) {
      window.__drawn.push(String(txt));
      if (window.__drawn.length > 200) window.__drawn.splice(0, 100);
      return fill.call(this, txt, ...rest);
    };
  });
}
const lastDrawn = page => page.evaluate(() => window.__drawn.slice(-2));

test.beforeEach(async ({ page }) => {
  await spies(page);
  await page.clock.install({ time: NOW - 1000 });
  await page.clock.pauseAt(NOW);
});

test('timer counts down, rings with sound, alarm off ends it', async ({ page }) => {
  await page.goto('/timer/');
  await expect(page.locator('#big')).toHaveText('05:00');
  await page.fill('#durM', '0');
  await page.fill('#durS', '3');
  await expect(page.locator('#big')).toHaveText('00:03');
  await page.click('#btnMain');
  await expect(page.locator('#btnMain')).toHaveText('Pause');
  await expect(page.locator('#status')).toHaveText('Ende um 10:00');
  await expect(page.locator('#setup')).toBeHidden();
  await expect(page.locator('#prog')).toBeVisible();
  await page.clock.runFor(1500);
  await expect(page.locator('#big')).toHaveText('00:02'); // 1.5 s left, rounded up
  await page.clock.runFor(1600);
  await expect(page.locator('#big')).toHaveText('00:00');
  await expect(page.locator('#status')).toHaveText('Die Zeit ist um!');
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'ringing');
  await expect(page.locator('#btnMain')).toHaveText('Alarm aus');
  // one signal = 3 beeps, repeated every second
  await expect.poll(() => page.evaluate(() => window.__beeps)).toBeGreaterThanOrEqual(3);
  await page.clock.runFor(1100);
  await expect.poll(() => page.evaluate(() => window.__beeps)).toBeGreaterThanOrEqual(6);
  await page.click('#btnMain');
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#status')).toHaveText('Zeit abgelaufen um 10:00');
  await expect(page.locator('#btnMain')).toHaveText('Start');
  const beeps = await page.evaluate(() => window.__beeps);
  await page.clock.runFor(3000);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__beeps)).toBe(beeps);
});

test('ringing stops by itself after a minute', async ({ page }) => {
  await page.goto('/timer/');
  await page.locator('#presets button', { hasText: /^1 Min\.$/ }).click();
  await page.clock.runFor(60000);
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'ringing');
  await page.clock.runFor(30000);
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'ringing');
  await page.clock.runFor(30500);
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'done');
});

test('pause, resume, one more minute and reset; a running timer survives a reload', async ({ page }) => {
  await page.goto('/timer/');
  await page.locator('#presets button', { hasText: /^3 Min\.$/ }).click();
  await expect(page.locator('#big')).toHaveText('03:00');
  await page.clock.runFor(30000);
  await expect(page.locator('#big')).toHaveText('02:30');
  await page.click('#btnMain'); // pause
  await expect(page.locator('#status')).toHaveText('Angehalten');
  await expect(page.locator('#btnMain')).toHaveText('Weiter');
  await page.clock.runFor(60000);
  await expect(page.locator('#big')).toHaveText('02:30');
  await page.click('#btnPlus');
  await expect(page.locator('#big')).toHaveText('03:30');
  await page.click('#btnMain'); // resume at 10:01:30 → ends 10:05:00
  await expect(page.locator('#status')).toHaveText('Ende um 10:05');
  await page.clock.runFor(30000);
  await expect(page.locator('#big')).toHaveText('03:00');
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY)).toMatchObject({ mode: 'timer', dur: 180000, total: 240000, end: NOW + 300000, left: null });
  await page.reload();
  await expect(page.locator('#big')).toHaveText('03:00');
  await expect(page.locator('#btnMain')).toHaveText('Pause');
  await page.click('#btnReset');
  await expect(page.locator('#big')).toHaveText('03:00'); // back to the set duration
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#durM')).toHaveValue('3');
  await expect(page.locator('#btnReset')).toBeDisabled();
  await expect(page.locator('#btnPlus')).toBeHidden();
});

test('a timer that ended while the page was closed shows as ended without ringing', async ({ page }) => {
  await page.addInitScript(([k, end]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(k, JSON.stringify({ mode: 'timer', dur: 60000, end, total: 60000 }));
      sessionStorage.setItem('seeded', '1');
    }
  }, [KEY, NOW - 120000]);
  await page.goto('/timer/');
  await expect(page.locator('#face')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#status')).toHaveText('Zeit abgelaufen um 09:58');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__beeps)).toBe(0);
});

test('an invalid duration is not started', async ({ page }) => {
  await page.goto('/timer/');
  await page.fill('#durM', '75');
  await expect(page.locator('#durErr')).toBeVisible();
  await page.click('#btnMain');
  await expect(page.locator('#btnMain')).toHaveText('Start');
  await page.fill('#durM', '0');
  await page.fill('#durS', '0');
  await page.click('#btnMain');
  await expect(page.locator('#durErr')).toHaveText('Bitte eine Dauer zwischen 1 Sekunde und 23:59:59 eintragen.');
  await page.fill('#durH', '1');
  await expect(page.locator('#durErr')).toBeHidden();
  await expect(page.locator('#big')).toHaveText('1:00:00');
});

test('stopwatch with laps keeps running beside the timer and survives a reload', async ({ page }) => {
  await page.goto('/timer/');
  await page.click('[data-mode="watch"]');
  await expect(page.locator('#big')).toHaveText('00:00,0');
  await expect(page.locator('#btnPlus')).toBeHidden();
  await expect(page.locator('#btnLap')).toBeDisabled();
  await page.click('#btnMain');
  await page.clock.runFor(12300);
  await expect(page.locator('#big')).toHaveText('00:12,3');
  await page.click('#btnLap');
  await page.clock.runFor(5000);
  await page.click('#btnLap');
  await expect(page.locator('#laps li')).toHaveCount(2);
  await expect(page.locator('#laps li').first()).toHaveText('Runde 200:05,000:17,3'); // newest first: lap time, total
  await page.click('[data-mode="timer"]');
  await page.clock.runFor(2000);
  await page.click('[data-mode="watch"]');
  await expect(page.locator('#big')).toHaveText('00:19,3');
  await page.click('#btnMain'); // pause
  await page.reload();
  await expect(page.locator('#big')).toHaveText('00:19,3');
  await expect(page.locator('#btnMain')).toHaveText('Weiter');
  await expect(page.locator('#laps li')).toHaveCount(2);
  await page.click('#btnReset');
  await expect(page.locator('#big')).toHaveText('00:00,0');
  await expect(page.locator('#lapsCard')).toBeHidden();
});

test('mini window: the canvas video goes into picture in picture, play/pause there controls the timer', async ({ page }) => {
  // Headless Chromium has no picture-in-picture window: a stand-in records the request and fires the events
  await page.addInitScript(() => {
    window.__handlers = {};
    const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (name, fn) => { window.__handlers[name] = fn; return set(name, fn); };
    let pipEl = null;
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => true, configurable: true });
    Object.defineProperty(Document.prototype, 'pictureInPictureElement', { get: () => pipEl, configurable: true });
    window.__pip = [];
    HTMLVideoElement.prototype.requestPictureInPicture = async function () {
      window.__pip.push({ ready: this.readyState, tracks: this.srcObject ? this.srcObject.getVideoTracks().length : 0, paused: this.paused });
      pipEl = this; this.dispatchEvent(new Event('enterpictureinpicture'));
      return {};
    };
    Document.prototype.exitPictureInPicture = async function () {
      const v = pipEl; pipEl = null; v.dispatchEvent(new Event('leavepictureinpicture'));
    };
  });
  await page.goto('/timer/');
  await page.locator('#presets button', { hasText: /^5 Min\.$/ }).click();
  await expect(page.locator('#btnPip')).toBeVisible();
  await page.click('#btnPip');
  await expect(page.locator('#btnPip')).toHaveAttribute('aria-pressed', 'true');
  const [req] = await page.evaluate(() => window.__pip);
  expect(req.tracks).toBe(1);
  expect(req.paused).toBe(false);
  expect(req.ready).toBeGreaterThanOrEqual(1);
  await page.clock.runFor(10000);
  await expect.poll(() => lastDrawn(page)).toEqual(['Timer', '04:50']);
  expect(await page.evaluate(() => navigator.mediaSession.playbackState)).toBe('playing');
  // Pause in the mini window
  await page.evaluate(() => window.__handlers.pause());
  await expect(page.locator('#btnMain')).toHaveText('Weiter');
  await expect.poll(() => lastDrawn(page)).toEqual(['Timer · Angehalten', '04:50']);
  expect(await page.evaluate(() => navigator.mediaSession.playbackState)).toBe('paused');
  await page.evaluate(() => window.__handlers.play());
  await expect(page.locator('#btnMain')).toHaveText('Pause');
  // The stopwatch shows in the window when the app switches to it
  await page.click('[data-mode="watch"]');
  await expect.poll(() => lastDrawn(page)).toEqual(['Stoppuhr', '00:00,0']);
  await page.click('#btnPip');
  await expect(page.locator('#btnPip')).toHaveAttribute('aria-pressed', 'false');
});

test('mini window button is missing without picture in picture', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => false, configurable: true });
  });
  await page.goto('/timer/');
  await expect(page.locator('#btnMain')).toBeVisible();
  await expect(page.locator('#btnPip')).toBeHidden();
});

test('settings for sound and vibration are saved', async ({ page }) => {
  await page.goto('/timer/');
  await openSettings(page);
  await page.locator('#optSound').uncheck();
  await page.locator('#optVibrate').uncheck();
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY)).toMatchObject({ sound: false, vibrate: false });
  await page.click('#btnTest');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__beeps)).toBe(0);
  await page.locator('#optSound').check();
  await page.click('#btnTest');
  await expect.poll(() => page.evaluate(() => window.__beeps)).toBe(3);
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts, decimal point and the stopwatch shortcut', async ({ page }) => {
    await page.goto('/timer/?shortcut=watch');
    await expect(page.locator('[data-mode="watch"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#big')).toHaveText('00:00.0');
    await expect(page.locator('#btnLap')).toHaveText('Lap');
    await page.click('[data-mode="timer"]');
    await expect(page.locator('#presets button').first()).toHaveText('1 min');
    await expect(page.locator('#btnPip')).toHaveText('Mini window');
  });
});

test('switching the language re-renders the status', async ({ page }) => {
  await page.goto('/timer/');
  await page.click('#btnMain');
  await expect(page.locator('#status')).toHaveText('Ende um 10:05');
  await switchLang(page, 'en');
  await expect(page.locator('#status')).toHaveText('Ends at 10:05');
  await expect(page.locator('#btnMain')).toHaveText('Pause');
});
