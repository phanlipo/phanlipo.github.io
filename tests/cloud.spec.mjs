// Shared profiles over Supabase (assets/shared/cloud.js, BACKEND-KONZEPT.md phase 3) with split-costs as the
// first app – against tests/fake-supabase.mjs: no request before signing in, sign in by code (invitation only),
// shared profiles in the profile list, matching between two devices (both ways, deleting, conflicts, a new
// device), roles (view only, topic not released), offline, session refresh, signing out, no AI agent writes;
// managing profiles on the page "Profile & Konto" (profiles/, phase 4); todo-notes as the second app (phase 5: joining changes of one list);
// Realtime announcing changes of other devices.
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';
import { FakeSupabase, ORIGIN, CODE, hex } from './fake-supabase.mjs';

test.use({ allowedProblems: /supabase\.co|Failed to load resource|ERR_INTERNET_DISCONNECTED/ });

const ANNA = '11111111-1111-4111-8111-111111111111';
const BEN = '22222222-2222-4222-8222-222222222222';
const CARL = '33333333-3333-4333-8333-333333333333';
const FAM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLUB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const KEY = `split-costs.p.${hex(FAM)}.group.v1`;
const GROUP = { currency: '€', people: [{ id: 'a', name: 'Anna' }, { id: 'b', name: 'Ben' }], entries: [] };
const PIZZA = { id: 'e1', kind: 'expense', title: 'Pizza', amount: 3000, payer: 'a', date: '2026-12-01', split: 'equal', with: ['a', 'b'] };

function server({ benRole = 'editor', shared = true } = {}) {
  return new FakeSupabase({
    users: [{ id: ANNA, email: 'anna@example.org' }, { id: BEN, email: 'ben@example.org' }],
    profiles: [{ id: FAM, name: 'Familie' }, { id: CLUB, name: 'Verein' }],
    members: [{ profile_id: FAM, user_id: ANNA, role: 'admin' }, { profile_id: FAM, user_id: BEN, role: benRole },
      { profile_id: CLUB, user_id: ANNA, role: 'viewer' }],
    topics: shared ? [{ profile_id: FAM, app: 'split-costs', topic: 'expenses', edit_scope: 'all' }] : [],
  });
}
// A device of one person: signed in, the shared profile "Familie" active in split-costs
async function device(page, fake, user, data) {
  await fake.install(page);
  await page.goto('/split-costs/');
  await fake.signIn(page, user);
  await page.evaluate(([fam, key, d]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: fam, name: 'Familie', cloud: true }], active: { 'split-costs': fam } }));
    if (d) localStorage.setItem(key, JSON.stringify(d));
  }, [hex(FAM), KEY, data || null]);
  await page.reload();
  await expect(page.locator('.cloud-status')).toContainText(/abgeglichen \d/);
}
const status = page => page.locator('.cloud-status');
const stored = (page, k = KEY) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
// Match again now, like when the page becomes visible
const syncNow = page => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('nothing goes to the server before signing in; the page "Profile & Konto" offers to sign in', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await expect(page.locator('.cloud-status')).toHaveCount(0);
  // The app's menu only chooses; account and managing are on the page "Profile & Konto"
  await openMenuAt(page, '#menuProfiles');
  await expect(page.locator('#menuProfiles #cloudLogin')).toHaveCount(0);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain(`connect-src 'self' ${ORIGIN}`);
  await page.click('#menuProfileManage');
  await expect(page).toHaveURL(/\/profiles\/\?from=split-costs$/);
  await expect(page.locator('#accountSlot')).toContainText('nur auf Einladung');
  await expect(page.locator('#cloudLogin')).toBeVisible();
  expect(fake.requests).toEqual([]);
  expect(fake.sockets).toEqual([]);
  // The connection is allowed only in apps with tool:cloud and on the page "Profile & Konto"
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).toContain(`connect-src 'self' ${ORIGIN}`);
  await page.goto('/beer-tally/');
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).not.toContain('supabase');
});

test('sign in with a code: only invited addresses, then the shared profiles join the list', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/profiles/');

  await page.click('#cloudLogin');
  await expect(page.locator('#loginConsent')).toContainText('Supabase');
  await page.fill('#loginEmail', 'invalid');
  await page.click('#loginNext');
  const error = page.locator('#cloudSignIn [role=alert]');
  await expect(error).toContainText('gültige');
  expect(fake.requests).toEqual([]);

  await page.fill('#loginEmail', 'fremd@example.org');
  await page.click('#loginNext');
  await expect(error).toContainText('nur auf Einladung');
  expect(fake.requests).toEqual(['POST /auth/v1/otp']);

  await page.fill('#loginEmail', 'anna@example.org');
  await page.press('#loginEmail', 'Enter');
  await expect(page.locator('#loginCode')).toBeFocused();
  await page.keyboard.type('12x345');
  await expect(page.locator('#loginCode')).toHaveValue('12345');
  expect(fake.requests).toHaveLength(2);
  await page.keyboard.type('6');
  await expect(page.locator('#accountSlot')).toContainText('Angemeldet als anna@example.org');
  await expect(page.locator('#accountSlot')).toContainText('2 geteilte Profile');
  await expect(page.locator('#cloudProfiles li', { hasText: 'Verein' })).toContainText('Ansehen');
  // Shared profiles are managed on the server: not in the local list with rename and delete
  await expect(page.locator('#localList li', { hasText: 'Familie' })).toHaveCount(0);
  const st = await stored(page, 'tools.profiles.v1');
  expect(st.list).toEqual([{ id: hex(FAM), name: 'Familie', cloud: true }, { id: hex(CLUB), name: 'Verein', cloud: true }]);
  expect((await stored(page, 'tools.account.v1')).user.email).toBe('anna@example.org');
  // The diagnosis never holds the address
  expect(await page.evaluate(() => Tools.diag.text())).not.toContain('anna@');
  // In the app they are there to choose
  await page.goto('/split-costs/');
  await openMenuAt(page, '#menuProfiles');
  await expect(page.locator('#menuProfileList li', { hasText: 'Familie' })).toContainText('geteilt');
  await expect(page.locator('#menuProfileList li', { hasText: 'Verein' })).toBeVisible();
});

