// Shared UI rules of every app (UI-KONZEPT.md): Tabler icons from the shared sprite instead of emoji,
// header quick actions that leave the title readable, icon-only buttons with a name and the icon of the lexicon,
// toolbars that show their words only while there is room.
import { readFileSync } from 'node:fs';
import { test, expect, apps, VIEWPORTS, openMenu, closeMenu, switchLang } from './helpers.mjs';

const html = app => readFileSync(new URL(`../${app.folder}/index.html`, import.meta.url), 'utf8');

// Apps with the shared full screen button of the header (<body … data-fullscreen-button>)
const canFullscreen = app => wantsFullscreen(app) || app.features.includes('Vollbild');
const wantsFullscreen = app => /^<body\b[^>]*\bdata-fullscreen-button\b/m
  .test(html(app));

// From this many entries a choice is a Picker (assets/shared/picker.js, UI-KONZEPT.md "Große Auswahl"), not a <select>.
// Exceptions with their reason; app '*' = every app. An entry of one app must still be needed, else its test fails.
const LONG_SELECT = 20;
const LONG_SELECTS = [
  { app: '*', sel: '.speech-set select', why: 'voices: grouped by device and AI, rarely changed' },
  { app: 'unit-converter', sel: 'select[data-in]', why: 'units: known names, the app has a search of its own' },
];
const longSelects = (page, except) => page.evaluate(([min, skip]) => [...document.querySelectorAll('select')]
  .filter(s => s.options.length >= min && !skip.some(sel => s.matches(sel)))
  .map(s => `${s.id || s.name || s.className || s.outerHTML.slice(0, 60)} (${s.options.length})`), [LONG_SELECT, except.map(x => x.sel)]);
const mostEntries = (page, sel) => page.evaluate(q => Math.max(0, ...[...document.querySelectorAll(q)].map(s => s.options?.length ?? 0)), sel);

// Emoji: characters shown as emoji by default, or any pictograph turned into an emoji with U+FE0F
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u;

// Lexicon (UI-KONZEPT.md, section 3): a button without visible text that says this must show that icon
export const LEXICON = [
  [/rückgängig|zurücknehmen|^undo/i, ['arrow-back-up']],
  [/^(wiederholen|redo)$/i, ['arrow-forward-up']],
  [/(teilen|^share.*)$/i, ['share']],
  [/(kopieren|^copy.*)$/i, ['copy']],
  [/^(einfügen|paste)$/i, ['clipboard']],
  [/(speichern|herunterladen|^save.*|^download.*)$/i, ['download']],
  [/^(vollbild|full ?screen)/i, ['maximize', 'minimize']],
  [/(bearbeiten|^edit.*)$/i, ['pencil']],
  [/(löschen|^delete.*)$/i, ['trash']],
  [/(schließen|^close.*)$/i, ['x']],
  [/(öffnen|^open.*)$/i, ['folder-open']],
  [/^(menü|menu)$/i, ['menu-2']],
  [/^(favorit|favourite)/i, ['star']],
  [/^(symbolansicht|icon view)$/i, ['layout-grid']],
  // ↻ refresh in the header is the app update of common.js; new data of an app is cloud-download
  [/^(aktualisieren|refresh)$/i, ['cloud-download']],
];

// Texts and labels of the page that contain emoji (user input and marked data sets excepted)
const findEmoji = page => page.evaluate(src => {
  const re = new RegExp(src, 'u');
  const skip = 'script,style,noscript,textarea,input,[data-emoji-content]';
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.parentElement.closest(skip)) continue;
    if (re.test(n.data)) out.push(`${n.parentElement.tagName.toLowerCase()}: ${n.data.trim().slice(0, 60)}`);
  }
  for (const el of document.body.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
    if (el.closest('[data-emoji-content]')) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
      const v = el.getAttribute(a);
      if (v && re.test(v)) out.push(`${el.tagName.toLowerCase()}[${a}]: ${v.slice(0, 60)}`);
    }
  }
  return out;
}, EMOJI.source);

