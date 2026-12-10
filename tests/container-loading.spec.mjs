// Container beladen: pallets in a shipping container. Expected counts are worked out by hand in the comments
// (rows along the inner length of 12032 / 5898 mm and the inner width of 2352 mm), not taken from the page.
import { test, expect, openMenuAt, switchLang, clipboardText } from './helpers.mjs';

test.use({ locale: 'de-DE' });
test.beforeEach(async ({ page }) => { await page.goto('/container-loading/'); });

const value = (page, key) => page.locator('#res .calc-result', { has: page.locator('.k', { hasText: key }) }).locator('.v');

/** Pallet rectangles of the plan in container mm (the SVG uses mm as user units) */
const planRects = page => page.locator('#planSvg rect.pal').evaluateAll(list => list.map(r =>
  ({ x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') })));

/** Every pallet lies inside L × W, has the pallet size either way round, and none overlap */
function expectValidPlan(rects, L, W, a, b) {
  for (const r of rects) {
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(L);
    expect(r.y + r.h).toBeLessThanOrEqual(W);
    expect([`${a}x${b}`, `${b}x${a}`]).toContain(`${r.w}x${r.h}`);
  }
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const p = rects[i], q = rects[j];
      expect(p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h, `${i} overlaps ${j}`).toBe(false);
    }
}

test('default: 40\' high cube with Euro pallets, 25 per layer, stacked twice', async ({ page }) => {
  // Crosswise row (1200 across): 12032 / 800 = 15 pallets; beside it lengthwise (800 across): 12032 / 1200 = 10;
  // together 2000 of 2352 mm width → 25. Height 2698 / 1100 = 2 layers. 50 × 500 kg = 25 000 of 26 500 kg.
  await expect(value(page, 'Paletten gesamt')).toHaveText('50');
  await expect(value(page, 'Je Lage')).toHaveText('25');
  await expect(value(page, 'Lagen')).toHaveText('2');
  await expect(value(page, 'Gewicht')).toHaveText('25.000 kg');
  await expect(page.locator('#limit')).toHaveText('Begrenzt durch Bodenfläche und die erlaubten Lagen.');
  const rects = await planRects(page);
  expect(rects).toHaveLength(25);
  expectValidPlan(rects, 12032, 2352, 1200, 800);
  await expect(page.locator('#planSvg')).toHaveAccessibleName(/25 Paletten je Lage/);
});

test('20\' with industrial pallets interlocks ten pallets instead of nine', async ({ page }) => {
  // Plain rows give 9: (5898 / 1000 = 5) + (5898 / 1200 = 4). Turning four pallets around each other in the last
  // 2200 mm (1200 + 1000 both ways, 2200 ≤ 2352) adds one: 6 in 3600 mm + 4 in 2200 mm = 10.
  await page.click('#contPresets [data-container="20dv"]');
  await page.click('#palPresets [data-pallet="industry"]');
  await expect(value(page, 'Je Lage')).toHaveText('10');
  const rects = await planRects(page);
  expect(rects).toHaveLength(10);
  expectValidPlan(rects, 5898, 2352, 1200, 1000);
  // Euro in 20': 5898 / 800 = 7 crosswise + 5898 / 1200 = 4 lengthwise = 11
  await page.click('#palPresets [data-pallet="euro"]');
  await expect(value(page, 'Je Lage')).toHaveText('11');
  expectValidPlan(await planRects(page), 5898, 2352, 1200, 800);
});

test('weight, height and door limit the load; errors say why', async ({ page }) => {
  // 26 500 kg / 1 500 kg = 17 (room for 50)
  await page.fill('#pWeight', '1500');
  await expect(value(page, 'Paletten gesamt')).toHaveText('17');
  await expect(page.locator('#limit')).toHaveText('Begrenzt durch das Gewicht: Platz wäre für 50 Paletten.');
  await page.fill('#pWeight', '500');
  // 1400 mm: 2698 / 1400 = 1 layer although 2 are allowed
  await page.fill('#pHeight', '1400');
  await expect(value(page, 'Lagen')).toHaveText('1');
  await expect(page.locator('#limit')).toHaveText('Begrenzt durch die Innenhöhe: nur 1 Lage(n) passen übereinander.');
  // Higher than the door (2585) but lower than inside (2698)
  await page.fill('#pHeight', '2600');
  await expect(page.locator('#err')).toHaveText('Die Palette ist höher als die Türöffnung.');
  await expect(page.locator('#plan')).toBeHidden();
  await page.fill('#pHeight', '2800');
  await expect(page.locator('#err')).toHaveText('Die Palette ist höher als der Container innen.');
  await page.fill('#pHeight', '');
  await expect(page.locator('#err')).toHaveText('Bitte alle Maße eintragen: Höhe mit Ware.');
  await page.fill('#pHeight', '20');
  await expect(page.locator('#err')).toHaveText('Höhe mit Ware: erlaubt sind 50 bis 3.500.');
  // Not stackable: one layer, the field for layers goes away
  await page.fill('#pHeight', '1000');
  await page.uncheck('#pStackable');
  await expect(page.locator('#pLayers')).toBeHidden();
  await expect(value(page, 'Paletten gesamt')).toHaveText('25');
  await expect(page.locator('#limit')).toHaveText('Begrenzt durch die Bodenfläche (nicht stapelbar).');
});

test('own dimensions mark "Eigener", gap and quantity count, values survive a reload', async ({ page }) => {
  await page.fill('#cLength', '6000');
  await expect(page.locator('#contPresets [data-container="custom"]')).toHaveAttribute('aria-pressed', 'true');
  await page.fill('#cLength', '12032');
  await expect(page.locator('#contPresets [data-container="40hc"]')).toHaveAttribute('aria-pressed', 'true');
  // 50 mm gap: crosswise 850 each → 12082 / 850 = 14, lengthwise 1250 → 12082 / 1250 = 9 → 23 per layer
  await page.fill('#pGap', '50');
  await expect(value(page, 'Je Lage')).toHaveText('23');
  // 120 pallets at 46 per container → 3 containers, 28 in the last
  await page.fill('#pQty', '120');
  await expect(value(page, 'Container nötig')).toHaveText('3');
  await expect(page.locator('#res .calc-result', { hasText: 'Container nötig' })).toContainText('im letzten: 28 Paletten');
  await page.reload();
  await expect(page.locator('#pGap')).toHaveValue('50');
  await expect(page.locator('#pQty')).toHaveValue('120');
  await expect(value(page, 'Container nötig')).toHaveText('3');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('container-loading.settings.v1')).p))
    .toMatchObject({ length: 1200, width: 800, gap: 50, quantity: 120, stackable: true });
  // Back to the example values from the menu
  await openMenuAt(page, '#btnDefaults');
  await page.click('#btnDefaults');
  await expect(page.locator('#pGap')).toHaveValue('0');
  await expect(value(page, 'Paletten gesamt')).toHaveText('50');
});

test('copy gives a summary; English re-renders texts written by the script', async ({ page }) => {
  await page.click('#btnCopy');
  await expect.poll(() => clipboardText(page)).toBe([
    'Containerbeladung',
    "Container: 40' High Cube, 12.032 × 2.352 × 2.698 mm, 26.500 kg",
    'Paletten: Europalette 1200 × 800, 1.200 × 800 × 1.100 mm, 500 kg',
    'Ergebnis: 50 Paletten (25 je Lage × 2 Lage(n))',
    'Gewicht: 25.000 kg (94 % der Zuladung)',
    'Begrenzt durch Bodenfläche und die erlaubten Lagen.',
  ].join('\n'));
  await switchLang(page, 'en');
  await expect(value(page, 'Pallets in total')).toHaveText('50');
  await expect(page.locator('#contPresets [data-container="custom"]')).toHaveText('Custom');
  await expect(page.locator('#limit')).toHaveText('Limited by the floor and the allowed layers.');
});
