// Shared test helpers.
import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, allPages, meta } from '../scripts/lib.mjs';

/**
 * `page` fixture that fails the test on JavaScript errors, console errors
 * and any request to another origin (the pages must work without CDNs/trackers),
 * and on localStorage keys outside the prefixes in <meta name="tool:storage">.
 * Tests that provoke errors on purpose can allow them with one RegExp:
 *   test.use({ allowedProblems: /zxing-wasm/ });
 * Every page gets its own clipboard (see privateClipboard) – read it with clipboardText(page).
 */
export const test = base.extend({
  allowedProblems: [null, { option: true }],
  page: async ({ page, baseURL, allowedProblems }, use) => {
    await privateClipboard(page);
    const problems = [];
    await dialogBridge(page, problems);
    page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    page.on('request', r => {
      const u = r.url();
      if (!u.startsWith(baseURL) && !/^(data|blob):/.test(u)) problems.push(`external request: ${u}`);
    });
    await use(page);
    // Every localStorage key must belong to a prefix the page declares in <meta name="tool:storage">,
    // otherwise the data backup would silently miss it.
    if (!page.isClosed() && page.url().startsWith(baseURL)) {
      const undeclared = await page.evaluate(() => {
        const m = document.querySelector('meta[name="tool:storage"]');
        if (!m) return [];
        const prefixes = m.content.split(',').map(s => s.trim()).filter(Boolean);
        // Speicher & Daten (storage-manager) manages and restores the data of every app – their declared prefixes count there
        if (window.STORAGE_CATALOG) prefixes.push(...window.STORAGE_CATALOG.apps.flatMap(a => a.storage));
        // Profile & Konto (profiles) deletes a profile with its data in every app with profiles
        if (window.PROFILE_APPS) prefixes.push(...window.PROFILE_APPS.flatMap(a => a.storage || []));
        // Shared by all apps on purpose (language, appearance, view, recently used, favourites, favourite songs, speech output, local profiles and the account for shared profiles, see AGENTS.md) – not part of any app's backup
        const shared = ['tools.lang.v1', 'tools.theme.v1', 'tools.layout.v1', 'tools.recent.v1', 'tools.favorites.v1', 'tools.song-favorites.v1', 'tools.home-view.v1', 'tools.speech.v1', 'tools.profiles.v1', 'tools.account.v1'];
        return Object.keys(localStorage).filter(k => !shared.includes(k) && !prefixes.some(p => k.startsWith(p)));
      }).catch(() => []);
      problems.push(...undeclared.map(k => `undeclared localStorage key: ${k}`));
    }
    const unexpected = problems.filter(p => !(allowedProblems && allowedProblems.test(p)));
    expect(unexpected, 'JS errors, console errors or external requests').toEqual([]);
  },
});
export { expect };

/*
 * Questions of the apps (Tools.confirm / Tools.prompt, common.js) are dialogs in the page, not browser dialogs.
 * onDialog(page, handler, { once }) answers them like page.on('dialog') would: the handler gets an object with
 * type(), message(), defaultValue(), accept(text?) and dismiss(); it answers by clicking the dialog's buttons.
 * Without a handler a question is dismissed (as Playwright does with browser dialogs), unless the test calls
 * manualDialogs(page) to click them itself.
 */
