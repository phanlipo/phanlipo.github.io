// Shared mini windows: assets/shared/pip-video.js (PipVideo.progress) on its own. In the apps they are tested in
// timer.spec.mjs, voice-transcriber.spec.mjs (pip-video.js) and voice-memo.spec.mjs (pip-document.js).
import { test, expect } from './helpers.mjs';

// voice-transcriber only serves as a page that loads the script
async function open(page, supported = true) {
  await page.addInitScript(supported => {
    let el = null;
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => supported, configurable: true });
    Object.defineProperty(Document.prototype, 'pictureInPictureElement', { get: () => el, configurable: true });
    HTMLVideoElement.prototype.requestPictureInPicture = async function () { el = this; this.dispatchEvent(new Event('enterpictureinpicture')); };
    Document.prototype.exitPictureInPicture = async () => { const v = el; el = null; v.dispatchEvent(new Event('leavepictureinpicture')); };
    window.__drawn = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...r) { window.__drawn.push(text); return fill.call(this, text, ...r); };
  }, supported);
  await page.goto('/voice-transcriber/');
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'pipTest'; b.hidden = true; b.textContent = 'Mini-Fenster';
    document.querySelector('main').prepend(b);
    window.pip = PipVideo.progress({ button: b });
  });
}
const drawn = page => page.evaluate(() => window.__drawn.slice(-2));

test('progress: button only during the work, running time without a percentage, the end stays in the open window', async ({ page }) => {
  await open(page);
  const btn = page.locator('#pipTest');
  await expect(btn).toBeHidden();
  await page.evaluate(() => pip.start(() => 'Laden'));
  await expect(btn).toBeVisible();
  // Nothing is reported: the time still moves on
  await expect.poll(async () => (await drawn(page))[1]).toMatch(/^0:0[2-9]$/);
  await page.evaluate(() => pip.show('Rechnen', 40.9));
  expect(await drawn(page)).toEqual(['Rechnen', '40 %']);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  // An error keeps the last percentage; late messages do not overwrite the end
  await page.evaluate(() => { pip.end('Fehler'); pip.show('Rechnen', 60); });
  expect(await drawn(page)).toEqual(['Fehler', '40 %']);
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(btn).toBeHidden();
});

test('progress: without picture in picture nothing shows and nothing fails', async ({ page }) => {
  await open(page, false);
  await page.evaluate(() => { pip.start('Laden'); pip.show('Rechnen', 40); pip.end('Fertig', 100); });
  await expect(page.locator('#pipTest')).toBeHidden();
  expect(await page.evaluate(() => [pip.supported, window.__drawn.length])).toEqual([false, 0]);
});
