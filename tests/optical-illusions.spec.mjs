// Optische Täuschungen: overview → tabs, drawings follow the controls, reveal switches, values survive a reload,
// keyboard use, afterimage timer and the stepping-feet animation (only on request, stops when leaving).
import { test, expect, switchLang } from './helpers.mjs';

const LS = 'optical-illusions.state.v1';
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
async function show(page, id) {
  if (await page.locator('#overview').isVisible()) await page.click(`#overview [data-open="${id}"]`);
  else await page.click(`#tab-${id}`);
  await expect(page.locator(`#${id}`)).toBeVisible();
}

test.beforeEach(async ({ page }) => { await page.goto('/optical-illusions/'); });

test('every illusion has a picture with a description, controls and an explanation', async ({ page }) => {
  const ids = await page.locator('#overview [data-open]').evaluateAll(b => b.map(x => x.dataset.open));
  expect(ids).toHaveLength(10);
  for (const id of ids) {
    await show(page, id);
    const svg = page.locator(`#${id} .il-stage svg`);
    await expect(svg).toHaveAttribute('role', 'img');
    expect((await svg.getAttribute('aria-label')).length).toBeGreaterThan(20);
    expect(await svg.locator('*').count()).toBeGreaterThan(2);
    await expect(page.locator(`#${id} .il-controls input`).first()).toBeVisible();
    await expect(page.locator(`#${id} details.sub [data-lang="de"] .src`)).not.toBeEmpty();
  }
});

test('Müller-Lyer: both lines have the same length; fins and guide lines follow the controls', async ({ page }) => {
  await show(page, 'mueller-lyer');
  const lines = () => page.locator('#mueller-lyer svg line.il-ink').evaluateAll(ls => ls.map(l => ['x1', 'y1', 'x2', 'y2'].map(a => +l.getAttribute(a))));
  let L = await lines();
  const shafts = L.filter(([, y1, , y2]) => y1 === y2);
  expect(shafts).toHaveLength(2);
  expect(shafts[0][2] - shafts[0][0]).toBe(shafts[1][2] - shafts[1][0]);
  // fin length 35 at 35°: horizontal reach 35·cos 35°
  const fin = L.find(([x1, y1, x2, y2]) => y1 !== y2);
  expect(Math.abs(fin[2] - fin[0])).toBeCloseTo(35 * Math.cos(35 * Math.PI / 180), 0);
  await page.locator('#mueller-lyer-fin').fill('60');
  await expect(page.locator('#mueller-lyer output')).toHaveText(['35°', '60 px']);
  L = await lines();
  const fin2 = L.find(([x1, y1, x2, y2]) => y1 !== y2);
  expect(Math.abs(fin2[2] - fin2[0])).toBeCloseTo(60 * Math.cos(35 * Math.PI / 180), 0);
  await expect(page.locator('#mueller-lyer svg .il-guide')).toHaveCount(0);
  await page.check('#mueller-lyer-reveal');
  await expect(page.locator('#mueller-lyer svg .il-guide')).toHaveCount(2);
});

test('Ebbinghaus and contrast: the compared shapes are identical', async ({ page }) => {
  await show(page, 'ebbinghaus');
  const orange = page.locator('#ebbinghaus svg circle[fill="#e8590c"]');
  expect(await orange.evaluateAll(cs => cs.map(c => c.getAttribute('r')))).toEqual(['20', '20']);
  const all = await page.locator('#ebbinghaus svg circle').count();
  await page.check('#ebbinghaus-reveal');
  await expect(page.locator('#ebbinghaus svg circle')).toHaveCount(2);
  expect(all).toBeGreaterThan(10);
  await show(page, 'contrast');
  const fills = await page.locator('#contrast svg rect').evaluateAll(rs => rs.slice(1).map(r => r.getAttribute('fill')));
  expect(fills).toEqual(['rgb(128,128,128)', 'rgb(128,128,128)']);
  await page.locator('#contrast-grey').fill('30');
  await expect(page.locator('#contrast svg rect[fill="rgb(77,77,77)"]')).toHaveCount(2);
});

test('Kanizsa: turning the discs around rotates all three', async ({ page }) => {
  await show(page, 'kanizsa');
  await expect(page.locator('#kanizsa svg path.il-fill[transform]')).toHaveCount(0);
  await page.check('#kanizsa-rotate');
  await expect(page.locator('#kanizsa svg path.il-fill[transform^="rotate(180"]')).toHaveCount(3);
});

test('Necker cube: the view tints one face', async ({ page }) => {
  await show(page, 'necker');
  await expect(page.locator('#necker svg .il-face')).toHaveCount(0);
  await page.locator('#necker .seg button[data-v="a"]').click();
  await expect(page.locator('#necker .seg button[data-v="a"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#necker svg .il-face')).toHaveCount(1);
});