// Icon-only buttons: header, toolbars, square .btn.icon – visible ones with their name and sprite icon
// Actions on a result (UI-KONZEPT.md 4, AGENTS.md "Aktionen zu einem Ergebnis"): from 2 secondary buttons with
// these icons in one container, they belong in a .toolbar – a .row of .btn wraps into several lines on a phone.
// Hidden buttons count too (many appear only with the result); icon-only buttons of list rows (.btn.icon) do not.
// Lists the offending containers.
const RESULT_ICONS = ['copy', 'share', 'download', 'printer', 'volume', 'external-link', 'file-export', 'eraser', 'trash'];
const resultActionRows = page => page.evaluate(icons => {
  const isAction = el => el.matches('.btn:not(.primary):not(.icon)') && [...el.querySelectorAll('use')]
    .some(u => icons.includes((u.getAttribute('href') || '').split('#')[1]));
  const out = [];
  for (const c of document.querySelectorAll('body *')) {
    if (c.matches('.toolbar')) continue;
    const kids = [...c.children].filter(isAction);
    if (kids.length >= 2) out.push(`${c.tagName.toLowerCase()}${c.id ? '#' + c.id : ''}.${[...c.classList].join('.')}: ${kids.map(k => k.id || k.textContent.trim()).join(', ')}`);
  }
  return out;
}, RESULT_ICONS);

const iconButtons = page => page.evaluate(() => {
  const name = el => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
  return [...document.querySelectorAll('.head-btn, .toolbar > :is(button,label,a), .btn.icon')]
    .filter(el => el.checkVisibility && el.checkVisibility())
    .map(el => {
      const r = el.getBoundingClientRect();
      const use = el.querySelector('svg use');
      return { cls: el.className, name: name(el), title: el.getAttribute('title') || '', w: r.width, h: r.height,
        icon: use ? (use.getAttribute('href') || '').replace(/^.*icons\.svg#/, '') : null,
        sprite: !!use && /icons\.svg#/.test(use.getAttribute('href') || '') };
    });
});

// Texts and controls that a display with rounded corners (radius in px) cuts off, or that lie in the camera area at a side.
// What scrolls may pass the corners at the top and bottom, not the sides.
const outsideDisplay = (page, { left, right }, radius) => page.evaluate(([R, left, right]) => {
  const W = innerWidth, H = innerHeight, out = [];
  const check = (r, what, scrolls) => {
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= H) return;
    const side = r.left < left - 0.5 || r.right > W - right + 0.5 || (!scrolls && (r.top < -0.5 || r.bottom > H + 0.5));
    const corner = !scrolls && [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].some(([x, y]) => {
      const dx = Math.max(R - x, x - (W - R), 0), dy = Math.max(R - y, y - (H - R), 0);
      return dx > 0 && dy > 0 && Math.hypot(dx, dy) > R;
    });
    if (side || corner) out.push(`${what}: ${[r.left, r.top, r.right, r.bottom].map(Math.round).join('/')} of ${W}×${H}`);
  };
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('dialog, .sr-only, .toast');
  const scrolls = el => { for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && (p === document.scrollingElement || /auto|scroll/.test(getComputedStyle(p).overflowY))) return true; return false; };
  for (const el of document.querySelectorAll('button, a[href], input, select, .app-logo')) if (shown(el)) check(el.getBoundingClientRect(), el.id || el.className || el.tagName, scrolls(el));
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.data.trim() || !shown(n.parentElement)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) check(r, `“${n.data.trim().slice(0, 30)}”`, scrolls(n.parentElement));
  }
  return out;
}, [radius, left, right]);

// How a game starts that has no start card (.game-panel); the default is its main button
const IN_GAME = { karaoke: '#btnStart', 'laser-mirrors': '.lvl', 'plush-puzzle': '.animal', 'quiz-ladder': '#btnStart' };