const bridges = new WeakMap();
async function dialogBridge(page, problems) {
  if (bridges.has(page)) return bridges.get(page);
  const st = { handlers: [], manual: false, problems };
  bridges.set(page, st);
  await page.exposeBinding('__toolsAsk', async (_src, d) => {
    if (st.manual) return null;
    const hs = st.handlers.slice();
    st.handlers = st.handlers.filter(h => !h.once);
    if (!hs.length) return { accept: false };
    let answer = null;
    const dialog = {
      type: () => d.type, message: () => d.message, defaultValue: () => d.value,
      accept: text => { answer = { accept: true, text }; }, dismiss: () => { answer = { accept: false }; },
    };
    for (const h of hs) {
      try { await h.fn(dialog); } catch (e) {
        if (st.problems) st.problems.push(`dialog handler: ${e.message}`); else setTimeout(() => { throw e; });
      }
    }
    return answer;
  });
  const install = () => {
    if (window.__toolsAskBridge) return;
    window.__toolsAskBridge = true;
    document.addEventListener('tools:ask', e => {
      const { type, message, value, dialog } = e.detail;
      window.__toolsAsk({ type, message, value }).then(r => {
        if (!r || !dialog.open) return;
        const input = dialog.querySelector('input');
        if (r.accept && input && r.text != null) input.value = r.text;
        dialog.querySelector(r.accept ? 'button[value="ok"]' : 'button[value=""]').click();
      });
    });
  };
  await page.addInitScript(install);
  await page.evaluate(install).catch(() => {});
  return st;
}
export async function onDialog(page, fn, { once = false } = {}) {
  const st = await dialogBridge(page, null);
  st.handlers.push({ fn, once });
}
export async function manualDialogs(page) {
  (await dialogBridge(page, null)).manual = true;
}

/**
 * Replaces navigator.clipboard with an in-memory clipboard for this page. The real one is shared by
 * all test workers running in parallel, so tests would read each other's text. Kept for the life of
 * the document (a reload empties it). Never grant 'clipboard-read'/'clipboard-write' in tests.
 */
export async function privateClipboard(page) {
  await page.addInitScript(() => {
    let text = '', items = [];
    const clipboard = {
      writeText: async t => { text = String(t); items = []; },
      readText: async () => text,
      write: async list => {
        items = [...list]; text = '';
        for (const it of items) if (it.types.includes('text/plain')) text = await (await it.getType('text/plain')).text();
      },
      read: async () => items.length ? items : [new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }) })],
      addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    };
    Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => clipboard, configurable: true });
  });
}
/** Text in the page's private clipboard */
export const clipboardText = page => page.evaluate(() => navigator.clipboard.readText());

const SKIP = new Set(['assets', 'scripts', 'template', 'node_modules', 'tests']);

/** Listed tools (same rules as scripts/build.mjs) */
export function tools() {
  return allPages()
    .filter(p => p.folder && !SKIP.has(p.folder))
    .map(p => ({ ...p, html: readFileSync(join(ROOT, p.file), 'utf8') }))
    .filter(p => meta(p.html, 'tool:hidden') !== 'true' && meta(p.html, 'description'))
    .map(p => ({
      folder: p.folder,
      title: p.html.match(/<title>([\s\S]*?)<\/title>/i)[1].replace(/&amp;/g, '&'),
      description: meta(p.html, 'description'),
      titleEn: meta(p.html, 'tool:title-en'),
      descriptionEn: meta(p.html, 'tool:description-en'),
      tags: (meta(p.html, 'tool:tags') || '').split(',').map(t => t.trim()).filter(Boolean),
      features: (meta(p.html, 'tool:features') || '').split(',').map(t => t.trim()).filter(Boolean),
      webmcp: (meta(p.html, 'tool:webmcp') || '').split(',').map(t => t.trim()).filter(Boolean),
    }));
}

/** Apps that are translated (call Tools.i18n in the page or a script of the app folder) – they show the language switch */
export function translatedApps() {
  return apps().filter(a => ['index.html', ...readdirSync(join(ROOT, a.folder)).filter(f => /\.m?js$/.test(f) && f !== 'sw.js')]
    .some(f => readFileSync(join(ROOT, a.folder, f), 'utf8').includes('Tools.i18n(')));
}

/** Installable apps: every tool plus the template */
export function apps() {
  const html = readFileSync(join(ROOT, 'template/index.html'), 'utf8');
  const list = name => (meta(html, name) || '').split(',').map(t => t.trim()).filter(Boolean);
  return [...tools(), { folder: 'template', title: 'Neues Tool', tags: list('tool:tags'), features: list('tool:features'), webmcp: list('tool:webmcp') }];
}

