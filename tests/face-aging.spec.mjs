// Gesicht altern lassen: a fake face worker that reports the faces the test sets (eyes and mouth corners) and the
// real AI worker (onnxruntime) with tiny stand-in models (fixtures/tiny-face-aging.py: the picture comes out grey
// with the value mean(input) + years / 100). Checked against independently computed values: the crop (FFHQ
// alignment, mirrored edges), the grey of each picture, biggest face first and "other face", asking before the
// download (declined: nothing loaded), kept after a reload without new downloads, offline, download failed, models
// deleted, saving, English, axe – and the alignment maths and the real MediaPipe worker (network guard).
import { readFileSync } from 'node:fs';
import { test, expect, openMenuAt, closeMenu, switchLang, onDialog, axe } from './helpers.mjs';
import { URL_, FACE_MODEL_URL, HF, HF_PROBLEMS, fakeModels, fakeFaces, W, H, FACE, CROP, photo, pixel, near, grey, expectGrey } from './face-aging-fakes.mjs';

async function choose(page, file) { await page.setInputFiles('#inPick', file); }
const created = page => page.locator('#ages button');

test.use({ allowedProblems: HF_PROBLEMS });

test.describe('with the fake face worker and the tiny models', () => {
  test('asks before the download; declined loads nothing; then crop, picture and ages as computed', async ({ page, context }) => {
    const asked = await fakeModels(context);
    await fakeFaces(context, [FACE]);
    await page.goto(URL_);
    await expect(page.locator('#btnRun')).toBeDisabled();
    await expect(page.locator('#runNeed')).toBeVisible();

    // Declined: no model requested, the photo stays
    const questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.dismiss(); }, { once: true });
    await choose(page, await photo(page, { faces: [FACE] }));
    await expect(page.locator('#status')).toHaveText('Zum Finden des Gesichts braucht die App die KI.');
    expect(questions).toEqual([expect.stringMatching(/^Für das Gesicht braucht die App einmalig KI-Modelle \(etwa 7\d\d MB\) von Hugging Face und Google\./)]);
    expect(asked).toEqual([]);
    await expect(page.locator('#photoLoaded')).toBeVisible();
    await expect(page.locator('#dlHintText')).toHaveText(/^Beim ersten Mal lädt die App die KI \(etwa 7\d\d MB\)/);

    // Accepted (other photo): the face is cut out like FFHQ and the picture for the slider age (70) comes right away
    await onDialog(page, d => d.accept());
    await choose(page, await photo(page, { faces: [FACE] }));
    await expect(page.locator('#photoInfo')).toHaveText('Gesicht gefunden.');
    for (const [x, y] of CROP.eyes) expect(near(await pixel(page, 'before', x, y), [255, 0, 0], 40), `eye at ${x},${y}`).toBe(true);
    for (const [x, y] of CROP.mouth) expect(near(await pixel(page, 'before', x, y), [0, 0, 255], 40), `mouth at ${x},${y}`).toBe(true);
    expect(near(await pixel(page, 'before', 256, 300), [64, 64, 64], 2)).toBe(true);
    await expect(created(page)).toHaveText(['70 Jahre']);
    await expect(page.locator('#afterCap')).toHaveText('Mit 70 Jahren');
    await expect(page.locator('#runStatus')).toHaveText(/^Fertig in \d+ s\.$/);
    expect(asked.sort()).toEqual(['age_int8.onnx', 'dec.onnx', 'psp_int8.onnx']);
    await expect(page.locator('#dlHint')).toBeHidden();

    // The photo with dots is not plain grey – the grey test uses a plain photo with the same face
    await choose(page, await photo(page, { g: 64 }));
    // The photo before has the same age and grey: wait until the new one is cut out (its eyes are not marked)
    await expect.poll(async () => near(await pixel(page, 'before', ...CROP.eyes[0]), [64, 64, 64], 2)).toBe(true);
    await expect(created(page)).toHaveText(['70 Jahre']);
    await expectGrey(page, grey(64, 70));
    await page.locator('#age').fill('30');
    await expect(page.locator('#ageOut')).toHaveText('30 Jahre');
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['30 Jahre', '70 Jahre']);
    await expect(created(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expectGrey(page, grey(64, 30));
    await created(page).nth(1).click();
    await expect(page.locator('#afterCap')).toHaveText('Mit 70 Jahren');
    await expectGrey(page, grey(64, 70));
    expect(asked).toHaveLength(3);    // nothing downloaded twice

    // Save: a 512 px JPEG named after the age
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSave')]);
    expect(dl.suggestedFilename()).toBe('gesicht-70-jahre.jpg');
    const size = await page.evaluate(async b64 => {
      const b = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
      return [b.width, b.height];
    }, (await readStream(dl)).toString('base64'));
    expect(size).toEqual([512, 512]);
    // The diagnostics name no photo content
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).toContain('created {"age":30,"device":"wasm"');
    expect(diag).not.toContain('foto.png');
  });

  test('camera: selfie input, also as "new photo"; tap a picture to enlarge, swipe and arrows between all', async ({ page, context }) => {
    await fakeModels(context);
    await fakeFaces(context, [FACE]);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await expect(page.locator('#btnCamera')).toBeVisible();
    await expect(page.locator('#inCamera')).toHaveAttribute('capture', 'user');
    await expect(page.locator('#inCamera')).toHaveAttribute('accept', 'image/*');
    const chooser = page.waitForEvent('filechooser');
    await page.click('#btnCamera');
    await (await chooser).setFiles(await photo(page, { g: 100 }));
    await expect(created(page)).toHaveText(['70 Jahre']);
    await expect(page.locator('#btnCamera')).toBeHidden();
    await expect(page.locator('#btnCamera2')).toBeVisible();
    expect(await page.evaluate(() => Tools.diag.text())).toContain('photo from camera');
    await page.locator('#age').fill('30');
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['30 Jahre', '70 Jahre']);

    // Enlarged: opens at the shown age (30) among photo, 30, 70
    const viewer = page.locator('#viewer');
    await page.click('#zoomAfter');
    await expect(viewer).toBeVisible();
    await expect(page.locator('#viewerCap')).toHaveText('Mit 30 Jahren');
    await expect(page.locator('#viewerPos')).toHaveText('2 / 3');
    const viewerGrey = async v => expect.poll(async () => {
      const p = await pixel(page, 'viewerPic', 256, 256);
      return near(p, [v, v, v], 1.01) ? 'ok' : JSON.stringify(p);
    }).toBe('ok');
    await viewerGrey(grey(100, 30));
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#viewerCap')).toHaveText('Mit 70 Jahren');
    await expect(page.locator('#viewerPos')).toHaveText('3 / 3');
    await expect(page.locator('#viewerNext')).toBeDisabled();
    await viewerGrey(grey(100, 70));
    // The page follows to the picture seen last
    await expect(page.locator('#afterCap')).toHaveText('Mit 70 Jahren');
    // Swipe to the right: the previous picture
    const box = await page.locator('#viewerStage').boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 80, y); await page.mouse.down();
    await page.mouse.move(box.x + 160, y, { steps: 4 }); await page.mouse.move(box.x + 240, y, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator('#viewerCap')).toHaveText('Mit 30 Jahren');
    // A short sideways move is no swipe
    await page.mouse.move(box.x + 200, y); await page.mouse.down(); await page.mouse.move(box.x + 180, y, { steps: 5 }); await page.mouse.up();
    await expect(page.locator('#viewerCap')).toHaveText('Mit 30 Jahren');
    await page.click('#viewerPrev');
    await expect(page.locator('#viewerCap')).toHaveText('Foto');
    await expect(page.locator('#viewerPos')).toHaveText('1 / 3');
    await expect(page.locator('#viewerPrev')).toBeDisabled();
    await viewerGrey(100);
    expect((await axe(page).analyze()).violations).toEqual([]);
    await page.click('#viewerClose');
    await expect(viewer).toBeHidden();
    await expect(page.locator('#afterCap')).toHaveText('Mit 30 Jahren');
    // The photo opens at the photo; Escape closes
    await page.click('#zoomBefore');
    await expect(page.locator('#viewerCap')).toHaveText('Foto');
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
  });

  test('all ages: one after the other, stop after the current one, go on; GIF with every age in order', async ({ page, context }) => {
    await fakeModels(context);
    await fakeFaces(context, [FACE]);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await expect(page.locator('#btnAll')).toBeDisabled();
    await choose(page, await photo(page, { g: 100 }));
    await expect(created(page)).toHaveText(['70 Jahre']);
    await expect(page.locator('#gifBox')).toBeHidden();    // one picture is no animation

    // Stop pressed as soon as it shows up (no race with the tiny, fast models): the first picture is finished, no more
    await page.evaluate(() => {
      const stop = document.getElementById('btnStop');
      new MutationObserver((_, o) => { if (!stop.hidden) { o.disconnect(); stop.click(); } }).observe(stop, { attributes: true });
    });
    await page.click('#btnAll');
    await expect(page.locator('#runStatus')).toHaveText('Gestoppt.');
    await expect(created(page)).toHaveText(['0 Jahre', '70 Jahre']);
    await expect(page.locator('#btnStop')).toBeHidden();
    await expect(page.locator('#btnAll')).toBeEnabled();
    await expect(page.locator('#gifBox')).toBeVisible();

    // Again: only the missing ones (0 and 70 are there), the run button locked meanwhile
    await page.click('#btnAll');
    await expect(page.locator('#btnRun')).toBeDisabled();
    await expect(page.locator('#runStatus')).toHaveText('Alle Alter fertig.');
    const ages = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    await expect(created(page)).toHaveText(ages.map(a => `${a} Jahre`));
    await expect(page.locator('#btnAll')).toBeDisabled();
    await expect(page.locator('#btnRun')).toBeEnabled();
    await expect(page.locator('#afterCap')).toHaveText('Mit 100 Jahren');
    await expectGrey(page, grey(100, 100));
    const diag = await page.evaluate(() => Tools.diag.text());
    expect(diag).toContain('all ages {"n":10}');
    expect(diag).toContain('all ages {"n":9}');

    // GIF: 11 frames of 512 px, 0.8 s each and 2 s for the last, the grey of each age in the middle, the age written below
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnGif')]);
    expect(dl.suggestedFilename()).toBe('gesicht-altern.gif');
    const gif = await page.evaluate(async b64 => {
      const dec = new ImageDecoder({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)), type: 'image/gif' });
      await dec.tracks.ready;
      const n = dec.tracks.selectedTrack.frameCount, out = [];
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        const c = new OffscreenCanvas(image.displayWidth, image.displayHeight), g = c.getContext('2d');
        g.drawImage(image, 0, 0);
        const strip = g.getImageData(0, 440, 512, 50).data;
        let white = 0;
        for (let k = 0; k < strip.length; k += 4) if (strip[k] > 245 && strip[k + 1] > 245 && strip[k + 2] > 245) white++;
        out.push({ w: c.width, h: c.height, ms: image.duration / 1000, mid: [...g.getImageData(256, 200, 1, 1).data.slice(0, 3)], white });
        image.close();
      }
      return out;
    }, (await readStream(dl)).toString('base64'));
    expect(gif).toHaveLength(11);
    gif.forEach((f, i) => {
      expect([f.w, f.h, f.ms]).toEqual([512, 512, i === 10 ? 2000 : 800]);
      const v = grey(100, ages[i]);
      expect(near(f.mid, [v, v, v], 2), `frame ${i}: ${f.mid} vs ${v}`).toBe(true);
      expect(f.white, `label on frame ${i}`).toBeGreaterThan(100);
    });
    await expect(page.locator('#runStatus')).toHaveText('Gespeichert.');
    expect(await page.evaluate(() => Tools.diag.text())).toMatch(/gif built \{"frames":11,"bytes":\d+/);
  });

  test('no face: message and the button stays locked', async ({ page, context }) => {
    await fakeModels(context);
    await fakeFaces(context, []);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page));
    await expect(page.locator('#status')).toHaveText(/^Kein Gesicht gefunden\./);
    await expect(page.locator('#btnRun')).toBeDisabled();
    await expect(page.locator('#runNeed')).toHaveText('Erst ein Foto mit Gesicht wählen.');
    await expect(page.locator('#pair')).toBeHidden();
  });

  test('several faces: the biggest first, "other face" switches and starts again', async ({ page, context }) => {
    await fakeModels(context);
    // Small face on the left (eyes 40 px apart), big face on the right (100 px)
    const small = { eyes: [[60 / W, 100 / H], [100 / W, 100 / H]], mouth: [[64 / W, 144 / H], [96 / W, 144 / H]] };
    const big = { eyes: [[300 / W, 200 / H], [400 / W, 200 / H]], mouth: [[310 / W, 310 / H], [390 / W, 310 / H]] };
    await fakeFaces(context, [small, big]);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page, { faces: [small, big] }));
    await expect(page.locator('#photoInfo')).toHaveText('2 Gesichter gefunden – Gesicht 1 ist gewählt.');
    await expect(created(page)).toHaveText(['70 Jahre']);
    // The big face fills the crop: its eyes at the computed places
    for (const [x, y] of CROP.eyes) expect(near(await pixel(page, 'before', x, y), [255, 0, 0], 40)).toBe(true);
    await page.click('#btnNextFace');
    await expect(page.locator('#photoInfo')).toHaveText('2 Gesichter gefunden – Gesicht 2 ist gewählt.');
    await expect(page.locator('#ages')).toBeHidden();
    await expect(page.locator('#afterCap')).toHaveText('Noch nicht berechnet');
    // The small face scaled up the same way: eyes at the same places of the crop
    for (const [x, y] of CROP.eyes) expect(near(await pixel(page, 'before', x, y), [255, 0, 0], 60)).toBe(true);
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['70 Jahre']);
  });

  test('kept after a reload without asking or downloading again; offline; discard with undo', async ({ page, context }) => {
    const asked = await fakeModels(context);
    const faces = await fakeFaces(context, [FACE]);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page, { g: 100 }));
    await expect(created(page)).toHaveText(['70 Jahre']);
    await page.locator('#age').fill('10');
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['10 Jahre', '70 Jahre']);
    // The picture is stored in the background (PNG first) – reload only when it is there
    await expect.poll(() => page.evaluate(() => Tools.keep.names())).toContain('r-10');

    const questions = [];
    await onDialog(page, d => { questions.push(d.message()); d.accept(); });
    await page.reload();
    await expect(page.locator('#status')).toHaveText('Foto vom letzten Mal.');
    await expect(created(page)).toHaveText(['10 Jahre', '70 Jahre']);
    await expect(page.locator('#afterCap')).toHaveText('Mit 10 Jahren');
    await expect(page.locator('#age')).toHaveValue('10');
    await expectGrey(page, grey(100, 10));
    // Offline: engine and models from the cache, the crop from last time
    await context.setOffline(true);
    await page.reload();
    await expect(created(page)).toHaveText(['10 Jahre', '70 Jahre']);
    await page.locator('#age').fill('50');
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['10 Jahre', '50 Jahre', '70 Jahre']);
    await expectGrey(page, grey(100, 50));
    await context.setOffline(false);
    expect(questions).toEqual([]);
    expect(asked).toHaveLength(3);

    await page.click('#btnDiscard');
    await expect(page.locator('#btnPick')).toBeVisible();
    await expect(page.locator('#pair')).toBeHidden();
    // Undo opens the photo again: face found anew, picture for the slider age
    await page.locator('.toast button').click();
    await expect(page.locator('#photoInfo')).toHaveText('Gesicht gefunden.');
    await expect(created(page)).toHaveText(['50 Jahre']);
    await expectGrey(page, grey(100, 50));
    expect(faces.n).toBeGreaterThan(0);
  });

  test('download failed: message, nothing kept; models deleted in the menu are asked for again', async ({ page, context }) => {
    await fakeModels(context, { fail: true });
    await fakeFaces(context, [FACE]);
    let asks = 0;
    await onDialog(page, d => { if (/^Für das Gesicht/.test(d.message())) asks++; d.accept(); });
    await page.goto(URL_);
    await choose(page, await photo(page));
    await expect(page.locator('#runStatus')).toHaveText('Download fehlgeschlagen – Internetverbindung prüfen und nochmal versuchen.');
    await expect(page.locator('#ages')).toBeHidden();
    // Only the face model is kept – no part of a broken download
    expect(await page.evaluate(async () => (await (await caches.open('face-aging-models')).keys()).map(r => r.url))).toEqual([FACE_MODEL_URL]);

    await context.unroute(HF);
    await fakeModels(context);
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['70 Jahre']);
    expect(asks).toBe(1);   // asked once in this visit
    await openMenuAt(page, '#modelsInfo');
    await expect(page.locator('#modelsInfo')).toHaveText(/^Heruntergeladen: \d+ MB\.$/);
    await page.click('#btnDelModels');
    await expect(page.locator('#modelsInfo')).toHaveText('Noch nichts heruntergeladen.');
    await closeMenu(page);
    await page.locator('#age').fill('40');
    await page.click('#btnRun');
    await expect(created(page)).toHaveText(['40 Jahre', '70 Jahre']);
    expect(asks).toBe(2);
  });

  test('face detection cannot load: message', async ({ page, context }) => {
    await fakeModels(context);
    await fakeFaces(context, [FACE], 'fail');
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page));
    await expect(page.locator('#status')).toHaveText('Download fehlgeschlagen – Internetverbindung prüfen und nochmal versuchen.');
    await expect(page.locator('#btnRun')).toBeDisabled();
  });

  test('axe in light and dark with a picture', async ({ page, context }) => {
    await fakeModels(context);
    await fakeFaces(context, [FACE]);
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page, { faces: [FACE] }));
    await expect(created(page)).toHaveText(['70 Jahre']);
    expect((await axe(page).analyze()).violations).toEqual([]);
    await page.emulateMedia({ colorScheme: 'dark' });
    expect((await axe(page).analyze()).violations).toEqual([]);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts written by the script follow the language', async ({ page, context }) => {
      await fakeModels(context);
      await fakeFaces(context, [FACE]);
      await onDialog(page, d => d.accept());
      await page.goto(URL_);
      await expect(page.locator('#runNeed')).toHaveText('Choose a photo with a face first.');
      await choose(page, await photo(page, { faces: [FACE] }));
      await expect(page.locator('#photoInfo')).toHaveText('Face found.');
      await expect(created(page)).toHaveText(['70 years']);
      await expect(page.locator('#afterCap')).toHaveText('At 70 years');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSave')]);
      expect(dl.suggestedFilename()).toBe('face-70-years.jpg');
      await expect(page.locator('#btnAll')).toHaveText('Create all ages');
      await page.locator('#age').fill('30');
      await page.click('#btnRun');
      await expect(page.locator('#gifHint')).toHaveText('All created ages as an animation:');
      await expect(page.locator('#btnGif')).toHaveAccessibleName('Save GIF');
      const [gif] = await Promise.all([page.waitForEvent('download'), page.click('#btnGif')]);
      expect(gif.suggestedFilename()).toBe('face-aging.gif');
      await switchLang(page, 'de');
      await expect(page.locator('#afterCap')).toHaveText('Mit 30 Jahren');
      await expect(created(page)).toHaveText(['30 Jahre', '70 Jahre']);
      await expect(page.locator('#btnGif')).toHaveAccessibleName('GIF speichern');
    });
  });
});

