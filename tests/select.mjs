// Picks the tests a pull request needs from the files it changes, so a PR that touches one app does not
// wait for all ~4500 tests (.github/workflows/test.yml). Pushes to main still run everything, so anything
// this misses shows up there right after the merge.
//
//   node tests/select.mjs                     changes of this branch against origin/main
//   node tests/select.mjs --base <commit>     changes against another commit (CI: the PR's base)
//   node tests/select.mjs a/index.html b.css  these files
//   node tests/select.mjs --all               everything (CI: pushes to main, manual runs)
//
// Prints what it chose and why. With GITHUB_OUTPUT set (CI) it also writes
//   mode = all | some | none,  grep = Playwright --grep for "some" (empty otherwise),
//   total = number of Chromium runners, shards = [1, …, total]
//
// Rules – a file that matches none of them runs everything (better too much than too little):
//   - nothing:       *.md, LICENSE, other workflows, .githooks/, .claude/, eslint.config.mjs (ESLint runs
//                    anyway), tests/live/ and tests/manual/ (not part of this suite), supabase/ (database
//                    and auth setup with its own pgTAP tests, no page loads it yet), assets/icons.svg
//                    (build.mjs stops in CI when the sprite does not match the pages), the generated
//                    NOTICE.md and sbom.cdx.json, .gitignore, .gitattributes
//   - its spec:      supabase/functions/invite/*.mjs → invite-function.spec.mjs (runs it in Node)
//   - nothing:       what build.mjs generates in an app folder (sw.js, manifest, icons, the marked parts of
//                    index.html such as the footer with the cache version): it changes in every app at once
//                    when a cached shared file changes, e.g. a new icon in the sprite
//   - one app:       <app>/… (also template/), tests/<app>.spec.mjs → the tests named after the app (same
//                    --grep as npm run test:app) plus every spec that uses the app's page as its example
//                    (e.g. menu.spec.mjs opens dice-coin) – a spec that opens many apps names them in its titles
//   - shared code:   assets/shared/<f>, assets/vendor/<lib>/… → every app whose sw.js caches that file or
//                    library, plus tests/<f>.spec.mjs if it exists (p2p-connect.spec.mjs …)
//   - test helpers:  tests/<x>.mjs, tests/fixtures/<f> → the spec files that import or name them
//                    (tests/durations.json, the weights of tests/shard.mjs → shard.spec.mjs)
//   - start page:    index.html, manifest.webmanifest, icon* at the top → the start page tests, which run
//                    with every selection anyway (the tool list changes with almost every app PR)
//   - build inputs of a few apps: scripts/vendor.json → the apps that use a changed entry, scripts/models.json →
//                    storage-manager (its catalog; the rest is NOTICE.md), scripts/partials/help-<x>.html → the
//                    apps with that section (<!-- <x>:start -->)
//   - scripts the build does not import (generators such as moto-solve.mjs, vendor.mjs): the specs that name them;
//                    what they write is a changed file of its own
//   - everything:    assets/base.css, assets/common.js, other files in scripts/, tests/helpers.mjs, tests/server.mjs,
//                    playwright.config.mjs, package.json, package-lock.json, test.yml, robots.txt, a deleted
//                    app folder, unknown files
// Every selection also runs build.spec.mjs (build check, vendor rules), select.spec.mjs and the start
// page tests.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, posix } from 'node:path';
import { ROOT, allPages } from '../scripts/lib.mjs';

// Cheap checks that run with every selection: build check and vendor rules, this selection itself
const ALWAYS = ['build.spec.mjs', 'select.spec.mjs'];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const read = f => readFileSync(join(ROOT, f), 'utf8');

