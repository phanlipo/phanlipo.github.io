// Storyboard: JSON for corporate design and slides → animated slides read aloud, PDF and video.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { test, expect, openMenuAt, closeMenu, onDialog, switchLang, switchTheme, clipboardText, axe } from './helpers.mjs';

// A logo: 2 × 2 px PNG in pure red (as Base64 without the data: prefix – the type is recognised from the bytes)
const RED_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGP4z8DwnwGMgRQAH+4D/dJQfRoAAAAASUVORK5CYII=';
const DESIGN = {
  name: 'Test AG',
  colors: { primary: '#123456', secondary: '#00aa00', background: '#fafafa', text: '#222222', accent: '#aa0000' },
  logo: RED_PNG, logoPosition: 'top-right', footer: '© Test AG',
};
const BOARD = {
  title: 'Testvortrag', lang: 'de', format: '16:9', transition: 'none',
  slides: [
    { layout: 'title', title: 'Hallo Welt', subtitle: 'Untertitel', narration: 'Willkommen. Schön, dass ihr da seid.' },
    { layout: 'bullets', title: 'Punkte', bullets: ['Eins', 'Zwei', 'Drei'], notes: 'Drei Punkte für euch.' },
    { layout: 'stat', value: '1.250 €', label: 'Umsatz', narration: 'So viel war es.' },
  ],
};
const json = o => JSON.stringify(o, null, 2);

async function load(page, design = DESIGN, board = BOARD) {
  await page.fill('#designText', design ? json(design) : '');
  await page.fill('#boardText', json(board));
  await page.click('#btnStart');
  await expect(page.locator('#player')).toBeVisible();
}
// Colour at a point of the preview canvas (fractions of its size)
const pixel = (page, fx, fy) => page.evaluate(([fx, fy]) => {
  const c = document.getElementById('canvas');
  return [...c.getContext('2d').getImageData(Math.floor(fx * c.width), Math.floor(fy * c.height), 1, 1).data.slice(0, 3)];
}, [fx, fy]);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const near = (a, b, tol = 6) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
// Device voices: every utterance ends after 20 ms (headless browsers have no voice)
const quickVoice = page => page.addInitScript(() => {
  window.__spoken = [];
  speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 20); };
  speechSynthesis.cancel = () => {};
});