test('"Anmelden" in the app\'s menu page "Profile" leads to signing in on "Profile & Konto", then back', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await openMenuAt(page, '#menuProfiles');
  await expect(page.locator('#menuProfileLogin')).toHaveAttribute('href', '../profiles/?from=split-costs&login=1');
  await expect(page.locator('#menuProfileAccount')).toBeHidden();
  await page.click('#menuProfileLogin');
  await page.fill('#loginEmail', 'anna@example.org');
  await page.click('#loginNext');
  await page.locator('#loginCode').evaluate((input, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value.slice(0, 3) + ' ' + value.slice(3));
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));
  }, CODE);
  await expect(page.locator('#accountSlot')).toContainText('Angemeldet als anna@example.org');
  expect(fake.requests.slice(0, 2)).toEqual(['POST /auth/v1/otp', 'POST /auth/v1/verify']);
  // The parameter is gone, so reloading does not ask again
  await expect(page).toHaveURL(/\/profiles\/\?from=split-costs$/);
  await expect(page.locator('#btnBack')).toBeFocused();
  // Back in the app: signed in, no button any more
  await page.click('#btnBack');
  await openMenuAt(page, '#menuProfiles');
  await expect(page.locator('#menuProfileLogin')).toBeHidden();
  await expect(page.locator('#menuProfileAccount')).toHaveText('Angemeldet als anna@example.org');
  await expect(page.locator('#menuProfileList li', { hasText: 'Familie' })).toContainText('geteilt');
});

test('declining the question after "Anmelden" in the app sends nothing', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/profiles/?from=split-costs&login=1');
  await page.click('#loginCancel');
  await expect(page).toHaveURL(/\/profiles\/\?from=split-costs$/);
  await expect(page.locator('#cloudLogin')).toBeVisible();
  expect(fake.requests).toEqual([]);
});

test('a wrong code does not sign in', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/profiles/');
  await page.click('#cloudLogin');
  await page.fill('#loginEmail', 'anna@example.org');
  await page.click('#loginNext');
  await page.fill('#loginCode', '000000');
  await expect(page.locator('#cloudSignIn [role=alert]')).toContainText('Code falsch');
  await expect(page.locator('#loginCode')).toHaveValue('');
  await expect(page.locator('#loginCode')).toBeFocused();
  await page.click('#loginResend');
  await expect(page.locator('#loginCode')).toHaveValue('');
  expect(fake.requests).toEqual(['POST /auth/v1/otp', 'POST /auth/v1/verify', 'POST /auth/v1/otp']);
  await page.click('#loginEdit');
  await expect(page.locator('#loginEmail')).toHaveValue('anna@example.org');
  await expect(page.locator('#loginEmail')).toBeEditable();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cloudSignIn')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('tools.account.v1'))).toBeNull();
});

test('two devices match the shared settlement both ways, deleting included', async ({ page, browser }) => {
  const fake = server();
  // Anna's device has the group and an expense: the first match sends them
  await device(page, fake, ANNA, Object.assign({}, GROUP, { entries: [PIZZA] }));
  expect(fake.live('split-costs', 'expenses')).toEqual({
    group: { currency: '€', people: GROUP.people }, 'e.e1': PIZZA });

  // Ben's new device (empty profile) takes the server's state – it does not send its empty group
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await device(ben, fake, BEN);
  await expect(ben.locator('#entries')).toContainText('Pizza');
  await expect(ben.locator('#balances')).toContainText('15,00');
  expect(fake.live('split-costs', 'expenses').group.people).toHaveLength(2);

  // Ben adds an expense in the app → server → Anna
  await ben.click('#btnAdd');
  await ben.fill('#entryTitle', 'Kino');
  await ben.fill('#entryAmount', '20');
  await ben.selectOption('#entryPayer', { label: 'Ben' });
  await ben.click('#entryForm button[type=submit]');
  await expect.poll(() => Object.keys(fake.live('split-costs', 'expenses')).length).toBe(3);
  await syncNow(page);
  await expect(page.locator('#entries')).toContainText('Kino');

  // Anna deletes the pizza → deleted on the server (kept as deleted = true) → gone at Ben's
  await page.locator('#entries [data-edit="e1"]').click();
  await page.click('#entryDelete');
  await expect.poll(() => fake.live('split-costs', 'expenses')['e.e1']).toBeUndefined();
  expect(fake.records.find(r => r.key === 'e.e1').deleted).toBe(true);
  await syncNow(ben);
  await expect(ben.locator('#entries')).not.toContainText('Pizza');
  await expect(ben.locator('#entries')).toContainText('Kino');
  await ctx.close();
});

