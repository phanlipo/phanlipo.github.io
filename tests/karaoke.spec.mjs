// Karaoke: pitch detection (YIN) on synthetic tones, timeline from the songbook (syllables, ties, held
// syllables, lines), choosing a song, a whole round with a fake microphone that "sings" the target note
// (an octave lower – the octave must not matter), silence, stop early, pause, denied microphone, recording, English.
import { test, expect, openMenuAt, closeMenu, switchLang } from './helpers.mjs';

// Fake microphone: an oscillator (silent until window.__mic.gain is raised); with __mic.follow(semitones) it
// sings the note the app shows as current target (#sing[data-target]), shifted by the given semitones
async function fakeMic(page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async constraints => {
      window.__constraints = constraints;
      if (window.__deny) throw new DOMException('denied', 'NotAllowedError');
      const ctx = new AudioContext();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
      osc.type = 'triangle'; osc.frequency.value = 220; gain.gain.value = 0;
      osc.connect(gain).connect(dest); osc.start();
      const follow = shift => {
        const step = () => {
          const el = document.getElementById('sing'), n = Number(el && el.dataset.target);
          if (n) { osc.frequency.value = 440 * 2 ** ((n + shift - 69) / 12); gain.gain.value = 0.5; } else gain.gain.value = 0;
          requestAnimationFrame(step);
        };
        step();
      };
      window.__mic = { ctx, osc, gain, follow, stream: dest.stream };
      return dest.stream;
    };
  });
}
const settings = page => page.evaluate(() => JSON.parse(localStorage.getItem('karaoke.settings.v1') || '{}'));
const setSettings = (page, s) => page.addInitScript(s => localStorage.setItem('karaoke.settings.v1', JSON.stringify(s)), s);

test('YIN finds the pitch of tones from 65 to 1000 Hz and nothing in silence or noise', async ({ page }) => {
  await page.goto('/karaoke/');
  const r = await page.evaluate(() => {
    const sr = 48000, n = 2048;
    const tone = (f, harm) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) { const p = 2 * Math.PI * f * i / sr; b[i] = 0.3 * Math.sin(p) + (harm ? 0.2 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p) : 0); } return b; };
    const out = {};
    for (const f of [70, 98, 196, 220, 261.63, 440, 659.25, 1000]) { const d = Karaoke.detect(tone(f, true), sr); out[f] = d && +d.freq.toFixed(2); }
    out.silence = Karaoke.detect(new Float32Array(n), sr);
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    const noise = new Float32Array(n).map(() => rnd() * 0.6);
    out.noise = Karaoke.detect(noise, sr);
    out.midi = Karaoke.toMidi(440);
    out.fold = [Karaoke.fold(45, 69), Karaoke.fold(80.6, 69), Karaoke.fold(62, 69)];
    return out;
  });
  for (const f of [70, 98, 196, 220, 261.63, 440, 659.25, 1000]) expect(Math.abs(r[f] - f) / f, `${f} Hz`).toBeLessThan(0.005);
  expect(r.silence).toBeNull();
  expect(r.noise).toBeNull();
  expect(r.midi).toBe(69);
  expect(r.fold).toEqual([69, 68.6, 74]);   // 62 is 7 semitones below 69, 74 only 5 above
});

