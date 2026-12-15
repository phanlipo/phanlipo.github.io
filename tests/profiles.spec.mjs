// Local profiles (common.js, <meta name="tool:profiles">, BACKEND-KONZEPT.md phase 2) – with split-costs as the
// first app: key mapping, the menu page "Profile" (create, switch, rename, delete), isolation of the data,
// the button "Profil: …", backups with profile names, apps without profiles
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

test.beforeEach(async ({ page }) => { await page.goto('/split-costs/'); });

test('only the default profile: no button on the page, menu page lists "Privat"', async ({ page }) => {
  await expect(page.locator('[data-profile-switch]')).toBeHidden();
  await openMenuAt(page, '#menuProfiles');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Privat');
  await expect(rows(page).first().locator('.open')).toHaveAttribute('aria-current', 'true');
  await expect(rows(page).first().locator('.btn.icon')).toHaveCount(0);
  // The profile page is the first row of the standard list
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

test('create, rename and delete a profile', async ({ page }) => {
  await page.evaluate(([k, g]) => localStorage.setItem(k, JSON.stringify(g)), [KEY, GROUP]);
  await openMenuAt(page, '#menuProfiles');
  // A name that is taken (also the default in either language) is refused
  await onDialog(page, d => d.accept('private'), { once: true });
  await page.click('#menuProfileNew');
  await expect(page.locator('.toast').last()).toContainText('private');
  expect(await raw(page, LIST)).toBeNull();

  // New profile: switches to it (reload) – empty app there, first start asks for names
  await onDialog(page, d => d.accept('Fußball'), { once: true });
  await Promise.all([page.waitForEvent('load'), page.click('#menuProfileNew')]);
  const st = await json(page, LIST);
  expect(st.list).toHaveLength(1);
  expect(st.list[0].name).toBe('Fußball');
  expect(st.list[0].id).toMatch(/^[a-z0-9]{6,40}$/);
  expect(st.active['split-costs']).toBe(st.list[0].id);
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('.profile-switch')).toHaveText('Profil: Fußball');

  // Rename
  await openMenuAt(page, '#menuProfiles');
  await onDialog(page, d => { expect(d.defaultValue()).toBe('Fußball'); d.accept('Verein'); }, { once: true });
  await rows(page).nth(1).getByRole('button', { name: 'Umbenennen: Fußball' }).click();
  await expect(rows(page).nth(1)).toContainText('Verein');
  expect((await json(page, LIST)).list[0].name).toBe('Verein');

  // Delete the current profile: question, its data goes, back to the default (reload)
  await page.evaluate(id => localStorage.setItem(`split-costs.p.${id}.group.v1`, '{}'), st.list[0].id);
  let asked = '';
  await onDialog(page, d => { asked = d.message(); d.accept(); }, { once: true });
  await Promise.all([page.waitForEvent('load'), rows(page).nth(1).getByRole('button', { name: /Verein/ }).last().click()]);
  expect(asked).toContain('Verein');
  expect(await json(page, LIST)).toEqual({ list: [], active: {} });
  expect(await raw(page, `split-costs.p.${st.list[0].id}.group.v1`)).toBeNull();
  expect(await json(page, KEY)).toEqual(GROUP);
  await expect(page.locator('#stateCard')).toContainText('Anna');
  await expect(page.locator('[data-profile-switch]')).toBeHidden();
});

test('cancelling the delete question keeps the profile', async ({ page }) => {
  await preset(page, [{ id: ID, name: 'Familie' }], {}, { [`split-costs.p.${ID}.group.v1`]: OTHER });
  await openMenuAt(page, '#menuProfiles');
  await onDialog(page, d => d.dismiss(), { once: true });
  await rows(page).nth(1).getByRole('button', { name: 'Löschen: Familie' }).click();
  await expect(rows(page)).toHaveCount(2);
  expect((await json(page, LIST)).list).toHaveLength(1);
  expect(await json(page, `split-costs.p.${ID}.group.v1`)).toEqual(OTHER);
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
    await expect(page.locator('#menuProfileNew')).toContainText('New profile');
  });
});
