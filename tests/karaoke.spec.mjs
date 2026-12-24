// Karaoke: pitch detection (YIN) on synthetic tones, timeline from the songbook (syllables, ties, held
// syllables, lines), choosing a song, a whole round with a fake microphone that "sings" the target note
// (an octave lower – the octave must not matter), silence, stop early, pause, denied microphone, recording, English.
import { test, expect, openMenuAt, closeMenu, switchLang, pickEntry } from './helpers.mjs';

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
// A small UltraStar file (own words) and a WAV with its melody as sine tones: 300 BPM → 0.05 s per beat, gap 1 s
const US = ['#TITLE:Testlied', '#ARTIST:Niemand', '#MP3:test.wav', '#BPM:300', '#GAP:1000',
  ': 0 8 0 La', ': 10 8 2 la', '* 20 8 4 la', '- 30', ': 32 8 5 Sing', ': 42 6 7  mit', ': 48 6 7 ~', 'F 56 6 4  frei', ': 64 16 0  Ende', 'E', ''].join('\n');
function wav(seconds = 6) {
  const rate = 22050, n = rate * seconds, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 330 * i / rate) * 3000), 44 + i * 2);
  return buf;
}
const usFile = (text = US, name = 'test.txt') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') });
const wavFile = () => ({ name: 'test.wav', mimeType: 'audio/wav', buffer: wav() });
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

test('UltraStar: times, pitches, golden and free notes, held syllables, lines, encodings and errors', async ({ page }) => {
  await page.goto('/karaoke/');
  const r = await page.evaluate(us => {
    const u = Karaoke.ultrastar(us);
    const words = l => u.tl.notes.slice(l.from, l.to + 1).map(n => (n.hold ? '~' : n.text) + (n.wordEnd ? ' ' : '')).join('').trim();
    const err = txt => { try { Karaoke.ultrastar(txt); return null; } catch (e) { return e.code; } };
    const sc = new Karaoke.Scorer(u.tl, { tolerance: 1 });
    // Sing every note fully and right, except the free one
    u.tl.notes.forEach((n, i) => { if (!n.free) for (let t = n.t0 + 0.005; t < n.t1; t += 0.01) sc.feed(t, 0.01, n.midi); });
    const all = sc.points();
    const sc2 = new Karaoke.Scorer(u.tl, { tolerance: 1 });
    const gold = u.tl.notes[2]; for (let t = gold.t0 + 0.005; t < gold.t1; t += 0.01) sc2.feed(t, 0.01, gold.midi + 12);
    const cp = Uint8Array.from([...'#TITLE:Gr', 0xfc, ...'n\n#BPM:100\n: 0 4 0 Gr', 0xfc, ...'n\nE'].map(c => typeof c === 'string' ? c.charCodeAt(0) : c));
    return {
      title: u.title, artist: u.artist, media: u.media,
      notes: u.tl.notes.map(n => [+n.t0.toFixed(3), +n.t1.toFixed(3), n.midi, n.text, n.hold, n.gold, n.free]),
      lines: u.tl.lines.map(words), end: u.tl.end,
      shown: u.tl.notes.slice(u.tl.lines[1].from, u.tl.lines[1].to + 1).filter(n => !n.hold).map(n => n.text + (n.wordEnd ? ' ' : '')).join('').trim(), all, goldOnly: sc2.points(),
      goldShare: 2 * 0.4 / (0.4 + 0.4 + 0.8 + 0.4 + 0.3 + 0.3 + 0.8),
      errors: [err('#TITLE:x\n: 0 4 0 a'), err('#BPM:120\n#GAP:0\nE'), err('#BPM:120\n#RELATIVE:YES\n: 0 4 0 a')],
      cp1252: new TextDecoder('windows-1252').decode(cp)
    };
  }, US);
  expect(r.title).toBe('Testlied');
  expect(r.artist).toBe('Niemand');
  expect(r.media).toEqual({ mp3: 'test.wav', video: '', videogap: 0 });
  // t = GAP + beat × 60 / (BPM × 4); pitch 0 = C4 (MIDI 60)
  expect(r.notes).toEqual([
    [1, 1.4, 60, 'La', false, false, false], [1.5, 1.9, 62, 'la', false, false, false], [2, 2.4, 64, 'la', false, true, false],
    [2.6, 3, 65, 'Sing', false, false, false], [3.1, 3.4, 67, 'mit', false, false, false], [3.4, 3.7, 67, '', true, false, false],
    [3.8, 4.1, 64, 'frei', false, false, true], [4.2, 5, 60, 'Ende', false, false, false]]);
  expect(r.lines).toEqual(['Lalala', 'Sing mit ~ frei Ende']);
  expect(r.shown).toBe('Sing mit frei Ende');   // as the lyrics show it: the word ends before the held note
  expect(r.end).toBe(5);
  expect(r.all).toBe(10000);                                  // the free note is not needed for full points
  expect(r.goldOnly).toBe(Math.round(10000 * r.goldShare));   // golden note counts twice, octave does not matter
  expect(r.errors).toEqual(['missing-bpm', 'no-notes', 'relative']);
  expect(r.cp1252).toContain('Grün');
});