test('the same record changed on two devices: the later change wins on both', async ({ page, browser }) => {
  const fake = server();
  // Without Realtime: its reconnect would match Anna's device before the test brings it back online
  fake.realtime = false;
  await device(page, fake, ANNA, GROUP);
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await device(ben, fake, BEN);
  // Both change the currency without matching in between (offline for Anna)
  fake.offline = true;
  await openMenuAt(page, '#currency');
  await page.fill('#currency', 'CHF');
  await page.locator('#currency').blur();
  await expect(status(page)).toContainText('offline');
  fake.offline = false;
  await openMenuAt(ben, '#currency');
  await ben.fill('#currency', '$');
  await ben.locator('#currency').blur();
  await expect.poll(() => fake.live('split-costs', 'expenses').group.currency).toBe('$');
  // Anna back online: her change is the later one and is sent on top of Ben's version
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => fake.live('split-costs', 'expenses').group.currency).toBe('CHF');
  await syncNow(ben);
  await expect.poll(async () => (await stored(ben)).currency).toBe('CHF');
  await ctx.close();
});

test('view only: a change is taken back with a message', async ({ page, browser }) => {
  const fake = server({ benRole: 'viewer' });
  await device(page, fake, ANNA, Object.assign({}, GROUP, { entries: [PIZZA] }));
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await device(ben, fake, BEN);
  await expect(status(ben)).toContainText('nur ansehen');
  await ben.locator('#entries [data-edit="e1"]').click();
  await ben.click('#entryDelete');
  await expect(ben.locator('#message')).toContainText('Keine Berechtigung');
  await expect(ben.locator('#entries')).toContainText('Pizza');
  expect(fake.live('split-costs', 'expenses')['e.e1']).toEqual(PIZZA);
  await ctx.close();
});

test('a topic not released in the profile stays on the device', async ({ page }) => {
  const fake = server({ shared: false });
  await fake.install(page);
  await page.goto('/split-costs/');
  await fake.signIn(page, ANNA);
  await page.evaluate(([fam, key, d]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: fam, name: 'Familie', cloud: true }], active: { 'split-costs': fam } }));
    localStorage.setItem(key, JSON.stringify(d));
  }, [hex(FAM), KEY, GROUP]);
  await page.reload();
  await expect(status(page)).toContainText('Abrechnung hier nicht freigegeben');
  expect(fake.requests.filter(r => r.includes('/records'))).toEqual([]);
});

test('an expired session is refreshed; signing out removes the shared profiles from the device', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await fake.signIn(page, ANNA, { expiresIn: 30 });   // less than the minute cloud.js keeps in reserve
  await page.evaluate(([fam, key, d]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: fam, name: 'Familie', cloud: true }, { id: 'lokal0001', name: 'Lokal' }], active: { 'split-costs': fam } }));
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('split-costs.p.lokal0001.group.v1', '{}');
  }, [hex(FAM), KEY, GROUP]);
  await page.reload();
  await expect(status(page)).toContainText(/abgeglichen \d/);
  expect(fake.requests).toContain('POST /auth/v1/token?grant_type=refresh_token');

  await page.goto('/profiles/');
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#cloudLogout');
  await expect(page.locator('#cloudLogin')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tools.account.v1'))).toBeNull();
  const st = await stored(page, 'tools.profiles.v1');
  expect(st.list).toEqual([{ id: 'lokal0001', name: 'Lokal' }]);
  expect(st.active).toEqual({});
  expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('split-costs.p.lokal0001.group.v1'))).toBe('{}');
  expect(fake.requests).toContain('POST /auth/v1/logout');
});

test('an AI agent cannot change a shared settlement (it would go to the server), only read it', async ({ page }) => {
  const fake = server();
  await device(page, fake, ANNA, GROUP);
  const err = await page.evaluate(async () => {
    const tool = Tools.mcp.tools().find(x => x.name.endsWith('_add_expense'));
    try { await tool.execute({ title: 'X', amount: 1, paidBy: 'Anna' }); return null; } catch (e) { return e.message; }
  });
  expect(err).toContain('shared profile');
  const sum = await page.evaluate(async () => Tools.mcp.tools().find(x => x.name.endsWith('_get_summary')).execute({}));
  expect(sum.balances).toHaveLength(2);
});

/* ---------- Managing shared profiles (phase 4) ---------- */
const OWNER = '33333333-3333-4333-8333-333333333333';
function adminServer() {
  return new FakeSupabase({
    users: [{ id: OWNER, email: 'chef@example.org', name: 'Chef', owner: true }, { id: ANNA, email: 'anna@example.org', name: 'Anna' },
      { id: BEN, email: 'ben@example.org', name: 'Ben' }],
    profiles: [{ id: FAM, name: 'Familie' }],
    members: [{ profile_id: FAM, user_id: ANNA, role: 'admin' }, { profile_id: FAM, user_id: BEN, role: 'viewer' }],
    topics: [],
  });
}
async function signedIn(page, fake, user) {
  await fake.install(page);
  await page.goto('/profiles/');
  await fake.signIn(page, user);
  await page.reload();
  await expect(page.locator('#cloudProfiles')).toBeVisible();
}
const memberRow = (page, name) => page.locator('#cmMembers li', { hasText: name });