export function changedFiles(base = 'origin/main') {
  const out = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: ROOT, encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

// A file as it was before the changes (merge base with `base`), null if it did not exist
export function baseReader(base = 'origin/main') {
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const at = git(['merge-base', base, 'HEAD']).trim();
  return f => { try { return git(['show', `${at}:${f}`]); } catch { return null; } };
}

// Files build.mjs writes into every app folder. They change in all apps at once whenever a cached shared
// file changes (new icon in the sprite → new VERSION in every sw.js), so they say nothing about an app;
// what they are made from (index.html meta tags, shared files) is selected by its own rule.
const GENERATED_IN_APP = /^(sw\.js|manifest\.webmanifest|icon(-180|-192|-512|-maskable-512)?\.(png|svg))$/;
// Parts of a page build.mjs writes (<!-- footer:start --> … <!-- footer:end --> …): the footer shows the
// cache version, so it too changes in every app at once
const withoutGenerated = text => text.replace(/<!-- ([a-z]+):start -->[\s\S]*?<!-- \1:end -->/g, '');

// The scripts every build runs: build.mjs and what it imports, directly or through another script
function buildScripts() {
  const found = new Set(), todo = ['scripts/build.mjs'];
  while (todo.length) {
    const f = todo.pop();
    if (found.has(f)) continue;
    found.add(f);
    for (const m of read(f).matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) todo.push(posix.join(posix.dirname(f), m[1]));
  }
  return found;
}
// Entries of a JSON object that differ between two versions (new, changed or removed)
const changedKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

// baseText(file) returns a file as it was before the changes (null: new file); without it every changed
// page counts as changed by hand.
// Returns { all: true, reasons } or { apps, specs, partial, others, reasons } (sorted arrays):
// apps = run the tests named after them, specs = run these spec files whole, partial = run these spec
// files without the tests named after an app that is not selected (others)
export function select(files, { baseText = () => null } = {}) {
  const folders = new Set(allPages().map(p => p.folder).filter(Boolean));
  const testFiles = readdirSync(join(ROOT, 'tests')).filter(f => f.endsWith('.mjs'));
  const specs = testFiles.filter(f => f.endsWith('.spec.mjs'));
  const swOf = Object.fromEntries([...folders].map(a => [a, existsSync(join(ROOT, a, 'sw.js')) ? read(`${a}/sw.js`) : '']));
  const apps = new Set(), pickedSpecs = new Set(), partial = new Set(), reasons = [];
  let all = false;
  const everything = (f, why) => { all = true; reasons.push(`${f}: ${why} → all tests`); };
  const addApps = (f, list, why) => {
    list.forEach(a => apps.add(a));
    reasons.push(`${f}: ${why} → ${list.length ? list.join(', ') : 'no app'}`);
  };
  const addSpecs = (f, list) => {
    list.forEach(s => pickedSpecs.add(s));
    reasons.push(`${f}: changed → ${list.join(', ')}`);
  };
  // Specs that use a helper or fixture: an app's own spec stands for the app, a general spec runs
  // without the tests of other apps (webmcp.spec.mjs imports pdf-tools.mjs for the PDF apps)
  const addUsers = (f, list) => {
    const own = list.map(s => basename(s, '.spec.mjs')).filter(a => folders.has(a));
    own.forEach(a => apps.add(a));
    const general = list.filter(s => !folders.has(basename(s, '.spec.mjs')));
    general.forEach(s => partial.add(s));
    reasons.push(`${f}: used by → ${[...own, ...general.map(s => `${s} (partly)`)].join(', ')}`);
  };
  // Test files (specs or helpers) that import or name a file, following helpers up to the specs
  const importers = name => {
    const found = new Set(), todo = [name];
    while (todo.length) {
      const n = todo.pop();
      const re = new RegExp(`['"\`/]${esc(n)}['"\`]`);
      for (const t of testFiles) {
        if (found.has(t) || t === n || !re.test(read(`tests/${t}`))) continue;
        found.add(t);
        if (!t.endsWith('.spec.mjs')) todo.push(t);
      }
    }
    // select.spec.mjs names many files as examples and runs with every selection anyway
    return [...found].filter(t => t.endsWith('.spec.mjs') && t !== 'select.spec.mjs');
  };

  const inBuild = files.some(f => f.startsWith('scripts/')) ? buildScripts() : new Set();

  for (const f of files) {
    const parts = f.split('/');
    const top = parts[0];
    if (top === '.codex') {
      addSpecs(f, ['codex-setup.spec.mjs']);
    } else if (f.startsWith('supabase/functions/invite/') && f.endsWith('.mjs')) {
      addSpecs(f, ['invite-function.spec.mjs']);
    } else if (f.endsWith('.md') || f === 'LICENSE' || f === 'NOTICE.md' || f === 'sbom.cdx.json' || f === 'eslint.config.mjs'
      || f === '.gitignore' || f === '.gitattributes' || f === 'assets/icons.svg' || ['.githooks', '.claude', 'supabase'].includes(top)
      || (top === '.github' && f !== '.github/workflows/test.yml')
      || (top === 'tests' && ['live', 'manual'].includes(parts[1]))) {
      reasons.push(`${f}: not needed by the tests`);
    } else if (parts.length === 1 && /^(index\.html|manifest\.webmanifest|icon[\w-]*\.(svg|png))$/.test(f)) {
      reasons.push(`${f}: start page tests`);
    } else if (top === 'assets' && (parts[1] === 'shared' || parts[1] === 'vendor') && parts.length > 2) {
      const path = parts[1] === 'shared' ? `../${f}` : `../assets/vendor/${parts[2]}/`;
      const users = [...folders].filter(a => swOf[a].includes(`"${path}`));
      const spec = `${basename(f).replace(/\.[^.]+$/, '')}.spec.mjs`;
      const own = parts[1] === 'shared' && specs.includes(spec);
      if (own) pickedSpecs.add(spec);
      if (!users.length && !own) everything(f, 'no app caches it');
      else addApps(f, users, `cached by${own ? ` (and ${spec})` : ''}`);
    } else if (f.startsWith('scripts/knots/')) {
      addApps(f, ['knots'], 'rope simulation inputs for');
    } else if (f === 'scripts/vendor.json' && existsSync(join(ROOT, f)) && baseText(f)) {
      const libs = changedKeys(JSON.parse(baseText(f)), JSON.parse(read(f)));
      addSpecs(f, ['vendor-health.spec.mjs']);
      addApps(f, [...folders].filter(a => libs.some(l => swOf[a].includes(`../assets/vendor/${l}/`))), `use ${libs.join(', ') || 'no changed entry'}`);
    } else if (f === 'scripts/models.json' && existsSync(join(ROOT, f))) {
      addApps(f, ['storage-manager'], 'its catalog');
    } else if (/^scripts\/partials\/help-[a-z]+\.html$/.test(f) && existsSync(join(ROOT, f))) {
      const mark = `<!-- ${/help-([a-z]+)/.exec(f)[1]}:start -->`;
      const users = [...folders].filter(a => read(`${a}/index.html`).includes(mark));
      if (!users.length) everything(f, 'no app has the section');
      else addApps(f, users, 'section in');
      const own = importers(basename(f)); // specs about the section itself
      if (own.length) addUsers(f, own);
    } else if (top === 'scripts' && f.endsWith('.mjs') && existsSync(join(ROOT, f)) && !inBuild.has(f)) {
      const users = importers(parts.slice(1).join('/'));
      if (users.length) addUsers(f, users);
      else reasons.push(`${f}: not part of the build, no spec uses it`);
    } else if (folders.has(top) && parts.length === 2 && GENERATED_IN_APP.test(parts[1])) {
      reasons.push(`${f}: generated by build.mjs`);
    } else if (folders.has(top) && f.endsWith('.html') && existsSync(join(ROOT, f))
      && withoutGenerated(baseText(f) ?? '\0') === withoutGenerated(read(f))) {
      reasons.push(`${f}: only generated parts changed`);
    } else if (folders.has(top)) {
      addApps(f, [top], 'app');
    } else if (top === 'tests' && parts.length === 2 && f.endsWith('.spec.mjs')) {
      const app = basename(f, '.spec.mjs');
      if (folders.has(app)) addApps(f, [app], 'tests of');
      else if (existsSync(join(ROOT, f))) addSpecs(f, [parts[1]]);
      else everything(f, 'removed spec');
    } else if (f === 'tests/durations.json') {
      addSpecs(f, ['shard.spec.mjs']); // only the weights of the split over the runners
    } else if (top === 'tests' && (parts[1] === 'fixtures' || (parts.length === 2 && f.endsWith('.mjs')))
      && !['tests/helpers.mjs', 'tests/server.mjs'].includes(f)) {
      const users = importers(parts.at(-1));
      if (users.length) addUsers(f, users);
      else if (/^tests\/(app|flaky-summary|progress-reporter)\.mjs$/.test(f)) reasons.push(`${f}: not needed by the tests`);
      else everything(f, 'used by no spec file');
    } else {
      everything(f, existsSync(join(ROOT, f)) ? 'shared by all' : 'removed or unknown');
    }
  }
  if (all) return { all: true, reasons };

  // General specs that open a selected app's page by its path, e.g. menu.spec.mjs tests the menu on
  // dice-coin: they run without the tests named after other apps
  for (const s of specs) {
    if (pickedSpecs.has(s) || partial.has(s) || folders.has(basename(s, '.spec.mjs'))) continue;
    const text = read(`tests/${s}`);
    const hit = [...apps].filter(a => new RegExp(`['"\`]/${esc(a)}/`).test(text));
    if (hit.length) {
      partial.add(s);
      reasons.push(`${s}: opens ${hit.join(', ')} → ${s} (partly)`);
    }
  }
  const sorted = set => [...set].sort();
  return { apps: sorted(apps), specs: sorted(pickedSpecs), partial: sorted([...partial].filter(s => !pickedSpecs.has(s))),
    others: [...folders].filter(a => !apps.has(a)).sort(), reasons };
}

// Playwright --grep for a selection. The title it matches starts with the spec file name. Parts:
// the app names as whole words (like tests/app.mjs) and "start page", the whole spec files plus
// ALWAYS, the partial spec files without any test that names an app that is not selected
export function grepFor({ apps, specs, partial, others }) {
  const word = list => `(?<![\\w-])(${list.map(esc).join('|')})(?![\\w-])`;
  const files = list => `(${list.map(esc).join('|')})`;
  const parts = [word([...apps, 'start page']), files([...new Set([...specs, ...ALWAYS])])];
  // with every app selected nothing is left to leave out (an empty list would match everything)
  if (partial.length) parts.push(others.length ? `^(?=.*${files(partial)})(?!.*${word(others)})` : files(partial));
  return parts.join('|');
}

// Runners for the Chromium tests: the whole suite on 6, one app fits on one. The tests are split by expected time
// (shard.mjs); a runner needs about 20 s to start, and GitHub's runners differ by up to 40 % in speed, so more and
// smaller parts also shorten the wait for the slowest one (4 runners: 9–13 minutes, December 2026).
export function runners(sel) {
  if (sel.all) return 6;
  const n = sel.apps.length + sel.specs.length + sel.partial.length;
  return n < 8 ? 1 : n < 20 ? 2 : n < 40 ? 3 : n < 80 ? 4 : 6;
}

if (process.argv[1] === import.meta.filename) {
  const args = process.argv.slice(2);
  const b = args.indexOf('--base');
  const sel = args.includes('--all') ? { all: true, reasons: ['push or manual run → all tests'] }
    : b >= 0 || !args.length ? select(changedFiles(args[b + 1]), { baseText: baseReader(args[b + 1]) }) : select(args);
  const touched = !sel.all && (sel.apps.length || sel.specs.length || sel.partial.length || sel.reasons.some(r => r.endsWith('start page tests')));
  const mode = sel.all ? 'all' : touched ? 'some' : 'none';
  const grep = mode === 'some' ? grepFor(sel) : '';
  const total = runners(sel);
  console.log(sel.reasons.join('\n') || 'no changed files');
  console.log(`\nmode: ${mode}, runners: ${mode === 'none' ? 0 : total}` +
    (grep ? `\ngrep: ${grep}\nlocally: npx playwright test --project=chromium --grep '${grep}'` : ''));
  if (process.env.GITHUB_OUTPUT) {
    const shards = JSON.stringify(Array.from({ length: total }, (_, i) => i + 1));
    appendFileSync(process.env.GITHUB_OUTPUT, `mode=${mode}\ngrep=${grep}\ntotal=${total}\nshards=${shards}\n`);
  }
}