test('own song: UltraStar file and music, kept over a reload, sung to the end, closed again', async ({ page }) => {
  await fakeMic(page);
  await setSettings(page, { delay: 0, record: false });
  await page.goto('/karaoke/');
  await page.click('#source [data-source="own"]');
  await expect(page.locator('#ownDrop')).toBeVisible();
  await expect(page.locator('#btnStart')).toBeDisabled();
  await page.setInputFiles('#ownFile', [wavFile()]);
  await expect(page.locator('#ownErr')).toHaveText(/Keine Notendatei/);
  await page.setInputFiles('#ownFile', [usFile(), wavFile()]);
  await expect(page.locator('#ownTitle')).toHaveText('Testlied – Niemand');
  await expect(page.locator('#ownInfo')).toHaveText('8 Noten · 2 Zeilen · mit Musik');
  await expect(page.locator('#ownErr')).toHaveText('');
  await page.reload();
  await expect(page.locator('#ownTitle')).toHaveText('Testlied – Niemand');
  await expect(page.locator('#ownInfo')).toHaveText('8 Noten · 2 Zeilen · mit Musik');
  await expect(page.locator('#source [data-source="own"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnStart');
  await expect(page.locator('#sing')).toBeVisible();
  await page.evaluate(() => window.__mic.follow(0));
  await expect(page.locator('#singTitle')).toHaveText('Testlied – Niemand');
  await expect(page.locator('#lyCur')).toHaveText('Lalala ');
  await expect(page.locator('#result')).toBeVisible({ timeout: 15000 });
  const points = Number((await page.locator('#resPoints').textContent()).replace(/\./g, ''));
  expect(points).toBeGreaterThan(6000);
  expect(await page.evaluate(() => Tools.diag.text())).toContain('own song loaded');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('karaoke.scores.v1'))['own:Testlied – Niemand'].best)).toBe(points);
  await page.click('#btnOther');
  await page.click('#btnOwnClose');
  await expect(page.locator('#ownDrop')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Tools.keep.names())).toEqual([]);
  await page.reload();                                       // (the init script sets the settings again: songbook)
  await page.click('#source [data-source="own"]');
  await expect(page.locator('#ownDrop')).toBeVisible();
  await expect(page.locator('#ownLoaded')).toBeHidden();
});

test('own song without music plays the melody; a broken notes file says what is wrong', async ({ page }) => {
  await page.goto('/karaoke/');
  await page.click('#source [data-source="own"]');
  await page.setInputFiles('#ownFile', [usFile('#TITLE:Kaputt\n: 0 4 0 a\nE')]);
  await expect(page.locator('#ownErr')).toHaveText('In der Notendatei fehlt #BPM.');
  await expect(page.locator('#ownLoaded')).toBeHidden();
  await page.setInputFiles('#ownFile', [usFile()]);
  await expect(page.locator('#ownInfo')).toHaveText('8 Noten · 2 Zeilen · ohne Musik – die Melodie wird vorgespielt');
  await page.click('#source [data-source="book"]');
  await expect(page.locator('#song')).toBeVisible();
  await expect(page.locator('#btnStart')).toBeEnabled();
});

test('choosing song, verse and level is saved; only songs with lyrics are listed', async ({ page }) => {
  await page.goto('/karaoke/');
  await page.click('#song');
  const ids = await page.locator('dialog.picker [data-pick]').evaluateAll(os => os.map(o => o.dataset.pick));
  await page.click('dialog.picker [data-close]');
  const want = await page.evaluate(() => Songs.list.filter(s => s.lyrics.length).map(s => s.id));
  expect(ids.sort()).toEqual([...want].sort());
  expect(ids).not.toContain('flohwalzer');
  await expect(page.locator('#song')).toHaveAttribute('data-value', 'entchen');
  await expect(page.locator('#verseField')).toBeHidden();
  await expect(page.locator('#best')).toHaveText('Noch kein Bestwert für dieses Lied.');
  await pickEntry(page, '#song', 'alle-voegel');
  await expect(page.locator('#verseField')).toBeVisible();
  await expect(page.locator('#verse option')).toHaveText(['Strophe 1', 'Strophe 2', 'Alle Strophen']);
  await page.selectOption('#verse', 'all');
  await page.click('#level [data-level="hard"]');
  await page.reload();
  await expect(page.locator('#song')).toHaveAttribute('data-value', 'alle-voegel');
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
    await expect(page.locator('#song .name')).toHaveText(await page.evaluate(() => Songs.get('alle-voegel').title.en));
    await expect(page.locator('#verse option')).toHaveText(['Verse 1', 'Verse 2', 'All verses']);
    await page.click('#btnStart');
    await page.click('#btnStop');
    await expect(page.locator('#resRate')).toHaveText('Keep practising!');
    await expect(page.locator('#resNote')).toHaveText('Ended early – does not count for the best score.');
    await switchLang(page, 'de');
    await expect(page.locator('#resRate')).toHaveText('Weiter üben!');
  });
});
