// A game with other phones survives a lost connection (assets/shared/p2p-link.js, option "resume" of p2p-connect.js):
// short gap, new codes for the same seat, messages sent in between arrive, reload on both sides, giving up,
// another phone takes the seat, older app versions, and – in a shared profile – reconnecting by itself (p2p-cloud.js).
import { test, expect, clipboardText, privateClipboard, onDialog, axe, expectNoHorizontalScroll } from './helpers.mjs';
import { FakeSupabase, hex } from './fake-supabase.mjs';

const ANNA = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222';
const HOME = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

let open = [], problems = [];
test.beforeEach(() => { open = []; problems = []; });
test.afterEach(async () => { for (const c of open) await c.close(); expect(problems).toEqual([]); });

/** A phone of its own; window.__cut() ends its WebRTC connections as a lost network would */
async function phone(browser, baseURL, app, { settings, setup } = {}) {
  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  open.push(context);
  if (setup) await setup(context);
  const page = await context.newPage();
  await privateClipboard(page);
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  await page.addInitScript(([app, settings]) => {
    const Real = window.RTCPeerConnection, all = [];
    window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); all.push(this); } };
    window.__cut = () => { for (const pc of all.splice(0)) pc.close(); };
    window.__gap = on => { for (const pc of all) { Object.defineProperty(pc, 'connectionState', { value: on ? 'disconnected' : 'connected', configurable: true }); pc.dispatchEvent(new Event('connectionstatechange')); } };
    const tools = window.__tools = {};
    Object.defineProperty(Document.prototype, 'modelContext', { value: { registerTool(t) { tools[t.name] = t; } }, configurable: true });
    if (settings && !localStorage.getItem(app + '.settings.v1')) localStorage.setItem(app + '.settings.v1', JSON.stringify(settings));
  }, [app, settings]);
  await page.goto(`/${app}/`);
  return page;
}
/** The game as the page keeps it for after a reload (what a tester cannot see on the screen) */
const saved = (page, role) => page.evaluate(role => { const k = Object.keys(localStorage).find(k => k.endsWith(`.local.${role}.v1`)); return k ? JSON.parse(localStorage[k]).data : null; }, role);
const notice = page => page.locator('#connNotice');
const button = (page, name) => notice(page).getByRole('button', { name });
/** The guest reads the host's code and the host the answer – both screens are already open where needed */
async function codes(host, guest) {
  await expect(host.locator('#qrOffer')).toHaveAttribute('data-text', /#join=O1~/);
  await host.click('#btnCopyOffer');
  await guest.locator('#offerIn').evaluate((e, v) => { e.value = v; }, await clipboardText(host));
  await guest.locator('#btnOfferIn').evaluate(b => b.click());
  await expect(guest.locator('#qrAnswer')).toHaveAttribute('data-text', /^A1~/);
  await guest.click('#btnCopyAnswer');
  await host.locator('#answerIn').evaluate((e, v) => { e.value = v; }, await clipboardText(guest));
  await host.locator('#btnAnswerIn').evaluate(b => b.click());
}
async function reconnect(host, guest) {
  await button(host, 'Wieder verbinden').click();
  await codes(host, guest);
  await expect(notice(host)).toBeHidden({ timeout: 15000 });
  await expect(notice(guest)).toBeHidden({ timeout: 15000 });
}

/* ---------- Rooms: the host runs the game ---------- */
const ROOMS = {
  'card-games': { pick: p => p.click('#gamePick [data-game="mau-mau"]'), host: p => p.click('#btnHost'), room: '#scrRoom', stand: v => v.hand },
  quartet: { pick: async () => {}, host: p => p.click('#btnHost'), room: '#scrRoom', stand: v => [v.game, v.counts, v.you, v.round] },
  'board-games': { pick: p => p.click('#gamePick [data-game="walls"]'), host: async () => {}, room: '#scrLobby', stand: v => [v.st, v.you] },
};
const stand = async (app, page) => ROOMS[app].stand((await saved(page, 'guest')).view);
async function startRoom(app, host, guest) {
  const A = ROOMS[app];
  await A.pick(host); await A.host(host);
  if (app === 'board-games') while (await host.locator('#seatList li').count() > 1) await host.locator('#seatList li').last().locator('.btn.small').click();
  await host.click('#btnInvite');
  await codes(host, guest);
  await expect(host.locator(A.room)).toBeVisible({ timeout: 15000 });
  await expect(guest.locator('#scrWait')).toBeVisible({ timeout: 15000 });
  await host.click('#btnStart');
  await expect(guest.locator('#scrPlay')).toBeVisible();
}
/** Whoever is on turn plays the first allowed move; both phones show the new state */
async function oneMove(host, guest) {
  const ver = async () => (await saved(host, 'host')).S.ver, before = await ver();
  const play = p => p.evaluate(async () => { const t = Object.values(window.__tools).find(t => t.name.endsWith('play_move')); try { await t.execute({ index: 0 }); return true; } catch { return false; } });
  if (!await play(host)) expect(await play(guest)).toBe(true);
  await expect.poll(ver).toBeGreaterThan(before);
  await expect.poll(async () => (await saved(guest, 'guest')).view.ver === await ver()).toBe(true);
}

for (const app of Object.keys(ROOMS)) {
  test(`${app}: new codes put the guest back on its seat; both sides survive a reload`, async ({ browser, baseURL }) => {
    test.setTimeout(90000);
    const host = await phone(browser, baseURL, app, { settings: { name: 'Ada' } }), guest = await phone(browser, baseURL, app, { settings: { name: 'Ben' } });
    await startRoom(app, host, guest);
    await oneMove(host, guest);

    // Lost: the seat stays, nobody is replaced
    await guest.evaluate(() => __cut());
    await expect(notice(host)).toContainText('Verbindung zu Ben getrennt. Der Platz bleibt frei');
    await expect(notice(guest)).toContainText('getrennt');
    expect((await saved(host, 'host')).S.seats.map(s => s.kind)).not.toContain('bot');
    await expect(host.locator('#scrPlay')).toBeVisible();

    await host.setViewportSize({ width: 375, height: 740 });
    await expectNoHorizontalScroll(host);
    for (const colorScheme of ['light', 'dark']) {
      await host.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      expect((await axe(host).include('#connNotice').analyze()).violations.map(v => v.id)).toEqual([]);
    }

    // Cancelling goes back to the game
    await button(host, 'Wieder verbinden').click();
    await expect(host.locator('#scrInvite')).toBeVisible();
    await host.click('#btnLeave');
    await expect(host.locator('#scrPlay')).toBeVisible();
    await expect(notice(host)).toBeVisible();

    const was = await stand(app, guest);
    await reconnect(host, guest);
    await expect(guest.locator('#scrPlay')).toBeVisible();
    expect(await stand(app, guest)).toEqual(was);
    await oneMove(host, guest);

    // The guest's page reloads: "Fortsetzen", then new codes
    const stand2 = await stand(app, guest);
    await guest.reload();
    await expect(notice(guest)).toContainText('Ein Spiel mit anderen Handys wurde unterbrochen');
    await button(guest, 'Fortsetzen').click();
    await expect(guest.locator('#scrPlay')).toBeVisible();
    expect(await stand(app, guest)).toEqual(stand2);
    await expect(notice(host)).toContainText('getrennt', { timeout: 15000 });
    await reconnect(host, guest);
    await oneMove(host, guest);

    // The host's page reloads: the whole game is back
    const state = (await saved(host, 'host')).S.state;
    await host.reload();
    await button(host, 'Fortsetzen').click();
    await expect(host.locator('#scrPlay')).toBeVisible();
    expect((await saved(host, 'host')).S.state).toEqual(state);
    await expect(notice(guest)).toContainText('getrennt', { timeout: 15000 });
    await reconnect(host, guest);
    await oneMove(host, guest);

    // Giving up: the computer takes over, and nothing is offered after a reload
    await guest.evaluate(() => __cut());
    await button(host, 'Computer übernimmt').click();
    await expect(notice(host)).toBeHidden();
    await expect(host.locator('#toast')).toContainText('Ben');
    await button(guest, 'Spiel beenden').click();
    await expect(guest.locator('#scrLobby')).toBeVisible();
    for (const p of [host, guest]) expect(await p.evaluate(() => Object.keys(localStorage).filter(k => /\.local\.(host|guest)\./.test(k)))).toEqual([]);
    await host.reload();
    await expect(host.locator('#scrLobby')).toBeVisible();
    await expect(notice(host)).toBeHidden();
  });
}

test('card-games: another phone can take the reserved seat; a code from before a reload is enough for the old one', async ({ browser, baseURL }) => {
  test.setTimeout(60000);
  const app = 'card-games';
  const host = await phone(browser, baseURL, app, { settings: { name: 'Ada' } }), guest = await phone(browser, baseURL, app, { settings: { name: 'Ben' } });
  await startRoom(app, host, guest);
  const hand = await stand(app, guest);
  // Reloaded and scanned without tapping "Fortsetzen" (e.g. with the camera app)
  await guest.reload();
  await expect(notice(host)).toContainText('Ben', { timeout: 15000 });
  await reconnect(host, guest);
  await expect(guest.locator('#scrPlay')).toBeVisible();
  expect(await stand(app, guest)).toEqual(hand);
  // Ben's phone is empty: Cleo plays his cards
  await guest.evaluate(() => __cut());
  const cleo = await phone(browser, baseURL, app, { settings: { name: 'Cleo' } });
  await reconnect(host, cleo);
  await expect(cleo.locator('#scrPlay')).toBeVisible();
  expect(await stand(app, cleo)).toEqual(hand);
  await expect(host.locator('#seats')).toContainText('Cleo');
  expect((await saved(host, 'host')).S.seats).toHaveLength(2);
});

/* ---------- Two devices: both keep their own half of the game ---------- */
async function startPair(host, guest, ready) {
  await host.click('#btnHost');
  await codes(host, guest);
  for (const p of [host, guest]) await expect(p.locator(ready)).toBeVisible({ timeout: 15000 });
}

test('sea-battle: a shot on its way arrives after the gap; fleets and shots survive reloads', async ({ browser, baseURL }) => {
  test.setTimeout(90000);
  const host = await phone(browser, baseURL, 'sea-battle'), guest = await phone(browser, baseURL, 'sea-battle');
  await startPair(host, guest, '#scrSetup');
  // Already while placing ships
  const fleet = (await saved(guest, 'guest')).ships;
  await guest.reload();
  await button(guest, 'Fortsetzen').click();
  await expect(guest.locator('#scrSetup')).toBeVisible();
  expect((await saved(guest, 'guest')).ships).toEqual(fleet);
  await expect(notice(host)).toBeVisible({ timeout: 15000 });
  await reconnect(host, guest);
  for (const p of [host, guest]) await p.click('#btnReady');
  for (const p of [host, guest]) await expect(p.locator('#scrPlay')).toBeVisible();

  // A short gap: only a notice, sending goes on
  await host.evaluate(() => __gap(true));
  await expect(notice(host)).toContainText('unterbrochen');
  await host.evaluate(() => __gap(false));
  await expect(notice(host)).toBeHidden();

  const first = (await saved(host, 'host')).myTurn, shooter = first ? host : guest, other = first ? guest : host;
  const game = page => saved(page, page === host ? 'host' : 'guest');
  await other.evaluate(() => __cut());
  await expect(notice(shooter)).toBeVisible();
  const ships = (await game(other)).ships.flatMap(s => Array.from({ length: s.len }, (_, k) => s.dir === 'h' ? s.y * 10 + s.x + k : (s.y + k) * 10 + s.x));
  const water = Array.from({ length: 100 }, (_, i) => i).find(i => !ships.includes(i));
  await shooter.locator(`#enemyBoard [data-i="${water}"]`).click();       // no connection: waits
  await shooter.reload();                                                 // and the page even reloads
  await button(shooter, 'Fortsetzen').click();
  await expect(shooter.locator('#scrPlay')).toBeVisible();
  expect((await game(other)).own[water]).toBe(0);
  await reconnect(host, guest);
  await expect.poll(async () => (await game(other)).own[water]).toBe(1);
  await expect.poll(async () => (await game(shooter)).enemy[water]).toBe(1);
  await expect(other.locator('#turn')).toContainText('Du bist dran');
  // Exactly one shot arrived, and the game goes on in the other direction
  expect((await game(other)).own.filter(Boolean)).toHaveLength(1);
  await other.locator('#enemyBoard [data-i="0"]').click();
  await expect.poll(async () => (await game(shooter)).own.filter(Boolean).length).toBe(1);

  // Leaving on purpose is no lost connection
  await onDialog(guest, d => d.accept());
  await guest.click('#btnLeave');
  await expect(host.locator('#lobbyStatus')).toHaveText('Der andere hat das Spiel verlassen.');
  await expect(notice(host)).toBeHidden();
});

test('rock-paper-scissors: picks made in the gap count, the score survives reloads', async ({ browser, baseURL }) => {
  test.setTimeout(90000);
  const host = await phone(browser, baseURL, 'rock-paper-scissors'), guest = await phone(browser, baseURL, 'rock-paper-scissors');
  for (const p of [host, guest]) await p.click('#opp [data-o="online"]');
  await startPair(host, guest, '#connOn');
  const pick = (p, m) => p.locator(`#choices [data-move="${m}"]`).click();
  await pick(host, 'stein'); await pick(guest, 'schere');
  await expect(host.locator('#sWin')).toHaveText('1');

  await guest.evaluate(() => __cut());
  await expect(notice(host)).toBeVisible();
  await pick(host, 'papier'); await pick(guest, 'schere');               // both pick without a connection
  await guest.reload();
  await button(guest, 'Fortsetzen').click();
  await expect(guest.locator('#you')).toHaveAttribute('data-move', 'schere');
  await reconnect(host, guest);
  await expect(host.locator('#sLose')).toHaveText('1');
  await expect(guest.locator('#sWin')).toHaveText('1');
  await expect(guest.locator('#sLose')).toHaveText('1');
  await host.reload();
  await button(host, 'Fortsetzen').click();
  await expect(host.locator('#sWin')).toHaveText('1');
  await expect(notice(guest)).toBeVisible({ timeout: 15000 });
  await reconnect(host, guest);
  await pick(host, 'stein'); await pick(guest, 'stein');
  await expect(guest.locator('#sDraw')).toHaveText('1');
});

test('an older app version on the other phone: plays, and ends as before when the connection is lost', async ({ browser, baseURL }) => {
  const host = await phone(browser, baseURL, 'sea-battle');
  await host.click('#btnHost');
  await expect(host.locator('#qrOffer')).toHaveAttribute('data-text', /#join=O1~/);
  await host.click('#btnCopyOffer');
  const offer = (await clipboardText(host)).split('#join=')[1];
  const old = await phone(browser, baseURL, 'template');
  await old.addScriptTag({ url: '../assets/shared/p2p.js' });
  const answer = await old.evaluate(async code => {
    window.got = [];
    window.p = P2P.peer({});
    p.on('open', () => p.send({ t: 'hello', v: 1 })).on('message', m => got.push(m.t));
    return p.answer(code);
  }, offer);
  await host.locator('#answerIn').evaluate((e, v) => { e.value = v; }, answer);
  await host.locator('#btnAnswerIn').evaluate(b => b.click());
  await expect(host.locator('#scrSetup')).toBeVisible({ timeout: 15000 });
  await old.evaluate(() => p.send({ t: 'ready' }));
  await host.click('#btnReady');
  await expect.poll(() => old.evaluate(() => got)).toEqual(['hello', 'ready', 'start']);
  await old.evaluate(() => p.close());
  await expect(host.locator('#lobbyStatus')).toHaveText('Verbindung getrennt.');
  await expect(notice(host)).toBeHidden();
});

test('shared profile: reconnects by itself, also after a reload; the server sees only sealed signals', async ({ browser, baseURL }) => {
  test.setTimeout(90000);
  const app = 'card-games';
  const fake = new FakeSupabase({
    users: [{ id: ANNA, email: 'anna@example.org', name: 'Anna' }, { id: BEN, email: 'ben@example.org', name: 'Ben' }],
    profiles: [{ id: HOME, name: 'Haus' }],
    members: [{ profile_id: HOME, user_id: ANNA, role: 'admin' }, { profile_id: HOME, user_id: BEN, role: 'viewer' }],
    topics: [{ profile_id: HOME, app, topic: 'play', edit_scope: 'all' }],
  });
  const person = async (user, name) => {
    const page = await phone(browser, baseURL, app, { setup: c => fake.install(c) });
    await fake.signIn(page, user);
    await page.evaluate(([app, id, n]) => {
      localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id, name: 'Haus', cloud: true }], active: { [app]: id } }));
      localStorage.setItem(`${app}.p.${id}.settings.v1`, JSON.stringify({ name: n }));
    }, [app, hex(HOME), name]);
    await page.reload();
    return page;
  };
  // Names with a space: they cannot turn up by chance in the sealed text (Base64), three letters can
  const names = ['Ada vom Haus', 'Ben vom Haus'];
  const host = await person(ANNA, names[0]), guest = await person(BEN, names[1]);
  await startRoom(app, host, guest);
  for (const p of [host, guest]) await expect.poll(() => p.evaluate(() => Object.keys(localStorage).some(k => /\.local\./.test(k) && /"dev":\{/.test(localStorage[k]))), { timeout: 15000 }).toBe(true);
  expect(fake.broadcasts).toEqual([]);

  await guest.evaluate(() => __cut());
  await expect(notice(host)).toBeVisible();
  await expect(notice(host)).toBeHidden({ timeout: 20000 });
  await expect(notice(guest)).toBeHidden({ timeout: 20000 });
  await oneMove(host, guest);

  await guest.reload();
  await button(guest, 'Fortsetzen').click();
  await expect(notice(guest)).toBeHidden({ timeout: 30000 });
  await oneMove(host, guest);

  expect(fake.broadcasts.length).toBeGreaterThanOrEqual(4);
  for (const x of fake.broadcasts) {
    expect(Object.keys(x.payload).sort()).toEqual(['b', 'f', 't']);
    expect(x.payload.b).toMatch(/^E1\.[\w-]+\.[\w-]+\.[\w-]+$/);
    // Neither as text nor merely packed as Base64
    const seen = JSON.stringify(x) + x.payload.b.split('.').map(s => Buffer.from(s, 'base64url').toString('latin1')).join(' ');
    for (const secret of ['O1~', 'A1~', ...names]) expect(JSON.stringify(x)).not.toContain(secret);
    for (const name of names) expect(seen).not.toContain(name);
  }
});
