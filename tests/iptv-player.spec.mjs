// IPTV player: playlists, channels, playback (browser's own HLS player and hls.js), favourites, own channels –
// from stand-in servers (tests/iptv-mock.mjs).
import { test, expect, openMenuAt, closeMenu, switchLang, onDialog, pickEntry } from './helpers.mjs';
import { LIST_ORIGIN, NOCORS_ORIGIN, TV_ORIGIN, SUGGEST_DE, IPTV_PROBLEMS, PLAYLIST, mockIptv } from './iptv-mock.mjs';

const URL_ = '/iptv-player/';
const names = page => page.locator('#chs .name');
const row = (page, name) => page.locator('#chs > li').filter({ has: page.locator('.name', { hasText: name }) });
const video = page => page.evaluate(() => { const v = document.getElementById('video'); return { t: v.currentTime, paused: v.paused, src: v.getAttribute('src'), ready: v.readyState }; });
const playing = page => expect.poll(async () => { const v = await video(page); return !v.paused && v.t > 0.2; }, { timeout: 15000 }).toBe(true);

async function addList(page, url) {
  if (!(await page.locator('#setupCard').isVisible())) {
    await openMenuAt(page, '#btnNew');
    await page.click('#btnNew');
  }
  await page.fill('#plUrl', url);
  await page.click('#btnAdd');
}
// The browser's own HLS player off: hls.js has to do it (Firefox, older Chrome)
const withoutNativeHls = page => page.addInitScript(() => {
  const orig = HTMLMediaElement.prototype.canPlayType;
  HTMLMediaElement.prototype.canPlayType = function (type) { return /mpegurl/i.test(type) ? '' : orig.call(this, type); };
});

test.use({ allowedProblems: IPTV_PROBLEMS });

