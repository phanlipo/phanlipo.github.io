// Radio: stations, player, reconnecting and playlists with stand-in servers (nothing leaves the machine).
import { test, expect, openMenuAt, menuClosed, switchLang } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/lib.mjs';
import { wav } from './podcast-mock.mjs';

const BOLLERWAGEN = 'https://stream.ffn.de/radiobollerwagen/mp3-192/';
const S = 'https://radio.example.test';
const MP3 = readFileSync(join(ROOT, 'tests/fixtures/radio.mp3'));
const M3U = `#EXTM3U\n#EXTINF:-1,Welle Eins\n${S}/eins.mp3\n`;

/** Routes the stream servers; returns the requested addresses. `state.down` lets every stream fail. */
async function mockRadio(page) {
  const seen = [], state = { down: false, seconds: 60 };
  await page.context().route(/^https:\/\/(stream\.ffn\.de|radio\.example\.test)\//, route => {
    const { href, pathname } = new URL(route.request().url());
    seen.push(href);
    if (pathname === '/liste.m3u') return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'audio/x-mpegurl', body: M3U });
    if (state.down || pathname === '/tot.mp3' || pathname.endsWith('.m3u')) return route.abort('failed');
    return route.fulfill({ contentType: 'audio/wav', body: wav(state.seconds) });
  });
  return { seen, state };
}
const sub = page => page.locator('#nowSub');
const names = page => page.locator('#stations .name');
async function add(page, url, name = '') {
  await page.click('#btnAddOpen');
  await page.fill('#stUrl', url);
  await page.fill('#stName', name);
  await page.click('#btnAdd');
}

test.use({ allowedProblems: /stream\.ffn\.de|\.example\.test|Failed to load resource/ });