test('timeline: syllables on notes, ties joined, held syllables, lines, verses and tempo', async ({ page }) => {
  await page.goto('/karaoke/');
  const r = await page.evaluate(() => {
    const text = (tl, l) => tl.notes.slice(l.from, l.to + 1).map(n => (n.hold ? '~' : n.text) + (n.wordEnd && !n.hold ? ' ' : '')).join('').trim();
    const ent = Karaoke.timeline(Songs.get('entchen'), { Songs, speed: 100 });
    const burg = Karaoke.timeline(Songs.get('ein-feste-burg'), { Songs, speed: 100 });
    const two = Karaoke.timeline(Songs.get('alle-voegel'), { Songs, verses: [0, 1], speed: 200 });
    const one = Karaoke.timeline(Songs.get('alle-voegel'), { Songs, verses: [0], speed: 200 });
    const tied = Songs.tokens(Songs.get('ein-feste-burg').melody).filter(x => x.tie).length;
    return {
      entLines: ent.lines.map(l => text(ent, l)), entFirst: ent.notes.slice(0, 5).map(n => [n.t0, n.t1, n.midi, n.text]),
      entEnd: ent.end, burgLine: text(burg, burg.lines[0]),
      burgNotes: burg.notes.length, burgTokens: Songs.tokens(Songs.get('ein-feste-burg').melody).filter(x => x.n != null).length, tied,
      twoNotes: two.notes.length, oneNotes: one.notes.length, oneEnd: one.end, twoStart: two.notes[one.notes.length].t0,
      bar: Songs.barBeats(Songs.get('alle-voegel').meter), len: Songs.tokens(Songs.get('alle-voegel').melody).reduce((m, x) => m + x.d, 0),
      bpm: Songs.get('alle-voegel').bpm
    };
  });
  // Alle meine Entchen: 120 bpm → half a second per quarter note
  expect(r.entFirst).toEqual([[0, 0.5, 60, 'Al'], [0.5, 1, 62, 'le'], [1, 1.5, 64, 'mei'], [1.5, 2, 65, 'ne'], [2, 3, 67, 'Ent']]);
  expect(r.entEnd).toBe(20);
  expect(r.entLines).toEqual(['Alle meine Entchen schwimmen', 'auf dem See,', 'schwimmen auf dem See.', 'Köpfchen in das Wasser,', 'Schwänzchen in die Höh.']);
  // "un-_-ser": the held note keeps its own pitch; tied notes become one note
  expect(r.burgLine).toBe('Ein feste Burg ist un~ser Gott,');
  expect(r.burgNotes).toBe(r.burgTokens - r.tied);
  // Two verses: the melody twice with one bar of rest between; 200 % tempo
  expect(r.twoNotes).toBe(2 * r.oneNotes);
  expect(r.twoStart).toBeCloseTo((r.len + r.bar) * 60 / (r.bpm * 2), 6);
});

test('choosing song, verse and level is saved; only songs with lyrics are listed', async ({ page }) => {
  await page.goto('/karaoke/');
  const ids = await page.locator('#song option').evaluateAll(os => os.map(o => o.value));
  const want = await page.evaluate(() => Songs.list.filter(s => s.lyrics.length).map(s => s.id));
  expect(ids.sort()).toEqual([...want].sort());
  expect(ids).not.toContain('flohwalzer');
  await expect(page.locator('#song')).toHaveValue('entchen');
  await expect(page.locator('#verseField')).toBeHidden();
  await expect(page.locator('#best')).toHaveText('Noch kein Bestwert für dieses Lied.');
  await page.selectOption('#song', 'alle-voegel');
  await expect(page.locator('#verseField')).toBeVisible();
  await expect(page.locator('#verse option')).toHaveText(['Strophe 1', 'Strophe 2', 'Alle Strophen']);
  await page.selectOption('#verse', 'all');
  await page.click('#level [data-level="hard"]');
  await page.reload();
  await expect(page.locator('#song')).toHaveValue('alle-voegel');
  await expect(page.locator('#verse')).toHaveValue('all');
  await expect(page.locator('#level [data-level="hard"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await settings(page)).toMatchObject({ song: 'alle-voegel', verse: 'all', level: 'hard' });
});

test('a whole round sung an octave lower scores high, keeps the best score and the recording', async ({ page }) => {
  await fakeMic(page);
  await setSettings(page, { song: 'pferdchen', speed: 150, delay: 0, melody: false, record: true });
  await page.goto('/karaoke/');
  await page.click('#btnStart');
  await expect(page.locator('#sing')).toBeVisible();
  await page.evaluate(() => window.__mic.follow(-12));
  expect(await page.evaluate(() => window.__constraints.audio)).toEqual({ echoCancellation: true, noiseSuppression: false, autoGainControl: false });
  await expect(page.locator('#singTitle')).toHaveText('Hopp, hopp, hopp, Pferdchen lauf Galopp');
  await expect(page.locator('#lyCur')).toContainText('Hopp');
  await expect(page.locator('#lyCur span.now')).toHaveCount(1, { timeout: 6000 });
  await expect(page.locator('#result')).toBeVisible({ timeout: 20000 });
  const points = Number((await page.locator('#resPoints').textContent()).replace(/\./g, ''));
  expect(points).toBeGreaterThan(7000);
  await expect(page.locator('#resRate')).toHaveText(points >= 8000 ? 'Superstar!' : 'Sehr gut!');
  await expect(page.locator('#resNote')).toHaveText('Neuer Bestwert!');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('karaoke.scores.v1')));
  expect(stored.pferdchen.best).toBe(points);
  // Recording: listen and save
  await expect(page.locator('#takeBar')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSave')]);
  expect(dl.suggestedFilename()).toMatch(/^Karaoke - Hopp, hopp, hopp, Pferdchen lauf Galopp\.(webm|ogg|m4a)$/);
  // The microphone is off again
  expect(await page.evaluate(() => window.__mic.stream.getAudioTracks()[0].readyState)).toBe('ended');
  await page.click('#btnOther');
  await expect(page.locator('#best')).toHaveText(`Bestwert: ${await page.evaluate(p => Tools.fmt(p, 0), points)} Punkte`);
});

test('silence scores nothing; stopping early does not count for the best score', async ({ page }) => {
  await fakeMic(page);
  await setSettings(page, { song: 'entchen', melody: false, record: false });
  await page.goto('/karaoke/');
  await page.click('#btnStart');
  await expect(page.locator('#countIn')).toHaveText(/^[123]$/);
  await expect(page.locator('#lyCur span.now')).toHaveCount(1, { timeout: 6000 });
  await page.click('#btnStop');
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#resPoints')).toHaveText('0');
  await expect(page.locator('#resRate')).toHaveText('Weiter üben!');
  await expect(page.locator('#resNote')).toHaveText('Vorzeitig beendet – zählt nicht für den Bestwert.');
  await expect(page.locator('#takeBar')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('karaoke.scores.v1'))).toBeNull();
  await page.click('#btnAgain');
  await expect(page.locator('#sing')).toBeVisible();
});