test('an admin adds members by e-mail, changes roles, removes with undo and releases the topic', async ({ page }) => {
  const fake = adminServer();
  fake.users.push({ id: '44444444-4444-4444-8444-444444444444', email: 'cara@example.org', name: 'Cara' });
  await signedIn(page, fake, ANNA);
  // No "create" for admins – only the operator creates profiles
  await expect(page.locator('#cloudCreate')).toHaveCount(0);
  await page.locator('#cloudProfiles [data-manage]', { hasText: 'Familie' }).click();
  const dlg = page.locator('#cloudManage');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('#cmMembers li')).toHaveCount(2);
  await expect(memberRow(page, 'Anna')).toContainText('(du)');
  await expect(dlg.locator('#cmDelete')).toHaveCount(0);

  // Unknown address: no account (accounts only by invitation)
  await dlg.locator('#cmEmail').fill('neu@example.org');
  await dlg.locator('#cmAdd button[type=submit]').click();
  await expect(dlg.locator('#cmErr')).toContainText('Kein Konto');
  // Existing account
  await dlg.locator('#cmEmail').fill(' Cara@Example.org ');
  await dlg.locator('#cmRole').selectOption('viewer');
  await dlg.locator('#cmAdd button[type=submit]').click();
  await expect(memberRow(page, 'Cara')).toBeVisible();
  expect(fake.members.find(m => m.user_id.startsWith('4444')).role).toBe('viewer');
  // Twice: already in
  await dlg.locator('#cmEmail').fill('cara@example.org');
  await dlg.locator('#cmAdd button[type=submit]').click();
  await expect(dlg.locator('#cmErr')).toContainText('schon dabei');

  // Role of Ben: viewer → editor
  await memberRow(page, 'Ben').getByRole('combobox', { name: 'Rolle von Ben' }).selectOption('editor');
  await expect.poll(() => fake.members.find(m => m.user_id === BEN).role).toBe('editor');
  // The last admin cannot step down
  await memberRow(page, 'Anna').getByRole('combobox').selectOption('viewer');
  await expect(page.locator('#message')).toContainText('mindestens einen Admin');
  expect(fake.members.find(m => m.user_id === ANNA).role).toBe('admin');
  await expect(memberRow(page, 'Anna').getByRole('combobox')).toHaveValue('admin');

  // Remove Cara at once, undo brings her back with her role
  await memberRow(page, 'Cara').getByRole('button', { name: 'Cara entfernen' }).click();
  await expect(memberRow(page, 'Cara')).toHaveCount(0);
  expect(fake.members.some(m => m.user_id.startsWith('4444'))).toBe(false);
  await page.locator('.toast-action').click();
  await expect(memberRow(page, 'Cara')).toBeVisible();
  expect(fake.members.find(m => m.user_id.startsWith('4444')).role).toBe('viewer');

  // Release the settlement in this profile (scope from tool:cloud: all), then only own entries
  await dlg.getByLabel('Abrechnung teilen').check();
  await expect.poll(() => fake.topics.length).toBe(1);
  expect(fake.topics[0]).toMatchObject({ profile_id: FAM, app: 'split-costs', topic: 'expenses', edit_scope: 'all' });
  // The other app with shared topics is offered too
  await expect(dlg.getByLabel('Notizen & Listen teilen')).not.toBeChecked();
  await dlg.locator('#cmScope-split-costs-expenses').selectOption('own');
  await expect.poll(() => fake.topics[0].edit_scope).toBe('own');
  // Stop sharing: asks first, then the topic (and its records) go
  let asked = '';
  await onDialog(page, d => { asked = d.message(); d.accept(); }, { once: true });
  await dlg.getByLabel('Abrechnung teilen').uncheck();
  await expect.poll(() => fake.topics.length).toBe(0);
  expect(asked).toContain('nicht mehr teilen');
});

test('the operator creates, renames and deletes a shared profile', async ({ page }) => {
  const fake = adminServer();
  await signedIn(page, fake, OWNER);
  await onDialog(page, d => d.accept('Fußball'), { once: true });
  await page.click('#cloudCreate');
  const dlg = page.locator('#cloudManage');
  await expect(dlg.locator('#cloudManageH')).toHaveText('Fußball');
  const id = fake.profiles.find(p => p.name === 'Fußball').id;
  expect(fake.members).toContainEqual({ profile_id: id, user_id: OWNER, role: 'admin' });
  // It is in the local list too (as a shared profile)
  await expect.poll(async () => (await stored(page, 'tools.profiles.v1')).list).toContainEqual({ id: hex(id), name: 'Fußball', cloud: true });

  await onDialog(page, d => d.accept('Fußballverein'), { once: true });
  await dlg.locator('#cmRename').click();
  await expect(dlg.locator('#cloudManageH')).toHaveText('Fußballverein');
  expect(fake.profiles.find(p => p.id === id).name).toBe('Fußballverein');

  await onDialog(page, d => d.accept(), { once: true });
  await dlg.locator('#cmDelete').click();
  await expect(dlg).toBeHidden();
  await expect.poll(() => fake.profiles.some(p => p.id === id)).toBe(false);
  await expect.poll(async () => (await stored(page, 'tools.profiles.v1')).list.some(p => p.id === hex(id))).toBe(false);
});

test('a member sees the others and leaves; the shared data goes from the device', async ({ page }) => {
  const fake = adminServer();
  fake.topics.push({ profile_id: FAM, app: 'split-costs', topic: 'expenses', edit_scope: 'all' });
  await fake.install(page);
  await page.goto('/split-costs/');
  await fake.signIn(page, BEN);
  await page.evaluate(([fam, key, d]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: fam, name: 'Familie', cloud: true }], active: { 'split-costs': fam } }));
    localStorage.setItem(key, JSON.stringify(d));
  }, [hex(FAM), KEY, GROUP]);
  await page.goto('/profiles/');
  await page.locator('#cloudProfiles [data-manage]').click();
  const dlg = page.locator('#cloudManage');
  // Viewer: roles as text, nothing to change but leaving
  await expect(memberRow(page, 'Anna')).toContainText('Admin');
  await expect(dlg.locator('select, #cmAdd, #cmRename, #cmDelete, .cm-remove')).toHaveCount(0);
  await expect(dlg).toContainText('Abrechnung: geteilt');
  await expect(dlg).toContainText('Notizen & Listen: nicht geteilt');
  await onDialog(page, d => d.accept(), { once: true });
  await dlg.locator('#cmLeave').click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('#accountSlot')).toContainText('in keinem geteilten Profil');
  expect(fake.members.some(m => m.user_id === BEN)).toBe(false);
  expect((await stored(page, 'tools.profiles.v1')).list).toEqual([]);
  expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBeNull();
});