export const VIEWPORTS = {
  mobile: { width: 375, height: 800 },
  desktop: { width: 1280, height: 900 },
};

/** Page has no horizontal scrolling */
export async function expectNoHorizontalScroll(page) {
  const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scrollWidth, 'horizontal scrolling').toBeLessThanOrEqual(innerWidth);
}

/** Opens a <details> by its summary text (e.g. "Effekte"); scope = page or a locator */
export async function openDetails(scope, summaryText) {
  const page = typeof scope.page === 'function' ? scope.page() : scope;
  const d = scope.locator('details').filter({ has: page.locator('summary', { hasText: summaryText }) }).first();
  if (!(await d.evaluate(el => el.open))) await d.locator('summary').click();
}

/** Apps with the stage layout (<body class="stage">): help, data backup, footer and data-menu sections are in the menu */
export function stageApps() {
  // The body tag itself at the start of a line (not the hint in a comment, e.g. in the template)
  return apps().filter(a => /^<body class="[^"]*\bstage\b/m.test(readFileSync(join(ROOT, a.folder, 'index.html'), 'utf8')));
}

/** Opens the app menu (☰), so its sections (help, data backup, footer, data-menu) can be used; does nothing on pages without it */
export async function openMenu(page) {
  const btn = page.locator('.menu-btn');
  if (!(await btn.count())) return;
  if (await page.locator('#appMenu').evaluate(d => d.open)) return;
  await btn.click();
  await expect(page.locator('#appMenu')).toBeVisible();
}

/** Back to the list of the menu when a sub page is open that does not hold the element – like a user, with the
 *  back row (the summary of the open page) */
async function backToList(page, el) {
  const back = await el.evaluateHandle(n => {
    const open = document.querySelector('#appMenu details.menu-page[open]');
    return open && !open.contains(n) ? open.querySelector(':scope > summary') : null;
  });
  if (!back.asElement()) return;
  await back.asElement().click();
  await expect(page.locator('#appMenu')).not.toHaveClass(/\bpage-open\b/);
}

/** Opens the app menu and the sub page that holds the element (selector or locator) – every app section in the menu
 *  is a sub page (UI-KONZEPT.md §5); like a user, by tapping the row of the page if it is still closed (and going
 *  back to the list first if another page is open). Leaves the page closed for its own row (the summary). */
export async function openMenuAt(page, target) {
  await openMenu(page);
  const el = typeof target === 'string' ? page.locator(target).first() : target.first();
  if (!(await el.count())) return;
  await backToList(page, el);
  // The page that holds the element (or the element itself, if it is a page)
  const row = await el.evaluateHandle(n => {
    const d = n.closest('#appMenu details.menu-page');
    return d && !d.open && !n.closest('summary') && d.getClientRects().length ? d.querySelector(':scope > summary') : null;
  });
  const summary = row.asElement();
  if (!summary) return;
  await summary.click();
  await expect(page.locator('#appMenu')).toHaveClass(/\bpage-open\b/);
}

/**
 * The diagnostics text without the clock times of its log lines ("06:42:48.140 …"): for checks that a number the user
 * entered (a coordinate) is not in it – the seconds of a time can look exactly like it.
 */
export const diagText = page => page.evaluate(async () => (await Tools.diag.text()).replace(/^\s*\d\d:\d\d:\d\d\.\d{3} /gm, ''));

/**
 * Waits until the CSS animations and transitions running on the element (and inside it) have finished –
 * e.g. the opening animation of the menu – instead of a fixed pause that is too short under load.
 */
export function animationsDone(locator) {
  return locator.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})))
    .then(() => undefined));
}

