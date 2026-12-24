// Hausfunk over the account (intercom/room.js, assets/shared/e2e.js, Cloud.room in assets/shared/cloud.js) against
// tests/fake-supabase.mjs: devices of a shared profile link by themselves without QR codes, the server only carries
// sealed signals and sealed mail, conversations belong to accounts, the mailbox delivers to devices that are not
// there, a key the server swaps is refused, the device key never goes into a backup, a topic not released stays local.
import { test, expect, onDialog } from './helpers.mjs';
import { FakeSupabase, ORIGIN, hex } from './fake-supabase.mjs';

const ANNA = '11111111-1111-4111-8111-111111111111';
const BEN = '22222222-2222-4222-8222-222222222222';
const HOME = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const URL_ = '/intercom/';
const RT = ORIGIN.replace('https:', 'wss:');

function server({ released = true, benRole = 'editor' } = {}) {
  return new FakeSupabase({
    users: [{ id: ANNA, email: 'anna@example.org', name: 'Anna' }, { id: BEN, email: 'ben@example.org', name: 'Ben' }],
    profiles: [{ id: HOME, name: 'Haus' }],
    members: [{ profile_id: HOME, user_id: ANNA, role: 'admin' }, { profile_id: HOME, user_id: BEN, role: benRole }],
    topics: released ? [{ profile_id: HOME, app: 'intercom', topic: 'radio', edit_scope: 'all' }] : [],
  });
}

/** A device of one person: own context, signed in, the shared profile "Haus" active, name set */
async function device(browser, baseURL, fake, user, name, problems, context) {
  context = context || await browser.newContext({ baseURL, locale: 'de-DE' });
  await fake.install(context);
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(`${name} pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${name} console: ${m.text()}`); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(baseURL) && !u.startsWith(ORIGIN) && !u.startsWith(RT) && !/^(data|blob):/.test(u)) problems.push(`${name} external request: ${u}`); });
  await page.goto(URL_);
  if (user) await fake.signIn(page, user);
  await page.evaluate(([id, n]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id, name: 'Haus', cloud: true }], active: { intercom: id } }));
    localStorage.setItem(`intercom.p.${id}.settings.v1`, JSON.stringify({ name: n }));
  }, [hex(HOME), name]);
  await page.reload();
  await expect(page.locator('#scrMain')).toBeVisible();
  return page;
}
const memberRows = page => page.locator('#members li').evaluateAll(lis => lis.slice(1).filter(li => li.querySelector('.name')).map(li => li.querySelector('.name').firstChild.textContent.trim()));
const codeOf = (page, text) => page.locator('#members li', { hasText: text }).locator('.code');
const conv = (page, name) => page.locator('#convs button', { hasText: name });
const bubbles = page => page.locator('#chat .msg').evaluateAll(ls => ls.map(l => [...l.childNodes].filter(n => !n.classList || !n.classList.contains('time')).map(n => n.textContent).join('|')));
async function say(page, text) {
  await page.fill('#msgIn', text);
  await page.click('#btnSend');
  await expect(page.locator('#msgIn')).toHaveValue('');
}

