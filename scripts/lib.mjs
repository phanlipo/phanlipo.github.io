// Helpers shared by the build scripts.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const decode = s => s
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

// Value of <meta name="..." content="...">; accepts both attribute orders
export function meta(html, name) {
  const re1 = new RegExp(`<meta\\s+name=(["'])${name}\\1\\s+content=(["'])(.*?)\\2`, 'i');
  const re2 = new RegExp(`<meta\\s+content=(["'])(.*?)\\1\\s+name=(["'])${name}\\3`, 'i');
  const m1 = html.match(re1), m2 = !m1 && html.match(re2);
  const v = m1 ? m1[3] : m2 ? m2[2] : null;
  return v == null ? null : decode(v.trim());
}

// App shortcuts (long press on the installed app's icon): <meta name="tool:shortcuts" content="…">, entries separated
// by ";", each "action: tabler-icon: Deutscher Name | English name". The app opens as ./?shortcut=<action>
// (Tools.shortcut() in common.js; toolbox apps open the tool of that name by themselves). Used by build.mjs
// (manifest "shortcuts") and build-icons.mjs (shortcut-<action>.png). Throws on a malformed entry.
export const SHORTCUTS_MAX = 4;
export function parseShortcuts(html, file = '') {
  const raw = meta(html, 'tool:shortcuts');
  if (!raw) return [];
  const list = raw.split(';').map(s => s.trim()).filter(Boolean).map(entry => {
    const m = entry.match(/^([a-z0-9-]{1,32})\s*:\s*([a-z0-9-]+)\s*:\s*([^|]+?)\s*\|\s*([^|]+?)$/);
    if (!m) throw new Error(`${file}: tool:shortcuts entry "${entry}" – expected "action: icon: Deutsch | English"`);
    const [, action, icon, name, nameEn] = m;
    for (const n of [name, nameEn])
      if (n.length > 24) throw new Error(`${file}: tool:shortcuts name "${n}" too long (max. 24 characters)`);
    return { action, icon, name, nameEn };
  });
  if (list.length > SHORTCUTS_MAX) throw new Error(`${file}: tool:shortcuts has ${list.length} entries – at most ${SHORTCUTS_MAX} (Android shows no more)`);
  const dup = list.find((s, i) => list.findIndex(x => x.action === s.action) !== i);
  if (dup) throw new Error(`${file}: tool:shortcuts action "${dup.action}" twice`);
  return list;
}