test('pause stops the time and the guide melody; resume goes on', async ({ page }) => {
  await fakeMic(page);
  await setSettings(page, { song: 'entchen', record: false });
  await page.goto('/karaoke/');
  await page.click('#btnStart');
  await expect(page.locator('#lyCur span.now')).toHaveCount(1, { timeout: 6000 });
  await page.click('#btnPause');
  await expect(page.locator('#btnPause')).toHaveAttribute('aria-label', 'Weiter');
  const t1 = await page.locator('#time').textContent();
  await page.waitForTimeout(1500);
  expect(await page.locator('#time').textContent()).toBe(t1);
  expect(await page.evaluate(() => Tools.diag.text())).toContain('paused');
  await page.click('#btnPause');
  await expect(page.locator('#btnPause')).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('#time')).not.toHaveText(t1);
});

test('denied microphone shows what to do and stays on the song choice', async ({ page }) => {
  await fakeMic(page);
  await page.addInitScript(() => { window.__deny = true; });
  await page.goto('/karaoke/');
  await page.click('#btnStart');
  await expect(page.locator('#err')).toHaveText(/Kein Zugriff auf das Mikrofon/);
  await expect(page.locator('#pick')).toBeVisible();
  await expect(page.locator('#btnStart')).toBeEnabled();
});

test('settings in the menu are saved', async ({ page }) => {
  await page.goto('/karaoke/');
  await openMenuAt(page, '#optMelody');
  await page.uncheck('#optMelody');
  await page.uncheck('#optRecord');
  await page.locator('#speed').fill('80');
  await expect(page.locator('#speedOut')).toHaveText('80 %');
  await page.locator('#delay').fill('200');
  await expect(page.locator('#delayOut')).toHaveText('200 ms');
  await closeMenu(page);
  expect(await settings(page)).toMatchObject({ melody: false, record: false, speed: 80, delay: 200 });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('song titles, verses and results in English', async ({ page }) => {
    await fakeMic(page);
    await setSettings(page, { song: 'alle-voegel', record: false, melody: false });
    await page.goto('/karaoke/');
    await expect(page.locator('#btnStart')).toHaveText('Sing');
    await expect(page.locator('#song option:checked')).toHaveText(await page.evaluate(() => Songs.get('alle-voegel').title.en));
    await expect(page.locator('#verse option')).toHaveText(['Verse 1', 'Verse 2', 'All verses']);
    await page.click('#btnStart');
    await page.click('#btnStop');
    await expect(page.locator('#resRate')).toHaveText('Keep practising!');
    await expect(page.locator('#resNote')).toHaveText('Ended early – does not count for the best score.');
    await switchLang(page, 'de');
    await expect(page.locator('#resRate')).toHaveText('Weiter üben!');
  });
});
