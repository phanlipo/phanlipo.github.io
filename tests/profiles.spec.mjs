// Local profiles (common.js, <meta name="tool:profiles">, BACKEND-KONZEPT.md phase 2) – with split-costs as the
// first app: key mapping, the menu page "Profile" (only choosing), the page "Profile & Konto" (profiles/: create,
// rename, delete, where which profile applies), isolation of the data, the button "Profil: …", backups with
// profile names, apps without profiles
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const KEY = 'split-costs.group.v1';
const LIST = 'tools.profiles.v1';
const GROUP = { currency: '€', people: [{ id: 'a', name: 'Anna' }, { id: 'b', name: 'Ben' }], entries: [] };
const OTHER = { currency: '€', people: [{ id: 'x', name: 'Xaver' }, { id: 'y', name: 'Yvonne' }], entries: [] };
const ID = 'fam000001';
const raw = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const json = async (page, k) => JSON.parse(await raw(page, k));

async function preset(page, list, active = {}, data = {}) {
  await page.evaluate(([l, a, d, lk]) => {
    localStorage.setItem(lk, JSON.stringify({ list: l, active: a }));
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v));
  }, [list, active, data, LIST]);
  await page.reload();
}
const rows = page => page.locator('#menuProfileList li');
const local = page => page.locator('#localList li');

test.beforeEach(async ({ page }) => { await page.goto('/split-costs/'); });

test('only the default profile: no button on the page, menu page lists "Privat"', async ({ page }) => {
  await expect(page.locator('[data-profile-switch]')).toBeHidden();
  await openMenuAt(page, '#menuProfiles');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Privat');
  await expect(rows(page).first().locator('.open')).toHaveAttribute('aria-current', 'true');
  // Only choosing here: no new, rename or delete – those are on the page "Profile & Konto"
  await expect(page.locator('#menuProfiles .btn.icon, #menuProfileNew')).toHaveCount(0);
  await expect(page.locator('#menuProfileManage')).toHaveAttribute('href', '../profiles/?from=split-costs');
  expect(await page.evaluate(() => Tools.profiles.enabled)).toBe(true);
});

test('Tools.profiles.key maps the app keys of another profile, not the default', async ({ page }) => {
  expect(await page.evaluate(k => Tools.profiles.key(k), KEY)).toBe(KEY);
  await preset(page, [{ id: ID, name: 'Familie' }], { 'split-costs': ID });
  expect(await page.evaluate(k => Tools.profiles.key(k), KEY)).toBe(`split-costs.p.${ID}.group.v1`);
  // Already mapped, shared and foreign keys stay as they are
  expect(await page.evaluate(k => Tools.profiles.key(k), `split-costs.p.${ID}.group.v1`)).toBe(`split-costs.p.${ID}.group.v1`);
  expect(await page.evaluate(() => Tools.profiles.key('tools.lang.v1'))).toBe('tools.lang.v1');
  expect(await page.evaluate(() => Tools.profiles.active())).toEqual({ id: ID, name: 'Familie', cloud: false });
});

test('each profile keeps its own data; the default keeps the old keys', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], {}, { [KEY]: GROUP, [`split-costs.p.${ID}.group.v1`]: OTHER });
  await expect(page.locator('#stateCard')).toContainText('Anna');
  await expect(page.locator('[data-profile-switch]')).toBeVisible();
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Privat');

  // Switch with the button on the page → menu page → row "Familie"; the page reloads
  await page.locator('.profile-switch').click();
  await expect(page.locator('#menuProfiles')).toBeVisible();
  await Promise.all([page.waitForEvent('load'), rows(page).filter({ hasText: 'Familie' }).locator('.open').click()]);
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Familie');
  await expect(page.locator('#stateCard')).toContainText('Xaver');
  await expect(page.locator('#stateCard')).not.toContainText('Anna');
  expect((await json(page, LIST)).active).toEqual({ 'split-costs': ID });

  // Writing in the profile leaves the default untouched
  await page.evaluate(() => Tools.save('split-costs.group.v1', { currency: '$', people: [], entries: [] }));
  expect((await json(page, `split-costs.p.${ID}.group.v1`)).currency).toBe('$');
  expect(await json(page, KEY)).toEqual(GROUP);
});