/** Closes the menu again (close button), so the stage can be used */
export async function closeMenu(page) {
  if (!(await page.locator('#appMenu[open]').count())) return;
  await page.locator('#appMenu .menu-close').click();
  await menuClosed(page);
}

/**
 * Waits until the menu is closed, also when an action in it closed it (Tools.menu.close()): closing goes back over
 * the menu's history entry (history.go, asynchronous) – a reload or goto during that traversal fails with ERR_ABORTED.
 */
export async function menuClosed(page) {
  await expect(page.locator('#appMenu')).toBeHidden();
  await expect.poll(() => page.evaluate(() => !(history.state && (history.state.toolsMenu || history.state.toolsMenuPage)))).toBe(true);
}

/** Opens the menu where the shared settings are (language, appearance): the app's own settings section or the
 *  sub page "Settings" – like a user, by tapping the row of a sub page that is still closed */
export async function openSettings(page) {
  await openMenu(page);
  // Sub page: tap its row if it is still closed
  const box = page.locator('#appMenu details:has(#menuTheme)');
  await backToList(page, page.locator('#menuTheme'));
  if (await box.count() && !(await box.evaluate(d => d.open))) await box.locator(':scope > summary').click();
  // Wait for the page to be open (its toggle event scrolls it to the top), then bring the switch into the middle
  await expect(page.locator('#appMenu')).toHaveClass(/\bpage-open\b/);
  await animationsDone(page.locator('#appMenu'));
  await page.locator('#menuTheme').evaluate(el => el.scrollIntoView({ block: 'center' }));
}

/** Switches the language with the switch in the app menu ('de' | 'en') and closes the menu again */
export async function switchLang(page, lang) {
  await openSettings(page);
  await page.locator(`#appMenu [data-set-lang="${lang}"]`).click();
  await closeMenu(page);
}

/** Picks the appearance in the app menu ('light' | 'dark' | 'system') and closes the menu again */
export async function switchTheme(page, theme) {
  await openSettings(page);
  await page.locator(`#appMenu [data-set-theme="${theme}"]`).click();
  await closeMenu(page);
}

/** Web Share like Chrome on Android: share() only accepts files with a MIME type from Chrome's list
 *  (components/browser_ui/webshare, e.g. .m4a only as "audio/x-m4a") and fails otherwise with
 *  NotAllowedError – canShare() does not check the type. window.__shared collects what was shared. */
export async function mockAndroidShare(page) {
  await page.addInitScript(() => {
    const OK = ['application/pdf', 'audio/flac', 'audio/mp3', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm',
      'audio/x-m4a', 'image/avif', 'image/bmp', 'image/gif', 'image/jpeg', 'image/png', 'image/svg+xml', 'image/tiff',
      'image/webp', 'image/x-icon', 'image/x-ms-bmp', 'image/x-xbitmap', 'text/comma-separated-values', 'text/css',
      'text/csv', 'text/html', 'text/plain', 'text/x-csv', 'video/mp4', 'video/mpeg', 'video/ogg', 'video/webm'];
    window.__shared = [];
    navigator.canShare = data => !!data && (!data.files || data.files.length > 0);
    navigator.share = async data => {
      for (const f of data.files || []) {
        if (!OK.includes(f.type)) throw new DOMException('Permission denied', 'NotAllowedError');
      }
      window.__shared.push((data.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })));
    };
  });
}

/** File handling like Chrome/Edge on the desktop ("Open with" an installed app, manifest file_handlers):
 *  the page opens as ./?opened=1 and gets the files through window.launchQueue. files: [{ name, mimeType,
 *  buffer }]; null = a launch without files. Call before page.goto(). window.__launchConsumers counts
 *  setConsumer() calls. */
