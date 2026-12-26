// Liederbuch: shared song data (bars, lyrics), sheet music with scale numbers and note names, playback with
// the highlighted note, tempo, tapping a note, MIDI file, the link to the Klavier app and back, persistence.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, openMenu, openMenuAt, closeMenu, switchLang, VIEWPORTS, onDialog, pickEntry } from './helpers.mjs';

const URL_ = '/songbook/';
test.use({ viewport: VIEWPORTS.mobile });
const score = page => page.locator('#score');
const labelsOf = (page, i) => page.locator(`#score [data-i="${i}"] .abcjs-annotation`);

// The checks over every song run in groups, one test each: the song list keeps growing, a single test over all of them
// would run into the time limit on a slow runner. A group is full by the size of its scores (notes and syllables), not
// by the number of songs: the long anthems stand next to each other. The ids come from the shared song file itself.
const SONGS = (() => {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(new URL('../assets/shared/songs.js', import.meta.url), 'utf8'), sandbox);
  const words = text => text.trim().split(/\s+/).length;
  return sandbox.window.Songs.list.map(s => ({ id: s.id, size: words(s.melody) + s.lyrics.reduce((n, v) => n + v.trim().split(/[\s-]+/).length, 0) }));
})();
const SONG_IDS = SONGS.map(s => s.id);
const GROUP_SONGS = 8, GROUP_SIZE = 800;
const songGroups = [];
let groupSize = Infinity;
for (const { id, size } of SONGS) {
  if (groupSize + size > GROUP_SIZE || songGroups.at(-1).length === GROUP_SONGS) { songGroups.push([]); groupSize = 0; }
  songGroups.at(-1).push(id);
  groupSize += size;
}
const groupName = ids => `(songs ${SONG_IDS.indexOf(ids[0]) + 1}–${SONG_IDS.indexOf(ids.at(-1)) + 1} of ${SONG_IDS.length})`;

test('the song groups of the tests cover exactly the songs of the page', async ({ page }) => {
  await page.goto(URL_);
  expect(await page.evaluate(() => Songs.list.map(s => s.id))).toEqual(songGroups.flat());
  expect(SONG_IDS.length).toBeGreaterThanOrEqual(7);
});

async function pick(page, id) {
  await pickEntry(page, '#song', id);
  await expect(score(page)).toHaveAttribute('data-song', id);
}

// Layout of the drawn song: no text overlaps another in its row, the score fills the card
async function checkLayout(page, id) {
  const clash = await page.evaluate(() => {
    const rows = new Map();
    for (const tx of document.querySelectorAll('#score .abcjs-lyric, #score .abcjs-annotation')) {
      const r = tx.getBoundingClientRect();
      const key = Math.round(r.top / 3);
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push({ r, text: tx.textContent });
    }
    for (const list of rows.values()) {
      list.sort((a, b) => a.r.left - b.r.left);
      for (let i = 1; i < list.length; i++) if (list[i].r.left < list[i - 1].r.right) return `${list[i - 1].text} / ${list[i].text}`;
    }
    return null;
  });
  expect(clash, id).toBeNull();
  // The score fills the card without being shrunk below the card width
  const w = await page.evaluate(() => [document.querySelector('#score svg').getBoundingClientRect().width, document.querySelector('#score').clientWidth]);
  expect(Math.abs(w[0] - w[1]), id).toBeLessThan(2);
}

// Each song is drawn once per screen size and all its checks run on that drawing (they used to draw every song four
// times, once per check)
for (const ids of songGroups) test(`every song on a phone: bars fit the meter, each note is drawn, each verse has one syllable per note, every syllable under its own note, lyrics and numbers never overlap ${groupName(ids)}`, async ({ page }) => {
  await page.goto(URL_);
  for (const id of ids) {
    await pick(page, id);
    const info = await page.evaluate(id => {
      const s = Songs.get(id);
      const bars = Songs.bars(s);   // throws if a bar is too long or too short
      const toks = Songs.tokens(s.melody);
      const sung = toks.filter(x => x.n != null).length;
      // Syllables, "_" (held) and "*" (no text) each take one note
      const words = s.lyrics.map(v => v.trim().split(/\s+/).flatMap(w => w.split('-')));
      // A canon or accompaniment for the Klavier app must be as long as the melody (or shorter)
      const len = Songs.parts(s).map(p => p.notes.reduce((m, x) => Math.max(m, x.t + x.d), 0));
      // One text per note, one tspan per verse
      const drawn = [...document.querySelectorAll('#score .abcjs-lyric tspan')].filter(x => x.textContent.trim()).length;
      return { bars: bars.length, tokens: toks.length, sung, verses: words.map(w => w.length), len, credits: s.credits,
        drawn, want: words.flat().filter(x => x !== '_' && x !== '*').length };
    }, id);
    await expect(score(page), id).toHaveAttribute('data-notes', String(info.tokens));
    for (const n of info.verses) expect(n, id).toBe(info.sung);
    expect(Math.max(...info.len.slice(1), 0), id).toBeLessThanOrEqual(info.len[0] + 8.01);
    expect(info.credits.melody, id).toBeTruthy();
    await expect(page.locator('#where')).toHaveText(`Takt 1 / ${info.bars}`);
    expect(info.drawn, `${id}: every syllable is drawn under its own note`).toBe(info.want);
    await checkLayout(page, id);
  }
});

