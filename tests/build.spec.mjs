// Build checks that protect offline use: vendor references an app writes in a way the offline cache
// cannot see. The examples are the two mistakes that once broke "PDF zu Word" offline.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { vendorProblems, spriteSubset, iconsIn, publishedFiles } from '../scripts/lib.mjs';

const NAMES = ['pdfjs', 'docx', 'tesseract'];
const check = (text, file = 'app/convert.mjs') => vendorProblems([{ file, text }], 'app', NAMES);

test('the repository passes the build check', () => {
  // exits with code 1 (and throws here) on outdated files or vendor problems
  const out = execFileSync('node', ['scripts/build.mjs', '--check'], { encoding: 'utf8' });
  expect(out).toContain('Up to date');
});

test('accepts literal vendor paths and workers started from the app folder', () => {
  expect(check([
    "import * as pdfjs from '../assets/vendor/pdfjs/pdf.min.mjs';",
    "await loadScript(url('../assets/vendor/docx/index.iife.js'));",
    "pdfjs.GlobalWorkerOptions.workerSrc = url('./pdf-worker.mjs');",
  ].join('\n'))).toEqual([]);
  expect(check("import '../assets/vendor/pdfjs/pdf.worker.min.mjs';", 'app/pdf-worker.mjs')).toEqual([]);
  expect(check("importScripts('../assets/vendor/tesseract/worker.min.js');", 'app/ocr-worker.js')).toEqual([]);
  expect(check('<script src="../assets/vendor/docx/index.iife.js"></script>', 'app/index.html')).toEqual([]);
});

test('flags vendor paths put together at runtime', () => {
  const problems = check([
    "const VENDOR = new URL('../assets/vendor/', import.meta.url).href;",   // line 1
    "await loadScript(VENDOR + 'docx/index.iife.js');",                     // not visible – but line 1 is flagged
    'const lib = `../assets/vendor/${name}/lib.js`;',                       // line 3
    "const abs = '/assets/vendor/docx/index.iife.js';",                     // line 4: not relative
    "const typo = '../assets/vendor/docks/index.iife.js';",                 // line 5: unknown library
  ].join('\n'));
  expect(problems.map(p => p.split(':').slice(0, 2).join(':'))).toEqual(
    ['app/convert.mjs:1', 'app/convert.mjs:3', 'app/convert.mjs:4', 'app/convert.mjs:5']);
  expect(problems[0]).toContain('offline cache would miss it');
});

test('flags library workers started straight from assets/vendor', () => {
  const problems = check([
    "pdfjs.GlobalWorkerOptions.workerSrc = url('../assets/vendor/pdfjs/pdf.worker.min.mjs');",
    "  workerPath: url('../assets/vendor/tesseract/worker.min.js'),",
    "new Worker('../assets/vendor/tesseract/worker.min.js');",
  ].join('\n'));
  expect(problems).toHaveLength(3);
  for (const p of problems) expect(p).toContain('bypasses the service worker');
  expect(problems[0]).toMatch(/^app\/convert\.mjs:1: worker pdfjs\/pdf\.worker\.min\.mjs/);
});

test('NOTICE.md lists every bundled library with version and a working licence link', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const vendor = JSON.parse(readFileSync('scripts/vendor.json', 'utf8'));
  const notice = readFileSync('NOTICE.md', 'utf8');
  for (const [name, v] of Object.entries(vendor)) {
    // one row per entry: the same package can be bundled twice in different builds (zxing-wasm, zxing-wasm-full)
    const row = notice.split('\n').find(l => l.startsWith(`| [${name}](`) && l.includes(`(\`${v.package}\`)`));
    expect(row, name).toBeTruthy();
    expect(row).toContain(`| ${v.version} |`);
    expect(row).toContain(`[${v.license}](assets/vendor/${name}/LICENSE)`);
  }
  // every linked file exists
  for (const [, href] of notice.matchAll(/\]\((assets\/vendor\/[^)]+)\)/g)) expect(existsSync(href), href).toBe(true);
});

