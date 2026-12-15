// Colour input (UI-KONZEPT.md, „Farbe“): every app uses the native input[type=color] with the one look of
// base.css – labelled .form-field, full field width, 44 px high – and no own picker CSS or hex text field.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/lib.mjs';
import { test, expect, apps, VIEWPORTS } from './helpers.mjs';

test('colour input · no app styles input[type=color] itself', () => {
  const offenders = [];
  for (const app of apps()) {
    const dir = join(ROOT, app.folder);
    const files = readdirSync(dir).filter(f => /\.(html|css)$/.test(f) && statSync(join(dir, f)).isFile());
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      const css = f.endsWith('.css') ? text : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
      if (/\[type=["']?color["']?\]/.test(css)) offenders.push(`${app.folder}/${f}`);
    }
  }
  expect(offenders, 'colour fields get their look from assets/base.css only').toEqual([]);
});

/** Size and look of a colour field and the field (.form-field) around it */
const measure = (page, sel) => page.locator(sel).evaluate(el => {
  const r = el.getBoundingClientRect(), f = el.closest('.form-field'), cs = getComputedStyle(el);
  return {
    width: r.width, height: r.height, fieldWidth: f ? f.getBoundingClientRect().width : 0,
    label: f ? (f.querySelector(`label[for="${el.id}"]`) || f.querySelector('label,span'))?.textContent.trim() : '',
    radius: cs.borderTopLeftRadius, border: cs.borderTopWidth,
  };
});

const expectShared = async (page, sel) => {
  const m = await measure(page, sel);
  expect(m.label, `${sel}: labelled .form-field`).not.toBe('');
  expect(m.height, `${sel}: 44 px touch target`).toBeGreaterThanOrEqual(44);
  expect(Math.abs(m.width - m.fieldWidth), `${sel}: fills the field`).toBeLessThanOrEqual(1);
  expect(m.radius).toBe('8px');
  expect(m.border).toBe('1px');
};

test.describe('colour input', () => {
  test.use({ viewport: VIEWPORTS.mobile });

  test('marquee · both colours as labelled fields, a change shows at once and is kept', async ({ page }) => {
    await page.goto('/marquee/');
    await expectShared(page, '#fg');
    await expectShared(page, '#bg');
    await page.locator('#fg').fill('#336699');
    await expect(page.locator('#swatches [aria-pressed="true"]')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('marquee.settings.v1') || '{}').fg)).toBe('#336699');
    await page.reload();
    await expect(page.locator('#fg')).toHaveValue('#336699');
  });

  test('appointment-card · colour field has the shared look', async ({ page }) => {
    await page.goto('/appointment-card/');
    await expectShared(page, '#fInk');
  });

  test('paint · the own-colour dialog has only the native picker', async ({ page }) => {
    await page.goto('/paint/');
    await page.click('#btnAddColor');
    await expect(page.locator('#colorDlg')).toBeVisible();
    await expect(page.locator('#colorDlg input')).toHaveCount(1);
    await expectShared(page, '#colorPick');
  });
});