for (const ids of songGroups) test(`lyrics and numbers never overlap on a computer (larger notes) ${groupName(ids)}`, async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  await page.goto(URL_);
  for (const id of ids) {
    await pick(page, id);
    await checkLayout(page, id);
  }
});

test('triplets: three notes in the time of two, complete and inside a bar', async ({ page }) => {
  await page.goto(URL_);
  const r = await page.evaluate(() => {
    const bad = s => { try { Songs.tokens(s); return 'ok'; } catch (e) { return e.code; } };
    const song = Songs.get('hymne-mexiko');
    return {
      times: Songs.tokens('C4:.5t D4:.5t E4:.5t F4 G4:1t A4:1t B4:1t').map(x => [+x.t.toFixed(3), +x.d.toFixed(3), x.w || 0, x.triplet || 0]),
      codes: ['C4:.5t D4:.5t E4', 'C4:.5t D4:.5t | E4:.5t', 'C4:.5t', 'C4:t', 'C4:.5t D4:.5t E4:.5t'].map(bad),
      bars: Songs.bars(song).map(b => +b.reduce((m, x) => m + x.d, 0).toFixed(6))
    };
  });
  expect(r.times).toEqual([[0, 0.333, 0.5, 3], [0.333, 0.333, 0.5, 0], [0.667, 0.333, 0.5, 0], [1, 1, 0, 0],
    [2, 0.667, 1, 3], [2.667, 0.667, 1, 0], [3.333, 0.667, 1, 0]]);
  expect(r.codes).toEqual(['triplet', 'triplet', 'triplet', 'length', 'ok']);
  expect(r.bars).toEqual([1, 4, 4, 4, 4, 4, 4, 4, 3]);
  await pick(page, 'hymne-mexiko');
  await expect(page.locator('#score .abcjs-triplet')).toHaveCount(2);
});

test('a held note inside a word (freu-_-_-e): the next syllables stay under their own notes', async ({ page }) => {
  await page.goto(URL_);
  // A held note inside a word: "e" and "dich" stay under their notes (abcjs reads "-" after "_" as one more note)
  await pick(page, 'tochter-zion');
  // One text per sung note (empty under held notes), the first tspan is verse 1
  const under = await page.evaluate(() => [...document.querySelectorAll('#score .abcjs-lyric')].map(x => x.querySelector('tspan').textContent.trim()).slice(0, 13));
  expect(under).toEqual(['Toch-', 'ter', '', 'Zi-', 'on,', 'freu-', '', '', '', '', 'e', 'dich,', 'jauch-']);
});

test('wide screens: larger notes instead of longer lines (1.5× on a computer, 1.25× on a tablet, 1× on a phone)', async ({ page }) => {
  // drawn size of the SVG against its own coordinates (abcjs stretches it to the card)
  const grow = () => page.evaluate(() => { const s = document.querySelector('#score svg'); return s.getBoundingClientRect().width / s.viewBox.baseVal.width; });
  for (const [vp, factor] of [[VIEWPORTS.desktop, 1.5], [{ width: 768, height: 900 }, 1.25], [VIEWPORTS.mobile, 1]]) {
    await page.setViewportSize(vp);
    await page.goto(URL_);
    await expect(score(page).locator('svg')).toHaveCount(1);
    expect(Math.abs(await grow() - factor), `${vp.width} px`).toBeLessThan(0.06);
  }
});

test('scale numbers: coloured, dots for other octaves, sharps; note names in German and English', async ({ page }) => {
  await page.goto(URL_);
  await pick(page, 'entchen');
  // C D E F G … → 1 2 3 4 5, each in its own colour
  for (const [i, n] of [[0, '1'], [1, '2'], [2, '3'], [3, '4'], [4, '5']]) {
    await expect(labelsOf(page, i)).toHaveText(n);
    await expect(labelsOf(page, i)).toHaveClass(new RegExp(`deg-${n}`));
  }
  await pick(page, 'fuer-elise');
  // E5 = 3 with a dot above, D#5 = ♯2 with a dot above, C4 (token 10) = 1 without a dot
  const stacked = i => labelsOf(page, i).evaluateAll(els => els.map(e => [e.textContent, e.getBoundingClientRect().top])
    .sort((a, b) => a[1] - b[1]).map(x => x[0]));
  expect(await stacked(0)).toEqual(['•', '3']);
  expect(await stacked(1)).toEqual(['•', '♯2']);
  expect(await stacked(10)).toEqual(['1']);
  // Ode an die Freude ends a phrase on G3: dot below the 5
  await pick(page, 'ode');
  const g3 = await page.evaluate(() => Songs.tokens(Songs.get('ode').melody).findIndex(x => x.n === 55));
  expect(await stacked(g3)).toEqual(['5', '•']);
  await pick(page, 'fuer-elise');
  // A rest has no label
  await expect(page.locator('#score [data-i="9"]')).toHaveClass(/abcjs-rest/);

  await openMenuAt(page, '#labels [data-l="names"]');
  await page.click('#labels [data-l="names"]');
  await closeMenu(page);
  await expect(labelsOf(page, 1)).toHaveText('Dis');
  await expect(labelsOf(page, 5)).toHaveText('H');
  await openMenu(page);
  await switchLang(page, 'en');
  await closeMenu(page);
  await expect(labelsOf(page, 1)).toHaveText('D♯');
  await expect(labelsOf(page, 5)).toHaveText('B');
  await expect(page.locator('#songTitle')).toHaveText('Für Elise (opening)');
  await openMenuAt(page, '#labels [data-l="none"]');
  await page.click('#labels [data-l="none"]');
  await closeMenu(page);
  await expect(page.locator('#score .abcjs-annotation')).toHaveCount(0);
});

