// Gesichtertausch: swapping and saved faces checked pixel by pixel on the fake camera picture (camera-fakes.mjs:
// red top left, green top right, blue bottom left, white bottom right) with a fake face worker that lays the real
// mesh out flat (face-swap-fakes.mjs): face A in the left half (x 20–140), face B in the right half (x 180–300),
// both y 20–220; the eyes and the mouth (around 80/240, 164) are holes of the mesh and keep the own picture.
import { test, expect, onDialog, openMenuAt, closeMenu, switchLang } from './helpers.mjs';
import { fakeCamera, pixel } from './camera-fakes.mjs';
import { fakeFaceWorker, pngFile, URL_, LS } from './face-swap-fakes.mjs';

const preset = (page, s) => page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [LS, JSON.stringify(s)]);
// Exact colours: no mirroring, no colour matching, hard edge
const EXACT = { mirror: false, color: false, soft: 0 };
// Camera pixel (x of 320, y of 240) → fraction of the output
const at = (x, y) => [x / 320, y / 240];
async function expectColor(page, [fx, fy], rgb, tol = 16) {
  await expect.poll(async () => {
    const p = await pixel(page, fx, fy);
    return p.every((v, i) => Math.abs(v - rgb[i]) <= tol) ? 'ok' : p.join(',');
  }, { message: `colour at ${fx},${fy} ≈ ${rgb}` }).toBe('ok');
}
const RED = [255, 0, 0], GREEN = [0, 255, 0], BLUE = [0, 0, 255], WHITE = [255, 255, 255];
async function startCamera(page) {
  await page.click('#btnStart');
  await expect(page.locator('#overlay')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.getElementById('out').width)).toBe(320);
}
const keptFaces = page => page.evaluate(async () => (await Tools.keep.json('faces', [])).map(f => ({ id: f.id, points: f.lm.length })));

test.describe('swapping', () => {
  test('two faces trade places; eyes and mouth stay their own; the rest of the picture is untouched', async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page);
    await onDialog(page, d => d.accept());
    await preset(page, EXACT);
    await page.goto(URL_);
    await expect(page.locator('#hint')).toHaveText('Kamera starten, dann wird getauscht.');
    await startCamera(page);
    await expect(page.locator('#badge')).toHaveText('2 Gesichter');
    await expect(page.locator('#src [data-src="swap"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hint')).toHaveText('2 Gesichter getauscht.');
    await expect(page.locator('#out')).toHaveAttribute('aria-label', 'Kamerabild, Gesichter getauscht');
    // Face A (left) shows face B: green above, white below – and B shows A
    await expectColor(page, at(80, 60), GREEN);
    await expectColor(page, at(80, 200), WHITE);
    await expectColor(page, at(240, 60), RED);
    await expectColor(page, at(240, 200), BLUE);
    // Mouth hole: own colour
    await expectColor(page, at(80, 164), BLUE);
    await expectColor(page, at(240, 164), WHITE);
    // Outside the faces
    await expectColor(page, at(5, 5), RED);
    await expectColor(page, at(315, 235), WHITE);
  });

  test('one face: nothing to swap, a hint says what is missing', async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page, { count: 1 });
    await onDialog(page, d => d.accept());
    await preset(page, EXACT);
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#badge')).toHaveText('1 Gesicht');
    await expect(page.locator('#hint')).toHaveText('Für „Tauschen“ ein zweites Gesicht ins Bild holen.');
    await expectColor(page, at(240, 60), GREEN);
  });

  test('mix, mirroring and skin colour', async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page);
    await onDialog(page, d => d.accept());
    await preset(page, { ...EXACT, mirror: true });
    await page.goto(URL_);
    await startCamera(page);
    // Selfie camera mirrored: face A (camera left) is on the right of the screen
    await expectColor(page, [1 - 80 / 320, 60 / 240], GREEN);
    await expectColor(page, [1 - 5 / 320, 5 / 240], RED);
    await openMenuAt(page, '#optMirror');
    await page.uncheck('#optMirror');
    await page.locator('#optBlend').fill('50');
    await expect(page.locator('#blendOut')).toHaveText('50 %');
    await closeMenu(page);
    // Half green (face B) over red (face A)
    await expectColor(page, at(80, 60), [128, 128, 0]);
    await openMenuAt(page, '#optColor');
    await page.locator('#optBlend').fill('100');
    await page.check('#optColor');
    await closeMenu(page);
    // Face A's skin has no green at all, so green is scaled down to the limit (0.55 × 255)
    await expectColor(page, at(80, 60), [0, 140, 0]);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS)).toMatchObject({ mirror: false, blend: 100, color: true, soft: 0 });
  });
});