// Controls that could be tapped before show() and cannot be reached any more afterwards, not even by scrolling
async function coveredByMessage(page, show) {
  await page.evaluate(() => {
    const own = (e, h) => !!h && (e === h || e.contains(h) || (h.closest('label') || document.createElement('i')).contains(e));
    window.__tappable = e => {
      const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      return r.width > 1 && r.height > 1 && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && own(e, document.elementFromPoint(x, y));
    };
    window.__controls = [...document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=slider]')].filter(e => !e.disabled && !e.closest('dialog') && window.__tappable(e));
  });
  await page.evaluate(show);
  await expect(page.locator('#message')).toBeVisible();
  return page.evaluate(() => {
    const covered = window.__controls.filter(e => {
      if (!e.isConnected || !e.getClientRects().length || window.__tappable(e)) return false;
      // Below a preview that sticks to the top the middle may be too high: also try the lower edge
      return !['center', 'end'].some(block => { e.scrollIntoView({ block }); return window.__tappable(e); });
    }).map(e => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30));
    return { covered, controls: window.__controls.length, close: window.__tappable(document.querySelector('.message-x')), sideways: document.documentElement.scrollWidth > innerWidth };
  });
}

for (const app of apps()) {
  test.describe(`${app.folder} · ui`, () => {
    const url = `/${app.folder}/`;

    // Everything that only looks at the page, on one page load (AGENTS.md "Tests"): a load of its own for each of these
    // rules cost more than the rules themselves (~10 loads × 160 apps). expect.soft: every broken rule is reported, not
    // only the first. Order: the page as it loads, then the menu, the update button and English, which change it.
    test('page rules: icons, buttons, fields, header at 375 px, no emoji (German and English)', async ({ page, request }) => {
      const check = expect.soft;
      await page.setViewportSize(VIEWPORTS.mobile);
      await page.goto(url);
      // A button whose content is wider than the button overlaps its neighbours (e.g. five options in one row)
      const squeezed = () => page.evaluate(() => [...document.querySelectorAll('.seg > :is(button, label, a)')]
        .filter(el => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1)
        .map(el => `${el.closest('[id]')?.id || ''}: ${el.textContent.trim()}`));

      await test.step('icons come from the shared sprite and exist there', async () => {
        const sprite = await (await request.get('/assets/icons.svg')).text();
        const ids = new Set([...sprite.matchAll(/<symbol id="([a-z0-9-]+)"/g)].map(m => m[1]));
        const refs = await page.evaluate(() => [...document.querySelectorAll('use')].map(u => u.getAttribute('href') || ''));
        const missing = refs.filter(h => /icons\.svg#/.test(h)).map(h => h.replace(/^.*#/, '')).filter(n => !ids.has(n));
        check(missing, 'icons missing in assets/icons.svg').toEqual([]);
      });

      await test.step('icon-only buttons: name, sprite icon of the lexicon, 44 px', async () => {
        for (const b of await iconButtons(page)) {
          check(b.name, `${b.cls}: accessible name`).not.toBe('');
          check(b.sprite, `${b.name}: icon from assets/icons.svg`).toBe(true);
          check(b.w, `${b.name}: width`).toBeGreaterThanOrEqual(43.5);
          check(b.h, `${b.name}: height`).toBeGreaterThanOrEqual(43.5);
          if (/\bhead-btn\b|\bicon\b/.test(b.cls)) {
            const rule = LEXICON.find(([re]) => re.test(b.name));
            if (rule) check(rule[1], `${b.name}: icon of the lexicon (UI-KONZEPT.md)`).toContain(b.icon);
          }
        }
      });

      await test.step('multi-line text fields: 16 px text on phones, padding, 44 px, inside the screen', async () => {
        const fields = await page.evaluate(() => [...document.querySelectorAll('textarea')].filter(el => el.checkVisibility()).map(el => {
          const cs = getComputedStyle(el), r = el.getBoundingClientRect();
          return { id: el.id || el.className, font: parseFloat(cs.fontSize), pad: parseFloat(cs.paddingInlineStart), h: r.height, right: r.right };
        }));
        for (const f of fields) {
          check(f.font, `${f.id}: font size (iOS zooms below 16 px)`).toBeGreaterThanOrEqual(16);
          check(f.pad, `${f.id}: padding`).toBeGreaterThanOrEqual(8);
          check(f.h, `${f.id}: height`).toBeGreaterThanOrEqual(43.5);
          check(f.right, `${f.id}: inside the screen`).toBeLessThanOrEqual(375.5);
        }
      });

      await test.step('checkboxes and radios with words sit in label.check (or in .seg/.chips/.tiles)', async () => {
        // All of the page, also in the menu and hidden views – the rule is about the markup
        const bad = await page.evaluate(() => [...document.querySelectorAll('input[type=checkbox],input[type=radio]')].filter(el => {
          if (el.closest('.seg,.chips,.tiles,.toolbar,table,.menu-list,[data-data],[data-diag]')) return false;
          const cs = getComputedStyle(el);
          if (cs.opacity === '0' || cs.appearance === 'none' || el.classList.contains('sr-only')) return false; // drawn by the page itself
          return !el.closest('label.check');
        }).map(el => el.id || el.name || el.outerHTML.slice(0, 80)));
        check(bad, 'use <label class="check"><input …><span>…</span></label> (base.css)').toEqual([]);
      });

      await test.step(`no <select> with ${LONG_SELECT} or more entries (Picker instead)`, async () => {
        const mine = LONG_SELECTS.filter(x => x.app === '*' || x.app === app.folder);
        check(await longSelects(page, mine), 'use assets/shared/picker.js (UI-KONZEPT.md "Große Auswahl")').toEqual([]);
        for (const x of mine.filter(y => y.app !== '*'))
          await check.poll(() => mostEntries(page, x.sel), `${x.sel}: exception no longer needed, remove it from LONG_SELECTS`).toBeGreaterThanOrEqual(LONG_SELECT);
      });

      await test.step('actions on a result: from 2 secondary buttons in a .toolbar, not a row of buttons', async () => {
        check(await resultActionRows(page), 'use <div class="toolbar"> with icon + short word (UI-KONZEPT.md 4)').toEqual([]);
      });

      // UI-KONZEPT.md 4c: on a computer Ctrl/⌘+Z works wherever the app has an undo button (Tools.undoKeys)
      await test.step('undo/redo buttons answer to Ctrl/⌘+Z', async () => {
        for (const id of ['btnUndo', 'btnRedo']) {
          const b = page.locator(`#${id}`);
          if (await b.count()) await check(b, `#${id}: Tools.undoKeys({ undo, redo })`).toHaveAttribute('aria-keyshortcuts', /Control\+/);
        }
      });

      await test.step('full screen button only where the page asks for it', async () => {
        expect(await page.evaluate(() => document.fullscreenEnabled), 'the browser could show the button').toBe(true);
        await check(page.locator('body > header .fs-btn')).toHaveCount(wantsFullscreen(app) ? 1 : 0);
      });

      await test.step('no emoji, choice switches (.seg) fit their texts – on the page and in the menu', async () => {
        check(await findEmoji(page), 'emoji in texts or labels').toEqual([]);
        check(await squeezed(), 'squeezed on the page').toEqual([]);
        await openMenu(page);
        check(await findEmoji(page), 'emoji in the menu').toEqual([]);
        check(await squeezed(), 'squeezed in the menu').toEqual([]);
        await closeMenu(page);
      });

      await test.step('header: quick actions leave the title readable, also with the update button', async () => {
        await page.evaluate(() => {
          const u = document.querySelector('.update-btn');
          if (u) { u.hidden = false; document.body.classList.add('update-ready'); }
        });
        // The page fits its title to the room left (common.js) – give it a frame to react
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const m = await page.evaluate(() => {
          const h1 = document.querySelector('body > header h1');
          const span = h1.querySelector('span') || h1;
          const r = span.getBoundingClientRect();
          const btns = [...document.querySelectorAll('body > header .head-btn')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect());
          return {
            truncated: span.scrollWidth > span.clientWidth + 1, width: r.width, natural: span.scrollWidth,
            font: parseFloat(getComputedStyle(span).fontSize),
            overlap: btns.some(b => b.left < r.right - 1 && b.right > r.left + 1 && b.top < r.bottom - 1 && b.bottom > r.top + 1),
            outside: btns.some(b => b.right > innerWidth + 0.5 || b.left < -0.5),
            headerOverflow: document.querySelector('body > header').scrollWidth > document.querySelector('body > header').clientWidth + 1,
          };
        });
        check(m.truncated, 'title cut off – move a quick action into the menu').toBe(false);
        check(m.font, 'title shrunk below 14 px – move a quick action into the menu').toBeGreaterThanOrEqual(14);
        check(m.width, 'title narrower than 96 px').toBeGreaterThanOrEqual(Math.min(96, m.natural) - 1);
        check(m.overlap, 'buttons over the title').toBe(false);
        check(m.outside, 'buttons outside the screen').toBe(false);
        check(m.headerOverflow, 'header overflows').toBe(false);
      });

      await test.step('no emoji in English', async () => {
        if (!(await page.locator('[data-set-lang="en"]').count())) return;
        await switchLang(page, 'en');
        check(await findEmoji(page), 'emoji in English').toEqual([]);
      });

      await test.step('an open message (Tools.message) covers no control, ✕ is reachable', async () => {
        await page.keyboard.press('Escape'); // the menu, if it is still open
        await expect(page.locator('dialog:modal')).toHaveCount(0);
        const m = await coveredByMessage(page, () => { Tools.message({ kind: 'err', title: 'Nicht gespeichert', text: 'Der Speicher im Browser ist voll. Lade die Datei herunter und lösche andere.', action: { label: 'Herunterladen', run() {} } }); });
        check(m.covered, 'controls that cannot be reached any more').toEqual([]);
        check(m.close, '✕ can be tapped').toBe(true);
        check(m.sideways, 'scrolls sideways').toBe(false);
      });
    });

    // AGENTS.md "Vollbild": apps with <body data-fullscreen-button> get the shared header button (common.js) –
    // the way out of full screen on tablets without a back gesture
    if (wantsFullscreen(app)) test('full screen button in the header switches full screen on and off', async ({ page }) => {
      await page.addInitScript(() => {
        let el = null;
        const set = v => { el = v; document.dispatchEvent(new Event('fullscreenchange')); };
        Object.defineProperty(document, 'fullscreenElement', { get: () => el, configurable: true });
        Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
        Element.prototype.requestFullscreen = function () { set(this); return Promise.resolve(); };
        document.exitFullscreen = () => { set(null); return Promise.resolve(); };
      });
      await page.goto(url);
      const btn = page.locator('body > header .fs-btn');
      await expect(btn).toBeVisible();
      await expect(btn).toHaveAttribute('aria-label', 'Vollbild');
      await expect(page.locator('body > header .stage-actions > .head-btn:not([hidden])').first()).toHaveClass(/fs-btn/);
      await btn.click();
      await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
      await expect(btn).toHaveAttribute('aria-label', 'Vollbild beenden');
      await expect(btn.locator('use')).toHaveAttribute('href', /#minimize$/);
      await btn.click();
      await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
      await expect(btn).toHaveAttribute('aria-label', 'Vollbild');
      await switchLang(page, 'en');
      await expect(btn).toHaveAttribute('aria-label', 'Full screen');
    });

    // AGENTS.md "Rand im Vollbild": phones have rounded displays and cameras in the picture – text and buttons keep
    // away from both (--edge-* in base.css), upright and held sideways, before and during the game. Without full
    // screen the system bars cover the corners; games that reach under the camera (viewport-fit=cover) must still avoid it.
    const full = canFullscreen(app);
    if (full || (app.tags.includes('Spiele') && /viewport-fit=cover/.test(html(app)))) test(`${full ? 'full screen' : 'held sideways'}: text and buttons keep clear of rounded corners and the camera`, async ({ page }) => {
      const cdp = await page.context().newCDPSession(page);
      const sideways = { width: 800, height: 360 };
      for (const [name, viewport, camera] of [['upright', { width: 375, height: 740 }, {}], ['camera left', sideways, { left: 48 }], ['camera right', sideways, { right: 48 }]].slice(full ? 0 : 1)) {
        await page.setViewportSize(viewport);
        const insets = { top: 0, right: 0, bottom: 0, left: 0, ...camera };
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
        await page.goto(url);
        if (full) await page.evaluate(() => {
          Object.defineProperty(document, 'fullscreenElement', { get: () => document.documentElement, configurable: true });
          document.dispatchEvent(new Event('fullscreenchange'));
        });
        for (const playing of [false, true]) {
          const start = page.locator(IN_GAME[app.folder] || '.game-panel .btn.primary').filter({ visible: true }).first();
          if (playing && !await start.isVisible()) break;   // no game with a start card
          if (playing) await start.click();
          await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
          expect.soft(await outsideDisplay(page, insets, full ? 40 : 0), `${name}, ${playing ? 'playing' : 'start'}`).toEqual([]);
        }
      }
    });

    // UI-KONZEPT.md 4c: on a tablet or computer nothing scrolls sideways, the bars stay compact and no main button
    // stretches over a wide page (forms 760 px, two columns with main.cols, stage buttons kept thumb-sized)
    test('wide screens: no sideways scrolling, toolbar items ≤ 120 px, full-width buttons ≤ 860 px', async ({ page }) => {
      for (const vp of [{ width: 768, height: 900 }, VIEWPORTS.desktop]) {
        await page.setViewportSize(vp);
        await page.goto(url);
        const m = await page.evaluate(() => {
          const shown = e => e.checkVisibility() && !e.closest('dialog, .menu-sheet');
          const name = e => `${e.closest('[id]')?.id || ''} ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}`;
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            items: [...document.querySelectorAll('.toolbar > :is(button, label, a)')].filter(shown)
              .filter(e => e.getBoundingClientRect().width > 120.5).map(name),
            blocks: [...document.querySelectorAll('.btn.block')].filter(shown)
              .filter(e => e.getBoundingClientRect().width > 860.5).map(name),
          };
        });
        expect(m.overflow, `${vp.width} px: page wider than the screen`).toBeLessThanOrEqual(1);
        expect(m.items, `${vp.width} px: toolbar items wider than 120 px`).toEqual([]);
        expect(m.blocks, `${vp.width} px: .btn.block wider than 860 px – narrower page or main.cols`).toEqual([]);
      }
    });
  });
}

test('the check for covered controls finds a bar at the bottom under a card that floats', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.mobile);
  await page.goto('/paint/');
  const m = await coveredByMessage(page, () => {
    document.body.insertAdjacentHTML('beforeend', '<div id="message" style="position:fixed;inset:auto 0 0;height:140px;background:red"><button class="message-x">x</button></div>');
  });
  expect(m.controls).toBeGreaterThan(5);
  expect(m.covered.length).toBeGreaterThan(2);
});