test('playback highlights the note being played, shows the bar and follows the tempo', async ({ page }) => {
  await page.clock.install();
  await page.goto(URL_);
  await pick(page, 'entchen');                           // 120 bpm: one quarter = 0.5 s
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.click('#btnPlay');
  await expect(page.locator('#btnPlay')).toHaveAttribute('data-state', 'playing');
  await page.clock.runFor(250);
  await expect(score(page)).toHaveAttribute('data-cur', '0');
  await expect(page.locator('#score [data-i="0"]')).toHaveClass(/\bcur\b/);
  await page.clock.runFor(1000);                         // 1.25 s = beat 2.5: E4 (token 2)
  await expect(score(page)).toHaveAttribute('data-cur', '2');
  await page.clock.runFor(1000);                         // 2.25 s = beat 4.5: G4 half note, bar 2
  await expect(score(page)).toHaveAttribute('data-cur', '4');
  await expect(page.locator('#where')).toHaveText('Takt 2 / 10');
  await page.click('#btnPlay');
  await expect(page.locator('#btnPlay')).toHaveAttribute('data-state', 'paused');
  expect(Number(await score(page).getAttribute('data-sounded'))).toBeGreaterThanOrEqual(5);

  // Slower: 50 % → one quarter = 1 s
  for (let i = 0; i < 5; i++) await page.click('#btnSlower');
  await expect(page.locator('#tempo')).toHaveText('50 %');
  await expect(page.locator('#btnSlower')).toBeDisabled();
  await page.click('#btnRestart');
  await expect(score(page)).toHaveAttribute('data-cur', '-1');
  await page.click('#btnPlay');
  await page.clock.runFor(1500);                         // beat 1.5: D4 (token 1)
  await expect(score(page)).toHaveAttribute('data-cur', '1');
  await page.click('#btnPlay');
  await page.reload();
  await expect(page.locator('#tempo')).toHaveText('50 %');
  await expect(score(page)).toHaveAttribute('data-song', 'entchen');
});

