// Hausfunk: several browser contexts (like phones in the house) with real WebRTC connections. Only the first
// link of a new device is made with codes (by hand here); the other links form by themselves through the
// network (intercom/net.js). Chat to everyone and to one person, talking with a fake microphone (the audio
// that arrives is measured in the receivers' WebRTC statistics), leaving, name setup, reload, English.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { test, expect, axe, switchLang, openMenu, openMenuAt, closeMenu, openDetails, onDialog, openSettings } from './helpers.mjs';

const URL_ = '/intercom/';

/** Fake microphone (sine tone) and a list of all RTCPeerConnections of the page (for their statistics) */
async function prepare(page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async constraints => {
      if (constraints && constraints.video) {   // fake camera: a coloured canvas
        const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240;
        const g = cv.getContext('2d'); let n = 0;
        setInterval(() => { g.fillStyle = n++ % 2 ? '#c00' : '#0c0'; g.fillRect(0, 0, 320, 240); }, 100);
        window.__camCalls = (window.__camCalls || 0) + 1;
        return cv.captureStream(10);
      }
      if (window.__denyMic) throw new DOMException('denied', 'NotAllowedError');
      const ctx = new AudioContext();
      const osc = ctx.createOscillator(), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
      osc.frequency.value = 440; gain.gain.value = window.__micLevel ?? 1;
      osc.connect(gain).connect(dest); osc.start();
      window.__mic = gain;   // window.__mic.gain.value: loudness of the fake microphone
      window.__micCalls = (window.__micCalls || 0) + 1;
      return dest.stream;
    };
    const Orig = window.RTCPeerConnection;
    window.__pcs = [];
    window.RTCPeerConnection = function (...a) { const pc = new Orig(...a); window.__pcs.push(pc); return pc; };
    window.RTCPeerConnection.prototype = Orig.prototype;
  });
}
/** Audio energy received so far over all connections of a page */
const energy = page => page.evaluate(async () => {
  let e = 0;
  for (const pc of window.__pcs) {
    if (pc.connectionState === 'closed') continue;
    (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') e += r.totalAudioEnergy || 0; });
  }
  return e;
});

/** Audio packets received so far (stop as soon as the sender switches its track off) */
const packets = page => page.evaluate(async () => {
  let n = 0;
  for (const pc of window.__pcs) {
    if (pc.connectionState === 'closed') continue;
    (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived || 0; });
  }
  return n;
});

