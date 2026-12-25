// The shared picker (assets/shared/picker.js, UI-KONZEPT.md "Große Auswahl") on its own: entries without a category,
// no categories at all, second line of the button, fields that are built again, disabled, the shared search.
// The song picker with categories, search order and accessibility: songbook.spec.mjs.
import { test, expect, axe, pickEntry, VIEWPORTS } from './helpers.mjs';

const ZONES = [
  { id: 'local', name: 'Zeitzone des Geräts' },
  { id: '', name: 'Keine' },
  { id: 'berlin', group: 'eu', name: 'Berlin', meta: 'UTC+1', search: 'Deutschland' },
  { id: 'zurich', group: 'eu', name: 'Zürich', meta: 'UTC+1', search: 'Schweiz' },
  { id: 'tokyo', group: 'as', name: 'Tokyo', meta: 'UTC+9', search: 'Japan' },
  { id: 'lost', group: 'unknown', name: 'Ohne Gruppe' },
];

// The template page with one picker; make(o) can be called again to build the field anew, picks land in __picked
async function pickerPage(page, { value = 'local', groups = true, detail = false, rebuild = false } = {}) {
  await page.goto('/template/');
  await page.addScriptTag({ url: '../assets/shared/picker.js' });
  await page.evaluate(([items, o]) => {
    window.__picked = [];
    window.__value = o.value;
    const box = document.createElement('div');
    document.querySelector('main').prepend(box);
    window.make = () => {
      box.innerHTML = '<div class="form-field"><span id="zoneL">Ort</span><button type="button" class="picker-btn" id="zone" aria-labelledby="zoneL zone"></button></div>';
      window.picker = Picker.init({
        button: document.getElementById('zone'),
        title: () => 'Ort wählen', hint: () => 'Suchen', count: n => `${n} Orte`, empty: () => 'Kein Ort gefunden.',
        ...(o.groups ? { groups: () => [{ id: 'eu', name: 'Europa' }, { id: 'as', name: 'Asien' }, { id: 'af', name: 'Afrika' }] } : {}),
        ...(o.detail ? { detail: i => i.meta || '' } : {}),
        items: () => items, value: () => window.__value,
        onPick: id => { window.__picked.push(id); window.__value = id; if (o.rebuild) window.make(); else window.picker.update(); },
      });
    };
    window.make();
  }, [ZONES, { value, groups, detail, rebuild }]);
}
const names = page => page.locator('dialog.picker [data-pick] .name');
const search = page => page.locator('dialog.picker input[type="search"]');

test('entries without a (known) category stand at the top, only under "all"', async ({ page }) => {
  await pickerPage(page);
  await expect(page.locator('#zone')).toHaveText('Zeitzone des Geräts');
  await page.click('#zone');
  await expect(names(page)).toHaveText(['Zeitzone des Geräts', 'Keine', 'Ohne Gruppe', 'Berlin', 'Zürich', 'Tokyo']);
  await expect(page.locator('dialog.picker h3')).toHaveText(['Europa', 'Asien']);
  await expect(page.locator('dialog.picker [data-cat]')).toHaveText(['Alle', 'Europa', 'Asien']);   // no empty category
  await expect(page.locator('dialog.picker .picker-count')).toHaveText('6 Orte');
  await expect(page.locator('dialog.picker [aria-current="true"] .name')).toHaveText('Zeitzone des Geräts');
  await page.click('dialog.picker [data-cat="eu"]');
  await expect(names(page)).toHaveText(['Berlin', 'Zürich']);
  await page.click('dialog.picker [data-cat="all"]');
  await search(page).fill('gerats');
  await expect(names(page)).toHaveText(['Zeitzone des Geräts']);
});

test('an entry with an empty id ("none") can be chosen and is marked', async ({ page }) => {
  await pickerPage(page);
  await pickEntry(page, '#zone', '');
  expect(await page.evaluate(() => window.__picked)).toEqual(['']);
  await expect(page.locator('#zone')).toHaveText('Keine');
  await page.click('#zone');
  await expect(page.locator('dialog.picker [aria-current="true"] .name')).toHaveText('Keine');
});

