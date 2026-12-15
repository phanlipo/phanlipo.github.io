// assets/shared/map-controls.js (MapControls) on its own: zoom buttons and the popup next to a map button.
// The apps' popups are tested in weather (layers) and map-measure (measure, layers).
import { test, expect } from './helpers.mjs';
import { mapPage, ev } from './map-harness.mjs';

test.describe('MapControls', () => {
  test('zoom buttons and a popup next to its button', async ({ page }) => {
    await mapPage(page);
    await page.evaluate(() => {
      MapControls.zoom(view, document.getElementById('btnIn'), document.getElementById('btnOut'));
      window.pop = MapControls.popup(document.getElementById('btnPop'), document.getElementById('pop'), { wrap: document.getElementById('wrap') });
    });
    await page.locator('#btnIn').click();
    expect(await page.evaluate(() => view.z)).toBe(11);
    await page.locator('#btnOut').click(); await page.locator('#btnOut').click();
    expect(await page.evaluate(() => view.z)).toBe(9);
    expect((await ev(page)).view).toEqual([true, true, true]);

    // opens with the chosen entry focused, Escape closes and returns to the button
    const btn = page.locator('#btnPop'), pop = page.locator('#pop');
    await btn.click();
    await expect(pop).toBeVisible(); await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#optB')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(pop).toBeHidden(); await expect(btn).toBeFocused(); await expect(btn).toHaveAttribute('aria-expanded', 'false');

    // a choice closes it (without keepOpen)
    await btn.click(); await page.locator('#optA').click();
    await expect(pop).toBeHidden();

    // a tap on the map while it is open only closes it: no tap on the map
    await btn.click(); await expect(pop).toBeVisible();
    const box = await page.locator('#cv').boundingBox();
    await page.mouse.click(box.x + 50, box.y + 250);
    await expect(pop).toBeHidden();
    expect((await ev(page)).tap).toEqual([]);
    // closed, the same tap reaches the map
    await page.mouse.click(box.x + 50, box.y + 250);
    expect((await ev(page)).tap).toHaveLength(1);

    await page.evaluate(() => MapControls.pressed(document.getElementById('optA'), 1));
    await expect(page.locator('#optA')).toHaveAttribute('aria-pressed', 'true');
  });
});
