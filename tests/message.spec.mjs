// Notes to the user (Tools.toast, Tools.undo, Tools.message in assets/common.js; rules in UI-KONZEPT.md 4d).
// That a message covers no control is checked for every app in tests/ui.spec.mjs.
import { test, expect, axe, openMenu } from './helpers.mjs';

const LONG = 'Dieser Text ist länger als vierzig Zeichen und wird deshalb zu einer Karte.';
const say = (page, o) => page.evaluate(o => { Tools.message(o); }, o);
const top = (page, sel) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top, sel);

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

test.describe('short toast', () => {
  test('one or two lines at the bottom, goes by itself, lets taps through', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.toast('Text kopiert'); });
    const el = page.locator('#toast');
    await expect(el).toHaveClass('toast show');
    const box = await el.boundingBox();
    expect(box.height).toBeLessThan(44);
    expect(await el.evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
    await page.waitForTimeout(2000);
    await expect(el, 'still readable after 2 s, whatever time the app gave').toHaveClass(/show/);
    await expect(el).not.toHaveClass(/show/);
  });

  test('uses the width of the phone: 100 characters with a button take at most three lines', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.toast('Der Eintrag mit einem ziemlich langen Namen wurde aus der Liste der gespeicherten Dinge entfernt.', { action: { label: 'Zeigen', run() {} } }); });
    const box = await page.locator('#toast').boundingBox();
    expect(box.width).toBeGreaterThan(300);
    expect(box.height).toBeLessThan(110);
  });

  test('"Rückgängig" survives the next plain toast and works', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { window.undone = 0; Tools.undo('Zettel gelöscht', () => { window.undone++; }); Tools.toast('Kopiert'); });
    await expect(page.locator('#toast')).toHaveText('Kopiert');
    const undo = page.locator('.toast.kept');
    const a = await undo.boundingBox(), b = await page.locator('#toast').boundingBox();
    expect(a.y + a.height, 'above the new one, not on it').toBeLessThanOrEqual(b.y);
    await undo.getByRole('button', { name: 'Rückgängig' }).click();
    expect(await page.evaluate(() => window.undone)).toBe(1);
  });

  test('a toast with a button moves out of the way when a control appears under it', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.toast('Seite ohne Text', { action: { label: 'Erkennen', run() {} } }); });
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button id="late" style="position:fixed;left:0;right:0;bottom:0;height:90px">Abbrechen</button>'));
    await expect.poll(async () => { const b = await page.locator('#toast').boundingBox(); return b.y + b.height; }).toBeLessThanOrEqual(667 - 90);
    await page.evaluate(() => { Tools.toast('Kopiert'); });
    await expect(page.locator('.toast'), 'only "Rückgängig" survives the next toast').toHaveCount(1);
  });

  test('stands above a bar at the bottom instead of on it', async ({ page }) => {
    await page.goto('/paint/');
    await page.evaluate(() => { Tools.undo('Gelöscht', () => {}); });
    const t = await page.locator('#toast').boundingBox();
    const bar = await page.locator('.toolbar').filter({ visible: true }).last().boundingBox();
    expect(t.y + t.height).toBeLessThanOrEqual(bar.y);
  });
});