test('without categories: one list in its order, no chips', async ({ page }) => {
  await pickerPage(page, { groups: false, value: 'tokyo' });
  await expect(page.locator('#zone')).toHaveText('Tokyo');
  await page.click('#zone');
  await expect(page.locator('dialog.picker .chips')).toBeHidden();
  await expect(page.locator('dialog.picker h3')).toHaveCount(0);
  await expect(page.locator('dialog.picker [data-fav]')).toHaveCount(0);   // stars only where the app wants them
  await expect(names(page)).toHaveText(ZONES.map(z => z.name));
});

test('the second line of the button: category, or what the app says', async ({ page }) => {
  await pickerPage(page, { value: 'berlin' });
  await expect(page.locator('#zone .meta')).toHaveText('Europa');
  await pickerPage(page, { value: 'berlin', detail: true });
  await expect(page.locator('#zone .meta')).toHaveText('UTC+1');
  await pickEntry(page, '#zone', 'local');
  await expect(page.locator('#zone .meta')).toHaveCount(0);
});

test('a page that builds its fields again after a choice: focus on the new button, no sheets left over', async ({ page }) => {
  await pickerPage(page, { rebuild: true });
  for (const id of ['berlin', 'tokyo', 'zurich']) {
    await pickEntry(page, '#zone', id);
    await expect(page.locator('#zone')).toBeFocused();
    await expect(page.locator('dialog.picker')).toHaveCount(0);
  }
  expect(await page.evaluate(() => window.__picked)).toEqual(['berlin', 'tokyo', 'zurich']);
});

test('Escape and the close button: nothing chosen, focus back on the button, opens fresh', async ({ page }) => {
  await pickerPage(page);
  // Escape in a filled search field empties it first (browser), the next one closes the sheet
  const escape = async () => {
    await page.keyboard.press('Escape');
    await expect(search(page)).toHaveValue('');
    await page.keyboard.press('Escape');
  };
  for (const close of [escape, () => page.click('dialog.picker [data-close]')]) {
    await page.click('#zone');
    await expect(search(page)).toHaveValue('');
    await search(page).fill('tokyo');
    await close();
    await expect(page.locator('dialog.picker')).toHaveCount(0);
    await expect(page.locator('#zone')).toBeFocused();
  }
  expect(await page.evaluate(() => window.__picked)).toEqual([]);
});

test('disabled: does not open, grey', async ({ page }) => {
  await pickerPage(page);
  await page.evaluate(() => { document.getElementById('zone').disabled = true; window.picker.open(); });
  await expect(page.locator('dialog.picker')).toHaveCount(0);
  const [text, muted] = await page.evaluate(() => {
    const p = document.createElement('p'); p.className = 'muted'; document.querySelector('main').append(p);
    return [getComputedStyle(document.getElementById('zone')).color, getComputedStyle(p).color];
  });
  expect(text).toBe(muted);
});

test('update() while the sheet is open keeps the search and shows new entries', async ({ page }) => {
  await pickerPage(page);
  await page.click('#zone');
  await search(page).fill('japan');
  await page.evaluate(() => { window.__value = 'tokyo'; window.picker.update(); });
  await expect(names(page)).toHaveText(['Tokyo']);
  await expect(page.locator('dialog.picker [aria-current="true"] .name')).toHaveText('Tokyo');
});

test('the search for lists on the page: case, umlauts, accents, ß and apostrophes do not matter, every word counts', async ({ page }) => {
  await pickerPage(page);
  const hit = (text, q) => page.evaluate(([t, s]) => Picker.matches(Picker.norm(t), Picker.words(s)), [text, q]);
  expect(await hit('Über allen Gipfeln', 'uber GIPFELN')).toBe(true);
  expect(await hit('Großer Café', '  cafe   grosser ')).toBe(true);
  expect(await hit('Sikelel’ iAfrika', "sikelel' iafrika")).toBe(true);
  expect(await hit('Über allen Gipfeln', 'uber wipfeln')).toBe(false);
  expect(await hit('Über allen Gipfeln', '')).toBe(true);
});

for (const colorScheme of ['light', 'dark']) test(`accessible at 375 px without categories and with a disabled button (${colorScheme})`, async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.mobile);
  await page.emulateMedia({ colorScheme });
  await pickerPage(page, { groups: false });
  await page.click('#zone');
  expect((await axe(page).include('dialog.picker').analyze()).violations.map(v => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.getElementById('zone').disabled = true; });
  expect((await axe(page).include('#zone').analyze()).violations.map(v => v.id)).toEqual([]);
});