/** Another device: own context, fails on JS errors and external requests */
async function device(browser, baseURL, name, problems, locale = 'de-DE') {
  const context = await browser.newContext({ baseURL, locale });
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(`${name} pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${name} console: ${m.text()}`); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(baseURL) && !/^(data|blob):/.test(u)) problems.push(`${name} external request: ${u}`); });
  await prepare(page);
  await page.goto(URL_);
  await setup(page, name);
  return page;
}
async function setup(page, name) {
  await expect(page.locator('#scrSetup')).toBeVisible();
  await page.fill('#setupName', name);
  await page.click('#btnSetup');
  await expect(page.locator('#scrMain')).toBeVisible();
}
/** host invites guest: offer and answer by hand (the QR codes carry the same text) */
async function invite(host, guest) {
  if (await host.locator('#btnInvite').isVisible()) await host.click('#btnInvite');
  else { await openMenuAt(host, '#btnInviteMenu'); await host.click('#btnInviteMenu'); }
  await expect(host.locator('#qrOffer')).toHaveAttribute('data-text', /#join=O1~/);
  const link = await host.locator('#qrOffer').getAttribute('data-text');
  await openDetails(guest, 'Einladungs-Code von Hand eingeben');
  await guest.fill('#offerIn', link);
  await guest.click('#btnOfferIn');
  await expect(guest.locator('#qrAnswer')).toHaveAttribute('data-text', /^A1~/);
  const reply = await guest.locator('#qrAnswer').getAttribute('data-text');
  await openDetails(host, 'Antwort-Code von Hand eingeben');
  await host.fill('#answerIn', reply);
  await host.click('#btnAnswerIn');
  for (const p of [host, guest]) await expect(p.locator('#scrMain')).toBeVisible({ timeout: 15000 });
}
/** Names of the connected devices as shown in the menu */
const members = page => page.locator('#members li').evaluateAll(lis => lis.slice(1).map(li => li.textContent.trim()).filter(Boolean));
const expectMembers = (page, names) => expect.poll(() => members(page).then(m => m.sort()), { timeout: 20000 }).toEqual(names.sort());
const conv = (page, name) => page.locator('#convs button', { hasText: name });
const bubbles = page => page.locator('#chat .msg').evaluateAll(ls => ls.map(l => [...l.childNodes].filter(n => !n.classList || !n.classList.contains('time')).map(n => n.textContent).join('|')));
async function say(page, text) {
  await page.fill('#msgIn', text);
  await page.click('#btnSend');
  await expect(page.locator('#msgIn')).toHaveValue('');
}

test('first start asks only for the name; saved, changeable, kept after reload', async ({ page }) => {
  await prepare(page);
  await page.goto(URL_);
  await expect(page.locator('#scrSetup')).toBeVisible();
  await expect(page.locator('#scrMain')).toBeHidden();
  await page.click('#btnSetup');
  await expect(page.locator('#setupErr')).toHaveText('Bitte einen Namen eingeben.');
  await page.fill('#setupName', '  Küche   oben ');
  await page.click('#btnSetup');
  await expect(page.locator('#alone')).toBeVisible();
  // Alone: only the invitation, no input and no talk button
  await expect(page.locator('#btnSend')).toBeHidden();
  await expect(page.locator('#btnTalk')).toBeHidden();
  await expect(page.locator('#btnLeave')).toBeHidden();
  await openMenuAt(page, '#members li');
  await expect(page.locator('#members li').first()).toHaveText('Küche oben (dieses Gerät)');
  await closeMenu(page);
  await page.reload();
  await expect(page.locator('#scrMain')).toBeVisible();
  await expect(page.locator('#scrSetup')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('intercom.settings.v1')).name)).toBe('Küche oben');
  expect(await page.evaluate(() => window.__micCalls || 0)).toBe(0);   // no microphone before talking
  expect((await axe(page).analyze()).violations).toEqual([]);
});

test('three devices: one scan each, the rest links itself; chat to everyone and to one person; leaving keeps the others', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  const c = await device(browser, baseURL, 'Büro', problems);
  await invite(a, b);
  await expect(a.locator('#btnLeave')).toBeVisible();
  await expect(a.locator('#alone')).toBeHidden();
  await invite(a, c);
  // B and C were never scanned against each other: their link comes through Küche
  await openMenu(b); await expectMembers(b, ['Küche', 'Büro']); await closeMenu(b);
  await openMenu(c); await expectMembers(c, ['Küche', 'Bad']); await closeMenu(c);
  await openMenu(a); await expectMembers(a, ['Bad', 'Büro']); await closeMenu(a);

  // To everyone: every device has it in "Alle", with the sender's name
  await say(b, 'Essen ist fertig');
  for (const p of [a, c]) await expect.poll(() => bubbles(p)).toEqual(['Bad|Essen ist fertig']);
  expect(await bubbles(b)).toEqual(['Essen ist fertig']);
  await expect(b.locator('#chat .msg.mine')).toHaveCount(1);

  // To one person: only Büro gets it, in its conversation with Küche; it shows as new there
  await conv(a, 'Büro').click();
  await expect(a.locator('#msgIn')).toHaveAttribute('placeholder', 'Nachricht an Büro');
  await say(a, 'Kommst du kurz?');
  await expect(conv(c, 'Küche').locator('.count')).toHaveText('1');
  await conv(c, 'Küche').click();
  await expect(conv(c, 'Küche').locator('.count')).toHaveCount(0);
  await expect.poll(() => bubbles(c)).toEqual(['Kommst du kurz?']);
  await say(c, 'Ja, gleich');
  await expect.poll(() => bubbles(a)).toEqual(['Kommst du kurz?', 'Ja, gleich']);
  await conv(b, 'Küche').click();
  expect(await bubbles(b)).toEqual([]);
  await conv(b, 'Alle').click();
  expect(await bubbles(b)).toEqual(['Essen ist fertig']);

  // Küche leaves: Bad and Büro stay connected through their own link
  onDialog(a, d => d.accept());
  await a.click('#btnLeave');
  await expect(a.locator('#alone')).toBeVisible();
  await openMenu(b); await expectMembers(b, ['Büro']); await closeMenu(b);
  await say(b, 'Noch da?');
  await expect(conv(c, 'Alle').locator('.count')).toHaveText('1');   // Büro still looks at its conversation with Küche
  await conv(c, 'Alle').click();
  await expect.poll(() => bubbles(c)).toEqual(['Bad|Essen ist fertig', 'Bad|Noch da?']);
  // Küche's conversation with Büro stays (also after a reload), Büro is shown as not connected
  await expect(a.locator('#btnTalk')).toBeHidden();
  await a.reload();
  await expect(conv(a, 'Büro').locator('.off')).toBeVisible();
  await conv(a, 'Büro').click();
  expect(await bubbles(a)).toEqual(['Kommst du kurz?', 'Ja, gleich']);
  expect(problems).toEqual([]);
  await b.context().close(); await c.context().close();
});