export async function mockLaunchQueue(page, files) {
  const list = files && files.map(f => ({ name: f.name, type: f.mimeType, b64: Buffer.from(f.buffer).toString('base64') }));
  await page.addInitScript(list => {
    window.__launchConsumers = 0;
    const handles = (list || []).map(f => ({
      kind: 'file', name: f.name,
      getFile: async () => new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type }),
    }));
    // Chromium has its own window.launchQueue (calls nothing outside an installed app) – replace it
    Object.defineProperty(window, 'launchQueue', { configurable: true, value: {
      setConsumer(fn) { window.__launchConsumers++; setTimeout(() => fn({ files: handles, targetURL: location.href })); },
    } });
  }, list);
}

/** Stand-in Badging API (Tools.badge, common.js): navigator.setAppBadge/clearAppBadge record their calls in
 *  window.__badge (number set, 0 for clear). Call before page.goto(); badgeCalls(page) reads them. */
export async function mockBadge(page) {
  await page.addInitScript(() => {
    window.__badge = [];
    navigator.setAppBadge = n => { window.__badge.push(n); return Promise.resolve(); };
    navigator.clearAppBadge = () => { window.__badge.push(0); return Promise.resolve(); };
  });
}
export const badgeCalls = page => page.evaluate(() => window.__badge);
export const lastBadge = page => page.evaluate(() => window.__badge.at(-1) ?? null);

/**
 * Accessibility check with axe-core (WCAG 2.1 A/AA): `await axe(page).analyze()`, can be narrowed
 * with `.exclude(…)`. Legacy mode runs axe directly in the page instead of opening an extra page
 * to merge results from iframes – same results, 2–3 × faster. The pages have no iframes.
 */
export const axe = page => {
  const builder = new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .setLegacyMode(true);
  // Elements in the middle of a CSS transition (e.g. the toast fading out) would be measured half transparent and
  // fail the contrast check by chance – so wait until running finite animations are done (endless ones, such as
  // spinners, are not waited for; at most 2 s). A transition can also start while axe is measuring (the toast hides
  // after its time, axe takes 1–2 s on a busy runner: file-transfer and site-builder were flaky, December 2026), so
  // transitions are off during the check: an element is either shown fully or gone, never half faded.
  // A constructed style sheet, because the pages' CSP allows no inline <style>.
  const analyze = builder.analyze.bind(builder);
  builder.analyze = async () => {
    await page.evaluate(() => Promise.race([
      Promise.all(document.getAnimations()
        .filter(a => a.playState === 'running' && a.effect && Number.isFinite(a.effect.getComputedTiming().endTime))
        .map(a => a.finished.catch(() => {}))),
      new Promise(r => setTimeout(r, 2000)),
    ]));
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('*, *::before, *::after { transition: none !important; }');
      window.__axeNoTransitions = sheet;
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
    try { return await analyze(); } finally {
      await page.evaluate(() => {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== window.__axeNoTransitions);
      }).catch(() => {});
    }
  };
  return builder;
};

// Speech synthesis that records what is spoken; the test ends each line itself with __endLine()
export async function mockSpeech(page) {
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__utter = null;
    const voices = [
      { name: 'Anna', lang: 'de-DE', voiceURI: 'anna', localService: true, default: true },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true, default: false },
    ];
    const synth = {
      paused: false,
      getVoices: () => voices,
      addEventListener: () => {},
      speak: u => { window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice && u.voice.name }); window.__utter = u; },
      cancel: () => { window.__cancelled = (window.__cancelled || 0) + 1; },
      resume: () => {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = ''; } };
    window.__endLine = () => { const u = window.__utter; window.__utter = null; u.onend(); };
  });
}
export const spoken = page => page.evaluate(() => window.__spoken.map(s => s.text));

// Picker (assets/shared/picker.js): opens it with its button and taps the entry with this id
export async function pickEntry(page, button, id) {
  await page.click(button);
  await page.click(`dialog.picker[open] [data-pick="${id}"]`);
  await expect(page.locator('dialog.picker[open]')).toHaveCount(0);
  await expect(page.locator(button)).toHaveAttribute('data-value', id);
}
