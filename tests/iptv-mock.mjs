// Stand-ins for the IPTV player tests (Playwright routes, nothing leaves the machine): playlist servers with and
// without CORS, the suggested iptv-org list and a stream server with a tiny HLS stream (tests/fixtures/hls/,
// H.264 + AAC, 2 × 2 s) and a WebM clip.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/lib.mjs';

export const LIST_ORIGIN = 'https://lists.example.test';
export const NOCORS_ORIGIN = 'https://nocors.example.test';
export const TV_ORIGIN = 'https://tv.example.test';
export const SUGGEST_DE = 'https://iptv-org.github.io/iptv/countries/de.m3u';
/** For test.use({ allowedProblems }) – stand-in servers on purpose; blocked or failing requests are logged by the browser */
export const IPTV_PROBLEMS = /\.example\.test|iptv-org\.github\.io|Failed to load resource|CORS|Access-Control|404/;

// Four playable channels (one with a comma in its name, one relative address), one http:// entry that is left out
export const PLAYLIST = `#EXTM3U x-tvg-url="https://epg.example.test/guide.xml"
#EXTINF:-1 tvg-id="eins.de" tvg-logo="https://logos.example.test/eins.png" group-title="Nachrichten",Erstes Testprogramm (1080p)
${TV_ORIGIN}/eins/index.m3u8
#EXTINF:-1 tvg-id="sport.de" tvg-logo="https://logos.example.test/sport.png" group-title="Sport;Allgemein",Sport, live
#EXTVLCOPT:http-user-agent=Mozilla/5.0
${TV_ORIGIN}/sport/index.m3u8
#EXTINF:-1 group-title="Nachrichten",Kaputter Sender [Geo-blocked]
${TV_ORIGIN}/dead/index.m3u8
#EXTINF:-1 group-title="Nachrichten",Alter Sender
http://old.example.test/live.m3u8
#EXTINF:-1 tvg-name="Relativ",
clips/clip.webm
`;
export const SUGGESTED = `#EXTM3U
#EXTINF:-1 group-title="General",Freies Erstes
${TV_ORIGIN}/frei/index.m3u8
`;
export const ONLY_HTTP = `#EXTM3U
#EXTINF:-1,Nur http
http://old.example.test/a.m3u8
`;

const fixture = f => readFileSync(join(ROOT, 'tests/fixtures', f));
const HLS = { 'index.m3u8': fixture('hls/index.m3u8'), 'seg0.ts': fixture('hls/seg0.ts'), 'seg1.ts': fixture('hls/seg1.ts') };
const WEBM = fixture('fall.webm');

/**
 * Routes the playlist servers, the suggestion and the stream server. Returns the log of requests:
 * { lists: [{ url, cookie, referer }], streams: [url], other: [url] } – other = any further *.example.test request (logos, EPG).
 * cors: whether the stream server allows CORS (hls.js needs it, the browser's own HLS player does not; Playwright does not
 * check CORS on fulfilled answers, so without it requests of scripts fail like a CORS block).
 */
export async function mockIptv(page, { cors = true } = {}) {
  const seen = { lists: [], streams: [], other: [] };
  const allow = { 'access-control-allow-origin': '*' };
  const ctx = page.context();
  const list = async (route, body) => {
    const req = route.request();
    seen.lists.push({ url: req.url(), cookie: await req.headerValue('cookie'), referer: await req.headerValue('referer') });
    return body == null ? route.fulfill({ status: 404, headers: allow, body: 'not found' })
      : route.fulfill({ status: 200, headers: { ...allow, 'content-type': 'audio/x-mpegurl' }, body });
  };
  await ctx.route(u => u.href === SUGGEST_DE, route => list(route, SUGGESTED));
  await ctx.route(u => u.origin === NOCORS_ORIGIN, async route => { seen.lists.push({ url: route.request().url() }); return route.abort('failed'); });
  await ctx.route(u => u.origin === LIST_ORIGIN, async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/clips/clip.webm') {
      seen.streams.push(route.request().url());
      return route.fulfill({ status: 200, headers: { ...allow, 'content-type': 'video/webm', 'accept-ranges': 'bytes' }, body: WEBM });
    }
    return list(route, { '/tv.m3u': PLAYLIST, '/only-http.m3u': ONLY_HTTP, '/notes.txt': 'Keine Playlist, nur Text.',
      '/live/index.m3u8': HLS['index.m3u8'] }[path]);
  });
  await ctx.route(u => u.origin === TV_ORIGIN, route => {
    const u = new URL(route.request().url());
    seen.streams.push(u.href);
    const [, ch, file] = u.pathname.split('/');
    // Without CORS a script (hls.js) gets nothing; the browser's own player (request type media) still plays
    if (!cors && route.request().resourceType() !== 'media') return route.abort('failed');
    const headers = { ...allow };
    if (ch === 'dead' || !HLS[file]) return route.fulfill({ status: 404, headers, body: 'gone' });
    headers['content-type'] = file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t';
    return route.fulfill({ status: 200, headers, body: HLS[file] });
  });
  await ctx.route(/^https?:\/\/(logos|epg|old)\.example\.test\//, route => { seen.other.push(route.request().url()); return route.abort('failed'); });
  return seen;
}
