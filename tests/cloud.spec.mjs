// Shared profiles over Supabase (assets/shared/cloud.js, BACKEND-KONZEPT.md phase 3) with split-costs as the
// first app – against tests/fake-supabase.mjs: no request before signing in, sign in by code (invitation only),
// shared profiles in the profile list, matching between two devices (both ways, deleting, conflicts, a new
// device), roles (view only, topic not released), offline, session refresh, signing out, no AI agent writes.
import { test, expect, openMenuAt, onDialog } from './helpers.mjs';
import { FakeSupabase, ORIGIN, CODE, hex } from './fake-supabase.mjs';

test.use({ allowedProblems: /supabase\.co|Failed to load resource|ERR_INTERNET_DISCONNECTED/ });

const ANNA = '11111111-1111-4111-8111-111111111111';
const BEN = '22222222-2222-4222-8222-222222222222';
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

test('nothing goes to the server before signing in; the menu offers to sign in', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await openMenuAt(page, '#menuProfiles');
  await expect(page.locator('#menuProfileCloud')).toContainText('Konto & geteilte Profile');
  await expect(page.locator('#cloudLogin')).toBeVisible();
  await expect(page.locator('.cloud-status')).toHaveCount(0);
  expect(fake.requests).toEqual([]);
  // The connection is allowed only in apps with tool:cloud
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain(`connect-src 'self' ${ORIGIN}`);
  await page.goto('/todo-notes/');
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).not.toContain('supabase');
});

test('sign in with a code: only invited addresses, then the shared profiles join the list', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await openMenuAt(page, '#menuProfiles');

  // Declining the question sends nothing
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#cloudLogin');
  await expect(page.locator('#cloudLogin')).toBeVisible();
  expect(fake.requests).toEqual([]);

  // Unknown address: no account (no sign-up)
  const answers = [];
  await onDialog(page, d => { answers.push(d.message()); if (d.type() === 'confirm') d.accept(); else d.accept('fremd@example.org'); });
  await page.click('#cloudLogin');
  await expect(page.locator('.toast')).toContainText('nur auf Einladung');
  expect(answers[0]).toContain('Supabase');
  expect(fake.requests).toEqual(['POST /auth/v1/otp']);

  // Invited address and the code from the e-mail
  const queue = [null, 'anna@example.org', CODE];
  await onDialog(page, d => { const v = queue.shift(); if (v === null) d.accept(); else d.accept(v); });
  await page.click('#cloudLogin');
  await expect(page.locator('#menuProfileCloud')).toContainText('Angemeldet als anna@example.org');
  await expect(page.locator('#menuProfileCloud')).toContainText('2 geteilte Profile');
  await expect(page.locator('#menuProfileList li', { hasText: 'Familie' })).toContainText('geteilt');
  await expect(page.locator('#menuProfileList li', { hasText: 'Verein' })).toBeVisible();
  // Shared profiles are managed on the server: not renamed or deleted here
  await expect(page.locator('#menuProfileList li', { hasText: 'Familie' }).locator('.btn.icon')).toHaveCount(0);
  const st = await stored(page, 'tools.profiles.v1');
  expect(st.list).toEqual([{ id: hex(FAM), name: 'Familie', cloud: true }, { id: hex(CLUB), name: 'Verein', cloud: true }]);
  expect((await stored(page, 'tools.account.v1')).user.email).toBe('anna@example.org');
  // The diagnosis never holds the address
  expect(await page.evaluate(() => Tools.diag.text())).not.toContain('anna@');
});

test('a wrong code does not sign in', async ({ page }) => {
  const fake = server();
  await fake.install(page);
  await page.goto('/split-costs/');
  await openMenuAt(page, '#menuProfiles');
  const queue = [null, 'anna@example.org', '000000'];
  await onDialog(page, d => { const v = queue.shift(); if (v === null) d.accept(); else d.accept(v); });
  await page.click('#cloudLogin');
  await expect(page.locator('.toast')).toContainText('Code falsch');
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
  await expect(ben.locator('.toast')).toContainText('Keine Berechtigung');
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

  await openMenuAt(page, '#menuProfiles');
  await onDialog(page, d => d.accept(), { once: true });
  await Promise.all([page.waitForEvent('load'), page.click('#cloudLogout')]);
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
