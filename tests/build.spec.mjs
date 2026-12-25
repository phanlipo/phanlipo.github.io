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
  date: [/toISOString\(\)\.slice\(0, ?1[09]\)/, 'Tools.isoDate / Tools.isoStamp', {
    assets: 'holidays.js calculates with days in UTC on purpose',
    'food-check': 'date from the database, already in UTC',
    'medical-calculator': 'calculates with days in UTC on purpose',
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