test('playing: the pause icon is set once and not again with every bar (it would blink)', async ({ page }) => {
  await page.clock.install();
  await page.goto(URL_);
  await pick(page, 'entchen');
  await page.click('#btnPlay');
  await expect(page.locator('#playIcon use')).toHaveAttribute('href', /#player-pause$/);
  await page.evaluate(() => {
    window.__iconChanges = 0;
    new MutationObserver(list => { window.__iconChanges += list.length; })
      .observe(document.getElementById('btnPlay'), { subtree: true, attributes: true, attributeFilter: ['href', 'aria-label', 'title'] });
  });
  await page.clock.runFor(4500);                         // 120 bpm: bar 3
  await expect(page.locator('#where')).toHaveText('Takt 3 / 10');
  expect(await page.evaluate(() => window.__iconChanges)).toBe(0);
});

test('tap a note: playback jumps there', async ({ page }) => {
  await page.goto(URL_);
  await pick(page, 'haenschen');
  await page.locator('#score [data-i="8"] .abcjs-notehead').click();   // bar 3
  await expect(score(page)).toHaveAttribute('data-cur', '8');
  await expect(page.locator('#where')).toHaveText('Takt 3 / 16');
});

test('MIDI file: the song with its extra parts, which the Klavier app opens', async ({ page }) => {
  await page.goto(URL_);
  await pick(page, 'jakob');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnMidi')]);
  expect(download.suggestedFilename()).toBe('jakob.mid');
  const bytes = await (await download.createReadStream()).toArray().then(c => Buffer.concat(c));
  expect(bytes.subarray(0, 4).toString()).toBe('MThd');
  expect(bytes.readUInt16BE(10)).toBe(3);                // tempo track + melody + canon voice
  await page.goto('/piano/');
  await page.setInputFiles('#file', { name: 'jakob.mid', mimeType: 'audio/midi', buffer: bytes });
  await openMenuAt(page, '#songInfo');
  // 32 notes per voice; 16 bars (8 + 2 later for the canon … ) at 108 bpm
  await expect(page.locator('#songInfo')).toHaveText('0:22 · 64 Noten · 2 Spuren');
  await expect(page.locator('#parts li')).toHaveText(['Spur 1 · Stimme 1 (32 Noten)', 'Spur 2 · Stimme 2 (Kanon) (32 Noten)']);
  await page.evaluate(() => localStorage.clear());
});

test('Im Klavier üben: opens the song in the Klavier app, which links back to its notes', async ({ page }) => {
  await page.goto(URL_);
  await pick(page, 'jakob');
  await expect(page.locator('#toPiano')).toHaveAttribute('href', '../piano/?song=jakob');
  await page.click('#toPiano');
  await expect(page.locator('#songName')).toHaveText('Bruder Jakob');
  await expect(page).toHaveURL(/\/piano\/$/);            // the parameter is removed again
  await openMenuAt(page, '#parts li');
  await expect(page.locator('#parts li')).toHaveText(['Stimme 1 (32 Noten)', 'Stimme 2 (Kanon) (32 Noten)']);
  // All songbook songs are in the menu, the open one is marked
  await expect(page.locator('#songPick .name')).toHaveText('Bruder Jakob');
  await page.click('#songPick');
  await expect(page.locator('dialog.picker [data-pick]')).toHaveCount(await page.evaluate(() => Songs.list.length));
  await expect(page.locator('dialog.picker [aria-current="true"] .name')).toHaveText('Bruder Jakob');
  await page.click('dialog.picker [data-pick="stille-nacht"]');
  await expect(page.locator('#songName')).toHaveText('Stille Nacht');
  await openMenuAt(page, '#toSongbook');
  await expect(page.locator('#toSongbook')).toHaveAttribute('href', '../songbook/?song=stille-nacht');
  await page.click('#toSongbook');
  await expect(page.locator('#songTitle')).toHaveText('Stille Nacht');
  await expect(page.locator('#credits')).toHaveText('EG 46 · Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816) · gemeinfrei');
  await expect(page.locator('#song')).toHaveAttribute('data-value', 'stille-nacht');
  await page.evaluate(() => localStorage.clear());
});

test.describe('choosing a song', () => {
  const names = page => page.locator('dialog.picker [data-pick] .name');
  const search = page => page.locator('dialog.picker input[type="search"]');

  test('categories: all songs in groups, one category, the open song is marked', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#song')).toHaveText('Alle meine EntchenKinderlieder');
    await page.click('#song');
    await expect(page.locator('dialog.picker h2')).toHaveText('Lied wählen');
    await expect(names(page)).toHaveCount(SONG_IDS.length);
    await expect(page.locator('dialog.picker .picker-count')).toHaveText(`${SONG_IDS.length} Lieder`);
    await expect(page.locator('dialog.picker h3')).toHaveText(await page.evaluate(() => Songs.groups.map(g => g.title.de)));
    await expect(page.locator('dialog.picker [aria-current="true"] .name')).toHaveText('Alle meine Entchen');
    await page.click('dialog.picker [data-cat="anthems"]');
    await expect(page.locator('dialog.picker [data-cat="anthems"]')).toHaveAttribute('aria-pressed', 'true');
    const want = await page.evaluate(() => Songs.list.filter(s => s.group === 'anthems').map(s => s.title.de));
    expect(want.length).toBeGreaterThanOrEqual(8);
    await expect(names(page)).toHaveText(want);
    await page.click('dialog.picker [data-pick="hymne-niederlande"]');
    await expect(page.locator('#songTitle')).toHaveText('Wilhelmus');
    await expect(page.locator('#song')).toHaveText('WilhelmusNationalhymnen');
    await expect(page.locator('#credits')).toHaveText('Niederlande · Melodie: Adriaen Valerius (1626) · Text: überliefert · gemeinfrei');
    await page.reload();
    await expect(page.locator('#songTitle')).toHaveText('Wilhelmus');
  });

  test('search: title without umlauts, other language, country, composer, EG number, words across syllables', async ({ page }) => {
    await page.goto(URL_);
    await page.click('#song');
    for (const [q, first] of [['grosser gott', 'Großer Gott, wir loben dich'], ['froehliche', null], ['silent night', 'Stille Nacht'],
      ['Niederlande', 'Wilhelmus'], ['germany', 'Einigkeit und Recht und Freiheit'], ['haydn', 'Einigkeit und Recht und Freiheit'],
      ['EG 46', 'Stille Nacht'], ['twilights last', 'The Star-Spangled Banner'], ['Getrouwe', 'Wilhelmus'],
      ['gloire est arrive', 'La Marseillaise'], ['Belgien', 'La Brabançonne'], ['England', 'God Save the King'],
      ['South Africa', 'Nkosi Sikelel’ iAfrika'], ['Spanien', 'Marcha Real']]) {
      await search(page).fill(q);
      if (first) await expect(names(page).first(), q).toHaveText(first);
      else await expect(names(page), q).toHaveCount(0);
    }
    await expect(page.locator('dialog.picker h3')).toHaveCount(0);
    // Hits in the title come before hits in the lyrics
    await search(page).fill('vogel');
    await expect(names(page).first()).toHaveText(/V[oö]gel/);
    await search(page).fill('xyzxyz');
    await expect(page.locator('dialog.picker .picker-count')).toHaveText('Kein Lied gefunden.');
    // The category narrows the search; Enter takes the only hit
    await search(page).fill('king');
    await page.click('dialog.picker [data-cat="anthems"]');
    await expect(names(page)).toHaveText(['God Save the King']);
    await search(page).press('Enter');
    await expect(page.locator('dialog.picker')).toBeHidden();
    await expect(page.locator('#songTitle')).toHaveText('God Save the King');
    // The next time it starts fresh
    await page.click('#song');
    await expect(search(page)).toHaveValue('');
    await expect(names(page)).toHaveCount(SONG_IDS.length);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.picker')).toBeHidden();
    await expect(page.locator('#song')).toBeFocused();
  });

  const FAV = 'tools.song-favorites.v1';
  const star = (page, id) => page.locator(`dialog.picker [data-fav="${id}"]`);
  const favChip = page => page.locator('dialog.picker .chips button', { hasText: 'Favoriten' });
  const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), FAV);

  test('favourites: a star per song, a category after "all", removing keeps the row until the list is shown again', async ({ page }) => {
    await page.goto(URL_);
    await page.click('#song');
    await expect(favChip(page)).toHaveCount(0);
    await expect(star(page, 'stille-nacht')).toHaveAccessibleName('Favorit: Stille Nacht');
    await star(page, 'stille-nacht').click();
    await star(page, 'jakob').click();
    await expect(star(page, 'stille-nacht')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('dialog.picker')).toBeVisible();                       // a star does not choose the song
    await expect(page.locator('#songTitle')).toHaveText('Alle meine Entchen');
    expect(await stored(page)).toEqual(['stille-nacht', 'jakob']);
    await expect(page.locator('dialog.picker .chips button').nth(1)).toHaveText('Favoriten');
    await favChip(page).click();
    await expect(names(page)).toHaveText(['Bruder Jakob', 'Stille Nacht']);           // order of the book
    await expect(page.locator('dialog.picker .picker-count')).toHaveText('2 Lieder');
    await search(page).fill('nacht');
    await expect(names(page)).toHaveText(['Stille Nacht']);
    await search(page).fill('');
    // Both stars off by mistake: the rows stay, one tap brings a star back
    await star(page, 'jakob').click();
    await star(page, 'stille-nacht').click();
    expect(await stored(page)).toEqual([]);
    await expect(names(page)).toHaveCount(2);
    await expect(favChip(page)).toHaveAttribute('aria-pressed', 'true');
    await star(page, 'stille-nacht').click();
    await page.click('dialog.picker [data-cat="all"]');
    await favChip(page).click();
    await expect(names(page)).toHaveText(['Stille Nacht']);
    await page.click('dialog.picker [data-pick="stille-nacht"]');
    await expect(page.locator('#songTitle')).toHaveText('Stille Nacht');
    await page.reload();
    await page.click('#song');
    await expect(star(page, 'stille-nacht')).toHaveAttribute('aria-pressed', 'true');
    await page.click('dialog.picker [data-close]');
    await openMenu(page);
    await switchLang(page, 'en');
    await closeMenu(page);
    await page.click('#song');
    await expect(star(page, 'stille-nacht')).toHaveAccessibleName('Favourite: Silent Night');
    await expect(page.locator('dialog.picker .chips button').nth(1)).toHaveText('Favourites');
  });

  test('favourites are the same in Liederbuch, Karaoke and Klavier; one that an app does not list is not shown there', async ({ page }) => {
    await page.addInitScript(k => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem(k, '["u-own-song"]'); } }, FAV);
    await page.goto('/karaoke/');
    await page.click('#song');
    await expect(favChip(page)).toHaveCount(0);
    await star(page, 'stille-nacht').click();
    expect(await stored(page)).toEqual(['u-own-song', 'stille-nacht']);
    await page.goto('/piano/');
    await openMenuAt(page, '#songPick');
    await page.click('#songPick');
    await favChip(page).click();
    await expect(names(page)).toHaveText(['Stille Nacht']);
    await star(page, 'stille-nacht').click();
    await page.goto(URL_);
    await page.click('#song');
    await expect(star(page, 'stille-nacht')).toHaveAttribute('aria-pressed', 'false');
    expect(await stored(page)).toEqual(['u-own-song']);
  });

  test('broken stored favourites: the list opens and a star works again', async ({ page }) => {
    await page.addInitScript(k => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem(k, '{"a":1}'); } }, FAV);
    await page.goto(URL_);
    await page.click('#song');
    await star(page, 'stille-nacht').click();
    expect(await stored(page)).toEqual(['stille-nacht']);
  });

  for (const scheme of ['light', 'dark']) test(`the open sheet: accessible, big targets, nothing wider than the phone (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(URL_);
    await page.click('#song');
    await star(page, 'stille-nacht').click();
    const small = await page.locator('dialog.picker button').evaluateAll(bs => bs.filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent));
    expect(small).toEqual([]);
    expect(await page.evaluate(() => { const b = document.querySelector('dialog.picker .dialog-body'); return b.scrollWidth - b.clientWidth; })).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include('dialog.picker').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map(v => v.id)).toEqual([]);
  });
});

test('Wilhelmus: the meter changes to 3/4 in the middle – in the bars, the sheet music and the MIDI file', async ({ page }) => {
  await page.goto(URL_);
  await pick(page, 'hymne-niederlande');
  const r = await page.evaluate(() => {
    const b = Songs.bars(Songs.get('hymne-niederlande')).map(x => x.reduce((m, y) => m + y.d, 0));
    const bad = m => { try { Songs.bars({ id: 'x', meter: '4/4', melody: m }); return 'ok'; } catch (e) { return e.code; } };
    return { b, inside: bad('C4:2 [3/4] C4:2'), start: bad('C4:4 | [3/4] C4:3 | D4:3'), nonsense: bad('[3/5] C4:4') };
  });
  expect(r.b).toEqual([1, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2]);
  expect(r).toMatchObject({ inside: 'bar', start: 'ok', nonsense: 'note' });
  await expect(page.locator('#score .abcjs-time-signature')).toHaveCount(2);
  const down = page.waitForEvent('download');
  await page.click('#btnMidi');
  const bytes = [...readFileSync(await (await down).path())];
  const sigs = bytes.flatMap((x, i) => x === 0xff && bytes[i + 1] === 0x58 && bytes[i + 2] === 4 ? [[bytes[i + 3], 2 ** bytes[i + 4]]] : []);
  expect(sigs).toEqual([[4, 4], [3, 4]]);
});

test('credits: folk songs, one author for both, songs without lyrics', async ({ page }) => {
  await page.goto(URL_);
  await expect(page.locator('#credits')).toHaveText('Volkslied · gemeinfrei');
  await pick(page, 'jingle-bells');
  await expect(page.locator('#credits')).toHaveText('Melodie und Text: James Lord Pierpont (1857) · gemeinfrei');
  await pick(page, 'haenschen');
  await expect(page.locator('#credits')).toHaveText('Melodie: Volksweise · Text: Franz Wiedemann (1860) · gemeinfrei');
  await pick(page, 'fuer-elise');
  await expect(page.locator('#credits')).toHaveText('Melodie: Ludwig van Beethoven (1810) · ohne Text · gemeinfrei');
  await expect(page.locator('#score .abcjs-lyric')).toHaveCount(0);
  // Hymns from the Evangelisches Gesangbuch: its number first
  await pick(page, 'nun-danket');
  await expect(page.locator('#credits')).toHaveText('EG 321 · Melodie: Johann Crüger (1647) · Text: Martin Rinckart (1636) · gemeinfrei');
  await pick(page, 'wer-nur-den-lieben-gott');
  await expect(page.locator('#credits')).toHaveText('EG 369 · Melodie und Text: Georg Neumark (1657) · gemeinfrei');
});

test('wide screen: several bars per line, the layout follows the width', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop || { width: 1280, height: 800 });
  await page.goto(URL_);
  await pick(page, 'haenschen');
  const wide = Number(await score(page).getAttribute('data-lines'));
  expect(wide).toBeLessThanOrEqual(5);
  await page.setViewportSize({ width: 375, height: 740 });
  await expect.poll(async () => Number(await score(page).getAttribute('data-lines'))).toBeGreaterThan(wide);
});

test.describe('own songs', () => {
  const KUCKUCK = `X:1
T:Kuckuck
C:trad.
M:3/4
L:1/4
Q:1/4=120
K:F
C|A F2|A F2-|F G/A/ B|c2 z|]
w:Kuck-uck, Kuck-uck_ ruft's aus dem Wald
w:zwei-te Stro-phe, hier *
X:2
T:Noch eins
K:C
CDEF|
`;

  async function newSong(page) {
    await openMenuAt(page, '#btnNew');
    await page.click('#btnNew');
    await expect(page.locator('#editor')).toBeVisible();
  }

  test('type in a song: checks while typing, saves, survives a reload, edit and delete', async ({ page }) => {
    await page.goto(URL_);
    await newSong(page);
    await expect(page.locator('#edHead')).toHaveText('Neues Lied');
    await expect(page.locator('#edDelete')).toBeHidden();
    await page.fill('#edName', 'Mein Lied');
    await page.fill('#edMelody', 'C4 D4 E4 | F4:2 G4:2');
    await expect(page.locator('#edCheck')).toHaveText('Takt 1 hat 3 Schläge, erwartet 4.');
    await page.fill('#edMelody', 'C4 D4 E4 F4:.5 X4');
    await expect(page.locator('#edCheck')).toHaveText(/Note 5 \(„X4“\) ist unbekannt/);
    await page.fill('#edMelody', 'C4 D4 E4 F4:2 G4:2');
    await expect(page.locator('#edCheck')).toHaveText('Note 4 reicht über das Ende von Takt 1 – teilen und mit ~ verbinden.');
    await page.fill('#edMelody', 'C4 D4 E4 F4:1~ | F4 G4:2 r | E4:2.5 r:.5');
    await page.fill('#edLyrics', 'Das ist _ mein Lied _ so\n\nzwei-te Stro-phe');
    await expect(page.locator('#edCheck')).toHaveText('✓ 3 Takte, 7 Noten\nStrophe 2: 4 Silben für 7 Noten');
    await page.fill('#edBy', 'Ich');
    await page.click('#edSave');
    await expect(page.locator('#editor')).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('„Mein Lied“ gespeichert');
    await expect(page.locator('#songTitle')).toHaveText('Mein Lied');
    await expect(page.locator('#credits')).toHaveText('eigenes Lied · Melodie: Ich');
    await expect(score(page)).toHaveAttribute('data-notes', '9');
    await page.click('#song');
    await expect(page.locator('dialog.picker [data-cat="own"]')).toHaveText('Eigene Lieder');
    await page.click('dialog.picker [data-cat="own"]');
    await expect(page.locator('dialog.picker [data-pick] .name')).toHaveText(['Mein Lied']);
    await page.click('dialog.picker [data-close]');
    await expect(page.locator('#btnEdit')).toHaveText('Bearbeiten');

    await page.reload();
    await expect(page.locator('#songTitle')).toHaveText('Mein Lied');
    await page.click('#btnEdit');
    await expect(page.locator('#edHead')).toHaveText('Lied bearbeiten');
    await expect(page.locator('#edMelody')).toHaveValue('C4 D4 E4 F4:1~ | F4 G4:2 r | E4:2.5 r:.5');
    await page.fill('#edName', 'Mein neues Lied');
    await page.click('#edSave');
    await expect(page.locator('#song')).toHaveAttribute('data-value', /^u-/);
    await expect(page.locator('#song .name')).toHaveText('Mein neues Lied');
    await page.click('#song');
    await expect(page.locator('dialog.picker [data-pick]')).toHaveCount(await page.evaluate(() => Songs.list.length + 1));
    // An own song can be a favourite; deleting it takes it off the list
    await page.locator('dialog.picker li', { hasText: 'Mein neues Lied' }).locator('[data-fav]').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tools.song-favorites.v1')))).toEqual([expect.stringMatching(/^u-/)]);
    await page.click('dialog.picker [data-close]');

    await page.click('#btnEdit');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#edDelete');
    await expect(page.locator('#toast')).toHaveText('„Mein neues Lied“ gelöscht');
    await expect(page.locator('#songTitle')).toHaveText('Alle meine Entchen');
    await page.click('#song');
    await expect(page.locator('dialog.picker [data-cat]').first()).toHaveText('Alle');
    await expect(page.locator('dialog.picker [data-cat="own"]')).toHaveCount(0);
    await page.click('dialog.picker [data-close]');
    expect(await page.evaluate(() => localStorage.getItem('songbook.songs.v1'))).toBe('[]');
    expect(await page.evaluate(() => localStorage.getItem('tools.song-favorites.v1'))).toBe('[]');
  });

  test('a tied note sounds once, for both lengths', async ({ page }) => {
    await page.clock.install();
    await page.goto(URL_);
    await newSong(page);
    await page.fill('#edName', 'Haltebogen');
    await page.fill('#edBpm', '60');
    await page.fill('#edMelody', 'C4:4~ | C4 E4:3');
    await page.click('#edSave');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.click('#btnPlay');
    await page.clock.runFor(4500);                       // beat 4.5: the tied C is still on, E not yet
    await expect(score(page)).toHaveAttribute('data-cur', '1');
    await page.clock.runFor(4000);
    expect(await score(page).getAttribute('data-sounded')).toBe('2');
  });

  test('copy of a book song becomes an own song', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#btnEdit')).toHaveText('Als eigenes Lied bearbeiten');
    await page.click('#btnEdit');
    await expect(page.locator('#edHead')).toHaveText('Kopie als eigenes Lied');
    await expect(page.locator('#edName')).toHaveValue('Alle meine Entchen (Kopie)');
    await expect(page.locator('#edBy')).toHaveValue('Volksweise');
    await expect(page.locator('#edCheck')).toHaveText('✓ 10 Takte, 27 Noten');
    await page.click('#edSave');
    await expect(page.locator('#songTitle')).toHaveText('Alle meine Entchen (Kopie)');
    await expect(score(page)).toHaveAttribute('data-notes', '27');
    expect(await page.evaluate(() => Songs.get('entchen').title.de)).toBe('Alle meine Entchen');
  });

  test('triplets from ABC: kept as triplets, drawn with a 3 and saved; an incomplete one is reported', async ({ page }) => {
    await page.goto(URL_);
    await openMenuAt(page, '#abcFile');
    // Eighths, a quarter with an eighth, and one with a rest
    const abc = 'X:1\nT:Triolen\nM:4/4\nL:1/8\nK:C\n(3CDE F2 (3:2:2G2A c2|(3CzE F2 G4|\n';
    await page.setInputFiles('#abcFile', { name: 'triolen.abc', mimeType: 'text/plain', buffer: Buffer.from(abc) });
    await expect(page.locator('#edMelody')).toHaveValue('C4:.5t D4:.5t E4:.5t F4 G4:1t A4:.5t C5 | C4:.5t r:.5t E4:.5t F4 G4:2');
    await expect(page.locator('#toast')).not.toContainText('gerundet');
    await expect(page.locator('#edCheck')).toContainText('2 Takte, 11 Noten');
    await page.click('#edSave');
    await expect(page.locator('#songTitle')).toHaveText('Triolen');
    await expect(score(page)).toHaveAttribute('data-notes', '12');
    await expect(page.locator('#score .abcjs-triplet')).toHaveCount(3);
    await page.click('#btnEdit');
    await page.fill('#edMelody', 'C4:.5t D4:.5t E4 F4 G4');
    await expect(page.locator('#edCheck')).toContainText('Die Triole ab Note 1 ist nicht vollständig');
    await page.click('#edCancel');
  });

  test('ABC file: key signature, ties, upbeat, lyrics and the first tune only', async ({ page }) => {
    await page.goto(URL_);
    await openMenuAt(page, '#abcFile');
    await page.setInputFiles('#abcFile', { name: 'kuckuck.abc', mimeType: 'text/plain', buffer: Buffer.from(KUCKUCK) });
    await expect(page.locator('#editor')).toBeVisible();
    await expect(page.locator('#message')).toContainText('ABC übernommen');
    await expect(page.locator('#message')).toContainText('mehrere Lieder');
    await expect(page.locator('#edName')).toHaveValue('Kuckuck');
    await expect(page.locator('#edMeter')).toHaveValue('3/4');
    await expect(page.locator('#edUpbeat')).toHaveValue('1');
    await expect(page.locator('#edBpm')).toHaveValue('120');
    await expect(page.locator('#edBy')).toHaveValue('trad.');
    // B in F major is B flat; F2- ties into the next bar
    await expect(page.locator('#edMelody')).toHaveValue('C4 | A4 F4:2 | A4 F4:2~ | F4 G4:.5 A4:.5 Bb4 | C5:2 r');
    // A tied note has no syllable in ABC: it holds the one before ("hier" over F2-|F)
    await expect(page.locator('#edLyrics')).toHaveValue("Kuck-uck, Kuck-uck _ ruft's aus dem Wald\n\nzwei-te Stro-phe, hier _");
    await expect(page.locator('#edCheck')).toHaveText('✓ 5 Takte, 10 Noten\nStrophe 1: 9 Silben für 10 Noten\nStrophe 2: 6 Silben für 10 Noten');
    await page.click('#edSave');
    await expect(page.locator('#songTitle')).toHaveText('Kuckuck');
    await expect(score(page)).toHaveAttribute('data-notes', '11');
    await expect(labelsOf(page, 8)).toHaveText('♭7');

    // Pasted ABC text in the editor; a broken one gives a message
    await page.click('#btnEdit');
    await page.click('#edAbcBox summary');
    await page.fill('#edAbc', 'nur Text');
    await page.click('#edAbcApply');
    await expect(page.locator('#message')).toHaveText('Im ABC-Text wurde kein Lied gefunden.');
    await page.fill('#edAbc', 'X:1\nT:Zwei Stimmen\nM:2/4\nL:1/8\nK:G\nV:1\nfg [ab]c|\nV:2\nDD DD|\n');
    await page.click('#edAbcApply');
    await expect(page.locator('#edMelody')).toHaveValue('F#5:.5 G5:.5 B5:.5 C5:.5');
    await expect(page.locator('#message')).toContainText('oberste Stimme');
    await expect(page.locator('#message')).toContainText('höchste Ton');
    await page.click('#edCancel');
  });

  test('own song in the Klavier app (via the address), also after a reload', async ({ page }) => {
    await page.goto(URL_);
    await newSong(page);
    await page.fill('#edName', 'Für das Klavier');
    await page.fill('#edMelody', 'C4 E4 G4 C5 | G4:2~ G4:2');
    await page.click('#edSave');
    await expect(page.locator('#toPiano')).toHaveAttribute('href', /^\.\.\/piano\/#song=[\w-]+$/);
    await page.click('#toPiano');
    await expect(page.locator('#songName')).toHaveText('Für das Klavier');
    await expect(page).toHaveURL(/\/piano\/$/);
    await openMenuAt(page, '#parts li');
    await expect(page.locator('#parts li')).toHaveText(['Melodie (5 Noten)']);   // the tied G sounds once
    await closeMenu(page);
    await page.reload();
    await expect(page.locator('#songName')).toHaveText('Für das Klavier');
    await page.goto('/piano/?link=1#song=kaputt');
    await expect(page.locator('#message')).toHaveText('Das Lied aus dem Link lässt sich nicht öffnen.');
    await page.evaluate(() => localStorage.clear());
  });

  test('broken stored songs are left out, the backup contains the own songs', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('songbook.songs.v1', JSON.stringify([
        { id: 'u-ok', title: 'Gut', meter: '4/4', bpm: 90, upbeat: 0, melody: 'C4:4', lyrics: [], by: '', words: '' },
        { id: 'u-bad', title: 'Kaputt', meter: '4/4', bpm: 90, melody: 'C4:5' },
        { id: 'x', title: 'Falsche ID', meter: '4/4', bpm: 90, melody: 'C4:4' },
      ]));
      localStorage.setItem('songbook.settings.v1', JSON.stringify({ song: 'u-bad' }));
    });
    await page.goto(URL_);
    await expect(page.locator('#songTitle')).toHaveText('Alle meine Entchen');
    await page.click('#song');
    await expect(page.locator('dialog.picker [data-cat="own"]')).toHaveText('Eigene Lieder');
    await page.click('dialog.picker [data-cat="own"]');
    await expect(page.locator('dialog.picker [data-pick] .name')).toHaveText(['Gut']);
    await page.click('dialog.picker [data-close]');
  });
});

test('link buttons look like the other buttons: text centred, no underline', async ({ page }) => {
  await page.goto(URL_);
  const [link, btn] = await Promise.all(['#toPiano', '#btnMidi'].map(sel => page.locator(sel).evaluate(el => {
    const r = el.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(el);
    const tr = range.getBoundingClientRect();
    return { mid: (tr.top + tr.bottom) / 2 - (r.top + r.bottom) / 2, deco: getComputedStyle(el).textDecorationLine };
  })));
  expect(Math.abs(link.mid)).toBeLessThan(1.5);
  expect(Math.abs(btn.mid)).toBeLessThan(1.5);
  expect(link.deco).toBe('none');
});
