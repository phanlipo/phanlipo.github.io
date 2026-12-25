// Ja oder Nein: the No button can never be pressed (runs away, shrinks), Yes celebrates; question, texts and
// options are saved; shared links ask someone else's question without touching the own settings.
import { test, expect, openMenuAt, closeMenu, switchLang, privateClipboard, clipboardText, animationsDone } from './helpers.mjs';

const LS = 'yes-or-no.settings.v1';
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
const box = loc => loc.boundingBox();
const centre = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

test.beforeEach(async ({ page }) => { await page.goto('/yes-or-no/'); });

test('default question; clicking No never answers – the button flees, shrinks and teases', async ({ page }) => {
  await expect(page.locator('#question')).toHaveText('Gefällt dir diese Seite?');
  await expect(page.locator('#btnYes')).toHaveText('Ja');
  const no = page.locator('#btnNo');
  await expect(no).toHaveText('Nein');
  const b0 = await box(no);
  // A real click: the button is gone before the click lands
  await page.mouse.click(centre(b0).x, centre(b0).y);
  await expect(no).toHaveClass(/flying/);
  await expect(no).toHaveText('Sicher?');
  await animationsDone(no);
  const b1 = await box(no);
  expect(Math.hypot(centre(b1).x - centre(b0).x, centre(b1).y - centre(b0).y)).toBeGreaterThan(40);
  // 15 % smaller per escape (default)
  expect(await no.evaluate(e => e.style.transform)).toBe('scale(0.85)');
  // Keyboard: Enter on the focused button only makes it flee again
  await no.focus();
  await page.keyboard.press('Enter');
  await expect(no).toHaveText('Wirklich?');
  await page.keyboard.press(' ');
  await expect(no).toHaveText('Überleg nochmal');
  // Still the question – No never leads anywhere
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#party')).toBeHidden();
  // The Yes button grows meanwhile (1 + 3 × 0.06)
  expect(await page.locator('#btnYes').evaluate(e => e.style.transform)).toBe('scale(1.18)');
});

test('a size change while No is flying does not stop it: it still lands at its target', async ({ page }) => {
  const no = page.locator('#btnNo');
  const target = await page.evaluate(async () => {
    const btn = document.getElementById('btnNo'), arena = document.getElementById('arena');
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const to = { left: btn.style.left, top: btn.style.top };
    arena.style.paddingBottom = '3px';                        // observed size changes in the middle of the flight
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return to;
  });
  await animationsDone(no);
  const now = await no.evaluate(e => ({ left: e.style.left, top: e.style.top }));
  expect(Math.abs(parseFloat(now.left) - parseFloat(target.left))).toBeLessThan(4);
  expect(Math.abs(parseFloat(now.top) - parseFloat(target.top))).toBeLessThan(4);
});

test('the mouse coming close makes No run away and it stays inside the arena; it never gets below 30 %', async ({ page }) => {
  const no = page.locator('#btnNo'), arena = await box(page.locator('#arena'));
  const mid = centre(arena);
  for (let i = 0; i < 14; i++) {
    const b = await box(no), c = centre(b);
    // Approach from the side of the arena centre, 50 px off the visible edge (default distance 60 px)
    const x = c.x > mid.x ? b.x - 50 : b.x + b.width + 50;
    await page.mouse.move(x, c.y);
    await expect(no).toHaveAttribute('data-escapes', String(i + 1));
    await animationsDone(no);
    const n = await box(no);
    expect(n.x).toBeGreaterThanOrEqual(arena.x - 1);
    expect(n.y).toBeGreaterThanOrEqual(arena.y - 1);
    expect(n.x + n.width).toBeLessThanOrEqual(arena.x + arena.width + 1);
    expect(n.y + n.height).toBeLessThanOrEqual(arena.y + arena.height + 1);
  }
  expect(await no.evaluate(e => e.style.transform)).toBe('scale(0.3)');
  // The Yes button stops growing at 1.6
  expect(await page.locator('#btnYes').evaluate(e => e.style.transform)).toBe('scale(1.6)');
});

test('a touch on No only makes it flee', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 700 } });
  const page = await ctx.newPage();
  await page.goto('/yes-or-no/');
  const no = page.locator('#btnNo');
  const b = await box(no);
  await page.touchscreen.tap(centre(b).x, centre(b).y);
  await expect(no).toHaveClass(/flying/);
  await expect(page.locator('#party')).toBeHidden();
  await animationsDone(no);
  const b2 = await box(no);
  expect(b2.x + b2.width).toBeLessThanOrEqual(375);
  await ctx.close();
});

test('Yes shows confetti and the celebration; Ask again starts over', async ({ page }) => {
  const no = page.locator('#btnNo');
  await no.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  // By keyboard: the No button sits at a random spot and would run away once more from a mouse passing close by
  await page.locator('#btnYes').press('Enter');
  await expect(page.locator('#party')).toBeVisible();
  await expect(page.locator('#play')).toBeHidden();
  await expect(page.locator('#confetti')).toHaveAttribute('data-active', 'true');
  await expect(page.locator('#partyMsg')).toHaveText('Juhu! Das freut mich riesig.');
  await expect(page.locator('#partyEcho')).toHaveText('„Gefällt dir diese Seite?“ – Ja!');
  await expect(page.locator('#partyEscapes')).toHaveText('Der Nein-Knopf ist 2× geflüchtet.');
  await expect(page.locator('#partyMsg')).toBeFocused();
  await page.click('#btnAgain');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#confetti')).toBeHidden();
  await expect(no).toHaveText('Nein');
  await expect(no).not.toHaveClass(/flying/);
  await page.click('#btnYes');
  await expect(page.locator('#partyEscapes')).toHaveText('Ganz ohne Zögern – wie schön!');
});