test('two accounts link by themselves through the room; the server only carries sealed signals; chat by person', async ({ browser, baseURL }) => {
  const fake = server(), problems = [];
  const a = await device(browser, baseURL, fake, ANNA, 'Küche', problems);
  await expect(a.locator('#cloudLine')).toContainText('„Haus“ · kein anderes Gerät da · Ende-zu-Ende-verschlüsselt');
  await expect(a.locator('#aloneText')).toContainText('verbinden sich von selbst');
  const b = await device(browser, baseURL, fake, BEN, 'Tablet', problems);

  // Linked without any QR code: the person (account) and the device name, a lock for "through the account"
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual(['Ben · Tablet']);
  await expect.poll(() => memberRows(b), { timeout: 20000 }).toEqual(['Anna · Küche']);
  await expect(a.locator('#cloudLine')).toContainText('1 Gerät da');
  // The same safety code on both devices
  await expect(codeOf(a, 'Ben')).toHaveText(/^Sicherheitscode \d{5} \d{5} \d{5} \d{5}$/);
  const code = await codeOf(a, 'Ben').textContent();
  await expect(codeOf(b, 'Anna')).toHaveText(code);

  // Devices registered with their public keys only; the account is set by the server
  expect(fake.devices.map(d => d.user_id).sort()).toEqual([ANNA, BEN]);
  expect(fake.devices.every(d => /^B[A-Za-z0-9_-]{86}$/.test(d.public_key))).toBe(true);
  // What went through the room: sealed offers/answers to one device each, nothing readable (no codes, no addresses)
  const sigs = fake.broadcasts.filter(x => x.event === 'sig');
  expect(sigs.length).toBeGreaterThanOrEqual(2);
  for (const x of sigs) {
    expect(Object.keys(x.payload).sort()).toEqual(['b', 'f', 't']);
    expect(x.payload.b).toMatch(/^E1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  }
  // Besides the ciphertext (checked above – random base64url, so not searched for words) nothing readable either
  const plain = JSON.stringify(fake.broadcasts.map(x => Object.assign({}, x, { payload: Object.assign({}, x.payload, { b: '' }) })));
  expect(plain).not.toMatch(/O1~|A1~|candidate|udp|Küche|Tablet/i);
  // Presence: only the random network id of this start
  for (const s of fake.sockets.filter(x => x.room)) expect(Object.keys(s.meta || {}).sort()).toEqual(['n', 'v']);

  // Conversations by person: "Ben" on Anna's device, "Anna" on Ben's
  await say(a, 'Hallo zusammen');
  await expect.poll(() => bubbles(b)).toEqual(['Anna|Hallo zusammen']);
  await conv(b, 'Anna').click();
  await say(b, 'Hallo Anna');
  await conv(a, 'Ben').click();
  await expect.poll(() => bubbles(a)).toEqual(['Hallo Anna']);
  await say(a, 'Bis gleich');
  await expect(a.locator('#chat .msg.mine .state')).toHaveAttribute('data-st', 'ok');
  // Linked directly: nothing went into the mailbox
  expect(fake.mailbox).toEqual([]);
  expect(problems).toEqual([]);
  await a.context().close(); await b.context().close();
});

test('the mailbox: a message to a person whose devices are away is sealed for each device and delivered later', async ({ browser, baseURL }) => {
  const fake = server(), problems = [];
  const a = await device(browser, baseURL, fake, ANNA, 'Küche', problems);
  let b = await device(browser, baseURL, fake, BEN, 'Tablet', problems);
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual(['Ben · Tablet']);
  // Ben closes the app: his device stays known in the profile
  const ctxB = b.context();
  await b.close();
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual([expect.stringMatching(/^weiteres Gerät · Ben/)]);
  // Writing is still possible (the talk button is not: that needs a direct link)
  await expect(a.locator('#msgIn')).toBeVisible();
  await expect(a.locator('#btnTalk')).toBeHidden();
  await conv(a, 'Ben').click();
  await expect(a.locator('#hint')).toHaveText('Ben ist gerade nicht direkt verbunden – Nachrichten gehen verschlüsselt über das Briefkasten.');
  await say(a, 'Bring bitte Milch mit');
  await expect(a.locator('#chat .msg.mine .state')).toHaveAttribute('data-st', 'mail');
  await expect(a.locator('#chat .msg.mine .state')).toHaveAttribute('aria-label', 'Im Briefkasten – wird zugestellt, sobald Ben Hausfunk öffnet');
  // To everyone, too
  await conv(a, 'Alle').click();
  await say(a, 'Essen ist fertig');
  await expect.poll(() => fake.mailbox.length).toBe(2);
  // Only ciphertext on the server, for Ben's device, from Anna's
  const benDevice = fake.devices.find(d => d.user_id === BEN).device_id;
  for (const r of fake.mailbox) {
    expect(r.body).toMatch(/^E1\./);
    expect(r.body).not.toMatch(/Milch|Essen/);
    expect([r.sender, r.recipient, r.recipient_device]).toEqual([ANNA, BEN, benDevice]);
  }

  // Ben opens Hausfunk again: both messages arrive, in the right conversations, and leave the mailbox
  b = await ctxB.newPage();
  b.on('pageerror', e => problems.push(`Tablet pageerror: ${e.message}`));
  await b.goto(URL_);
  await expect(conv(b, 'Anna')).toContainText('1');
  await expect.poll(() => bubbles(b)).toEqual(['Anna|Essen ist fertig']);
  await conv(b, 'Anna').click();
  await expect.poll(() => bubbles(b)).toEqual(['Bring bitte Milch mit']);
  await expect.poll(() => fake.mailbox.length).toBe(0);
  // Anna's device learns that it was fetched: delivered
  await conv(a, 'Ben').click();
  await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(a.locator('#chat .msg.mine .state')).toHaveAttribute('data-st', 'ok');
  expect(problems).toEqual([]);
  await a.context().close(); await ctxB.close();
});

test('a key the server swaps for a known device is not used; the device key stays out of backups', async ({ browser, baseURL }) => {
  const fake = server(), problems = [];
  const a = await device(browser, baseURL, fake, ANNA, 'Küche', problems);
  const b = await device(browser, baseURL, fake, BEN, 'Tablet', problems);
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual(['Ben · Tablet']);
  await conv(a, 'Ben').click();
  await say(a, 'Hallo');
  await b.context().close();

  // The device key: in localStorage of the profile, never in the backup – and loading a backup keeps it
  const own = await a.evaluate(id => localStorage.getItem(`intercom.p.${id}.local.device.v1`), hex(HOME));
  expect(JSON.parse(own).jwk.d).toBeTruthy();
  const backup = await a.evaluate(() => Tools.data.exportData());
  expect(Object.keys(backup.data).some(k => k.includes('.local.'))).toBe(false);
  expect(Object.keys(backup.data)).toContain(`intercom.p.${hex(HOME)}.cloud.v1`);
  await a.evaluate(b => Tools.data.importData(b), backup);
  expect(await a.evaluate(id => localStorage.getItem(`intercom.p.${id}.local.device.v1`), hex(HOME))).toBe(own);

  // The "server" hands out another key for Ben's known device: Anna's device refuses it and says so
  const row = fake.devices.find(d => d.user_id === BEN);
  row.public_key = 'B' + 'x'.repeat(86);
  await a.reload();
  await expect(a.locator('#cloudLine')).toContainText('Achtung: Für 1 bekannte Geräte hat der Server einen anderen Schlüssel geliefert');
  await expect.poll(() => memberRows(a)).toEqual([]);
  await expect(conv(a, 'Ben')).toHaveCount(1);   // the conversation (with its message) stays, but nothing goes to that key
  await conv(a, 'Ben').click();
  await say(a, 'Geheim');
  expect(fake.mailbox).toEqual([]);
  expect(problems).toEqual([]);
  await a.context().close();
});

test('not released in the profile, or not signed in: no room, no device, a clear line', async ({ browser, baseURL }) => {
  const fake = server({ released: false }), problems = [];
  const a = await device(browser, baseURL, fake, ANNA, 'Küche', problems);
  await expect(a.locator('#cloudLine')).toHaveText('Hausfunk ist in „Haus“ nicht freigegeben – ein Admin gibt ihn auf „Profile & Konto“ frei.');
  expect(fake.sockets.filter(s => s.room)).toEqual([]);
  expect(fake.devices).toEqual([]);
  // QR codes still work as before
  await expect(a.locator('#btnInvite')).toBeVisible();
  await a.context().close();

  const b = await device(browser, baseURL, server(), null, 'Tablet', problems);
  await expect(b.locator('#cloudLine')).toContainText('„Haus“ ist geteilt – zum Verbinden über das Konto auf „Profile & Konto“ anmelden.');
  expect(problems).toEqual([]);
  await b.context().close();
});

test('leaving disconnects from the room until "connect again"', async ({ browser, baseURL }) => {
  const fake = server(), problems = [];
  const a = await device(browser, baseURL, fake, ANNA, 'Küche', problems);
  const b = await device(browser, baseURL, fake, BEN, 'Tablet', problems);
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual(['Ben · Tablet']);
  await onDialog(a, d => d.accept(), { once: true });
  await a.click('#btnLeave');
  await expect(a.locator('#cloudJoinRow')).toBeVisible();
  await expect(a.locator('#cloudLine')).toHaveText('Über „Haus“ getrennt.');
  await expect.poll(() => memberRows(b), { timeout: 20000 }).toEqual([expect.stringMatching(/^weiteres Gerät · Anna/)]);
  await a.click('#btnCloudJoin');
  await expect.poll(() => memberRows(a), { timeout: 20000 }).toEqual(['Ben · Tablet']);
  await expect.poll(() => memberRows(b), { timeout: 20000 }).toEqual(['Anna · Küche']);
  expect(problems).toEqual([]);
  await a.context().close(); await b.context().close();
});