test.describe('detection download', () => {
  test('declined: no download, a hint; tapping a face asks again', async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page);
    await preset(page, EXACT);
    const asked = [];
    await onDialog(page, d => { asked.push(d.message()); return d.dismiss(); }, { once: true });
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#hint')).toHaveText('Gesichtserkennung nicht geladen – tippe auf ein Gesicht unten, um sie zu laden.');
    expect(asked[0]).toMatch(/ca\. 18,3 MB Gesichtserkennung/);
    expect(await page.evaluate(() => Tools.diag.text())).toContain('download declined');
    await expect(page.locator('#badge')).toBeHidden();
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#src [data-src="swap"]');
    await expect(page.locator('#badge')).toHaveText('2 Gesichter');
    await expectColor(page, at(80, 60), GREEN);
  });

  test('failed download: message, the picture stays as it is', async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page, { mode: 'fail' });
    await onDialog(page, d => d.accept());
    await preset(page, EXACT);
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#message')).toHaveText('Download fehlgeschlagen – Internetverbindung prüfen.');
    await expectColor(page, at(80, 60), RED);
  });
});

test.describe('saved faces', () => {
  test.beforeEach(async ({ page }) => {
    await fakeCamera(page);
    await fakeFaceWorker(page);
    await onDialog(page, d => d.accept());
    await preset(page, EXACT);
    await page.goto(URL_);
    await startCamera(page);
    await expect(page.locator('#badge')).toHaveText('2 Gesichter');
  });

  test('a face from a photo goes on every face and survives a reload', async ({ page }) => {
    await page.locator('#inPick').setInputFiles(await pngFile(page, [255, 255, 0]));
    await expect(page.locator('#toast')).toHaveText('Gesicht 1 gespeichert');
    await expect(page.locator('#src [data-src="face-1"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#src [data-src="face-1"] img')).toBeVisible();
    await expect(page.locator('#hint')).toHaveText('Gesicht 1 liegt auf allen 2 Gesichtern.');
    await expect(page.locator('#out')).toHaveAttribute('aria-label', 'Kamerabild, mit Gesicht 1');
    for (const p of [at(80, 60), at(80, 200), at(240, 60), at(240, 200)]) await expectColor(page, p, [255, 255, 0]);
    await expectColor(page, at(80, 164), BLUE);
    expect(await keptFaces(page)).toEqual([{ id: 1, points: 956 }]);
    await page.reload();
    await startCamera(page);
    await expect(page.locator('#src [data-src="face-1"]')).toHaveAttribute('aria-pressed', 'true');
    await expectColor(page, at(240, 200), [255, 255, 0]);
    // Back to swapping
    await page.click('#src [data-src="swap"]');
    await expectColor(page, at(240, 200), BLUE);
  });

  test('a face from the camera; deleting in the menu at once, with undo', async ({ page }) => {
    await page.click('#src [data-add="cam"]');
    await expect(page.locator('#toast')).toHaveText('Gesicht 1 gespeichert');
    // The fake finds the face in the middle 60 % of the frame (x 64–256, y 48–192): its left part is red, its right part green
    await expectColor(page, at(216, 60), RED);
    await expectColor(page, at(264, 60), GREEN);
    await expectColor(page, at(56, 60), RED);
    await expectColor(page, at(104, 60), GREEN);
    await openMenuAt(page, '#faceList');
    await expect(page.locator('#faceList li')).toHaveCount(1);
    await expect(page.locator('#faceList li.current .name')).toHaveText('Gesicht 1');
    await page.getByRole('button', { name: 'Löschen: Gesicht 1' }).click();
    await expect(page.locator('#faceList li.muted')).toHaveText('Noch keine Gesichter gespeichert. Unten „Foto“ oder „Aus Kamera“ tippen.');
    expect(await keptFaces(page)).toEqual([]);
    await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#faceList li .name')).toHaveText('Gesicht 1');
    expect(await keptFaces(page)).toEqual([{ id: 1, points: 956 }]);
    await page.locator('#faceList [data-pick="face-1"]').click();
    await expect(page.locator('#src [data-src="face-1"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a damaged kept face is dropped on load', async ({ page }) => {
    await page.evaluate(async () => {
      await Tools.keep.putJson('faces', [{ id: 3, w: 10, h: 10, lm: [1, 2] }]);
    });
    await page.reload();
    await expect(page.locator('#src [data-src^="face-"]')).toHaveCount(0);
    expect(await keptFaces(page)).toEqual([]);
  });
});

test('photo of the swapped picture; English texts', async ({ page }) => {
  await fakeCamera(page);
  await fakeFaceWorker(page);
  await onDialog(page, d => d.accept());
  await preset(page, EXACT);
  await page.goto(URL_);
  await startCamera(page);
  await expect(page.locator('#badge')).toHaveText('2 Gesichter');
  await page.click('#btnPhoto');
  await expect(page.locator('#photo')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.getElementById('photoImg').naturalWidth)).toBe(320);
  await page.click('#btnClose');
  await switchLang(page, 'en');
  await expect(page.locator('#hint')).toHaveText('2 faces swapped.');
  await expect(page.locator('#src [data-src="swap"]')).toHaveText('Swap');
  await expect(page.locator('#badge')).toHaveText('2 faces');
});