async function readStream(dl) {
  const chunks = [];
  for await (const c of await dl.createReadStream()) chunks.push(c);
  return Buffer.concat(chunks);
}

/* ---------- Alignment maths (aging.js) ---------- */
test('alignment: square from eyes and mouth (FFHQ), turned faces, crop transform, tensors', async ({ page }) => {
  await page.goto(URL_);
  const r = await page.evaluate(({ W, H, FACE }) => {
    const f = new Float32Array(478 * 2);
    const put = (idx, p) => { for (const i of idx) { f[2 * i] = p[0]; f[2 * i + 1] = p[1]; } };
    const face = ({ eyes, mouth }) => { put([33, 160, 158, 133, 153, 144], eyes[0]); put([362, 385, 387, 263, 373, 380], eyes[1]); put([61], mouth[0]); put([291], mouth[1]); return Aging.align(f, W, H); };
    const straight = face(FACE);
    // The same face turned by 90° (clockwise in the picture): (x, y) → (−y, x) around (250, 200)
    const turn = ([x, y]) => [(250 - (y * H - 200)) / W, (200 + (x * W - 250)) / H];
    const turned = face({ eyes: FACE.eyes.map(turn), mouth: FACE.mouth.map(turn) });
    // Eyes given right to left: same square
    const swapped = face({ eyes: [FACE.eyes[1], FACE.eyes[0]], mouth: [FACE.mouth[1], FACE.mouth[0]] });
    // Crop transform: the corners of the square land on the corners of the canvas
    const m = new DOMMatrix(Aging.cropTransform(straight, 512));
    const tl = m.transformPoint({ x: 50, y: 11 }), br = m.transformPoint({ x: 450, y: 411 });
    const px = new Uint8ClampedArray([0, 255, 127.5, 255]);
    return { straight, turned, swapped, tl: [tl.x, tl.y], br: [br.x, br.y],
      input: [...Aging.toInput(px, 1)], output: [...Aging.fromOutput(new Float32Array([-1, 1, 0]), 1)],
      clamp: [Aging.clampAge(-3), Aging.clampAge(42), Aging.clampAge(43), Aging.clampAge(130)] };
  }, { W, H, FACE });
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
  expect(close(r.straight.c, [250, 211]) && close(r.straight.x, [200, 0]) && close(r.straight.y, [0, 200])).toBe(true);
  expect(r.straight.size).toBeCloseTo(400, 3);
  // Turned by 90°: centre turned, x points down, y points left
  expect(close(r.turned.c, [250 - 11, 200 + 0]) && close(r.turned.x, [0, 200]) && close(r.turned.y, [-200, 0])).toBe(true);
  expect(close(r.swapped.c, r.straight.c) && close(r.swapped.x, r.straight.x)).toBe(true);
  expect(close(r.tl, [0, 0]) && close(r.br, [512, 512])).toBe(true);
  expect(r.input.map(v => Math.round(v * 100) / 100)).toEqual([-1, 1, 0]);    // 127.5 is stored as 128
  expect(r.output).toEqual([0, 255, 128, 255]);
  expect(r.clamp).toEqual([0, 40, 45, 100]);
});