test('the page "Profile & Konto" creates, renames and deletes; the app chooses', async ({ page }) => {
  await page.evaluate(([k, g]) => localStorage.setItem(k, JSON.stringify(g)), [KEY, GROUP]);
  await openMenuAt(page, '#menuProfiles');
  await Promise.all([page.waitForURL(/\/profiles\/\?from=split-costs$/), page.click('#menuProfileManage')]);
  await expect(local(page)).toHaveCount(1);
  await expect(local(page).first()).toContainText('Privat');
  await expect(page.locator('#appList li', { hasText: 'Kosten teilen' })).toContainText('Profil: Privat');

  // A name that is taken (also the default in either language) is refused
  await onDialog(page, d => d.accept('private'), { once: true });
  await page.click('#btnNew');
  await expect(page.locator('.toast').last()).toContainText('private');
  expect(await raw(page, LIST)).toBeNull();

  // New profile: in the list, not yet in use anywhere (the page does not switch any app)
  await onDialog(page, d => d.accept('Fußball'), { once: true });
  await page.click('#btnNew');
  await expect(local(page)).toHaveCount(2);
  await expect(local(page).nth(1)).toContainText('gilt noch in keiner App');
  const st = await json(page, LIST);
  expect(st.list).toHaveLength(1);
  expect(st.list[0].name).toBe('Fußball');
  expect(st.list[0].id).toMatch(/^[a-z0-9]{6,40}$/);
  expect(st.active).toEqual({});

  // Back to the app, choose it there (reload) – empty app there, first start asks for names
  await Promise.all([page.waitForURL(/\/split-costs\/$/), page.getByRole('link', { name: 'Zurück zu Kosten teilen' }).click()]);
  await openMenuAt(page, '#menuProfiles');
  await Promise.all([page.waitForEvent('load'), rows(page).filter({ hasText: 'Fußball' }).locator('.open').click()]);
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Fußball');

  // Rename on the page; it shows where the profile is in use
  await page.goto('/profiles/');
  await expect(local(page).nth(1)).toContainText('gilt in: Kosten teilen');
  await expect(page.locator('#appList li', { hasText: 'Kosten teilen' })).toContainText('Profil: Fußball');
  await onDialog(page, d => { expect(d.defaultValue()).toBe('Fußball'); d.accept('Verein'); }, { once: true });
  await local(page).nth(1).getByRole('button', { name: 'Umbenennen: Fußball' }).click();
  await expect(local(page).nth(1)).toContainText('Verein');
  expect((await json(page, LIST)).list[0].name).toBe('Verein');

  // Delete: question, its data goes in every app, the app is back on the default
  await page.evaluate(id => localStorage.setItem(`split-costs.p.${id}.group.v1`, '{}'), st.list[0].id);
  let asked = '';
  await onDialog(page, d => { asked = d.message(); d.accept(); }, { once: true });
  await local(page).nth(1).getByRole('button', { name: 'Löschen: Verein' }).click();
  await expect(local(page)).toHaveCount(1);
  expect(asked).toContain('Verein');
  expect(await json(page, LIST)).toEqual({ list: [], active: {} });
  expect(await raw(page, `split-costs.p.${st.list[0].id}.group.v1`)).toBeNull();
  expect(await json(page, KEY)).toEqual(GROUP);
  await page.goto('/split-costs/');
  await expect(page.locator('#stateCard')).toContainText('Anna');
  await expect(page.locator('[data-profile-switch]')).toBeHidden();
});

test('an open app leaves a profile deleted on the page "Profile & Konto"', async ({ page, context }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], { 'split-costs': ID }, { [KEY]: GROUP, [`split-costs.p.${ID}.group.v1`]: OTHER });
  await expect(page.locator('#stateCard')).toContainText('Xaver');
  const mgr = await context.newPage();
  await mgr.goto('/profiles/');
  await onDialog(mgr, d => d.accept(), { once: true });
  await Promise.all([page.waitForEvent('load'), mgr.locator('#localList').getByRole('button', { name: 'Löschen: Familie' }).click()]);
  await expect(page.locator('#stateCard')).toContainText('Anna');
  await expect(page.locator('[data-profile-switch]')).toBeHidden();
});

test('cancelling the delete question keeps the profile', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], {}, { [`split-costs.p.${ID}.group.v1`]: OTHER });
  await page.goto('/profiles/');
  await onDialog(page, d => d.dismiss(), { once: true });
  await local(page).nth(1).getByRole('button', { name: 'Löschen: Familie' }).click();
  await expect(local(page)).toHaveCount(2);
  expect((await json(page, LIST)).list).toHaveLength(1);
  expect(await json(page, `split-costs.p.${ID}.group.v1`)).toEqual(OTHER);
});

test('profiles page: an AI agent reads the profiles and where they apply', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], { 'split-costs': ID });
  await page.goto('/profiles/');
  const r = await page.evaluate(() => Tools.mcp.tools().find(x => x.name.endsWith('get_profiles')).execute({}));
  expect(r.signedIn).toBe(false);
  expect(r.profiles).toEqual([
    { name: 'Privat', default: true, shared: false, inUse: ['board-games', 'intercom', 'card-games', 'quartet', 'rock-paper-scissors', 'sea-battle', 'timesheet', 'todo-notes'] },
    { name: 'Familie', default: false, shared: false, inUse: ['split-costs'] },
  ]);
});