test('the check for long selects finds one with 20 entries, not one with 19 or an exception', async ({ page }) => {
  await page.goto('/template/');
  await page.evaluate(() => {
    for (const [id, n] of [['short', 19], ['long', 20], ['known', 30]]) {
      const s = document.createElement('select');
      s.id = id;
      for (let i = 0; i < n; i++) s.append(new Option(i, i));
      document.querySelector('main').append(s);
    }
  });
  expect(await longSelects(page, [{ sel: '#known' }])).toEqual(['long (20)']);
  expect(await mostEntries(page, '#known, #short')).toBe(30);
  expect(await mostEntries(page, '#gone')).toBe(0);
});

test.describe('toolbar', () => {
  test('the result-action check finds a row of buttons and accepts a toolbar', async ({ page }) => {
    await page.goto('/template/');
    const btn = (icon, cls = 'btn') => `<button type="button" class="${cls}"><svg class="ic" aria-hidden="true"><use href="../assets/icons.svg#${icon}"/></svg><span>x</span></button>`;
    await page.evaluate(html => document.querySelector('main').insertAdjacentHTML('beforeend', html), [
      `<div class="row" id="bad">${btn('copy')}${btn('share')}${btn('download')}</div>`,
      `<div class="row" id="two">${btn('copy')}${btn('share')}</div>`,
      `<div class="row" id="one">${btn('copy')}${btn('pencil')}</div>`,
      `<ul class="list-rows"><li id="item">${btn('share', 'btn icon')}${btn('download', 'btn icon')}${btn('trash', 'btn icon')}</li></ul>`,
      `<div class="row" id="withPrimary">${btn('download', 'btn primary')}${btn('copy')}${btn('pencil')}</div>`,
      `<div class="toolbar" id="good">${btn('copy', '')}${btn('share', '')}${btn('download', '')}${btn('eraser', '')}</div>`,
    ].join(''));
    expect((await resultActionRows(page)).map(r => r.split('.')[0])).toEqual(['div#bad', 'div#two']);
  });

  // UI-KONZEPT.md 4c: under a result (in a card) the bar starts at the left, elsewhere (stage) it is centred
  test('wide screens: a toolbar in a card starts left, one on a stage is centred', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await page.goto('/template/');
    const btn = `<button type="button"><svg class="ic" aria-hidden="true"><use href="../assets/icons.svg#copy"/></svg><span class="tb-label">Kopieren</span></button>`;
    await page.evaluate(html => {
      document.querySelector('main .card').insertAdjacentHTML('beforeend', html.replace('ID', 'inCard'));
      document.body.insertAdjacentHTML('beforeend', html.replace('ID', 'onStage'));
    }, `<div class="toolbar" id="ID">${btn}${btn}</div>`);
    const m = await page.evaluate(() => Object.fromEntries(['inCard', 'onStage'].map(id => {
      const bar = document.getElementById(id).getBoundingClientRect(), first = document.querySelector(`#${id} > button`).getBoundingClientRect();
      const last = document.querySelector(`#${id} > button:last-child`).getBoundingClientRect();
      return [id, { start: first.left - bar.left, end: bar.right - last.right, w: first.width }];
    })));
    expect(m.inCard.w).toBeLessThanOrEqual(120.5);
    expect(m.inCard.start).toBeLessThanOrEqual(0.5);
    expect(m.inCard.end).toBeGreaterThan(100);
    expect(Math.abs(m.onStage.start - m.onStage.end)).toBeLessThanOrEqual(1);
  });

  // A toolbar shows its words while every item gets ≥ 64 px, otherwise only the icons (the word stays its name)
  const bar = n => `<div class="toolbar" id="tb" style="width:340px">${Array.from({ length: n }, (_, i) =>
    `<button type="button"${i ? '' : ' aria-pressed="true"'}><svg class="ic" aria-hidden="true"><use href="../assets/icons.svg#pencil"/></svg><span class="tb-label">Wort ${i + 1}</span></button>`).join('')}</div>`;
  for (const [n, shown] of [[4, true], [5, true], [6, false], [7, false]]) {
    test(`${n} items in 340 px: words ${shown ? 'shown' : 'hidden'}`, async ({ page }) => {
      await page.goto('/template/');
      await page.evaluate(html => document.querySelector('main').insertAdjacentHTML('afterbegin', html), bar(n));
      const items = page.locator('#tb > button');
      const label = items.first().locator('.tb-label');
      const box = await label.boundingBox();
      expect(box.width > 2, 'word visible').toBe(shown);
      for (const it of await items.all()) {
        const b = await it.boundingBox();
        expect(b.width).toBeGreaterThanOrEqual(40);
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
      await expect(items.nth(1)).toHaveAccessibleName('Wort 2');
    });
  }
});