// All pages: root index.html plus <folder>/index.html (incl. template and redirects);
// folders starting with "_" (e.g. the _site output of scripts/site.mjs) are no pages
export function allPages() {
  const pages = [{ folder: '', file: 'index.html' }];
  for (const e of readdirSync(ROOT, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.') || e.name.startsWith('_') || ['node_modules', 'tests', 'test-results', 'playwright-report'].includes(e.name)) continue;
    if (existsSync(join(ROOT, e.name, 'index.html'))) pages.push({ folder: e.name, file: `${e.name}/index.html` });
  }
  return pages;
}

/* ---------- Vendor references of an app (checked by build.mjs) ----------
   How an app must reference vendor files so that they work offline (see AGENTS.md):
   - literally as ../assets/vendor/<name>/… with <name> from scripts/vendor.json. A path put together
     at runtime ('…/vendor/' + name) is invisible to build.mjs and would be missing from the offline cache.
   - a library's worker script is never started straight from assets/vendor/: a worker outside the app
     folder is not served by the app's service worker and fails offline. A small worker in the app folder
     loads it instead (import / importScripts on that line).
   files: [{ file, text }] (page and scripts of the app), folder: app folder, names: vendor names.
   Returns one message per problem ("file:line: …"). */
export function vendorProblems(files, folder, names) {
  const known = new Set(names);
  const problems = [];
  for (const { file, text } of files) {
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/assets\/vendor\/([^\s"'`)]*)/g)) {
        const at = `${file}:${i + 1}`;
        const name = line.slice(Math.max(0, m.index - 3), m.index) === '../' && /^([^/]+)\//.exec(m[1])?.[1];
        if (!name || !known.has(name)) {
          problems.push(`${at}: vendor path not written as ../assets/vendor/<name>/… with <name> from scripts/vendor.json` +
            ` – the offline cache would miss it: ${line.trim().slice(0, 100)}`);
        } else if (/worker/i.test(m[1].split('/').pop()) && !/^\s*(import\b|importScripts\s*\()/.test(line)) {
          problems.push(`${at}: worker ${m[1]} started from assets/vendor/ – outside ${folder}/ it bypasses the` +
            ` service worker and fails offline; start a small worker in ${folder}/ that imports it`);
        }
      }
    });
  }
  return problems;
}

/* ---------- npm packages (used by vendor.mjs and build-icons.mjs) ---------- */
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const REGISTRY = 'https://registry.npmjs.org';

// Metadata of one published version (tarball URL + integrity hash)
export async function npmVersionInfo(pkg, version) {
  const res = await fetch(`${REGISTRY}/${pkg.replaceAll('/', '%2F')}/${version}`);
  if (!res.ok) throw new Error(`${pkg}@${version}: registry ${res.status}`);
  return res.json();
}

export async function npmLatest(pkg) {
  return (await npmVersionInfo(pkg, 'latest')).version;
}

// Publication time of every version of a package ({ "1.2.3": "2026-…Z", … }) from the full registry
// document – known as soon as a version is published (deps.dev learns about it only later)
export async function npmTimes(pkg) {
  const res = await fetch(`${REGISTRY}/${pkg.replaceAll('/', '%2F')}`);
  if (!res.ok) throw new Error(`${pkg}: registry ${res.status}`);
  return (await res.json()).time || {};
}

// Compares two release versions "1.10.2" > "1.9.9" (no pre-releases)
export function compareVersions(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

// The version --update may take: the newest release up to `latest` that is at least `days` old.
// A version without a known publication time never counts as old enough.
export function settledVersion(times, latest, days, now = Date.now()) {
  const old = v => times[v] && now - Date.parse(times[v]) >= days * 864e5;
  if (old(latest)) return latest;
  return Object.keys(times).filter(v => /^\d+(\.\d+)*$/.test(v) && compareVersions(v, latest) <= 0 && old(v))
    .sort(compareVersions).at(-1) || null;
}

// Downloads the package tarball, verifies its integrity and returns Map(path -> Buffer)
// with paths relative to the package root (without the leading "package/").
export async function npmFiles(pkg, version) {
  const info = await npmVersionInfo(pkg, version);
  const res = await fetch(info.dist.tarball);
  if (!res.ok) throw new Error(`${pkg}@${version}: tarball ${res.status}`);
  const tgz = Buffer.from(await res.arrayBuffer());
  const [algo, expected] = info.dist.integrity.split('-');
  const actual = createHash(algo).update(tgz).digest('base64');
  if (actual !== expected) throw new Error(`${pkg}@${version}: integrity check failed`);
  return { files: untar(gunzipSync(tgz)), tarball: info.dist.tarball, integrity: info.dist.integrity };
}

// Minimal ustar reader: regular files only, supports the "prefix" field and pax long names
function untar(buf) {
  const out = new Map();
  let off = 0, paxPath = null;
  const str = (o, n) => buf.toString('utf8', o, o + n).replace(/\0.*$/s, '');
  while (off + 512 <= buf.length) {
    const name = str(off, 100);
    if (!name) break;
    const size = parseInt(str(off + 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(buf[off + 156] || 48);
    const prefix = str(off + 345, 155);
    const data = buf.subarray(off + 512, off + 512 + size);
    if (type === 'x') {
      const m = data.toString('utf8').match(/\d+ path=([^\n]*)\n/);
      paxPath = m ? m[1] : null;
    } else if (type === '0' || type === '\0') {
      const full = paxPath || (prefix ? `${prefix}/${name}` : name);
      out.set(full.replace(/^[^/]+\//, ''), Buffer.from(data));
      paxPath = null;
    } else {
      paxPath = null;
    }
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

/* ---------- What GitHub Pages publishes (scripts/site.mjs, tests/server.mjs) ----------
   Only what the pages need: start page (with its manifest), robots.txt, root icons, assets/ and the page folders
   (tools and redirect pages). Never: Markdown files, dotfiles, _folders, scripts/, tests/, template/,
   package.json, LICENSE … – they stay on github.com. rel: repo-relative path with "/". */
export function isPublished(rel) {
  const parts = rel.split('/');
  if (parts.some(s => !s || s.startsWith('.')) || parts[0].startsWith('_') || rel.endsWith('.md')) return false;
  if (parts.length === 1) return rel === 'sw.js' || rel === 'index.html' || rel === 'robots.txt' || rel === 'manifest.webmanifest' || /^icon[\w-]*\.(svg|png)$/.test(rel);
  const top = parts[0];
  if (top === 'assets') return true;
  return !['scripts', 'template', 'node_modules', 'tests', 'test-results', 'playwright-report'].includes(top)
    && existsSync(join(ROOT, top, 'index.html'));
}

// Every published file (repo-relative, sorted) – what scripts/site.mjs copies and tests/live compares
export function publishedFiles(dir = '') {
  const out = [];
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || (!dir && e.name.startsWith('_'))) continue;
    const rel = dir ? posix.join(dir, e.name) : e.name;
    if (e.isDirectory()) out.push(...publishedFiles(rel));
    else if (isPublished(rel)) out.push(rel);
  }
  return out.sort();
}

/* ---------- UI icons: one sprite for all pages (assets/icons.svg, see UI-KONZEPT.md) ----------
   Tabler Outline icons, used as <svg class="ic"><use href="../assets/icons.svg#name"/></svg> or Tools.icon('name').
   The sprite holds exactly the icons the pages use; scripts/build-icons.mjs --sprite writes it (needs the npm
   registry), build.mjs --check compares it with usedIcons() without network. Names are found only when they are
   written literally: icons.svg#name, icon('name') (Tools.icon), data-icon="name", icon: 'name' (data lists),
   "icon": "name" (JSON data, e.g. move-play/games). */
export const ICON_SPRITE = 'assets/icons.svg';
const ICON_PATTERNS = [/\bicons\.svg#([a-z0-9-]+)/g, /\bicon\(\s*['"]([a-z0-9-]+)['"]/g,
  /\bdata-icon=["']([a-z0-9-]+)["']/g, /\bicon:\s*['"]([a-z0-9-]+)['"]/g, /"icon":\s*"([a-z0-9-]+)"/g];
// Icon names a text uses (same patterns as above)
export function iconsIn(text) {
  const names = new Set();
  for (const re of ICON_PATTERNS) for (const m of text.matchAll(re)) names.add(m[1]);
  return names;
}
export function usedIcons() {
  const files = [...publishedFiles(), ...publishedTemplate()]
    .filter(f => /\.(html|m?js|json)$/.test(f) && !f.startsWith('assets/vendor/') && !f.endsWith('/sw.js'));
  const used = new Map();
  for (const f of files) {
    for (const name of iconsIn(readFileSync(join(ROOT, f), 'utf8'))) {
      if (!used.has(name)) used.set(name, new Set());
      used.get(name).add(f);
    }
  }
  return new Map([...used].sort(([a], [b]) => a.localeCompare(b)));
}
function publishedTemplate() {
  return readdirSync(join(ROOT, 'template')).filter(f => /\.(html|m?js)$/.test(f)).map(f => `template/${f}`);
}
// Symbol ids in the sprite file
export const spriteIcons = text => new Set([...text.matchAll(/<symbol id="([a-z0-9-]+)"/g)].map(m => m[1]));
// The part of the sprite an app depends on: the <symbol> elements of the given icons, sorted by name.
// The offline cache version hashes this instead of the whole sprite (build.mjs serviceWorker), so a new
// icon only updates the apps that use it – an app's cached older sprite still holds all of its own icons.
export function spriteSubset(text, names) {
  const symbols = new Map([...text.matchAll(/<symbol id="([a-z0-9-]+)"[\s\S]*?<\/symbol>/g)].map(m => [m[1], m[0]]));
  return [...names].sort().map(n => symbols.get(n) ?? `missing:${n}`).join('\n');
}

/* ---------- Health of the vendor libraries (vendor.mjs --check) ----------
   Pure rules, so tests can check them without network. Facts per library:
     deprecated        reason string if the used version is deprecated on npm, else ''
     latestDeprecated  reason string if the newest version is deprecated (= whole package given up), else ''
     archived          true/false, null = unknown (GitHub repository)
     lastRelease       ISO date of the newest published version (any tag), null = unknown
     lastCommit        ISO date of the last push to the repository, null = unknown
     maintained        OpenSSF Scorecard "Maintained" score 0–10 (activity in the last 90 days), null = unknown
     repo              "github.com/owner/name" or null
   Result: { level: 'ok' | 'warn' | 'fail', reasons: [...] } – see AGENTS.md "Bibliotheken: Pflege & Sicherheit". */
export const HEALTH = { failReleaseMonths: 24, failCommitMonths: 12, warnReleaseMonths: 12 };
const monthsSince = (iso, now) => (now - Date.parse(iso)) / (30.44 * 864e5);

export function assessHealth(f, { now = Date.now(), exception = null } = {}) {
  const fail = [], warn = [];
  if (f.deprecated) fail.push(`Version ist auf npm als veraltet markiert: „${f.deprecated}“`);
  if (f.latestDeprecated) fail.push(`Paket ist auf npm als veraltet markiert: „${f.latestDeprecated}“`);
  if (f.archived) fail.push('Repository ist archiviert');
  if (!f.repo) warn.push('Quell-Repository unbekannt – Pflege nicht prüfbar');
  const release = f.lastRelease ? monthsSince(f.lastRelease, now) : null;
  // Commit activity: from GitHub if known, otherwise the Scorecard (0 = nothing in the last 90 days)
  const stale = f.lastCommit ? monthsSince(f.lastCommit, now) > HEALTH.failCommitMonths
    : f.maintained == null ? null : f.maintained === 0;
  if (release == null) warn.push('Datum des letzten Releases unbekannt');
  else if (release > HEALTH.failReleaseMonths) {
    const r = `seit ${Math.floor(release)} Monaten kein Release`;
    if (stale === true) fail.push(`${r} und ${f.lastCommit ? `seit ${Math.floor(monthsSince(f.lastCommit, now))} Monaten` : 'in den letzten 90 Tagen'} keine Commits`);
    else if (stale === null) warn.push(`${r}, Commit-Aktivität unbekannt`);
    else warn.push(r);
  } else if (release > HEALTH.warnReleaseMonths) warn.push(`seit ${Math.floor(release)} Monaten kein Release`);

  let level = fail.length ? 'fail' : warn.length ? 'warn' : 'ok';
  const reasons = [...fail, ...warn];
  if (exception) {
    const month = new Date(now).toISOString().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(exception.until || '') || !exception.reason) {
      return { level: 'fail', reasons: [...reasons, 'maintenanceException braucht "reason" und "until" (JJJJ-MM)'] };
    }
    if (exception.until < month) {
      reasons.push(`Ausnahme seit ${exception.until} abgelaufen – prüfen und verlängern oder entfernen`);
      if (level === 'ok') level = 'warn';
    } else if (level !== 'ok') {
      return { level: 'ok', reasons: [...reasons, `Ausnahme bis ${exception.until}: ${exception.reason}`] };
    }
  }
  return { level, reasons };
}

// Severity of an OSV vulnerability: GitHub's rating if present, otherwise unknown
export function vulnSeverity(v) {
  const s = (v.database_specific?.severity || v.affected?.find(a => a.ecosystem_specific?.severity)?.ecosystem_specific.severity || '').toUpperCase();
  return ['LOW', 'MODERATE', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(s) ? (s === 'MEDIUM' ? 'MODERATE' : s) : 'UNKNOWN';
}
// Blocks a new or changed library: high, critical or not rated
export const vulnBlocks = sev => ['HIGH', 'CRITICAL', 'UNKNOWN'].includes(sev);