test('NOTICE.md names every Hugging Face model an app loads (scripts/models.json)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { allPages } = await import('../scripts/lib.mjs');
  const models = JSON.parse(readFileSync('scripts/models.json', 'utf8'));
  const listed = new Set(models.flatMap(m => [m.source, ...(m.more || [])]));
  const notice = readFileSync('NOTICE.md', 'utf8');
  // repositories written out in app code: in a URL (…/resolve/) or as a transformers.js id ('onnx-community/…')
  const folders = [...new Set(allPages().map(p => p.folder).filter(Boolean)), 'assets/shared'];
  const used = new Map();
  for (const dir of folders) {
    for (const f of readdirSync(dir).filter(f => /\.(html|js|mjs)$/.test(f) && f !== 'sw.js')) {
      const text = readFileSync(`${dir}/${f}`, 'utf8');
      for (const [, repo] of text.matchAll(/huggingface\.co\/([\w.-]+\/[\w.-]+)\/resolve\//g)) used.set(repo, `${dir}/${f}`);
      for (const [, repo] of text.matchAll(/['"`]((?:onnx-community|Xenova)\/[\w.-]*\w)['"`]/g)) used.set(repo, `${dir}/${f}`);
    }
  }
  expect(used.size).toBeGreaterThan(5);
  for (const [repo, file] of used) {
    expect(listed.has(`https://huggingface.co/${repo}`), `${repo} (${file}) missing in scripts/models.json`).toBe(true);
    expect(notice, repo).toContain(`(https://huggingface.co/${repo})`);
  }
});

test('the offline cache version depends only on the icons an app uses', () => {
  const sprite = icons => `<svg>\n${icons.map(([n, d]) => `<symbol id="${n}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join('\n')}\n</svg>`;
  const before = sprite([['copy', 'M1'], ['download', 'M2']]);
  const used = iconsIn('<use href="../assets/icons.svg#download"/> Tools.icon(\'copy\')');
  expect([...used].sort()).toEqual(['copy', 'download']);
  // a new icon for another app leaves the part this app depends on unchanged
  expect(spriteSubset(sprite([['copy', 'M1'], ['download', 'M2'], ['trash', 'M3']]), used)).toBe(spriteSubset(before, used));
  // a changed drawing of one of its own icons changes it
  expect(spriteSubset(sprite([['copy', 'M1'], ['download', 'M9']]), used)).not.toBe(spriteSubset(before, used));
  // a missing icon changes it, too (build.mjs --check fails in that case anyway)
  expect(spriteSubset(sprite([['copy', 'M1']]), used)).not.toBe(spriteSubset(before, used));
});

/* ---------- One search for all apps (Tools.search, .search-field; UI-KONZEPT.md "Suche") ---------- */
// Apps with an own search or search field, with the reason. An entry must still be needed, else the test fails.
const OWN_SEARCH = {
  'flag-quiz': 'engine.js runs without the page (Node tests), names without full stops',
  'treasure-hunt': 'no search: compares a typed answer, makes file names',
  'family-tree': 'gedcom.mjs runs without the page (Node tests), same rules',
};
const OWN_FIELD = {
  'book-reader': 'search in the book and in Wikisource',
  'code-editor': 'search and replace in the text',
  'pdf-viewer': 'search in the document',
  'fuel-prices': 'address', 'map-measure': 'address', weather: 'address',
};

test('searches use Tools.search, search fields .search-field', () => {
  const lower = String.raw`toL(?:ocaleL)?owerCase\(\)\.(?:includes\((?:q|w|x)\)|split\(/\\s\+/\))`;
  const own = new RegExp(String.raw`normalize\('NFD'\)|${lower}`);
  const search = new Set(), field = new Set();
  for (const f of publishedFiles()) {
    if (!/\.(html|m?js)$/.test(f) || f.startsWith('assets/vendor/') || f === 'assets/common.js') continue;
    const text = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), app = f.includes('/') ? f.split('/')[0] : 'start page';
    if (own.test(text)) search.add(app);
    for (const line of text.split('\n')) if (/<input[^>]*type="search"/.test(line) && !/class="search-field"/.test(line)) field.add(app);
  }
  const known = new Set([...Object.keys(OWN_SEARCH), ...Object.keys(OWN_FIELD)]);
  expect([...search].filter(a => !(a in OWN_SEARCH)), 'own search instead of Tools.search').toEqual([]);
  expect([...field].filter(a => !(a in OWN_FIELD) && a !== 'start page'), 'search field without .search-field').toEqual([]);
  expect([...known].filter(a => !search.has(a) && !field.has(a)), 'entry no longer needed').toEqual([]);
});

// Things every app gets from assets/common.js. An app that does it itself behaves a little differently from all
// others – an entry here needs a reason. [pattern, what to use instead, { app: reason }]
const OWN_WAY = {
  csv: [/new (?:File|Blob)\([^\n]*text\/csv|\.join\(';'\)[^\n]*\\r\\n|\/\[[^\]\n]*;[^\]\n]*\\n[^\]\n]*\]\/\.test\(/, 'Tools.csv', {}],
  media: [/\.getUserMedia\(/, 'Tools.getMedia', {}],
  files: [/addEventListener\('(?:drop|paste)'/, 'Tools.dropFiles', {
    'markdown-editor': 'pasting and dropping formatted text in the editor',
    'todo-notes': 'files belong to the open note in the dialog'
  }],
  pipVideo: [/\.requestPictureInPicture\(|webkitSetPresentationMode/, 'assets/shared/pip-video.js', {
    assets: 'the shared script itself',
    intercom: 'the picture of the video call',
    'iptv-player': 'the video being watched',
  }],
  pipDocument: [/documentPictureInPicture\.requestWindow/, 'assets/shared/pip-document.js', { assets: 'the shared script itself' }],
  date: [/toISOString\(\)\.slice\(0, ?1[09]\)/, 'Tools.isoDate / Tools.isoStamp', {
    assets: 'holidays.js calculates with days in UTC on purpose',
    'food-check': 'date from the database, already in UTC',
    'medical-calculator': 'calculates with days in UTC on purpose',
    'special-days': 'calculates with days in UTC on purpose',
    timesheet: 'calculates with days in UTC on purpose'
  }]
};
for (const [name, [own, instead, reasons]] of Object.entries(OWN_WAY)) test(`apps use ${instead} instead of their own way (${name})`, () => {
  const found = new Set();
  for (const f of publishedFiles()) {
    if (!/\.(html|m?js)$/.test(f) || f.startsWith('assets/vendor/') || f === 'assets/common.js') continue;
    if (own.test(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'))) found.add(f.split('/')[0]);
  }
  expect([...found].filter(a => !(a in reasons)), `own way instead of ${instead}`).toEqual([]);
  expect(Object.keys(reasons).filter(a => !found.has(a)), 'entry no longer needed').toEqual([]);
});

// UI-KONZEPT.md 4d: a toast is a short confirmation. Texts above 40 characters belong into Tools.message, on the page or
// have to be shortened; what went wrong goes through Tools.failed, Tools.notSaved or Tools.copied and stays.
const TOAST_MAX = 40;
const WENT_WRONG = /fehlgeschlagen|nicht geklappt|ließ(?:en)? sich nicht|lässt sich nicht|konnten? nicht|nicht erlaubt|beschädigt|(?:Kopieren|Speichern|Teilen) nicht möglich/;
function toastCalls(src) {
  const out = [];
  for (const m of src.matchAll(/\btoast\(/g)) {
    let depth = 1, i = m.index + m[0].length;
    const from = i;
    for (; i < src.length && depth; i++) depth += (src[i] === '(') - (src[i] === ')');
    out.push(src.slice(from, i - 1));
  }
  return out;
}
function toastTexts(sources) {
  const texts = new Map(), keys = new Set();
  for (const s of sources) {
    for (const [, q, bare, text] of s.matchAll(/(?:'([\w.-]+)'|(?<![\w'.])(\w+))\s*:\s*'((?:[^'\\]|\\.)*)'/g)) {
      const k = q || bare;
      texts.set(k, [...(texts.get(k) || []), text]);
    }
    for (const call of toastCalls(s)) for (const [, k] of call.matchAll(/'([\w.-]+)'/g)) keys.add(k);   // also t(ok ? 'a' : 'b')
  }
  return [...keys].filter(k => texts.has(k)).map(k => [k, texts.get(k)]);
}
const longToasts = sources => toastTexts(sources).filter(([, all]) => all.some(x => x.length > TOAST_MAX)).map(([k]) => k);
const wrongToasts = sources => toastTexts(sources).filter(([, all]) => all.some(x => WENT_WRONG.test(x))).map(([k]) => k);
test('toasts are short (at most 40 characters), report no failure and set no time of their own', () => {
  const byFolder = new Map(), timed = [];
  for (const f of publishedFiles()) {
    if (!/\.(html|m?js)$/.test(f) || f.startsWith('assets/vendor/') || f.endsWith('/sw.js')) continue;
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), folder = f.startsWith('assets/') ? f : f.split('/')[0];
    byFolder.set(folder, [...(byFolder.get(folder) || []), src]);
    if (f !== 'assets/common.js') timed.push(...toastCalls(src).filter(c => /,\s*(?:\d{3,5}|\{\s*ms\s*:[^}]*\})\s*$/.test(c)).map(c => `${f}: ${c}`));
  }
  expect(timed, 'the time follows the length of the text (common.js)').toEqual([]);
  const list = find => [...byFolder].flatMap(([folder, sources]) => find(sources).map(k => `${folder}: ${k}`));
  expect(list(longToasts), 'long toasts: shorten them or use Tools.message').toEqual([]);
  expect(list(wrongToasts), 'something went wrong: Tools.failed, Tools.notSaved or Tools.copied').toEqual([]);
});
test('the check for long toasts finds one in either language', () => {
  const src = "Tools.toast(t('a')); Tools.toast(t('b'),4000); x={a:'" + 'x'.repeat(41) + "',b:'kurz',c:'" + 'y'.repeat(50) + "'}";
  expect(longToasts([src])).toEqual(['a']);
  expect(longToasts([src.replace("b:'kurz'", "b:'kurz'},en={b:'" + 'z'.repeat(45) + "'")])).toEqual(['a', 'b']);
  expect(longToasts([src.replace("Tools.toast(t('b'),4000)", "Tools.toast(t(ok ? 'b' : 'c'))")])).toEqual(['a', 'c']);
  expect(wrongToasts(["Tools.toast(t(ok?'a':'b')); x={a:'Kopiert',b:'Speichern hat nicht geklappt'}"])).toEqual(['b']);
});

test('local model registry has usable metadata and unambiguous storage prefixes', () => {
  const models = JSON.parse(readFileSync('scripts/models.json', 'utf8'));
  for (const m of models) {
    for (const key of ['name', 'by', 'license', 'purpose', 'purposeEn']) {
      expect(m[key], m.source + ' ' + key).toMatch(/\S/);
    }
    for (const key of ['apps', 'match']) {
      expect(Array.isArray(m[key]) && m[key].length > 0, m.name + ' ' + key).toBe(true);
      for (const value of m[key]) expect(value, m.name).toMatch(/\S/);
    }
    for (const url of [m.source, ...(m.more || []), ...m.match, ...(m.licenseUrl ? [m.licenseUrl] : [])]) {
      const parsed = new URL(url);
      expect(parsed.protocol, url).toBe('https:');
      expect(parsed.username + parsed.password, m.name).toBe('');
    }
    for (const prefix of m.match) {
      // Mirror storage-manager's first matching entry.
      expect(models.find(x => x.match.some(p => prefix.startsWith(p))), prefix).toBe(m);
    }
    if (!m.localImportOnly) expect(m.license, m.name).not.toMatch(/unknown|unbekannt|keine lizenz|unspecified|^n\/a$/i);
    if (m.localImportOnly !== undefined) expect(m.localImportOnly).toBe(true);
    if (m.webgpu !== undefined) expect(m.webgpu).toBe('required');
  }
});