test.describe('storyboard', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/storyboard/'); });

  test('first start shows only the form; errors per field; loading shows the slides and survives a reload', async ({ page }) => {
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#player')).toBeHidden();
    await expect(page.locator('#export')).toBeHidden();
    await page.click('#btnStart');
    await expect(page.locator('#boardErr')).toHaveText('Bitte JSON einfügen oder eine Datei öffnen.');
    await page.fill('#boardText', '{ "slides": [ ');
    await page.click('#btnStart');
    await expect(page.locator('#boardErr')).toContainText('Kein gültiges JSON');
    await page.fill('#boardText', json({ slides: [{ layout: 'title' }, { layout: 'chart' }] }));
    await page.fill('#designText', json({ colors: { primary: 'blue' } }));
    await page.click('#btnStart');
    await expect(page.locator('#boardErr')).toHaveText('Folie 2: unbekanntes Layout „chart“.');
    await expect(page.locator('#designErr')).toHaveText('Farbe „colors.primary“ muss als #rrggbb angegeben sein.');
    await page.fill('#designText', json({ logo: 'https://example.com/logo.png' }));
    await page.fill('#boardText', json({ slides: [{ layout: 'image', image: 'https://example.com/a.jpg' }] }));
    await page.click('#btnStart');
    await expect(page.locator('#designErr')).toContainText('Adressen im Internet lädt die App nicht');
    await expect(page.locator('#boardErr')).toContainText('auf Folie 1');
    await expect(page.locator('#player')).toBeHidden();

    await load(page);
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#boardTitle')).toHaveText('Testvortrag');
    await expect(page.locator('#counter')).toHaveText('1 / 3');
    await expect(page.locator('#narration')).toHaveText('Willkommen. Schön, dass ihr da seid.');
    await page.click('#btnNext');
    // "notes" counts as speaker text too
    await expect(page.locator('#narration')).toHaveText('Drei Punkte für euch.');
    expect(await page.evaluate(() => [localStorage.getItem('storyboard.board.v1'), localStorage.getItem('storyboard.design.v1')].map(JSON.parse)))
      .toEqual([json(BOARD), json(DESIGN)]);
    await page.reload();
    await expect(page.locator('#setup')).toBeHidden();
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await expect(page.locator('#canvas')).toHaveAttribute('aria-label', 'Folie 2 von 3: Punkte');
  });

  test('slides are drawn in the corporate design: colours, logo position, without design neutral', async ({ page }) => {
    await load(page);
    // title slide: primary colour; logo (red) in the top right corner
    await expect.poll(async () => near(await pixel(page, 0.5, 0.05), hex('#123456'))).toBe(true);   // drawn in the next frame
    // logo box: 88 of 720 units, 38.4 units from the edges → centre at 1280 - 38.4 - 44 = 1197.6, 38.4 + 44 = 82.4
    expect(near(await pixel(page, 1197.6 / 1280, 82.4 / 720), [255, 0, 0], 10)).toBe(true);
    await page.click('#btnNext');
    // content slide: background colour, logo 64 units → centre 1280 - 38.4 - 32 = 1209.6, 70.4
    expect(near(await pixel(page, 0.5, 0.97), hex('#fafafa'))).toBe(true);
    expect(near(await pixel(page, 1209.6 / 1280, 70.4 / 720), [255, 0, 0], 10)).toBe(true);
    // logo at the bottom left
    await openMenuAt(page, '#designEdit');
    await page.fill('#designEdit', json({ ...DESIGN, logoPosition: 'bottom-left' }));
    await page.click('#btnDesignApply');
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await expect.poll(() => pixel(page, 70.4 / 1280, (720 - 70.4) / 720)).toEqual([255, 0, 0]);
    expect(near(await pixel(page, 1209.6 / 1280, 70.4 / 720), hex('#fafafa'))).toBe(true);
    // undo brings the old design back
    await page.locator('#toast button').click();
    await expect.poll(async () => near(await pixel(page, 1209.6 / 1280, 70.4 / 720), [255, 0, 0], 10)).toBe(true);
    // without a design: neutral colours
    await openMenuAt(page, '#designEdit');
    await page.fill('#designEdit', '');
    await page.click('#btnDesignApply');
    await expect.poll(() => pixel(page, 0.5, 0.97)).toEqual([255, 255, 255]);
    await expect(page.locator('#designInfo')).toContainText('Ohne eigenes Design');
  });

  test('the design can come inside the storyboard; formats change the shape of the slide', async ({ page }) => {
    await load(page, null, { ...BOARD, format: '9:16', design: DESIGN });
    await expect.poll(async () => near(await pixel(page, 0.5, 0.05), hex('#123456'))).toBe(true);   // drawn in the next frame
    const box = await page.locator('#canvas').boundingBox();
    expect(box.height / box.width).toBeCloseTo(16 / 9, 1);
  });

  test('model: Base64 without prefix, short colours, aliases, limits, timing, counting up', async ({ page }) => {
    const r = await page.evaluate(() => {
      const d = SB.parseDesign({ colors: { primary: '#AbC' }, logo: 'iVBORw0KGgo=', font: 'serif', logoPosition: 'nowhere' });
      const b = SB.parseBoard([{ title: 'A', voiceover: 'Sag was.' }, { bullets: ['x'] }, { layout: 'Two Columns', left: ['a'], right: { title: 'R', bullets: ['b'] } }]);
      let tooMany = null;
      try { SB.parseBoard({ slides: Array.from({ length: 101 }, () => ({})) }); } catch (e) { tooMany = e.code; }
      const s = b.slides[1];
      const times = [0, 1, 2].map(i => SB.itemTime({ ...s, bullets: ['a', 'b', 'c'] }, i, 10));
      return {
        primary: d.colors.primary, accent: d.colors.accent, logo: d.logo, pos: d.logoPosition, serif: d.font.startsWith('Georgia'),
        layouts: b.slides.map(x => x.layout), narration: b.slides[0].narration, format: b.format, transition: b.transition,
        cols: [b.slides[2].left, b.slides[2].right], tooMany, times,
        est: SB.estimate('eins zwei drei vier fünf.', 1), est2: SB.estimate('eins zwei drei vier fünf.', 2),
        counts: [SBRender.countUp('1.250 €', 0.5), SBRender.countUp('35 %', 0), SBRender.countUp('2,5 Mio.', 1), SBRender.countUp('ohne', 0.5)],
      };
    });
    expect(r).toMatchObject({ primary: '#aabbcc', accent: '#94a3b8', logo: 'data:image/png;base64,iVBORw0KGgo=', pos: 'top-right', serif: true,
      layouts: ['title', 'bullets', 'two-columns'], narration: 'Sag was.', format: '16:9', transition: 'fade', tooMany: 'tooMany' });
    expect(r.cols).toEqual([{ title: '', bullets: ['a'] }, { title: 'R', bullets: ['b'] }]);
    // three bullets over 10 s: (10 × 0.7 − 1) / 3 = 2 s apart, starting at 0.9 s
    expect(r.times.map(x => Math.round(x * 100) / 100)).toEqual([0.9, 2.9, 4.9]);
    // 5 words / 2.5 + 1 sentence × 0.35 = 2.35 s, half as long at double speed
    expect(r.est).toBeCloseTo(2.35, 5);
    expect(r.est2).toBeCloseTo(1.175, 5);
    // 1250 × (1 − 0.5³) = 1093.75 → "1.094 €"
    expect(r.counts).toEqual(['1.094 €', '0 %', '2,5 Mio.', 'ohne']);
  });

  test('turning pages: buttons, keys, tap on the slide, ends disabled', async ({ page }) => {
    await load(page);
    await expect(page.locator('#btnPrev')).toBeDisabled();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await page.locator('#canvas').click();
    await expect(page.locator('#counter')).toHaveText('3 / 3');
    await expect(page.locator('#btnNext')).toBeDisabled();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await page.click('#btnPrev');
    await expect(page.locator('#counter')).toHaveText('1 / 3');
  });

  test('editing in the menu, closing the storyboard with undo, copying the instructions for a chatbot', async ({ page }) => {
    await load(page);
    await openMenuAt(page, '#boardEdit');
    await expect(page.locator('#designInfo')).toContainText('Testvortrag: 3 Folien');
    await expect(page.locator('#designInfo')).toContainText('Design: Test AG');
    await page.fill('#boardEdit', json({ ...BOARD, slides: [{ layout: 'bullet' }] }));
    await page.click('#btnBoardApply');
    await expect(page.locator('#boardEditErr')).toHaveText('Folie 1: unbekanntes Layout „bullet“.');
    await page.fill('#boardEdit', json({ ...BOARD, title: 'Neu', slides: BOARD.slides.slice(0, 2) }));
    await page.click('#btnBoardApply');
    await expect(page.locator('#boardTitle')).toHaveText('Neu');
    await expect(page.locator('#counter')).toHaveText('1 / 2');

    await openMenuAt(page, '#btnClose');
    await page.click('#btnClose');
    await expect(page.locator('#setup')).toBeVisible();
    await expect(page.locator('#designText')).toHaveValue(json(DESIGN));
    await expect(page.locator('#boardText')).toHaveValue('');
    await page.locator('#toast button').click();
    await expect(page.locator('#boardTitle')).toHaveText('Neu');

    await page.reload();
    await openMenuAt(page, '#btnPromptMenu');
    await page.click('#btnPromptMenu');
    expect(await clipboardText(page)).toContain('"layout": "…"');
    expect(await clipboardText(page)).toContain('Thema: ');
  });

  test('example fills both fields and plays through with the device voice', async ({ page }) => {
    await quickVoice(page);
    await page.reload();
    await page.click('#btnExample');
    expect(JSON.parse(await page.inputValue('#designText')).colors.primary).toBe('#0f5aa8');
    // play a short storyboard: every slide read in order (short sentences joined like Speech.splitText does), then "From the start"
    await page.fill('#boardText', json({ lang: 'de', transition: 'fade', slides: [
      { layout: 'title', title: 'A', narration: 'Erster Satz. Zweiter Satz.' }, { layout: 'text', title: 'B', text: 'x', narration: 'Dritter.' }] }));
    await page.click('#btnStart');
    await page.click('#btnPlay');
    await expect(page.locator('#playLabel')).toHaveText('Pause');
    await expect(page.locator('#counter')).toHaveText('2 / 2', { timeout: 15000 });
    await expect(page.locator('#playLabel')).toHaveText('Von vorn', { timeout: 15000 });
    expect(await page.evaluate(() => window.__spoken)).toEqual(['Erster Satz. Zweiter Satz.', 'Dritter.']);
    await page.click('#btnPlay');
    await expect(page.locator('#counter')).toHaveText('1 / 2');
    await page.click('#btnPlay');
    await expect(page.locator('#playLabel')).toHaveText('Abspielen');
  });

  test('PDF: one page per slide in the slide format, or A4 handouts with the speaker text', async ({ page }) => {
    await load(page);
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnPdf')]);
    expect(dl.suggestedFilename()).toBe('Testvortrag.pdf');
    let pdf = readFileSync(await dl.path()).toString('latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    let boxes = [...pdf.matchAll(/\/MediaBox \[ ?0 0 ([\d.]+) ([\d.]+) ?\]/g)].map(m => [+m[1], +m[2]]);
    expect(boxes).toHaveLength(3);
    // long side as long as A4 (841.89 pt), 16:9
    for (const [w, h] of boxes) { expect(w).toBeCloseTo(841.89, 1); expect(h).toBeCloseTo(841.89 * 9 / 16, 1); }
    await expect(page.locator('#status')).toHaveText(/Testvortrag\.pdf gespeichert/);

    await page.click('#pdfMode [data-mode="notes"]');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnPdf')]);
    const buf = readFileSync(await dl.path());
    pdf = buf.toString('latin1');
    boxes = [...pdf.matchAll(/\/MediaBox \[ ?0 0 ([\d.]+) ([\d.]+) ?\]/g)].map(m => [+m[1], +m[2]]);
    expect(boxes.length).toBe(3);
    for (const [w, h] of boxes) { expect(w).toBeCloseTo(595.28, 1); expect(h).toBeCloseTo(841.89, 1); }
    // The speaker text as real text (WinAnsi hex strings in the content streams)
    const streams = [...pdf.matchAll(/stream\r?\n/g)].map(m => {
      const start = m.index + m[0].length, end = pdf.indexOf('endstream', start);
      try { return inflateSync(buf.subarray(start, end)).toString('latin1'); } catch { return buf.subarray(start, end).toString('latin1'); }
    }).join('\n');
    const hexText = s => Buffer.from(s, 'latin1').toString('hex').toUpperCase();
    expect(streams.toUpperCase()).toContain(hexText('Schön, dass ihr da seid.'));
    expect(streams.toUpperCase()).toContain(hexText('Folie 2 / 3 – Punkte'.replace('–', '\x96')));
    // the choice stays
    await page.reload();
    await expect(page.locator('#pdfMode [data-mode="notes"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('video without an AI voice: asks, then a silent video of the expected length; pictures as in the preview', async ({ page }) => {
    test.setTimeout(90000);
    // two slides without speech: each lasts its duration (5 s, more than 4 s and the builds)
    await load(page, DESIGN, { title: 'Stumm', transition: 'none', slides: [
      { layout: 'text', title: 'Eins', text: 'Erster Text', duration: 5 }, { layout: 'title', title: 'Zwei', duration: 5 }] });
    await expect(page.locator('#voiceNoteText')).toContainText('KI-Stimme wählen');
    let asked = '';
    await onDialog(page, d => { asked = d.message(); d.dismiss(); }, { once: true });
    await page.click('#btnVideo');
    await expect.poll(() => asked).toContain('ohne Ton');
    await onDialog(page, d => d.accept(), { once: true });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#btnVideo')]);
    expect(dl.suggestedFilename()).toMatch(/^Stumm\.(mp4|webm)$/);
    const buf = readFileSync(await dl.path());
    const v = await page.evaluate(async b64 => {
      const MB = await import('/assets/vendor/mediabunny/mediabunny.min.mjs');
      const input = new MB.Input({ source: new MB.BufferSource(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), formats: MB.ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      const sink = new MB.CanvasSink(track);
      const at = async ts => { const { canvas: c } = await sink.getCanvas(ts); return [...c.getContext('2d').getImageData(Math.floor(c.width / 2), c.height - 8, 1, 1).data.slice(0, 3)]; };
      return { w: track.displayWidth, h: track.displayHeight, d: await input.computeDuration(), audio: !!(await input.getPrimaryAudioTrack()), a: await at(2.5), b: await at(7.5) };
    }, buf.toString('base64'));
    expect([v.w, v.h]).toEqual([1280, 720]);
    expect(v.d).toBeCloseTo(10, 1);
    expect(v.audio).toBe(false);
    expect(near(v.a, hex('#fafafa'), 12)).toBe(true);
    expect(near(v.b, hex('#123456'), 12)).toBe(true);
    await expect(page.locator('#status')).toHaveText(/Stumm\.(mp4|webm) gespeichert/);
    expect(await page.evaluate(() => Tools.diag.text())).toMatch(/video saved \{"sound":false,"res":720,"captions":false/);
  });

  test('accessible with slides shown, light and dark, with the menu page for editing', async ({ page }) => {
    await load(page);
    await page.click('#btnNext');
    for (const theme of ['light', 'dark']) {
      await switchTheme(page, theme);
      expect((await axe(page).analyze()).violations.map(v => v.id), theme).toEqual([]);
    }
    await openMenuAt(page, '#designEdit');
    expect((await axe(page).analyze()).violations.map(v => v.id)).toEqual([]);
  });

  test('switching the language re-renders the texts written by the script', async ({ page }) => {
    await load(page);
    await switchLang(page, 'en');
    await expect(page.locator('#counter')).toHaveText('1 / 3');
    await expect(page.locator('#playLabel')).toHaveText('Play');
    await expect(page.locator('#voiceNoteText')).toContainText('choose an AI voice');
    await expect(page.locator('#canvas')).toHaveAttribute('aria-label', 'Slide 1 of 3: Hallo Welt');
    await page.click('#btnPdf');
    await expect(page.locator('#status')).toHaveText(/Testvortrag\.pdf saved/);
  });
});

// AI voice (Piper) with the tiny stand-in model: the speech goes into the video as a sound track
test.describe('storyboard · AI voice', () => {
  test.use({ allowedProblems: /huggingface\.co|Failed to load resource|ERR_FAILED/ });
  const TINY = readFileSync(new URL('fixtures/tiny-piper.onnx', import.meta.url));
  const CONFIG = JSON.stringify({ audio: { sample_rate: 16000 }, espeak: { voice: 'de' }, inference: { noise_scale: 0.667, length_scale: 1, noise_w: 0.8 }, num_speakers: 1 });

  test('video with sound: asks before the download, then speaks every slide into the sound track', async ({ page, context }) => {
    test.setTimeout(120000);
    await context.route(/huggingface\.co/, r => {
      const u = r.request().url();
      if (u.endsWith('.onnx.json')) return r.fulfill({ contentType: 'application/json', body: CONFIG });
      if (u.endsWith('.onnx')) return r.fulfill({ contentType: 'application/octet-stream', body: TINY });
      return r.abort();
    });
    await page.goto('/storyboard/');
    await load(page);
    await openMenuAt(page, '.speech-set select[data-lang="de"]');
    await page.selectOption('.speech-set select[data-lang="de"]', 'piper:de/de_DE/kerstin/low/de_DE-kerstin-low');
    await closeMenu(page);
    await expect(page.locator('#voiceNoteText')).toHaveText('Ton im Video mit der KI-Stimme Kerstin.');
    let asked = '';
    await onDialog(page, d => { asked = d.message(); d.accept(); });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click('#btnVideo')]);
    expect(asked).toContain('Die KI-Stimme Kerstin einmalig laden');
    const buf = readFileSync(await dl.path());
    const v = await page.evaluate(async b64 => {
      const MB = await import('/assets/vendor/mediabunny/mediabunny.min.mjs');
      const input = new MB.Input({ source: new MB.BufferSource(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), formats: MB.ALL_FORMATS });
      const audio = await input.getPrimaryAudioTrack();
      // loudest sample before the speech starts (lead of 0.5 s) and while the first sentence is spoken
      const peak = async (from, to) => {
        let m = 0;
        for await (const s of new MB.AudioSampleSink(audio).samples(from, to)) {
          const n = s.numberOfFrames, buf = new Float32Array(n);
          s.copyTo(buf, { planeIndex: 0, format: 'f32-planar' });
          for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(buf[i]));
          s.close();
        }
        return m;
      };
      return { d: await input.computeDuration(), audio: !!audio, rate: audio && audio.sampleRate, channels: audio && audio.numberOfChannels,
        before: await peak(0.05, 0.4), during: await peak(0.45, 0.7) };
    }, buf.toString('base64'));
    expect(v.audio).toBe(true);
    expect([v.rate, v.channels]).toEqual([48000, 1]);
    // the tiny model speaks one sample per phoneme ID (/ 1000, up to about 0.15) – a short blip right after the silent lead
    expect(v.before).toBeLessThan(0.01);
    expect(v.during).toBeGreaterThan(0.01);
    // every slide lasts at least its builds plus 1.5 s (3.1 s here)
    expect(v.d).toBeGreaterThan(3 * 3.1 - 0.1);
    expect(await page.evaluate(() => Tools.diag.text())).toMatch(/video saved \{"sound":true/);
  });
});

// Presenting on a tablet: touch taps (a mouse move alone shows the bars too)
test.describe('storyboard · presentation', () => {
  test.use({ hasTouch: true, viewport: { width: 800, height: 600 } });

  test('presentation mode: the header button shows only the slide; the bars hide and come back with a tap', async ({ page }) => {
    // full screen as in a browser that allows it (headless has none)
    await page.addInitScript(() => {
      let el = null;
      const set = v => { el = v; document.dispatchEvent(new Event('fullscreenchange')); };
      Object.defineProperty(document, 'fullscreenElement', { get: () => el, configurable: true });
      Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
      Element.prototype.requestFullscreen = function () { set(this); return Promise.resolve(); };
      document.exitFullscreen = () => { set(null); return Promise.resolve(); };
    });
    await page.goto('/storyboard/');
    // without a storyboard the full screen is only full screen
    await page.click('body > header .fs-btn');
    await expect(page.locator('body')).not.toHaveClass(/presenting/);
    await page.click('body > header .fs-btn');
    await load(page);
    await page.click('#btnNext');
    await page.click('body > header .fs-btn');
    await expect(page.locator('body')).toHaveClass(/presenting/);
    await expect(page.locator('#export')).toBeHidden();
    await expect(page.locator('#narration')).toBeHidden();
    // 16:9 in 800 × 600: as wide as the window, centred
    const box = await page.locator('#canvas').boundingBox();
    expect(box.width).toBeCloseTo(800, 0);
    expect(box.height).toBeCloseTo(450, 0);
    expect(box.y).toBeCloseTo(75, 0);
    // the canvas draws at the new size (sharp)
    await expect.poll(() => page.evaluate(() => document.getElementById('canvas').width)).toBeGreaterThanOrEqual(800);
    await expect(page.locator('body')).toHaveClass(/bars-hidden/, { timeout: 6000 });
    // a tap brings the bars back without turning the page; the next one turns it
    await page.locator('#canvas').tap();
    await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await page.locator('#canvas').tap();
    await expect(page.locator('#counter')).toHaveText('3 / 3');
    // keys turn pages while the bars stay hidden
    await expect(page.locator('body')).toHaveClass(/bars-hidden/, { timeout: 6000 });
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#counter')).toHaveText('2 / 3');
    await expect(page.locator('body')).toHaveClass(/bars-hidden/);
    // a mouse move shows them; the header button ends the presentation
    await page.mouse.move(400, 300); await page.mouse.move(420, 310);
    await expect(page.locator('body')).not.toHaveClass(/bars-hidden/);
    await page.click('body > header .fs-btn');
    await expect(page.locator('body')).not.toHaveClass(/presenting/);
    await expect(page.locator('#export')).toBeVisible();
    expect(await page.evaluate(() => Tools.diag.text())).toContain('presentation mode {"on":false}');
  });
});