test.describe('radio', () => {
  test('Radio Bollerwagen is there at first start; it loads only after a tap, stop drops the connection', async ({ page }) => {
    const { seen } = await mockRadio(page);
    await page.goto('/radio/');
    await expect(names(page)).toHaveText(['Radio Bollerwagen']);
    await expect(sub(page)).toHaveText('Gestoppt');
    expect(seen).toEqual([]);
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live');
    await expect(page.locator('#btnPlay')).toHaveAttribute('aria-label', 'Stopp');
    expect(new Set(seen)).toEqual(new Set([BOLLERWAGEN]));
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Gestoppt');
    expect(await page.evaluate(() => document.getElementById('audio').hasAttribute('src'))).toBe(false);
    await page.locator('#stations .open').click();
    await expect(sub(page)).toHaveText('Live');
  });

  test('add by address without https://, survives a reload; wrong and known addresses give a message', async ({ page }) => {
    const { seen } = await mockRadio(page);
    await page.goto('/radio/');
    await add(page, 'kein radio');
    await expect(page.locator('#addError')).toContainText('Bitte eine Adresse');
    await page.fill('#stUrl', 'player.ffn.de/radiobollerwagen.mp3');
    await page.click('#btnAdd');
    await expect(page.locator('#addError')).toHaveText('Dieser Sender ist schon in der Liste.');
    // The station's published addresses redirect to http://: both mean the https stream that is already there
    await page.fill('#stUrl', 'player.ffn.de/radiobollerwagen.m3u');
    await page.click('#btnAdd');
    await expect(page.locator('#addError')).toHaveText('Dieser Sender ist schon in der Liste.');
    await page.fill('#stUrl', 'http://radio.example.test/zwei.mp3');
    await page.fill('#stName', 'Welle Zwei');
    await page.click('#btnAdd');
    await expect(page.locator('#nowTitle')).toHaveText('Welle Zwei');
    expect(seen).toEqual([]);
    await menuClosed(page); // adding closes the menu
    await page.reload();
    await expect(names(page)).toHaveText(['Radio Bollerwagen', 'Welle Zwei']);
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live');
    expect(seen[0]).toBe(`${S}/zwei.mp3`);
  });

  test('playlist by address, one the server does not share, and as a file', async ({ page }) => {
    await mockRadio(page);
    await page.goto('/radio/');
    await add(page, `${S}/liste.m3u`);
    await expect(names(page)).toHaveText(['Radio Bollerwagen', 'Welle Eins']);
    await add(page, `${S}/gesperrt.m3u`);
    await expect(page.locator('#addError')).toContainText('.mp3 statt .m3u');
    await page.setInputFiles('#fileIn', { name: 'x.pls', mimeType: 'audio/x-scpls', buffer: Buffer.from(`[playlist]\nFile1=${S}/drei.mp3\nTitle1=Welle Drei\n`) });
    await expect(names(page)).toHaveText(['Radio Bollerwagen', 'Welle Eins', 'Welle Drei']);
  });

  test('a dead address gives a message after two tries; a station that was playing is reconnected', async ({ page }) => {
    const { seen, state } = await mockRadio(page);
    await page.goto('/radio/');
    await add(page, `${S}/tot.mp3`);
    await page.click('#btnPlay');
    await expect(page.locator('#playErr')).toContainText('lässt sich nicht abspielen');
    await expect(sub(page)).toHaveText('Gestoppt');
    expect(seen.filter(u => u === `${S}/tot.mp3`)).toHaveLength(2);
    // The stream breaks off after a second: connected again on its own
    state.seconds = 1;
    await page.locator('#stations .open').first().click();
    await expect(page.locator('#playErr')).toBeHidden();
    await expect(sub(page)).toHaveText('Verbindung unterbrochen – verbinde neu …');
    state.seconds = 60;
    await expect(sub(page)).toHaveText('Live');
    expect(seen.filter(u => u === BOLLERWAGEN).length).toBeGreaterThanOrEqual(2);
    // Stop while reconnecting stays stopped
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Gestoppt');
  });

  test('a slow station gets its time: no new connection while waiting; a server that never answers is given up', async ({ page }) => {
    await mockRadio(page);
    let hold = true;
    const asked = [];
    await page.context().route(BOLLERWAGEN, async route => {
      asked.push(route);
      if (!hold) await route.fallback();
    });
    await page.clock.install();
    await page.goto('/radio/');
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Verbinde …');
    await expect.poll(() => asked.length).toBe(1);
    // 20 s to start, as seen on a phone: still the same connection
    await page.clock.fastForward(20000);
    await expect(sub(page)).toHaveText('Verbinde … Manche Sender brauchen bis zu 45 Sekunden.');
    // Meanwhile the second way (fetch) is tried; it gets no answer either and does not disturb the first
    const audio = () => asked.filter(r => r.request().resourceType() === 'media');
    expect(audio()).toHaveLength(1);
    await audio()[0].fallback();
    await expect(sub(page)).toHaveText('Live');
    await page.click('#btnPlay');
    // Never an answer: one more try after 45 s, then the message
    await page.click('#btnPlay');
    await expect.poll(() => audio().length).toBe(2);
    await page.clock.fastForward(45000);
    await page.clock.fastForward(1000);
    await expect.poll(() => audio().length).toBe(3);
    await page.clock.fastForward(45000);
    await expect(page.locator('#playErr')).toBeVisible();
    expect(audio()).toHaveLength(3);
    hold = false;
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live');
  });

  test('the browser gets stuck loading: the page reads the stream itself, next time at once', async ({ page }) => {
    await mockRadio(page);
    const asked = [];
    let cors = true;
    await page.context().route(BOLLERWAGEN, route => {
      const type = route.request().resourceType();
      asked.push(type);
      if (type === 'media') return undefined; // stuck, as seen in Chrome on a phone
      return cors ? route.fulfill({ contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*' }, body: MP3 }) : route.abort('failed');
    });
    await page.goto('/radio/');
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live', { timeout: 10000 });
    expect(asked).toEqual(['media', 'fetch']);
    await expect.poll(() => page.evaluate(() => document.getElementById('audio').currentTime)).toBeGreaterThan(0.3);
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Gestoppt');
    await page.reload();
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live');
    expect(asked).toEqual(['media', 'fetch', 'fetch']);
    // The server no longer allows it: back to the browser's own way
    await page.click('#btnPlay');
    cors = false;
    await page.click('#btnPlay');
    await expect.poll(() => asked).toEqual(['media', 'fetch', 'fetch', 'fetch', 'media']);
  });

  test('sleep timer stops the radio after the chosen time', async ({ page }) => {
    await mockRadio(page);
    await page.clock.install();
    await page.goto('/radio/');
    await page.click('#btnPlay');
    await expect(sub(page)).toHaveText('Live');
    await page.selectOption('#sleep', '15');
    await expect(sub(page)).toHaveText('Live · noch 15 min');
    await page.clock.fastForward(15 * 60000 + 6000);
    await expect(sub(page)).toHaveText('Gestoppt');
    await expect(page.locator('#sleep')).toHaveValue('0');
  });

  test('rename, delete with undo; without stations only the way to add one', async ({ page }) => {
    await mockRadio(page);
    await page.goto('/radio/');
    await openMenuAt(page, '#manageRows .btn');
    await page.getByRole('button', { name: 'Löschen: Radio Bollerwagen' }).click();
    await expect(page.locator('#playerCard')).toBeHidden();
    await expect(page.locator('#manageRows')).toHaveText('Keine Sender.');
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(names(page)).toHaveText(['Radio Bollerwagen']);
    await page.getByRole('button', { name: 'Löschen: Radio Bollerwagen' }).click();
    await page.reload();
    await expect(page.locator('#empty')).toBeVisible(); // deleted for good, the preset does not come back
  });

  test('English', async ({ page }) => {
    await mockRadio(page);
    await page.goto('/radio/');
    await switchLang(page, 'en');
    await expect(sub(page)).toHaveText('Stopped');
    await expect(page.locator('#btnPlay')).toHaveAttribute('aria-label', 'Play');
    await expect(page.locator('#sleep option').nth(1)).toHaveText('15 minutes');
  });

  test('playlists: M3U with names and relative addresses, PLS, text that is none', async ({ page }) => {
    await page.goto('/radio/');
    const r = await page.evaluate(() => {
      const R = window.Radio, b = 'https://a.test/x/l.m3u';
      return {
        m3u: R.parsePlaylist('\uFEFF#EXTM3U\r\n#EXTINF:-1 a="b",Eins, live\r\nhttp://a.test/1.mp3\r\n#EXTINF:-1,Zwei\r\n2.mp3\r\nhttps://a.test/1.mp3', b),
        plain: R.parsePlaylist('https://a.test/nur.mp3\n', b),
        pls: R.parsePlaylist('[playlist]\nNumberOfEntries=1\nFile1=https://a.test/p.aac\nTitle1=P', b),
        html: R.parsePlaylist('<!doctype html>\n<p>Fehler</p>\nHallo', b),
        input: ['a.test/a.m3u', 'ftp://a.test/x', 'javascript:alert(1)', ''].map(x => R.parseInput(x)),
        name: R.nameFromUrl('https://player.ffn.de/radiobollerwagen.mp3'),
      };
    });
    expect(r.m3u).toEqual([{ name: 'Eins, live', url: 'https://a.test/1.mp3' }, { name: 'Zwei', url: 'https://a.test/x/2.mp3' }]);
    expect(r.plain).toEqual([{ name: '', url: 'https://a.test/nur.mp3' }]);
    expect(r.pls).toEqual([{ name: 'P', url: 'https://a.test/p.aac' }]);
    expect(r.html).toEqual([]);
    expect(r.input).toEqual([{ url: 'https://a.test/a.m3u', playlist: true }, { error: 'errUrl' }, { error: 'errUrl' }, { error: 'errUrl' }]);
    expect(r.name).toBe('radiobollerwagen');
  });
});