test('talking: hold to talk reaches everyone or one person, tap keeps it on, entries in the chat', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  const c = await device(browser, baseURL, 'Büro', problems);
  await invite(a, b);
  await invite(a, c);
  await openMenu(c); await expectMembers(c, ['Küche', 'Bad']); await closeMenu(c);
  const talk = a.locator('#btnTalk');
  await expect(talk.locator('#talkTo')).toHaveText('an alle');

  // Hold: everyone hears it and sees who is talking
  const e0 = [await energy(b), await energy(c)];
  const box = await talk.boundingBox();
  await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await a.mouse.down();
  await expect(talk).toHaveAttribute('data-state', 'on');
  await expect(talk).toHaveText(/Du sprichst – loslassen zum Beenden/);
  for (const p of [b, c]) await expect(p.locator('#talking')).toHaveText('Küche spricht zu allen');
  await expect.poll(() => energy(b), { timeout: 10000 }).toBeGreaterThan(e0[0] + 0.05);
  await expect.poll(() => energy(c), { timeout: 10000 }).toBeGreaterThan(e0[1] + 0.05);
  await a.waitForTimeout(600);   // a talk entry needs at least half a second
  await a.mouse.up();
  await expect(talk).toHaveAttribute('data-state', 'off');
  for (const p of [b, c]) await expect(p.locator('#talking')).toHaveText('');
  await expect(a.locator('#chat .msg.talk.mine')).toHaveText(/Du hast gesprochen · \d+ s/);
  for (const p of [b, c]) await expect(p.locator('#chat .msg.talk')).toHaveText(/Küche: Sprechfunk · \d+ s/);
  // Silent after letting go: no more packets (after the last ones in flight)
  await a.waitForTimeout(300);
  const p1 = await packets(b);
  await a.waitForTimeout(800);
  expect(await packets(b)).toBe(p1);

  // Only to Bad: a short tap keeps talking, Büro hears nothing
  await conv(a, 'Bad').click();
  await expect(talk.locator('#talkTo')).toHaveText('an Bad');
  const e2 = await energy(b), p2 = await packets(c);
  await talk.click();
  await expect(talk).toHaveAttribute('data-state', 'on');
  await expect(talk).toHaveText(/tippen zum Beenden/);
  await expect(b.locator('#talking')).toHaveText('Küche spricht zu dir');
  await expect.poll(() => energy(b), { timeout: 10000 }).toBeGreaterThan(e2 + 0.05);
  expect(await packets(c)).toBe(p2);
  await expect(c.locator('#talking')).toHaveText('');
  await expect(conv(b, 'Küche')).toHaveClass(/speaking/);
  await talk.click();
  await expect(talk).toHaveAttribute('data-state', 'off');
  await expect(b.locator('#talking')).toHaveText('');
  expect(await a.evaluate(() => window.__micCalls)).toBe(1);   // the microphone stays on between talks
  expect(problems).toEqual([]);
  await b.context().close(); await c.context().close();
});