test('values and the open illusion survive a reload; reset restores the defaults', async ({ page }) => {
  await show(page, 'cafe-wall');
  await page.locator('#cafe-wall-shift').fill('0');
  await page.check('#cafe-wall-reveal');
  await page.reload();
  await expect(page.locator('#cafe-wall')).toBeVisible();
  await expect(page.locator('#cafe-wall-shift')).toHaveValue('0');
  await expect(page.locator('#cafe-wall-reveal')).toBeChecked();
  expect((await stored(page)).values['cafe-wall']).toEqual({ shift: 0, mortar: 3, grey: 50, reveal: true });
  await page.click('#cafe-wall [data-reset]');
  await expect(page.locator('#cafe-wall-shift')).toHaveValue('40');
  await expect(page.locator('#cafe-wall-reveal')).not.toBeChecked();
  expect((await stored(page)).values['cafe-wall']).toEqual({ shift: 40, mortar: 3, grey: 50, reveal: false });
});

test('broken stored values fall back to the defaults', async ({ page }) => {
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ view: 'tool', tab: 'hermann',
    values: { hermann: { size: 999, line: 'x', sparkle: 'yes', extra: 1 } } })), LS);
  await page.reload();
  await expect(page.locator('#hermann')).toBeVisible();
  await expect(page.locator('#hermann-size')).toHaveValue('70');
  await expect(page.locator('#hermann-line')).toHaveValue('9');
  await expect(page.locator('#hermann-sparkle')).not.toBeChecked();
});

test('works without a mouse: tabs, sliders and checkboxes by keyboard', async ({ page }) => {
  await page.locator('#overview [data-open="poggendorff"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#poggendorff')).toBeVisible();
  await page.locator('#tab-poggendorff').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#cafe-wall')).toBeVisible();
  await page.locator('#cafe-wall-mortar').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#cafe-wall-mortar')).toHaveValue('4');
  await page.locator('#cafe-wall-reveal').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#cafe-wall svg .il-guide')).toHaveCount(7);
});

test('afterimage: the figure disappears after the chosen time', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await show(page, 'afterimage');
  await page.locator('#afterimage-seconds').fill('10');
  await expect(page.locator('#afterimage svg circle')).toHaveCount(1);
  await page.click('#afterStart');
  await expect(page.locator('#afterProgress')).toBeVisible();
  await expect(page.locator('#afterimage-seconds')).toBeDisabled();
  await page.clock.runFor(9000);
  await expect(page.locator('#afterimage svg circle')).toHaveCount(1);
  await page.clock.runFor(1500);
  await expect(page.locator('#afterimage svg circle')).toHaveCount(0);
  await expect(page.locator('#afterStatus')).toHaveText('Jetzt: Was siehst du auf der weißen Fläche?');
  await expect(page.locator('#afterStart')).toHaveText('Nochmal');
  await page.click('#afterStart');
  await expect(page.locator('#afterimage svg circle')).toHaveCount(1);
});

test('stepping feet move only after start, evenly, and stop when switching', async ({ page }) => {
  await show(page, 'stepping-feet');
  const xs = () => page.locator('#stepping-feet svg rect[fill="#ffd43b"], #stepping-feet svg rect[fill="#1c3f94"]').evaluateAll(r => r.map(e => +e.getAttribute('x')));
  const start = await xs();
  expect(start[0]).toBe(start[1]);
  await page.waitForTimeout(300);
  expect(await xs()).toEqual(start);
  await page.click('#feetPlay');
  await expect(page.locator('#feetPlay')).toHaveText('Bewegung anhalten');
  await expect.poll(async () => (await xs())[0]).not.toBe(start[0]);
  const moving = await xs();
  expect(moving[0]).toBe(moving[1]);
  await page.click('#tab-necker');
  await page.click('#tab-stepping-feet');
  await expect(page.locator('#feetPlay')).toHaveText('Bewegung starten');
  const stopped = await xs();
  await page.waitForTimeout(300);
  expect(await xs()).toEqual(stopped);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('explains it and starts at the slowest speed', async ({ page }) => {
    await show(page, 'stepping-feet');
    await expect(page.locator('#feetCalm')).toBeVisible();
    await page.click('#feetPlay');
    await expect(page.locator('#stepping-feet-speed')).toHaveValue('10');
  });
});

test('switching the language re-renders controls and descriptions', async ({ page }) => {
  await show(page, 'necker');
  await switchLang(page, 'en');
  await expect(page.locator('#necker .seg button[data-v="both"]')).toHaveText('Open');
  await expect(page.locator('#necker [data-reset]')).toHaveText('Reset values');
  await expect(page.locator('#necker .il-stage svg')).toHaveAttribute('aria-label', /see-through cube/);
});