/* ---------- The real face worker (MediaPipe) ---------- */
test.describe('real face worker (MediaPipe)', () => {
  // Stand-in model: the small selfie segmenter (no face model) – the engine loads, then rejects the model.
  const MODEL = readFileSync(new URL('fixtures/selfie_segmenter.tflite', import.meta.url));
  test.use({ allowedProblems: /storage\.googleapis\.com\/mediapipe-models\/face_landmarker|huggingface\.co|ERR_INTERNET_DISCONNECTED|Failed to fetch|INVALID_ARGUMENT|Unable to open zip archive|Failed to open|graph|Graph/ });

  test('loads the engine from this site and blocks usage statistics', async ({ page, context }) => {
    test.setTimeout(90000);
    const external = [];
    await context.route(/^https:\/\//, r => {
      const u = r.request().url();
      external.push(u);
      if (u.endsWith('/face_landmarker/face_landmarker/float16/1/face_landmarker.task'))
        return r.fulfill({ body: MODEL, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' } });
      return r.abort();
    });
    await onDialog(page, d => d.accept());
    await page.goto(URL_);
    await choose(page, await photo(page, { faces: [FACE] }));
    await expect(page.locator('#status')).toHaveText('Die Gesichtserkennung ließ sich nicht laden.', { timeout: 60000 });
    expect(await page.evaluate(() => Tools.diag.text())).toContain('face detection failed {"code":"engine"');

    const worker = page.workers().find(w => w.url().endsWith('/face-aging/face-worker.mjs'));
    expect(worker).toBeTruthy();
    const tries = await worker.evaluate(async () => {
      const out = {};
      out.fetch = await fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST', body: 'x' }).then(() => 'sent', e => e.message);
      try { const x = new XMLHttpRequest(); x.open('POST', 'https://example.org/'); out.xhr = 'opened'; } catch (e) { out.xhr = e.message; }
      out.own = (await fetch('face-worker.mjs')).ok;
      return out;
    });
    expect(tries).toEqual({ fetch: expect.stringMatching(/blocked/), xhr: expect.stringMatching(/blocked/), own: true });
    expect(await page.evaluate(() => Tools.diag.text())).toContain('face: blocked request {"host":"odml.pa.googleapis.com"}');
    expect(external.filter(u => !u.endsWith('face_landmarker.task'))).toEqual([]);
  });
});