test('released again after being withdrawn, a device sends its copy afresh instead of deleting it', async ({ page }) => {
  const fake = server();
  await device(page, fake, ANNA, Object.assign({}, GROUP, { entries: [PIZZA] }));
  expect(Object.keys(fake.live('split-costs', 'expenses'))).toHaveLength(2);
  // The admin withdraws the topic (records deleted on the server), later releases it again
  fake.topics = []; fake.records = [];
  await syncNow(page);
  await expect(status(page)).toContainText('nicht freigegeben');
  fake.topics = [{ profile_id: FAM, app: 'split-costs', topic: 'expenses', edit_scope: 'all' }];
  await syncNow(page);
  await expect.poll(() => fake.live('split-costs', 'expenses')['e.e1']).toEqual(PIZZA);
  await expect(page.locator('#entries')).toContainText('Pizza');
});

/* ---------- todo-notes: one record per note, joining changes of one list (phase 5) ---------- */
const NOTES = `todo-notes.p.${hex(FAM)}.notes.v1`;
const LIST = { id: 'l1', kind: 'list', title: 'Einkauf', text: '', pinned: false, created: 1, updated: 1, imgs: [],
  items: [{ id: 'i1', text: 'Milch', done: false }, { id: 'i2', text: 'Brot', done: false }] };