test('the list is shared by all apps, the active profile is per app', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], { 'split-costs': ID });
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Familie');
  // Another app with profiles: the same list, but its own active profile (still the default one)
  await page.goto('/todo-notes/');
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Privat');
  expect(await page.evaluate(() => Tools.profiles.key('todo-notes.x'))).toBe('todo-notes.x');
  await openMenuAt(page, '#menuProfiles');
  await expect(rows(page)).toHaveCount(2);
  // An app without tool:profiles: no menu page, keys unchanged
  await page.goto('/beer-tally/');
  expect(await page.evaluate(() => Tools.profiles.enabled)).toBe(false);
  await expect(page.locator('#menuProfiles')).toHaveCount(0);
  expect(await page.evaluate(() => Tools.profiles.key('beer-tally.x'))).toBe('beer-tally.x');
});

test('backup holds every profile and its name; loading it restores the list', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }, { id: 'leer00001', name: 'Leer' }], { 'split-costs': ID },
    { [KEY]: GROUP, [`split-costs.p.${ID}.group.v1`]: OTHER });
  const backup = await page.evaluate(() => Tools.data.exportData());
  expect(Object.keys(backup.data).sort()).toEqual([KEY, `split-costs.p.${ID}.group.v1`]);
  // Only profiles with data in this app
  expect(backup.profiles).toEqual([{ id: ID, name: 'Familie' }]);

  // On another device (empty): data and profile name come back, the default stays active there
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(b => Tools.data.importData(b), backup);
  expect((await json(page, LIST)).list).toEqual([{ id: ID, name: 'Familie' }]);
  expect(await json(page, `split-costs.p.${ID}.group.v1`)).toEqual(OTHER);
  expect(await json(page, KEY)).toEqual(GROUP);

  // A known profile keeps its current name
  await page.evaluate(([lk, id]) => localStorage.setItem(lk, JSON.stringify({ list: [{ id, name: 'Zuhause' }], active: {} })), [LIST, ID]);
  await page.evaluate(b => Tools.data.importData(b), backup);
  expect((await json(page, LIST)).list).toEqual([{ id: ID, name: 'Zuhause' }]);
});

test('deleting all data of the app clears every profile, not only the current one', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], { 'split-costs': ID },
    { [KEY]: GROUP, [`split-costs.p.${ID}.group.v1`]: OTHER });
  await page.evaluate(() => Tools.data.importData({ format: 'phanlipo-tools-backup', formatVersion: 1, app: 'split-costs', data: {} }));
  expect(await raw(page, KEY)).toBeNull();
  expect(await raw(page, `split-costs.p.${ID}.group.v1`)).toBeNull();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('default profile is "Private", button and menu in English', async ({ page }) => {
    await switchLang(page, 'en');
    await preset(page, [{ id: ID, name: 'Family' }]);
    await expect(page.locator('.profile-switch')).toHaveText('Profile: Private');
    await openMenuAt(page, '#menuProfiles');
    await expect(rows(page).first()).toContainText('Private');
    await expect(page.locator('#menuProfileManage')).toContainText('Manage profiles');
    await expect(page.locator('#menuProfileLogin')).toContainText('Sign in');
    await page.goto('/profiles/');
    await expect(local(page).first()).toContainText('Private');
    await expect(page.locator('#btnNew')).toContainText('New profile');
    await expect(local(page).nth(1)).toContainText('not in use in any app yet');
  });
});

test('failed profile import preserves existing data, device keys and cached files', async ({ page }) => {
  await page.goto('/split-costs/');
  await preset(page, [], {}, { [KEY]: GROUP });
  const result = await page.evaluate(async ({ key, id, list }) => {
    const device = 'split-costs.local.id';
    localStorage.setItem(device, 'original');
    await Tools.keep.put('photo', new Blob(['image']));
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === list) throw new DOMException('Full', 'QuotaExceededError');
      return write.call(this, k, v);
    };
    let error = '';
    try {
      Tools.data.importData({ format: 'phanlipo-tools-backup', formatVersion: 1, app: 'split-costs',
        profiles: [{ id, name: 'Familie' }], data: { [key]: '{}', [device]: 'foreign' } });
    } catch (e) { error = e.message; }
    return { error, device: localStorage.getItem(device), file: !!(await Tools.keep.get('photo')) };
  }, { key: KEY, id: ID, list: LIST });
  expect(result.error).toContain('Speicher');
  expect(result.device).toBe('original');
  expect(result.file).toBe(true);
  expect(await json(page, KEY)).toEqual(GROUP);
});

test('failed saves show one persistent warning even when the caller ignores the result', async ({ page }) => {
  await page.goto('/split-costs/');
  expect(await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'split-costs.example') throw new DOMException('Full', 'QuotaExceededError');
      return write.call(this, k, v);
    };
    return [Tools.save('split-costs.example', 1), Tools.save('split-costs.example', 2)];
  })).toEqual([false, false]);
  await expect(page.locator('#message')).toContainText('Nicht gespeichert');
});