test.describe('message', () => {
  test('moves the page down by its height, stays, closes with ✕; the page is back where it was', async ({ page }) => {
    await page.goto('/template/');
    const before = await top(page, 'main');
    await say(page, { title: 'Fertig', text: LONG });
    const m = page.locator('#message');
    await expect(m).toBeVisible();
    await expect(m).toHaveAttribute('role', 'status');
    const h = await page.evaluate(() => document.querySelector('.message-slot').offsetHeight);
    expect(await top(page, 'main')).toBeCloseTo(before + h, 0);
    const box = await m.boundingBox();
    expect(box.width, 'full width of the phone').toBeGreaterThan(345);
    await page.waitForTimeout(1500);
    await expect(m).toBeVisible();
    const x = m.getByRole('button', { name: 'Meldung schließen' }), xb = await x.boundingBox();
    expect(Math.min(xb.width, xb.height)).toBeGreaterThanOrEqual(44);
    await x.click();
    await expect(m).toHaveCount(0);
    expect(await top(page, 'main')).toBeCloseTo(before, 0);
  });

  test('on a scrolled page the content moves by the height of the card, nothing disappears under it', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { document.querySelector('main').insertAdjacentHTML('beforeend', '<div style="height:3000px"></div><button id="probe">x</button><div style="height:3000px"></div>'); document.querySelector('#probe').scrollIntoView({ block: 'center' }); scrollBy(0, 300); });
    const y = await top(page, '#probe');
    expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThan(60);
    await say(page, { title: 'Fertig', text: 'Kurz' });
    const slot = await page.locator('.message-slot').boundingBox();
    expect(slot.y).toBeCloseTo(0, 0);
    expect(await top(page, '#probe')).toBeCloseTo(y + slot.height, 0);
    await page.waitForTimeout(200);
    expect(await top(page, '#probe'), 'no scroll anchoring afterwards').toBeCloseTo(y + slot.height, 0);
    await page.locator('.message-x').click();
    expect(await top(page, '#probe')).toBeCloseTo(y, 0);
  });

  test('swipe: a short one springs back, a long one closes, from the edge of the screen nothing happens', async ({ page }) => {
    await page.goto('/template/');
    await say(page, { kind: 'warn', title: 'Achtung', text: LONG });
    const m = page.locator('#message'), box = await m.boundingBox(), y = box.y + box.height / 2;
    const swipe = async (from, to) => { await page.mouse.move(from, y); await page.mouse.down(); await page.mouse.move((from + to) / 2, y, { steps: 4 }); await page.waitForTimeout(150); await page.mouse.move(to, y, { steps: 4 }); await page.mouse.up(); };
    await swipe(120, 155);
    await expect(m).toHaveCSS('transform', 'none');
    await swipe(15, 250);
    await expect(m).toHaveCSS('transform', 'none');
    await swipe(120, 280);
    await expect(m).toHaveCount(0);
  });

  test('button: closes the message and runs once; Escape closes and gives the focus back', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { window.ran = 0; Tools.message({ title: 'A', text: 'b', action: { label: 'Ansehen', icon: 'eye', run() { window.ran++; } } }); });
    await page.locator('#message').getByRole('button', { name: 'Ansehen' }).click();
    await expect(page.locator('#message')).toHaveCount(0);
    expect(await page.evaluate(() => window.ran)).toBe(1);
    await page.locator('#btnDemo').focus();
    await say(page, { title: 'A', text: 'b' });
    await expect(page.locator('#btnDemo'), 'a message never takes the focus').toBeFocused();
    await page.keyboard.press('Shift+Tab');
    for (let i = 0; i < 30 && !await page.locator('.message-x').evaluate(e => e === document.activeElement); i++) await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Escape');
    await expect(page.locator('#message')).toHaveCount(0);
  });

  test('one at a time: errors first, the same one only once, close() from the page', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => {
      Tools.message({ title: 'Info', text: '1' });
      window.err = Tools.message({ kind: 'err', title: 'Fehler', text: '2' });
      Tools.message({ kind: 'err', title: 'Fehler', text: '2' });
      Tools.message({ kind: 'warn', title: 'Warnung', text: '3' });
    });
    const m = page.locator('.message');
    await expect(m).toHaveCount(1);
    await expect(m).toContainText('Fehler');
    await expect(m).toHaveAttribute('role', 'alert');
    await page.evaluate(() => window.err.close());
    await expect(m).toContainText('Warnung');
    await page.locator('.message-x').click();
    await expect(m).toContainText('Info');
    await page.locator('.message-x').click();
    await expect(m).toHaveCount(0);
  });

  test('neither comes nor goes while a finger is down or somebody is typing', async ({ page }) => {
    await page.goto('/template/');
    await page.mouse.move(180, 500);
    await page.mouse.down();
    await say(page, { title: 'Fertig', text: 'x' });
    await page.waitForTimeout(700);
    await expect(page.locator('#message')).toHaveCount(0);
    await page.mouse.up();
    await expect(page.locator('#message')).toBeVisible();
    await page.locator('.message-x').click();
    await page.evaluate(() => { document.querySelector('main').insertAdjacentHTML('afterbegin', '<textarea id="ta" aria-label="x"></textarea>'); });
    await page.locator('#ta').press('a');
    await say(page, { title: 'Fertig', text: 'x' });
    expect(await page.locator('#message').count()).toBe(0);
    await expect(page.locator('#message')).toBeVisible();
  });

  test('in the menu it appears inside, afterwards it is back on the page', async ({ page }) => {
    await page.goto('/template/');
    await openMenu(page);
    await say(page, { title: 'Fertig', text: 'x' });
    await expect(page.locator('#appMenu #message')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('body>.message-slot #message')).toBeVisible();
  });

  test('in a dialog without a head bar it appears below the heading, not after closing', async ({ page }) => {
    await page.goto('/duty-roster/');
    for (const row of [false, true]) {
      await page.evaluate(row => {
        const d = document.createElement('dialog');
        d.className = 'dialog'; d.id = 'dlg';
        d.innerHTML = `<div class="dialog-body"><div ${row ? 'style="display:flex"' : ''}><h2>Titel</h2><span>x</span></div><button>Weiter</button></div>`;
        document.body.append(d); d.showModal(); Tools.failed('Ging nicht.');
      }, row);
      await expect(page.locator('#dlg #message')).toContainText('Ging nicht.');
      const [h, m, b] = [await page.locator('#dlg h2').boundingBox(), await page.locator('#message').boundingBox(), await page.locator('#dlg button', { hasText: 'Weiter' }).boundingBox()];
      expect(m.y).toBeGreaterThanOrEqual(h.y + h.height - 1);
      expect(m.y + m.height).toBeLessThanOrEqual(b.y + 1);
      await page.locator('.message-x').click();
      await expect(page.locator('#message')).toHaveCount(0);
      await page.evaluate(() => document.querySelector('#dlg').remove());
    }
  });

  test('Tools.failed: several files at once share one card, a later failure replaces it', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.failed([]); });
    await expect(page.locator('#message')).toHaveCount(0);
    await page.evaluate(() => { Tools.failed(['A fehlt.', 'B fehlt.']); Tools.failed('B fehlt.'); Tools.failed('C fehlt.'); Tools.failed('D fehlt.'); Tools.failed('E fehlt.'); });
    await expect(page.locator('#message')).toHaveCount(1);
    await expect(page.locator('#message p')).toHaveText('A fehlt. B fehlt. C fehlt. (und 2 weitere)');
    await expect(page.locator('#message')).toHaveAttribute('role', 'alert');
    await page.locator('h1').click();   // a tap: the next try
    await page.evaluate(() => { Tools.failed('F fehlt.'); });
    await expect(page.locator('#message p')).toHaveText('F fehlt.');
    await page.locator('h1').click();
    await page.evaluate(() => { Tools.message({ kind: 'warn', text: 'Fast alles geladen.' }); });   // the next try worked
    await expect(page.locator('#message p')).toHaveText('Fast alles geladen.');
    await page.locator('.message-x').click();
    await expect(page.locator('#message')).toHaveCount(0);
  });

  test('Tools.copied: short when it worked, a message when not – gone with the next success', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.copied(false, 'Text kopiert'); });
    await expect(page.locator('#message')).toContainText('Nicht kopiert');
    await expect(page.locator('#toast')).toHaveCount(0);
    await page.evaluate(() => { Tools.copied(true, 'Text kopiert'); });
    await expect(page.locator('#toast')).toHaveText('Text kopiert');
    await expect(page.locator('#message')).toHaveCount(0);
  });

  test('Tools.notSaved: one wording for data that could not be stored', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { Tools.notSaved(); });
    await expect(page.locator('#message.err')).toContainText('Nicht gespeichert');
    await expect(page.locator('#message.err')).toContainText('Der Speicher im Browser ist voll.');
  });

  for (const colorScheme of ['light', 'dark']) test(`accessible (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/template/');
    for (const kind of ['info', 'ok', 'warn', 'err']) {
      await page.evaluate(k => { window.m = Tools.message({ kind: k, title: 'Titel', text: 'Text', action: { label: 'Ansehen', run() {} } }); }, kind);
      expect((await axe(page).analyze()).violations.map(v => v.id)).toEqual([]);
      await page.evaluate(() => window.m.close());
    }
  });
});

test.describe('long toast', () => {
  test('becomes a card with ✕ and goes after the time needed to read it', async ({ page }) => {
    await page.clock.install();
    await page.goto('/template/');
    const before = await top(page, 'main');
    await page.evaluate(t => { Tools.toast(t); }, LONG);
    await expect(page.locator('#toast.message')).toHaveText(LONG);
    expect(await top(page, 'main')).toBeGreaterThan(before + 40);
    await page.clock.runFor(5500);
    await expect(page.locator('#toast.message')).toBeVisible();
    await page.clock.runFor(2500);
    await expect(page.locator('#toast.message')).toHaveCount(0);
    expect(await top(page, 'main')).toBeCloseTo(before, 0);
  });

  test('comes before an open message, which is back afterwards; a short one replaces it', async ({ page }) => {
    await page.goto('/template/');
    await say(page, { kind: 'err', title: 'Fehler', text: 'x' });
    await page.evaluate(t => { Tools.toast(t); }, LONG);
    await expect(page.locator('.message')).toHaveCount(1);
    await expect(page.locator('.message')).toHaveText(LONG);
    await page.evaluate(() => { Tools.toast('Kopiert'); });
    await expect(page.locator('#toast')).toHaveText('Kopiert');
    await expect(page.locator('#message')).toContainText('Fehler');
  });
});

test.describe('stage, games and full screen', () => {
  test('a drawing survives a message', async ({ page }) => {
    await page.goto('/paint/');
    const cv = page.locator('main canvas').first(), b = await cv.boundingBox();
    await page.mouse.move(b.x + 100, b.y + 150); await page.mouse.down(); await page.mouse.move(b.x + 220, b.y + 260, { steps: 8 }); await page.mouse.up();
    const shot = () => page.evaluate(() => [...document.querySelectorAll('main canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] < 200) n++; return n; }));
    const ink = await shot();
    expect(Math.max(...ink)).toBeGreaterThan(50);
    await say(page, { kind: 'err', title: 'Fehler', text: 'x' });
    await expect(page.locator('#message')).toBeVisible();
    await page.locator('.message-x').click();
    await expect(page.locator('#message')).toHaveCount(0);
    await expect.poll(shot).toEqual(ink);
  });

  test('a running game: messages wait, only a loss of data shows at once; long toasts stay at the bottom', async ({ page }) => {
    await page.goto('/snake/');
    await page.evaluate(() => document.body.classList.add('playing'));
    await say(page, { title: 'Info', text: 'x' });
    await page.waitForTimeout(700);
    await expect(page.locator('.message')).toHaveCount(0);
    await page.evaluate(t => { Tools.toast(t); }, LONG);
    await expect(page.locator('#toast')).toHaveClass('toast show');
    await page.evaluate(() => { Tools.notSaved(); });
    await expect(page.locator('.message-slot.over #message')).toContainText('Nicht gespeichert');
    await page.locator('.message-x').click();
    await page.evaluate(() => document.body.classList.remove('playing'));
    await expect(page.locator('.message-slot:not(.over) #message')).toContainText('Info');
  });

  test('header hidden while reading: a failure shows at once, other messages wait for the header', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => { document.querySelector('body>header').style.visibility = 'hidden'; Tools.message({ text: 'Fertig.' }); });
    await page.waitForTimeout(700);
    await expect(page.locator('#message')).toHaveCount(0);
    await page.evaluate(() => { Tools.failed('Vorlesen ging nicht.'); });
    await expect(page.locator('.message-slot.over #message')).toContainText('Vorlesen ging nicht.');
    await page.locator('.message-x').click();
    await expect(page.locator('#message')).toHaveCount(0);
    await page.evaluate(() => { document.querySelector('body>header').style.visibility = ''; });
    await expect(page.locator('#message')).toContainText('Fertig.');
  });

  test('full screen of one element: toasts and urgent messages appear inside it, others wait', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => {
      document.querySelector('main').insertAdjacentHTML('afterbegin', '<div id="box" style="background:#fff"><button id="go">Vollbild</button></div>');
      document.querySelector('#go').addEventListener('click', () => document.querySelector('#box').requestFullscreen());
    });
    await page.click('#go');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id)).toBe('box');
    await page.evaluate(() => { Tools.toast('Kopiert'); Tools.message({ title: 'Info', text: 'x' }); });
    await expect(page.locator('#box #toast')).toHaveText('Kopiert');
    await page.evaluate(() => { Tools.notSaved(); });
    await expect(page.locator('#box .message')).toContainText('Nicht gespeichert');
    await page.locator('.message-x').click();
    await page.evaluate(() => document.exitFullscreen());
    await expect(page.locator('body>.message-slot #message')).toContainText('Info');
  });

  test('full screen of the page: a message waits until the hint of the browser is gone', async ({ page }) => {
    await page.goto('/template/');
    await page.evaluate(() => document.addEventListener('click', () => document.documentElement.requestFullscreen(), { once: true }));
    await page.locator('h1').click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await say(page, { title: 'Info', text: 'x' });
    await page.waitForTimeout(2000);
    await expect(page.locator('#message')).toHaveCount(0);
    await expect(page.locator('#message')).toBeVisible();
  });
});