test.describe('iptv-player', () => {
  test('own playlist: channels with categories, http ones left out – one GET without cookies, no logos, no stream yet', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    await expect(page.locator('#setupCard')).toBeVisible();
    await expect(page.locator('#listCard')).toBeHidden();
    await expect(page.locator('#suggest button')).toHaveText(['Deutschland', 'Österreich', 'Schweiz', 'Deutschsprachig', 'Nachrichten', 'Großbritannien', 'USA', 'Free-TV (weltweit)']);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await expect(page.locator('#listTitle')).toHaveText('lists.example.test – tv');
    await expect(page.locator('#setupCard')).toBeHidden();
    await expect(names(page)).toHaveText(['Erstes Testprogramm (1080p)', 'Sport, live', 'Kaputter Sender [Geo-blocked]', 'Relativ']);
    await expect(page.locator('#chs .meta')).toHaveText(['Nachrichten', 'Sport', 'Nachrichten']);
    await expect(row(page, 'Erstes').locator('.badge')).toHaveText('ET');
    await expect(page.locator('#status')).toContainText('4 Sender · aktualisiert');
    await expect(page.locator('#status')).toContainText('1 Sender mit http:// ausgeblendet');
    await expect(page.locator('#groupSel')).toHaveText('Alle Kategorien4 Sender');
    await page.click('#groupSel');
    await expect(page.locator('dialog.picker .picker-list .open')).toHaveText(['Alle Kategorien4 Sender', 'Nachrichten2 Sender', 'Sport1 Sender', 'Ohne Kategorie1 Sender']);
    await page.keyboard.press('Escape');
    // Only one list: no choice of list; the player waits for a tap
    await expect(page.locator('#listSelField')).toBeHidden();
    await expect(page.locator('#playerCard')).toBeHidden();
    expect(seen.lists).toEqual([{ url: `${LIST_ORIGIN}/tv.m3u`, cookie: null, referer: null }]);
    expect(seen.streams).toEqual([]);
    expect(seen.other).toEqual([]);
    // The same list again: refused
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await expect(page.locator('#addError')).toHaveText('Diese Playlist ist schon in der Liste.');
    expect(seen.lists).toHaveLength(1);
  });

  test('search and category filter the list', async ({ page }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await pickEntry(page, '#groupSel', 'Nachrichten');
    await expect(names(page)).toHaveText(['Erstes Testprogramm (1080p)', 'Kaputter Sender [Geo-blocked]']);
    await page.click('#groupSel');
    await page.getByRole('dialog').getByRole('searchbox').fill('ohne');
    await page.getByRole('dialog').getByRole('button', { name: 'Ohne Kategorie' }).click();
    await expect(page.locator('#groupSel .name')).toHaveText('Ohne Kategorie');
    await expect(names(page)).toHaveText(['Relativ']);
    await pickEntry(page, '#groupSel', '');
    await page.fill('#q', 'sport LIVE');
    await expect(names(page)).toHaveText(['Sport, live']);
    await page.fill('#q', 'live spört');
    await expect(names(page)).toHaveText(['Sport, live']);
    await page.fill('#q', 'nichts da');
    await expect(page.locator('#chsEmpty')).toHaveText('Kein Sender passt zur Suche.');
    // The category is remembered
    await page.fill('#q', '');
    await pickEntry(page, '#groupSel', 'Sport');
    await page.reload();
    await expect(names(page)).toHaveText(['Sport, live']);
  });

  test('play with the browser\'s own HLS player, next and previous channel, a dead channel and retry', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await row(page, 'Erstes').locator('.open').click();
    await expect(page.locator('#playerCard')).toBeVisible();
    await expect(page.locator('#nowTitle')).toHaveText('Erstes Testprogramm (1080p)');
    await playing(page);
    await expect(page.locator('#nowSub')).toHaveText('Läuft · Nachrichten');
    await expect(page.locator('#screenMsg')).toBeHidden();
    await expect(row(page, 'Erstes')).toHaveAttribute('aria-current', 'true');
    expect((await video(page)).src).toBe(`${TV_ORIGIN}/eins/index.m3u8`);
    expect(seen.streams[0]).toBe(`${TV_ORIGIN}/eins/index.m3u8`);

    await page.click('#btnNext');
    await expect(page.locator('#nowTitle')).toHaveText('Sport, live');
    await playing(page);
    await expect(row(page, 'Erstes')).not.toHaveAttribute('aria-current', 'true');
    await expect(row(page, 'Sport')).toHaveAttribute('aria-current', 'true');

    await page.click('#btnNext');
    await expect(page.locator('#nowTitle')).toHaveText('Kaputter Sender [Geo-blocked]');
    await expect(page.locator('#msgText')).toContainText('Der Sender lässt sich nicht abspielen', { timeout: 15000 });
    await expect(page.locator('#btnRetry')).toBeVisible();
    await expect(page.locator('#msgIcon')).toBeVisible();
    await expect(page.locator('#btnPip')).toBeDisabled();
    const before = seen.streams.filter(u => u.includes('/dead/')).length;
    await page.click('#btnRetry');
    await expect(page.locator('#btnRetry')).toBeVisible({ timeout: 15000 });
    await expect.poll(() => seen.streams.filter(u => u.includes('/dead/')).length).toBeGreaterThan(before);

    // Back wraps around: from the first to the last channel (a WebM file, relative address)
    await page.click('#btnPrev');
    await page.click('#btnPrev');
    await expect(page.locator('#nowTitle')).toHaveText('Erstes Testprogramm (1080p)');
    await page.click('#btnPrev');
    await expect(page.locator('#nowTitle')).toHaveText('Relativ');
    await playing(page);
    expect((await video(page)).src).toBe(`${LIST_ORIGIN}/clips/clip.webm`);

    await page.click('#btnStop');
    await expect(page.locator('#msgText')).toHaveText('Antippen zum Abspielen');
    await expect(page.locator('#btnPlay')).toBeVisible();
    expect((await video(page)).src).toBeNull();
  });

  test('hls.js plays where the browser cannot – and says so when the stream server allows no CORS', async ({ page }) => {
    await withoutNativeHls(page);
    await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    expect(await page.evaluate(() => typeof window.Hls)).toBe('undefined');
    await row(page, 'Erstes').locator('.open').click();
    await playing(page);
    expect(await page.evaluate(() => typeof window.Hls)).toBe('function');
    // hls.js plays from a MediaSource (blob:), not from the stream address
    expect((await video(page)).src).toMatch(/^blob:/);
    await expect(page.locator('#nowSub')).toHaveText('Läuft · Nachrichten');
  });

  test('without CORS hls.js cannot load the stream: a clear message', async ({ page }) => {
    await withoutNativeHls(page);
    await mockIptv(page, { cors: false });
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await row(page, 'Sport').locator('.open').click();
    await expect(page.locator('#msgText')).toContainText('erlaubt keine fremden Player', { timeout: 15000 });
    await expect(page.locator('#screenMsg')).toHaveClass(/err/);
  });

  test('after a reload the last channel waits for a tap – no stream request before', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await row(page, 'Sport').locator('.open').click();
    await playing(page);
    await page.reload();
    await expect(page.locator('#nowTitle')).toHaveText('Sport, live');
    await expect(page.locator('#msgText')).toHaveText('Antippen zum Abspielen');
    await expect(row(page, 'Sport')).toHaveAttribute('aria-current', 'true');
    const n = seen.streams.length;
    await page.waitForTimeout(300);
    expect(seen.streams.length).toBe(n);
    expect((await video(page)).src).toBeNull();
    await page.click('#btnPlay');
    await playing(page);
  });

  test('favourites: star in the list and in the player, their own list, kept after a reload', async ({ page }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    const star = row(page, 'Sport').locator('.btn.icon');
    await expect(star).toHaveAttribute('aria-label', 'Favorit: Sport, live');
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#listSelField')).toBeVisible();
    await expect(page.locator('#listSel option')).toHaveText(['Favoriten (1)', 'lists.example.test – tv']);
    // In the player
    await row(page, 'Relativ').locator('.open').click();
    await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#btnFav');
    await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'true');
    await expect(row(page, 'Relativ').locator('.btn.icon')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.selectOption('#listSel', 'fav');
    await expect(page.locator('#listTitle')).toHaveText('Favoriten');
    await expect(names(page)).toHaveText(['Sport, live', 'Relativ']);
    await expect(page.locator('#btnRefresh')).toBeHidden();
    // Removing the star in the favourites list takes the channel out
    await row(page, 'Sport').locator('.btn.icon').click();
    await expect(names(page)).toHaveText(['Relativ']);
    await row(page, 'Relativ').locator('.btn.icon').click();
    await expect(page.locator('#listTitle')).toHaveText('lists.example.test – tv');
    await expect(page.locator('#listSelField')).toBeHidden();
  });

  test('a suggested list loads after a tap and gets its name', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    expect(seen.lists).toEqual([]);
    await page.locator('#suggest button', { hasText: 'Deutschland' }).click();
    await expect(page.locator('#listTitle')).toHaveText('Deutschland');
    await expect(names(page)).toHaveText(['Freies Erstes']);
    expect(seen.lists.map(r => r.url)).toEqual([SUGGEST_DE]);
  });

  test('own channel by hand plays, can be deleted with undo; a stream address as playlist becomes an own channel', async ({ page }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await page.fill('#chUrl', 'http://old.example.test/a.m3u8');
    await page.click('#btnChAdd');
    await expect(page.locator('#chError')).toHaveText('http://-Adressen darf der Browser auf dieser Seite nicht laden – nur https://.');
    await page.fill('#chName', 'Mein Kanal');
    await page.fill('#chUrl', `${TV_ORIGIN}/mein/index.m3u8`);
    await page.click('#btnChAdd');
    await expect(page.locator('#listTitle')).toHaveText('Eigene Sender');
    await expect(names(page)).toHaveText(['Mein Kanal']);
    await row(page, 'Mein Kanal').locator('.open').click();
    await playing(page);

    // A stream address in the playlist field: added as own channel, named after the server
    await addList(page, `${LIST_ORIGIN}/live/index.m3u8`);
    await expect(page.locator('.toast').last()).toContainText('einzelner Stream');
    await expect(names(page)).toHaveText(['Mein Kanal', 'lists.example.test']);
    await row(page, 'lists.example.test').getByRole('button', { name: '„lists.example.test“ löschen' }).click();
    await expect(names(page)).toHaveText(['Mein Kanal']);
    await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(names(page)).toHaveText(['Mein Kanal', 'lists.example.test']);
    // The same address again: refused
    await openMenuAt(page, '#btnNew');
    await page.click('#btnNew');
    await page.fill('#chUrl', `${TV_ORIGIN}/mein/index.m3u8`);
    await page.click('#btnChAdd');
    await expect(page.locator('#chError')).toHaveText('Dieser Sender ist schon unter „Eigene Sender“.');
  });

  test('playlist from a file; errors: no CORS, only http, no playlist, not found, http address', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    await addList(page, 'kein link');
    await expect(page.locator('#addError')).toHaveText('Bitte eine Adresse mit https:// eintragen.');
    await addList(page, 'http://old.example.test/list.m3u');
    await expect(page.locator('#addError')).toContainText('nur https://');
    await addList(page, `${NOCORS_ORIGIN}/list.m3u`);
    await expect(page.locator('#addError')).toContainText('(CORS)');
    await addList(page, `${LIST_ORIGIN}/only-http.m3u`);
    await expect(page.locator('#addError')).toHaveText('Alle 1 Sender haben http://-Adressen – die lassen sich hier nicht abspielen.');
    await addList(page, `${LIST_ORIGIN}/notes.txt`);
    await expect(page.locator('#addError')).toContainText('keine Sender');
    await addList(page, `${LIST_ORIGIN}/fehlt.m3u`);
    await expect(page.locator('#addError')).toHaveText('Der Server meldet Fehler 404.');
    await expect(page.locator('#setupCard')).toBeVisible();
    expect(seen.lists.map(r => new URL(r.url).pathname)).toEqual(['/list.m3u', '/only-http.m3u', '/notes.txt', '/fehlt.m3u']);

    // A file: relative addresses cannot be resolved and are left out
    await page.locator('#fileIn').setInputFiles({ name: 'Meine Sender.m3u', mimeType: 'audio/x-mpegurl', buffer: Buffer.from(PLAYLIST) });
    await expect(page.locator('#listTitle')).toHaveText('Meine Sender');
    await expect(names(page)).toHaveText(['Erstes Testprogramm (1080p)', 'Sport, live', 'Kaputter Sender [Geo-blocked]']);
    await expect(page.locator('#status')).toContainText('3 Sender · geladen');
    await expect(page.locator('#btnRefresh')).toBeHidden();
  });

  test('manage: switch, refresh, rename and delete playlists with undo', async ({ page }) => {
    const seen = await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    // Later the suggestions are in the menu, behind "Add playlist or channel"
    await openMenuAt(page, '#btnNew');
    await page.click('#btnNew');
    await page.locator('#suggest button', { hasText: 'Deutschland' }).click();
    await expect(page.locator('#listTitle')).toHaveText('Deutschland');
    await page.selectOption('#listSel', { label: 'lists.example.test – tv' });
    await expect(names(page)).toHaveCount(4);
    await page.click('#btnRefresh');
    await expect(page.locator('#status')).toContainText('4 Sender · aktualisiert');
    expect(seen.lists.filter(r => r.url.endsWith('/tv.m3u'))).toHaveLength(2);

    await openMenuAt(page, '#plRows');
    await expect(page.locator('#plRows .name')).toHaveText(['lists.example.test – tv', 'Deutschland']);
    await expect(page.locator('#plRows .meta')).toHaveText(['4 Sender · lists.example.test', '1 Sender · iptv-org.github.io']);
    await onDialog(page, d => d.accept('Testfernsehen'), { once: true });
    await page.getByRole('button', { name: '„lists.example.test – tv“ umbenennen' }).click();
    await expect(page.locator('#plRows .name').first()).toHaveText('Testfernsehen');
    await page.getByRole('button', { name: '„Testfernsehen“ löschen' }).click();
    await expect(page.locator('#plRows .name')).toHaveText(['Deutschland']);
    await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.locator('#plRows .name')).toHaveText(['Testfernsehen', 'Deutschland']);
    await page.getByRole('button', { name: '„Deutschland“ löschen' }).click();
    await page.getByRole('button', { name: '„Testfernsehen“ löschen' }).click();
    await closeMenu(page);
    await expect(page.locator('#setupCard')).toBeVisible();
    await expect(page.locator('#listCard')).toBeHidden();
  });

  test('offline: the list stays, hls.js comes from the offline cache, a tap says there is no connection', async ({ page, context }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await expect(names(page)).toHaveCount(4);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await expect(names(page)).toHaveCount(4);
    // Loaded only on first use – it must be in the cache all the same
    expect(await page.evaluate(() => new Promise(res => {
      const s = document.createElement('script');
      s.src = '../assets/vendor/hls.js/hls.min.js';
      s.onload = () => res(typeof window.Hls); s.onerror = () => res('error');
      document.head.append(s);
    }))).toBe('function');
    await row(page, 'Erstes').locator('.open').click();
    await expect(page.locator('#msgText')).toHaveText('Keine Internetverbindung.');
    await context.setOffline(false);
  });

  test('picture in picture from the toolbar', async ({ page }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await row(page, 'Erstes').locator('.open').click();
    await playing(page);
    await expect(page.locator('#btnPip')).toBeEnabled();
    await page.click('#btnPip');
    await expect(page.locator('#btnPip')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.pictureInPictureElement?.id)).toBe('video');
    await page.click('#btnPip');
    await expect(page.locator('#btnPip')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('iptv-player parser', () => {
  test('M3U variants: BOM, CRLF, quoted commas, #EXTGRP, tvg-name, duplicates, plain URL lists, HLS streams', async ({ page }) => {
    await page.goto(URL_);
    const r = await page.evaluate(() => {
      const P = window.IPTV;
      const a = P.parsePlaylist('\uFEFF#EXTM3U\r\n#EXTINF:-1 tvg-name="Name aus Attribut" group-title="Kultur, Doku",\r\nhttps://a.test/1.m3u8\r\n'
        + '#EXTINF:0 tvg-logo="x,y",Zweiter, mit Komma\r\n#EXTGRP:Musik\r\nhttps://a.test/2.m3u8\r\n'
        + '#EXTINF:-1,Doppelt\r\nhttps://a.test/1.m3u8\r\nhttps://a.test/plain.mp4\r\nhttp://localhost:8080/local.m3u8\r\nftp://a.test/x\r\nnur text hier\r\n', '');
      const b = P.parsePlaylist('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\nlow/index.m3u8\n', 'https://s.test/master.m3u8');
      const c = P.parsePlaylist('#EXTINF:-1,Rel\n../live/x.m3u8\n', 'https://s.test/lists/de.m3u');
      return { a, b, c, initials: ['Das Erste HD', 'arte', 'ZDF (720p) [Geo-blocked]', '3sat', '!!'].map(P.initials),
        hls: [P.isHls('https://x.test/a/b.M3U8?token=1'), P.isHls('https://x.test/a.mp4')],
        input: [P.parseInput(' https://x.test/a.m3u '), P.parseInput('javascript:alert(1)'), P.parseInput('')] };
    });
    expect(r.a.channels).toEqual([
      { name: 'Name aus Attribut', url: 'https://a.test/1.m3u8', group: 'Kultur, Doku' },
      { name: 'Zweiter, mit Komma', url: 'https://a.test/2.m3u8', group: 'Musik' },
      { name: 'a.test – plain', url: 'https://a.test/plain.mp4', group: '' },
      { name: 'localhost – local', url: 'http://localhost:8080/local.m3u8', group: '' },
    ]);
    expect([r.a.total, r.a.skipped]).toEqual([5, 0]);
    expect(r.b).toEqual({ stream: true });
    expect(r.c.channels).toEqual([{ name: 'Rel', url: 'https://s.test/live/x.m3u8', group: '' }]);
    expect(r.initials).toEqual(['DE', 'AR', 'ZD', '3S', '?']);
    expect(r.hls).toEqual([true, false]);
    expect(r.input).toEqual([{ url: 'https://x.test/a.m3u', http: false }, { error: 'errUrl' }, { error: 'errUrl' }]);
  });
});

test.describe('iptv-player (English)', () => {
  test.use({ locale: 'en-US' });
  test('texts and messages in English', async ({ page }) => {
    await mockIptv(page);
    await page.goto(URL_);
    await expect(page.locator('#h-setup')).toHaveText('Add channels');
    await expect(page.locator('#suggest button').first()).toHaveText('Germany');
    await addList(page, `${LIST_ORIGIN}/tv.m3u`);
    await expect(page.locator('#status')).toContainText('1 channels with http:// hidden');
    await expect(page.locator('#groupSel')).toHaveText('All categories4 channels');
    await row(page, 'Kaputter').locator('.open').click();
    await expect(page.locator('#msgText')).toContainText('cannot be played', { timeout: 15000 });
    await switchLang(page, 'de');
    await expect(page.locator('#msgText')).toContainText('nicht abspielen');
    await expect(page.locator('#groupSel')).toHaveText('Alle Kategorien4 Sender');
  });
});