function notesServer() {
  return new FakeSupabase({
    users: [{ id: ANNA, email: 'anna@example.org' }, { id: BEN, email: 'ben@example.org' }],
    profiles: [{ id: FAM, name: 'Familie' }],
    members: [{ profile_id: FAM, user_id: ANNA, role: 'admin' }, { profile_id: FAM, user_id: BEN, role: 'editor' }],
    topics: [{ profile_id: FAM, app: 'todo-notes', topic: 'notes', edit_scope: 'all' }],
  });
}
async function notesDevice(page, fake, user, notes, { state = /abgeglichen \d/ } = {}) {
  await fake.install(page);
  await page.goto('/todo-notes/');
  await fake.signIn(page, user);
  await page.evaluate(async ([fam, key, d, png]) => {
    localStorage.setItem('tools.profiles.v1', JSON.stringify({ list: [{ id: fam, name: 'Familie', cloud: true }], active: { 'todo-notes': fam } }));
    if (d) localStorage.setItem(key, JSON.stringify(d.map(n => Object.assign({}, n, { files: (n.files || []).map(({ content, ...f }) => f) }))));
    // The pictures and files the notes name, kept on this device
    for (const id of (d || []).flatMap(n => n.imgs)) await Tools.keep.put(id, new Blob([Uint8Array.from(atob(png.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/png' }));
    for (const f of (d || []).flatMap(n => n.files || [])) await Tools.keep.put(f.id, new Blob([f.content || 'x'], { type: f.type }));
  }, [hex(FAM), NOTES, notes || null, PNG]);
  await page.reload();
  await expect(page.locator('.cloud-status')).toContainText(state);
}
// A 1 × 1 PNG (pictures from the store come without type: the app recognises PNG by its first bytes)
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tick = (page, item) => page.locator(`#notes input[data-item="${item}"]`);

test('todo-notes: notes match between two devices, pictures through the shared store; empty notes stay on the device', async ({ page, browser }) => {
  const fake = notesServer();
  await notesDevice(page, fake, ANNA, [Object.assign({}, LIST, { imgs: ['img-local1'] }),
    { id: 'e1', kind: 'text', title: '', text: '', items: [], imgs: [], pinned: false, created: 2, updated: 2 }]);
  // One record per note with the picture names; the empty note is not sent; the picture goes to the store
  const live = fake.live('todo-notes', 'notes');
  expect(Object.keys(live)).toEqual(['n.l1']);
  expect(live['n.l1'].title).toBe('Einkauf');
  expect(live['n.l1'].imgs).toEqual(['img-local1']);
  await expect.poll(() => fake.files.map(f => [f.profile_id, f.app, f.topic, f.id, f.owner])).toEqual([[FAM, 'todo-notes', 'notes', 'img-local1', ANNA]]);

  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await notesDevice(ben, fake, BEN);
  await expect(ben.locator('#notes')).toContainText('Einkauf');
  await expect(ben.locator('#notes')).toContainText('Milch');
  // Ben's device loads the picture from the store and keeps it
  await expect(ben.locator('#notes .note-pic img')).toBeVisible();
  expect(await ben.evaluate(() => Tools.keep.get('img-local1').then(b => b.type))).toBe('image/png');

  // Ben writes a new note in the app → server → Anna
  await ben.click('#btnNewNote');
  await ben.fill('#edTitle', 'Ferien');
  await ben.fill('#edText', 'Koffer packen');
  await ben.locator('#editor .dialog-head [data-close]').click();
  await expect.poll(() => Object.values(fake.live('todo-notes', 'notes')).map(n => n.title).sort()).toEqual(['Einkauf', 'Ferien']);
  await syncNow(page);
  await expect(page.locator('#notes')).toContainText('Koffer packen');
  // Anna's picture survives the update of her list from the server
  await ben.locator('#notes [data-open="l1"]').click();
  await ben.fill('#edTitle', 'Einkauf Samstag');
  await ben.locator('#editor .dialog-head [data-close]').click();
  await expect.poll(() => fake.live('todo-notes', 'notes')['n.l1'].title).toBe('Einkauf Samstag');
  await syncNow(page);
  await expect(page.locator('#notes')).toContainText('Einkauf Samstag');
  expect((await stored(page, NOTES)).find(n => n.id === 'l1').imgs).toEqual(['img-local1']);
  await ctx.close();
});

test('todo-notes: ticks on different entries of one list on two devices are both kept', async ({ page, browser }) => {
  const fake = notesServer();
  fake.realtime = false;   // see "the later change wins": the test decides when Anna's device is back
  await notesDevice(page, fake, ANNA, [LIST]);
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await notesDevice(ben, fake, BEN);
  await expect(tick(ben, 'i2')).toBeVisible();
  // Anna ticks "Milch" offline, Ben ticks "Brot" and adds "Eier" online
  fake.offline = true;
  await tick(page, 'i1').click();
  await expect(status(page)).toContainText('offline');
  fake.offline = false;
  await tick(ben, 'i2').click();
  await expect.poll(() => fake.live('todo-notes', 'notes')['n.l1'].items.filter(i => i.done).map(i => i.id)).toEqual(['i2']);
  await ben.locator('#notes [data-open="l1"]').click();
  await ben.fill('#edNew', 'Eier');
  await ben.press('#edNew', 'Enter');
  await ben.locator('#editor .dialog-head [data-close]').click();
  await expect.poll(() => fake.live('todo-notes', 'notes')['n.l1'].items.length).toBe(3);
  // Anna back online: both ticks and Ben's new entry, on the server and on both devices
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  // In the order of the server (unchanged here): Ben's new entry went before his done one
  const want = [['i1', 'Milch', true], [expect.any(String), 'Eier', false], ['i2', 'Brot', true]];
  const shape = items => items.map(i => [i.id, i.text, i.done]);
  await expect.poll(() => shape(fake.live('todo-notes', 'notes')['n.l1'].items)).toEqual(want);
  await expect.poll(async () => shape((await stored(page, NOTES))[0].items)).toEqual(want);
  await syncNow(ben);
  await expect.poll(async () => shape((await stored(ben, NOTES))[0].items)).toEqual(want);
  await expect(tick(ben, 'i1')).toHaveCount(0);   // done entries leave the overview's open list
  await ctx.close();
});

test('todo-notes: a note deleted on another device closes its editor here', async ({ page, browser }) => {
  const fake = notesServer();
  await notesDevice(page, fake, ANNA, [LIST]);
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await notesDevice(ben, fake, BEN);
  await page.locator('#notes [data-open="l1"]').click();
  await expect(page.locator('#editor')).toBeVisible();
  await ben.locator('#notes [data-open="l1"]').click();
  await ben.click('#edDelete');
  await expect.poll(() => fake.live('todo-notes', 'notes')['n.l1']).toBeUndefined();
  await syncNow(page);
  await expect(page.locator('#editor')).toBeHidden();
  await expect(page.locator('#message')).toContainText('auf einem anderen Gerät gelöscht');
  await expect(page.locator('#notes')).not.toContainText('Einkauf');
  await ctx.close();
});

test('todo-notes: an AI agent only reads notes in a shared profile', async ({ page }) => {
  const fake = notesServer();
  await notesDevice(page, fake, ANNA, [LIST]);
  const out = await page.evaluate(async () => {
    const tools = Tools.mcp.tools(), get = n => tools.find(x => x.name.endsWith('_' + n));
    const errors = [];
    for (const [n, args] of [['add_note', { title: 'X' }], ['add_items', { id: 'l1', items: ['Y'] }], ['check_item', { id: 'l1', item: 'Milch' }]]) {
      try { await get(n).execute(args); errors.push(null); } catch (e) { errors.push(e.message); }
    }
    return { errors, list: await get('list_notes').execute({}) };
  });
  for (const e of out.errors) expect(e).toContain('shared profile');
  expect(out.list.total).toBe(1);
  expect(Object.keys(fake.live('todo-notes', 'notes'))).toEqual(['n.l1']);
});

test('todo-notes: an attached log goes through the shared store; viewers only download; files arriving later are fetched', async ({ page, browser }) => {
  const fake = notesServer();
  fake.users.push({ id: CARL, email: 'carl@example.org' });
  fake.members.push({ profile_id: FAM, user_id: CARL, role: 'viewer' });
  await notesDevice(page, fake, ANNA, [LIST]);
  await page.locator('#notes [data-open="l1"]').click();
  await page.setInputFiles('#pickFile', { name: 'backup.log', mimeType: 'text/plain', buffer: Buffer.from('ERROR disk full\n') });
  await page.locator('#editor .dialog-head [data-close]').click();
  // The record names the file, the store holds its content (as it is, under a random id)
  await expect.poll(() => (fake.live('todo-notes', 'notes')['n.l1'].files || []).map(f => f.name)).toEqual(['backup.log']);
  const id = fake.live('todo-notes', 'notes')['n.l1'].files[0].id;
  await expect.poll(() => fake.files.map(f => [f.id, f.bytes.toString()])).toEqual([[id, 'ERROR disk full\n']]);

  // Carl (viewer) gets the note and the file and can read it, offline too
  const ctx = await browser.newContext();
  const carl = await ctx.newPage();
  await notesDevice(carl, fake, CARL);
  await carl.locator('#notes [data-open="l1"]').click();
  await expect(carl.locator('#edFiles .meta')).not.toContainText('geladen');
  await carl.locator('#edFiles button.open').click();
  await expect(carl.locator('#fvText')).toHaveText('ERROR disk full');
  await carl.locator('#fileView [data-close]').click();
  // … but uploads nothing (his own files stay on his device)
  const before = fake.files.length;
  await carl.setInputFiles('#pickFile', { name: 'carl.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await syncNow(carl);
  await expect(status(carl)).toContainText(/abgeglichen/);
  expect(fake.files.length).toBe(before);
  expect(fake.requests.some(r => r.startsWith('POST /storage/v1/object/files/'))).toBe(true);   // only Anna's
  await ctx.close();

  // A file whose record arrives before its content (uploaded later): fetched again after a few seconds
  const late = { id: 'f-late1', name: 'deploy.sh', type: 'application/x-sh', size: 10 };
  const r = fake.records.find(x => x.key === 'n.l1');
  Object.assign(r, { payload: Object.assign({}, r.payload, { files: [...r.payload.files, late] }), version: r.version + 1, updated_at: fake.now() });
  await syncNow(page);
  await page.locator('#notes [data-open="l1"]').click();
  await expect(page.locator('#edFiles .meta').nth(1)).toContainText('noch nicht geladen');
  fake.files.push({ profile_id: FAM, app: 'todo-notes', topic: 'notes', id: 'f-late1', owner: BEN, bytes: Buffer.from('echo hi\n'), created_at: fake.now() });
  await expect(page.locator('#edFiles .meta').nth(1)).not.toContainText('geladen', { timeout: 15000 });
  expect(await page.evaluate(() => Tools.keep.get('f-late1').then(b => b.type))).toBe('application/x-sh');
});

test('todo-notes: files no note names any more are removed from the store after a week', async ({ page }) => {
  const fake = notesServer();
  const old = '2026-11-01T10:00:00+00:00';
  fake.files.push(
    { profile_id: FAM, app: 'todo-notes', topic: 'notes', id: 'f-old', owner: BEN, bytes: Buffer.from('a'), created_at: old },
    { profile_id: FAM, app: 'todo-notes', topic: 'notes', id: 'f-fresh', owner: BEN, bytes: Buffer.from('b'), created_at: new Date().toISOString() },
    { profile_id: FAM, app: 'todo-notes', topic: 'notes', id: 'f-used', owner: BEN, bytes: Buffer.from('c'), created_at: old });
  await notesDevice(page, fake, ANNA, [Object.assign({}, LIST, { files: [{ id: 'f-used', name: 'c.txt', type: 'text/plain', size: 1, content: 'c' }] })]);
  await expect.poll(() => fake.files.map(f => f.id).sort()).toEqual(['f-fresh', 'f-used']);
});

/* ---------- Realtime: changes of other devices arrive without waiting for the minute's match ---------- */
const rtState = page => page.evaluate(() => Tools.diag.text()).then(t => (/"realtime":\s*"(\w+)"/.exec(t) || [])[1]);

test('realtime: a change on one device shows up on the other without any match being started there', async ({ page, browser }) => {
  const fake = notesServer();
  await notesDevice(page, fake, ANNA, [LIST]);
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await notesDevice(ben, fake, BEN);
  await expect.poll(() => fake.sockets.filter(s => s.joined).map(s => s.user.id).sort()).toEqual([ANNA, BEN].sort());
  expect(fake.sockets.every(s => s.profile === FAM)).toBe(true);
  await expect.poll(() => rtState(page)).toBe('on');

  // Ben ticks "Milch": Anna's page hears of it and matches by itself
  await tick(ben, 'i1').click();
  await expect(tick(page, 'i1')).toHaveCount(0);
  await expect.poll(async () => (await stored(page, NOTES))[0].items.find(i => i.id === 'i1').done).toBe(true);

  // Its own write comes back as an announcement too – that starts no further match on Ben's device
  await page.waitForTimeout(800);
  const gets = () => fake.requests.filter(r => r.startsWith('GET /rest/v1/topics')).length;
  const before = gets();
  await tick(page, 'i2').click();
  await expect.poll(async () => (await stored(ben, NOTES))[0].items.find(i => i.id === 'i2').done).toBe(true);
  await page.waitForTimeout(800);
  // Anna: one match for her change; Ben: one for the announcement – no echo match on Anna's side
  expect(gets() - before).toBe(2);
  await ctx.close();
});

test('realtime: only for a shown page of a shared profile; refused or gone, the match still works', async ({ page, browser }) => {
  const fake = notesServer();
  // Not released in the profile: no connection
  fake.topics = [];
  await notesDevice(page, fake, ANNA, [LIST], { state: 'nicht freigegeben' });
  expect(fake.sockets).toEqual([]);
  fake.topics = [{ profile_id: FAM, app: 'todo-notes', topic: 'notes', edit_scope: 'all' }];
  await syncNow(page);
  await expect.poll(() => fake.sockets.filter(s => s.joined).length).toBe(1);

  // Page hidden: the connection closes; shown again: it comes back
  const visibility = v => page.evaluate(v => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    document.dispatchEvent(new Event('visibilitychange'));
  }, v);
  await visibility('hidden');
  await expect.poll(() => fake.sockets.length).toBe(0);
  await visibility('visible');
  await expect.poll(() => fake.sockets.filter(s => s.joined).length).toBe(1);

  // Realtime refused (e.g. blocked by a network): the app keeps working with the usual match
  fake.realtime = false;
  for (const s of [...fake.sockets]) s.ws.close({ code: 1011, reason: 'gone' });
  await expect.poll(() => rtState(page)).toBe('off');
  const ctx = await browser.newContext();
  const ben = await ctx.newPage();
  await notesDevice(ben, fake, BEN);
  await tick(ben, 'i1').click();
  await expect.poll(() => fake.live('todo-notes', 'notes')['n.l1'].items[0].done).toBe(true);
  await syncNow(page);
  await expect(tick(page, 'i1')).toHaveCount(0);
  await expect(status(page)).toContainText(/abgeglichen \d/);

  // Back: it reconnects by itself (after a few seconds) and catches up
  fake.realtime = true;
  await expect.poll(() => fake.sockets.filter(s => s.joined && s.user.id === ANNA).length, { timeout: 15000 }).toBe(1);
  await ctx.close();
});

test('realtime: a local profile opens no connection, even when signed in', async ({ page }) => {
  const fake = notesServer();
  await fake.install(page);
  await page.goto('/todo-notes/');
  await fake.signIn(page, ANNA);
  await page.reload();
  await expect(page.locator('#btnNewList')).toBeVisible();
  await page.waitForTimeout(500);
  expect(fake.sockets).toEqual([]);   // signed in, but the local profile "Privat" is active
});

/* ---------- Inviting people (Edge Function invite, only the operator) ---------- */
test('the operator invites a person by e-mail address', async ({ page }) => {
  const fake = adminServer();
  await signedIn(page, fake, OWNER);
  const inviteAs = async text => {
    await onDialog(page, d => d.accept(text), { once: true });
    await page.click('#cloudInvite');
  };
  // The browser itself stops addresses without @ in the dialog; this one only our check
  await inviteAs('a@b');
  await expect(page.locator('#message')).toContainText('gültige E-Mail-Adresse');
  expect(fake.requests.some(r => r.includes('/functions/'))).toBe(false);
  await inviteAs('neu@example.org');
  await expect(page.locator('.toast')).toContainText('Einladung an neu@example.org verschickt');
  expect(fake.users.some(u => u.email === 'neu@example.org')).toBe(true);
  await inviteAs('anna@example.org');
  await expect(page.locator('#message')).toContainText('schon ein Konto');
  fake.inviteError = { status: 429, code: 'over_email_send_rate_limit' };
  await inviteAs('zwei@example.org');
  await expect(page.locator('#message')).toContainText('Zu viele Versuche');
  fake.inviteError = { status: 502, code: 'invite_failed' };
  await inviteAs('zwei@example.org');
  await expect(page.locator('#message')).toContainText('Einladen hat nicht geklappt');
});

test('adding an unknown address to a profile: the operator can invite right there, an admin cannot', async ({ page }) => {
  const fake = adminServer();
  await signedIn(page, fake, OWNER);
  await page.locator('#cloudProfiles [data-manage]').click();
  const dlg = page.locator('#cloudManage');
  await dlg.locator('#cmEmail').fill('neu@example.org');
  // Declined: nothing happens
  await onDialog(page, d => d.dismiss(), { once: true });
  await dlg.locator('#cmAdd button[type=submit]').click();
  await expect(page.locator('.toast')).toHaveCount(0);
  expect(fake.users).toHaveLength(3);
  let asked = '';
  await onDialog(page, d => { asked = d.message(); d.accept(); }, { once: true });
  await dlg.locator('#cmAdd button[type=submit]').click();
  await expect(memberRow(page, 'neu')).toBeVisible();
  expect(asked).toContain('neu@example.org');
  expect(fake.members.filter(m => m.profile_id === FAM)).toHaveLength(3);

  await fake.signIn(page, ANNA);
  await page.reload();
  await expect(page.locator('#cloudProfiles')).toBeVisible();
  await expect(page.locator('#cloudInvite')).toHaveCount(0);
});

for (const notes of [false, true]) {
  const app = notes ? 'todo-notes' : 'split-costs';
  const topic = notes ? 'notes' : 'expenses';
  const key = notes ? NOTES : KEY;
  const titles = async page => {
    const data = await stored(page, key);
    return (notes ? data : data.entries).map(x => x.title).sort();
  };
  async function remoteEdit(page) {
    const fake = notes ? notesServer() : server();
    if (notes) await notesDevice(page, fake, ANNA, [LIST]);
    else await device(page, fake, ANNA, { ...GROUP, entries: [PIZZA] });
    const row = fake.records.find(r => r.key === (notes ? 'n.l1' : 'e.e1'));
    row.payload = { ...row.payload, title: 'Samstag' };
    row.version++;
    return fake;
  }

  test(`${app}: local edits survive a delayed remote response`, async ({ page }) => {
    const fake = await remoteEdit(page);
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    const request = page.waitForRequest(ORIGIN + '/**/records?*');
    await page.route(ORIGIN + '/**/records?*', async route => { await hold; await route.fallback(); }, { times: 1 });
    await syncNow(page);
    await request;
    try {
      if (notes) {
        await page.click('#btnNewNote');
        await page.fill('#edTitle', 'Kino');
        await page.locator('#editor .dialog-head [data-close]').click();
      } else {
        await page.click('#btnAdd');
        await page.fill('#entryTitle', 'Kino');
        await page.fill('#entryAmount', '20');
        await page.selectOption('#entryPayer', { label: 'Ben' });
        await page.click('#entryForm button[type=submit]');
      }
      await expect.poll(() => titles(page)).toContain('Kino');
    } finally { release(); }
    await expect.poll(() => titles(page)).toEqual(['Kino', 'Samstag']);
    await expect.poll(() => Object.values(fake.live(app, topic)).map(x => x.title)).toContain('Kino');
  });

  test(`${app}: failed local persistence never rolls back the server after reload`, async ({ page }) => {
    const fake = await remoteEdit(page);
    await page.evaluate(k => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (name === k) throw new DOMException('Full', 'QuotaExceededError');
        return write.call(this, name, value);
      };
    }, key);
    await syncNow(page);
    await expect(status(page)).toContainText('Speicherfehler');
    await page.reload();
    await expect(status(page)).toContainText(/abgeglichen \d/);
    expect(await titles(page)).toEqual(['Samstag']);
    expect(Object.values(fake.live(app, topic)).map(x => x.title)).toContain('Samstag');
  });
}