// 2 × 1 PNG (red, blue) – small enough to write down, a real picture for the browser
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAEElEQVR4nGP4z8DAwMDAAAAGBgH/jqXKMwAAAABJRU5ErkJggg==', 'base64');
const sha = b => createHash('sha256').update(b).digest('hex');
async function downloaded(page, name) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Herunterladen: ${name}` }).click()]);
  expect(dl.suggestedFilename()).toBe(name);
  return readFileSync(await dl.path());
}

test('photos and files: to everyone and to one person, unchanged bytes, kept after reload, size limit', async ({ page: a, browser, baseURL }, testInfo) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  const c = await device(browser, baseURL, 'Büro', problems);
  await invite(a, b);
  await invite(a, c);
  await openMenu(b); await expectMembers(b, ['Küche', 'Büro']); await closeMenu(b);

  // A photo to everyone: shown as picture on all devices
  await b.locator('#fileIn').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  for (const p of [a, b, c]) {
    const img = p.locator('#chat .msg.file img.pic');
    await expect(img).toHaveAttribute('alt', 'foto.png', { timeout: 15000 });
    await expect.poll(() => img.evaluate(i => i.naturalWidth)).toBe(2);
  }
  await expect(a.locator('#chat .msg.file .who')).toHaveText('Bad');
  expect(sha(await downloaded(c, 'foto.png'))).toBe(sha(PNG));

  // 3 MB only to Büro: arrives byte for byte, Bad gets nothing
  const big = randomBytes(3 * 1024 * 1024 + 123);
  await conv(a, 'Büro').click();
  await a.locator('#fileIn').setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: big });
  await conv(c, 'Küche').click();
  await expect(c.getByRole('button', { name: 'Herunterladen: plan.pdf' })).toBeVisible({ timeout: 30000 });
  await expect(c.locator('#chat .msg.file .fmeta')).toHaveText(/3,0 MB/);
  expect(sha(await downloaded(c, 'plan.pdf'))).toBe(sha(big));
  await expect(a.getByRole('button', { name: 'Herunterladen: plan.pdf' })).toBeVisible();
  await expect(b.locator('#chat .msg.file')).toHaveCount(1);
  await conv(b, 'Küche').click();
  await expect(b.locator('#chat .msg')).toHaveCount(0);

  // A text sent while a file is on its way arrives in between, the file still unchanged
  const big2 = randomBytes(2 * 1024 * 1024);
  await a.locator('#fileIn').setInputFiles({ name: 'zwei.bin', mimeType: 'application/octet-stream', buffer: big2 });
  await say(a, 'Dazwischen');
  await expect(c.getByRole('button', { name: 'Herunterladen: zwei.bin' })).toBeVisible({ timeout: 30000 });
  await expect(c.locator('#chat .msg:not(.file)')).toHaveText(/Dazwischen/);
  expect(sha(await downloaded(c, 'zwei.bin'))).toBe(sha(big2));

  // Kept on the device after a reload
  await c.reload();
  await conv(c, 'Alle').click();
  await expect.poll(() => c.locator('#chat img.pic').evaluate(i => i.naturalWidth)).toBe(2);
  await conv(c, 'Küche').click();
  expect(sha(await downloaded(c, 'plan.pdf'))).toBe(sha(big));

  // Too big: not sent
  const huge = testInfo.outputPath('riesig.bin');
  writeFileSync(huge, Buffer.alloc(50 * 1024 * 1024 + 1));
  await b.locator('#fileIn').setInputFiles(huge);
  await expect(b.locator('#message')).toHaveText('riesig.bin ist zu groß (höchstens 50 MB).');

  // Deleting all messages also removes the files
  await openMenu(a);
  onDialog(a, d => d.accept());
  await a.click('#btnClear');
  await expect.poll(() => a.evaluate(() => Tools.keep.names())).toEqual([]);
  expect(problems).toEqual([]);
  await b.context().close(); await c.context().close();
});

test('babyphone: level and sign of life to all, sound only to listeners, alarm on noise and when the station is gone', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Kinderzimmer', problems);
  const c = await device(browser, baseURL, 'Büro', problems);
  await invite(a, b);
  await invite(a, c);
  await openMenu(c); await expectMembers(c, ['Küche', 'Kinderzimmer']); await closeMenu(c);

  // Station: quiet room
  await b.evaluate(() => { window.__micLevel = 0; });
  await openMenu(b);
  await b.click('#btnBaby');
  await expect(b.locator('#scrBaby')).toBeVisible();
  await expect(b.locator('#babyListeners')).toHaveText(/Noch hört niemand zu\. Verbunden, hört nicht zu: (Küche, Büro|Büro, Küche)/);
  const card = p => p.locator('.baby[data-station="Kinderzimmer"]');
  for (const p of [a, c]) await expect(card(p).locator('.bstate')).toHaveText('Ruhig');

  // Noise: every other device reports it
  await b.evaluate(() => { window.__mic.gain.value = 1; });
  for (const p of [a, c]) {
    await expect(card(p).locator('.bstate')).toHaveText('Geräusch!');
    await expect(card(p)).toHaveClass(/loud/);
  }
  await expect(b.locator('#babyMeter')).toHaveAttribute('aria-valuenow', /^(9\d|100)$/);

  // Listening: only Küche gets the sound
  const pa = await packets(a), pc = await packets(c);
  await card(a).getByRole('button', { name: 'Zuhören' }).click();
  await expect(card(a).getByRole('button', { name: 'Zuhören' })).toHaveAttribute('aria-pressed', 'true');
  await expect(b.locator('#babyListeners')).toHaveText(/Es hören zu: Küche/);
  await expect.poll(() => packets(a), { timeout: 10000 }).toBeGreaterThan(pa + 20);
  expect(await packets(c)).toBe(pc);
  await card(a).getByRole('button', { name: 'Zuhören' }).click();
  await expect(b.locator('#babyListeners')).toHaveText(/Noch hört niemand zu/);
  await a.waitForTimeout(300);
  const pa2 = await packets(a);
  await a.waitForTimeout(800);
  expect(await packets(a)).toBe(pa2);

  // Stopped on purpose: the cards go, no alarm
  await b.click('#btnBabyStop');
  await expect(b.locator('#scrMain')).toBeVisible();
  for (const p of [a, c]) await expect(card(p)).toHaveCount(0);
  await expect(a.locator('#toast')).toHaveText('Babyphone Kinderzimmer beendet');

  // Station gone without stopping (closed): alarm until "Verstanden"
  await openMenu(b);
  await b.click('#btnBaby');
  await expect(card(a).locator('.bstate')).toHaveText(/Ruhig|Geräusch!/);
  await b.context().close();
  await expect(card(a).locator('.bstate')).toHaveText('Verbindung verloren!', { timeout: 15000 });
  await expect(card(a)).toHaveClass(/lost/);
  await card(a).getByRole('button', { name: 'Verstanden' }).click();
  await expect(card(a).getByRole('button', { name: 'Verstanden' })).toHaveCount(0);
  // The card goes once the link is closed too (the missing sign of life may be noticed first)
  await expect(card(a)).toHaveCount(0, { timeout: 15000 });
  expect(problems).toEqual([]);
  await c.context().close();
});

const tileVideo = (page, name) => page.locator('.call-tile', { hasText: name }).locator('video');
test('calls: one person with camera, everyone with one declining; hang up ends it, entries in the chat', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  const c = await device(browser, baseURL, 'Büro', problems);
  await invite(a, b);
  await invite(a, c);
  await openMenu(c); await expectMembers(c, ['Küche', 'Bad']); await closeMenu(c);

  // Küche calls Bad
  await conv(a, 'Bad').click();
  await a.click('#btnCall');
  await expect(a.locator('#h-call')).toHaveText('Anruf mit Bad');
  await expect(a.locator('#callStatus')).toHaveText('Klingelt …');
  await expect(b.locator('#ringDlg')).toBeVisible();
  await expect(b.locator('#ringH')).toHaveText('Küche ruft an');
  await expect(b.locator('#ringText')).toHaveText('Anruf an dich');
  await expect(c.locator('#ringDlg')).toBeHidden();
  const pb = await packets(b), pc = await packets(c);
  await b.click('#btnAccept');
  await expect(a.locator('#callStatus')).toHaveText('Im Anruf: Bad');
  await expect(b.locator('#callStatus')).toHaveText('Im Anruf: Küche');
  await expect(b.locator('#h-call')).toHaveText('Anruf mit Küche');
  await expect.poll(() => packets(b), { timeout: 10000 }).toBeGreaterThan(pb + 20);
  const pa = await packets(a);
  await expect.poll(() => packets(a), { timeout: 10000 }).toBeGreaterThan(pa + 20);   // both ways
  expect(await packets(c)).toBe(pc);
  // Camera on: Bad sees the picture
  await a.click('#btnCallCam');
  await expect(a.locator('#selfView')).toBeVisible();
  await expect(a.locator('#btnCallCam')).toHaveAttribute('aria-pressed', 'true');
  await expect(tileVideo(b, 'Küche')).toBeVisible({ timeout: 15000 });
  await expect.poll(() => tileVideo(b, 'Küche').evaluate(v => v.videoWidth), { timeout: 15000 }).toBe(320);
  // Camera off again: the picture goes
  await a.click('#btnCallCam');
  await expect(tileVideo(b, 'Küche')).toBeHidden({ timeout: 15000 });
  // Microphone off: nothing more is sent
  await a.click('#btnCallMic');
  await expect(a.locator('#btnCallMic')).toHaveAttribute('aria-pressed', 'false');
  await a.waitForTimeout(300);
  const pb2 = await packets(b);
  await a.waitForTimeout(800);
  expect(await packets(b)).toBe(pb2);
  // Bad hangs up: the call ends for both, an entry in their conversation
  await b.click('#btnHangup');
  for (const p of [a, b]) await expect(p.locator('#scrMain')).toBeVisible();
  await expect(a.locator('#chat .msg.talk').last()).toHaveText(/Anruf · \d+ s/);
  await conv(b, 'Küche').click();
  await expect(b.locator('#chat .msg.talk').last()).toHaveText(/Anruf · \d+ s/);

  // Küche calls everyone: Bad answers, Büro declines
  await conv(a, 'Alle').click();
  await a.click('#btnCall');
  await expect(a.locator('#h-call')).toHaveText('Anruf an alle');
  for (const p of [b, c]) await expect(p.locator('#ringText')).toHaveText('Anruf an alle');
  await c.click('#btnDecline');
  await expect(a.locator('#toast')).toHaveText('Büro hat abgelehnt.');
  await expect(c.locator('#chat .msg.talk')).toHaveCount(0);
  await b.click('#btnAccept');
  await expect(a.locator('#callStatus')).toHaveText('Im Anruf: Bad');
  const pc2 = await packets(c);
  await a.waitForTimeout(800);
  expect(await packets(c)).toBe(pc2);
  // The caller hangs up: over for everyone
  await a.click('#btnHangup');
  await expect(b.locator('#scrMain')).toBeVisible();
  await expect(b.locator('#toast')).toHaveText('Anruf beendet');

  // Not answered: the caller gives up, the other device has a missed call
  await conv(c, 'Küche').click();
  await c.click('#btnCall');
  await expect(a.locator('#ringDlg')).toBeVisible();
  await c.click('#btnHangup');
  await expect(a.locator('#ringDlg')).toBeHidden();
  await conv(a, 'Büro').click();
  await expect(a.locator('#chat .msg.talk').last()).toHaveText(/^Verpasster Anruf\d/);
  expect(problems).toEqual([]);
  await b.context().close(); await c.context().close();
});

/** Notifications (asked → granted), Media Session actions and picture in picture as fakes we can read */
async function backgroundFakes(page) {
  await page.addInitScript(() => {
    window.__notes = []; window.__ms = {}; window.__pip = 0; window.__asked = 0;
    class FakeNotification {
      constructor(title, opts) { window.__notes.push({ title, ...opts }); }
      static permission = 'default';
      static requestPermission() { window.__asked++; FakeNotification.permission = 'granted'; return Promise.resolve('granted'); }
    }
    window.Notification = FakeNotification;
    ServiceWorkerRegistration.prototype.showNotification = function (title, opts) { window.__notes.push({ title, ...opts }); return Promise.resolve(); };
    if (navigator.mediaSession) {
      const orig = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
      navigator.mediaSession.setActionHandler = (name, fn) => { window.__ms[name] = fn; try { orig(name, fn); } catch (_) { /* unknown here */ } };
    }
    Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { configurable: true, get: () => true });
    HTMLVideoElement.prototype.requestPictureInPicture = function () { window.__pip++; return Promise.resolve({}); };
  });
}
/** The app goes to the background / comes back (as when switching apps) */
const setHidden = (page, hidden) => page.evaluate(h => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
const notes = page => page.evaluate(() => window.__notes);
const msTitle = page => page.evaluate(() => navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : '');
const msHas = (page, name) => page.evaluate(n => typeof window.__ms[n] === 'function', name);

test('background: notifications only while hidden, media session controls, picture in picture, broken links on return', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await backgroundFakes(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  // Switched on: asks for permission once
  await openSettings(a);
  await a.locator('#optNotify').check();
  await expect(a.locator('#optNotify')).toBeChecked();
  expect(await a.evaluate(() => window.__asked)).toBe(1);
  await closeMenu(a);
  const b = await device(browser, baseURL, 'Bad', problems);
  await invite(a, b);

  // In front: no notification
  await say(b, 'Hallo vorne');
  await expect.poll(() => bubbles(a)).toEqual(['Bad|Hallo vorne']);
  expect(await notes(a)).toEqual([]);
  // In the background: message, file and call are notified
  await setHidden(a, true);
  await say(b, 'Bist du da?');
  await expect.poll(() => notes(a).then(n => n.map(x => [x.title, x.body]))).toEqual([['Bad · Alle', 'Bist du da?']]);
  await b.locator('#fileIn').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  await expect.poll(() => notes(a).then(n => n.at(-1).body)).toBe('foto.png');
  await conv(b, 'Küche').click();
  await b.click('#btnCall');
  await expect.poll(() => notes(a).then(n => n.at(-1))).toMatchObject({ title: 'Bad ruft an', body: 'Anruf an dich', requireInteraction: true });
  await setHidden(a, false);
  await a.click('#btnAccept');
  await expect(a.locator('#callStatus')).toHaveText('Im Anruf: Bad');

  // Media Session: title and actions of the call; hang up from the notification area
  await expect.poll(() => msTitle(a)).toBe('Anruf mit Bad');
  expect(await msHas(a, 'hangup')).toBe(true);
  expect(await msHas(a, 'togglemicrophone')).toBe(true);
  await a.evaluate(() => window.__ms.togglemicrophone());
  await expect(a.locator('#btnCallMic')).toHaveAttribute('aria-pressed', 'false');
  // Picture in picture: only once a picture arrives
  await expect(a.locator('#btnCallPip')).toBeHidden();
  await b.click('#btnCallCam');
  await expect(a.locator('#btnCallPip')).toBeVisible({ timeout: 15000 });
  await a.click('#btnCallPip');
  expect(await a.evaluate(() => window.__pip)).toBe(1);
  await a.evaluate(() => window.__ms.hangup());
  for (const p of [a, b]) await expect(p.locator('#scrMain')).toBeVisible();
  await expect.poll(() => msTitle(a)).toBe('');
  expect(await msHas(a, 'hangup')).toBe(false);

  // Broken while in the background: said on return
  await setHidden(a, true);
  await b.context().close();
  await expect(a.locator('#members')).toContainText('Noch kein Gerät verbunden.', { timeout: 20000 });
  await setHidden(a, false);
  await expect(a.locator('#lobbyStatus')).toHaveText('Im Hintergrund getrennt: Bad. Zum Weitermachen neu einladen.');
  expect(problems).toEqual([]);
});

const msgState = page => page.locator('#chat .msg.mine .state').last();
test('messages to an absent device wait and go out when it is back (also after a reload); delivered ticks; chat during a call', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(120000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  await invite(a, b);

  // Connected: sent and acknowledged at once
  await conv(a, 'Bad').click();
  await say(a, 'Erste');
  await expect(msgState(a)).toHaveAttribute('data-st', 'ok');
  await expect(msgState(a)).toHaveAttribute('aria-label', 'Zugestellt');

  // Bad leaves: Küche can still write to Bad, the message waits
  onDialog(b, d => d.accept());
  await b.click('#btnLeave');
  await expect(a.locator('#hint')).toHaveText('Bad ist gerade nicht verbunden – Nachrichten gehen raus, sobald Bad wieder verbunden ist.');
  await expect(a.locator('#btnTalk')).toBeHidden();
  await say(a, 'Zweite');
  await expect(msgState(a)).toHaveAttribute('aria-label', 'Wartet, bis Bad verbunden ist');
  // Kept over a reload of Küche
  await a.reload();
  await conv(a, 'Bad').click();
  await expect(msgState(a)).toHaveAttribute('data-st', 'wait');

  // Bad comes back: the waiting message arrives once, Küche sees it delivered
  await invite(a, b);
  await conv(b, 'Küche').click();
  await expect.poll(() => bubbles(b)).toEqual(['Erste', 'Zweite']);
  await expect(msgState(a)).toHaveAttribute('data-st', 'ok');
  await expect(a.locator('#chat .msg.mine .state[data-st="ok"]')).toHaveCount(2);

  // Chat during a call: the call goes on, back with the bar
  await a.click('#btnCall');
  await b.click('#btnAccept');
  await expect(a.locator('#callStatus')).toHaveText('Im Anruf: Bad');
  await a.click('#btnCallChat');
  await expect(a.locator('#scrMain')).toBeVisible();
  await expect(a.locator('#callBanner')).toHaveText('Zurück zum Anruf · Bad');
  await expect(a.locator('#btnTalk')).toBeHidden();
  await expect(a.locator('#btnCall')).toBeHidden();
  const pb = await packets(b);
  await say(a, 'Schreib mal');
  await expect.poll(() => packets(b), { timeout: 10000 }).toBeGreaterThan(pb + 20);   // still talking
  await expect(b.locator('#scrCall')).toBeVisible();
  await b.click('#btnCallChat');
  await expect.poll(() => bubbles(b)).toEqual(['Erste', 'Zweite', 'Schreib mal']);
  await a.click('#callBanner');
  await expect(a.locator('#scrCall')).toBeVisible();
  await b.click('#callBanner');
  await b.click('#btnHangup');
  await expect(a.locator('#scrMain')).toBeVisible();
  await expect(a.locator('#callBanner')).toBeHidden();
  expect(problems).toEqual([]);
  await b.context().close();
});

test('microphone not allowed: message, nothing is sent', async ({ page: a, browser, baseURL }) => {
  test.setTimeout(60000);
  const problems = [];
  await prepare(a);
  await a.goto(URL_);
  await setup(a, 'Küche');
  const b = await device(browser, baseURL, 'Bad', problems);
  await invite(a, b);
  await a.evaluate(() => { window.__denyMic = true; });
  await a.locator('#btnTalk').click();
  await expect(a.locator('#message')).toHaveText('Kein Zugriff auf das Mikrofon. In den Website-Einstellungen des Browsers erlauben und nochmal versuchen.');
  await expect(a.locator('#btnTalk')).toHaveAttribute('data-state', 'off');
  await expect(b.locator('#talking')).toHaveText('');
  expect(problems).toEqual([]);
  await b.context().close();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('setup, alone, menu and switching language without reload', async ({ page }) => {
    await prepare(page);
    await page.goto(URL_);
    await expect(page.locator('#h-setup')).toHaveText('What is this device called?');
    await page.fill('#setupName', 'Kitchen');
    await page.click('#btnSetup');
    await expect(page.locator('#aloneText, #alone .notice span').first()).toHaveText(/No other device connected yet/);
    await expect(page.locator('#talkLabel')).toHaveText('Hold to talk');
    await expect(page.locator('#talkTo')).toHaveText('to everyone');
    await expect(conv(page, 'Everyone')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#msgIn')).toHaveAttribute('placeholder', 'Message to everyone');
    expect((await axe(page).analyze()).violations).toEqual([]);
    await switchLang(page, 'de');
    await expect(page.locator('#talkLabel')).toHaveText('Gedrückt halten zum Sprechen');
    await expect(conv(page, 'Alle')).toBeVisible();
    await expect(page.locator('#msgIn')).toHaveAttribute('placeholder', 'Nachricht an alle');
  });
});