test('own question, texts and options are saved; the celebration follows them', async ({ page }) => {
  await page.click('#btnEdit');
  await expect(page.locator('#fQuestion')).toBeVisible();
  await page.fill('#fQuestion', 'Gehen wir heute Pizza essen?');
  await page.fill('#fYes', 'Klar!');
  await page.fill('#fNo', 'Lieber nicht');
  await page.fill('#fMsg', 'Ich reserviere!');
  await page.locator('#style [data-style="hearts"]').click();
  await page.uncheck('#optTaunt');
  await page.uncheck('#optGrow');
  await page.locator('#optShrink').fill('0');
  await expect(page.locator('#optShrinkOut')).toHaveText('aus');
  await page.locator('#optDistance').fill('0');
  await expect(page.locator('#optDistanceOut')).toHaveText('nur beim Klicken');
  expect(await stored(page)).toEqual({ question: 'Gehen wir heute Pizza essen?', yes: 'Klar!', no: 'Lieber nicht', msg: 'Ich reserviere!',
    style: 'hearts', sound: true, vibrate: true, distance: 0, shrink: 0, taunt: false, grow: false });
  await page.reload();
  await expect(page.locator('#question')).toHaveText('Gehen wir heute Pizza essen?');
  const no = page.locator('#btnNo');
  // Distance 0: the mouse may come close
  const b = await box(no);
  await page.mouse.move(b.x - 10, centre(b).y);
  await expect(no).not.toHaveClass(/flying/);
  await no.focus();
  await page.keyboard.press('Enter');
  await expect(no).toHaveText('Lieber nicht');
  await animationsDone(no);
  expect(await no.evaluate(e => e.style.transform)).toBe('');
  expect(await page.locator('#btnYes').evaluate(e => e.style.transform)).toBe('');
  await page.click('#btnYes');
  await expect(page.locator('#partyMsg')).toHaveText('Ich reserviere!');
  await expect(page.locator('#partyEcho')).toHaveText('„Gehen wir heute Pizza essen?“ – Klar!!');
  await expect(page.locator('#badgePath')).toHaveAttribute('d', /^M50 88C/);
});

test('restore defaults can be undone', async ({ page }) => {
  await openMenuAt(page, '#fQuestion');
  await page.fill('#fQuestion', 'Kaffee?');
  await page.click('#btnDefaults');
  await expect(page.locator('#fQuestion')).toHaveValue('');
  expect((await stored(page)).question).toBe('');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#fQuestion')).toHaveValue('Kaffee?');
  expect((await stored(page)).question).toBe('Kaffee?');
});

test('a shared link asks its question without changing the own settings; the link is copied with the texts', async ({ page }) => {
  await privateClipboard(page);
  await page.goto('/yes-or-no/#q=' + encodeURIComponent('Willst du mich heiraten?') + '&y=' + encodeURIComponent('Ja, ich will') + '&m=Hurra');
  await expect(page.locator('#question')).toHaveText('Willst du mich heiraten?');
  await expect(page.locator('#btnYes')).toHaveText('Ja, ich will');
  await expect(page.locator('#btnNo')).toHaveText('Nein');
  expect(await stored(page)).toBeNull();
  await page.click('#btnYes');
  await expect(page.locator('#partyMsg')).toHaveText('Hurra');
  // Copy link (settings): the same texts, defaults left out
  await openMenuAt(page, '#btnCopyLink');
  await page.click('#btnCopyLink');
  await expect(page.locator('#toast')).toHaveText('Link kopiert');
  const link = new URL(await clipboardText(page));
  expect(link.pathname).toBe('/yes-or-no/');
  expect(Object.fromEntries(new URLSearchParams(link.hash.slice(1)))).toEqual({ q: 'Willst du mich heiraten?', y: 'Ja, ich will', m: 'Hurra' });
  // Editing turns it into the own question and drops the link part
  await page.fill('#fQuestion', 'Eigene Frage');
  // location itself: page.url() follows history.replaceState only a little later
  expect(await page.evaluate(() => location.hash)).toBe('');
  expect((await stored(page)).question).toBe('Eigene Frage');
  await closeMenu(page);
  await expect(page.locator('#question')).toHaveText('Eigene Frage');
  await expect(page.locator('#btnYes')).toHaveText('Ja');
});

test('Share falls back to copying the link without Web Share', async ({ page }) => {
  await privateClipboard(page);
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await page.reload();
  await page.click('#btnYes');
  await page.click('#btnShare');
  await expect(page.locator('#toast')).toHaveText('Link kopiert');
  expect(new URLSearchParams(new URL(await clipboardText(page)).hash.slice(1)).get('q')).toBe('Gefällt dir diese Seite?');
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('default texts follow the language; stored texts stay empty', async ({ page }) => {
    await expect(page.locator('#question')).toHaveText('Do you like this page?');
    await expect(page.locator('#btnYes')).toHaveText('Yes');
    await page.locator('#btnNo').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#btnNo')).toHaveText('Sure?');
    await page.click('#btnYes');
    await expect(page.locator('#partyEscapes')).toHaveText('The No button ran away once.');
    await switchLang(page, 'de');
    await expect(page.locator('#partyMsg')).toHaveText('Juhu! Das freut mich riesig.');
    await expect(page.locator('#question')).toHaveText('Gefällt dir diese Seite?');
  });
});
