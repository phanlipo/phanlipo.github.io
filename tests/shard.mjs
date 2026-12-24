// Splits the Chromium tests over the CI runners by expected duration (.github/workflows/test.yml).
// Playwright's --shard splits by test count: the heavy apps (OCR, camera, 3D, axe on every page) all landed in the
// first part, which took 13–15 minutes while the last one was done after 4 (December 2026).
//
//   node tests/shard.mjs 2/4 [--grep <re>] > list.txt     tests of runner 2 of 4, for `playwright test --test-list`
//   node tests/shard.mjs --durations <job log>…            rewrites tests/durations.json from CI job logs
//
// Weights: tests/durations.json holds the mean seconds per test line ("menu.spec.mjs:129") from CI. A test that is
// not in it gets the mean of its file, a file that is not in it 1 s – the table may be old, the split stays usable
// and is only less even. Update it now and then from the logs of a full run on main (gh api …/jobs/<id>/logs).
// Every runner computes the same split from the same list (sorted, no randomness), so each test runs exactly once.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const TABLE = new URL('./durations.json', import.meta.url);
const DEFAULT = 1;

// "[chromium] › tests/menu.spec.mjs:129:5 › paint · menu › back … (1.5s)" → { key, file, sec }
const LINE = /\[chromium\] › (?:tests\/)?([\w.-]+\.spec\.mjs):(\d+):\d+ › .*? \((\d+(?:\.\d+)?)(m?s)\)\s*$/;

export function parseLog(text) {
  const out = [];
  for (const l of text.split('\n')) {
    if (/\(retry #\d+\)/.test(l)) continue; // a retry says nothing about the usual duration
    const m = LINE.exec(l);
    if (m) out.push({ file: m[1], key: `${m[1]}:${m[2]}`, sec: Number(m[3]) / (m[4] === 'ms' ? 1000 : 1) });
  }
  return out;
}

export function durationTable(runs) {
  const sum = new Map();
  for (const { key, sec } of runs) { const s = sum.get(key) || [0, 0]; s[0] += sec; s[1]++; sum.set(key, s); }
  return Object.fromEntries([...sum].sort(([a], [b]) => a.localeCompare(b)).map(([k, [s, n]]) => [k, Math.round(s / n * 10) / 10 || 0.1]));
}

// Lines of `playwright test --list`: "  [chromium] › a11y.spec.mjs:10:5 › start page has …"
export function parseList(text) {
  return text.split('\n').map(l => l.trim()).filter(l => /^\[chromium\] › [\w.-]+\.spec\.mjs:\d+:\d+ › /.test(l));
}

export function weigher(table) {
  const files = new Map();
  for (const [k, v] of Object.entries(table)) {
    const f = k.replace(/:\d+$/, ''), s = files.get(f) || [0, 0];
    s[0] += v; s[1]++; files.set(f, s);
  }
  return id => {
    const [, file, line] = /› ([\w.-]+\.spec\.mjs):(\d+):/.exec(id);
    if (table[`${file}:${line}`] != null) return table[`${file}:${line}`];
    const f = files.get(file);
    return f ? f[0] / f[1] : DEFAULT;
  };
}

// Longest first onto the runner with the least work so far. Equal ids (same title twice) stay together, because
// --test-list runs every test that matches a line.
export function split(ids, total, weight) {
  const groups = new Map();
  for (const id of ids) groups.set(id, (groups.get(id) || 0) + weight(id));
  const order = [...groups].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const load = Array(total).fill(0), parts = Array.from({ length: total }, () => []);
  for (const [id, w] of order) {
    let i = 0;
    for (let j = 1; j < total; j++) if (load[j] < load[i]) i = j;
    load[i] += w;
    parts[i].push(id);
  }
  return { parts: parts.map(p => p.sort()), load };
}

if (process.argv[1] === import.meta.filename) {
  const args = process.argv.slice(2);
  if (args[0] === '--durations') {
    const runs = args.slice(1).flatMap(f => parseLog(readFileSync(f, 'utf8')));
    if (!runs.length) throw new Error('no test durations found in ' + args.slice(1).join(', '));
    // one test line per row, so a new table reads well in a diff
    const rows = Object.entries(durationTable(runs)).map(([k, v]) => `${JSON.stringify(k)}:${v}`);
    writeFileSync(TABLE, `{\n${rows.join(',\n')}\n}\n`);
    console.error(`tests/durations.json: ${runs.length} results`);
  } else {
    const m = /^(\d+)\/(\d+)$/.exec(args[0] || '');
    if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error('usage: node tests/shard.mjs <current>/<total> [--grep <re>]');
    const gi = args.indexOf('--grep');
    // --reporter=list: in CI the config's reporter (progress-reporter.mjs) prints no list – every runner then got
    // 0 tests and the check was green without running anything
    const list = execFileSync('npx', ['playwright', 'test', '--project=chromium', '--list', '--reporter=list',
      ...(gi > 0 ? ['--grep', args[gi + 1]] : [])], { encoding: 'utf8', maxBuffer: 64 << 20 });
    const ids = parseList(list);
    // Never green by accident: tests listed, but no line understood
    const total = /Total: (\d+) tests? in/.exec(list);
    if (!total || +total[1] !== ids.length) throw new Error(`playwright --list: ${total ? total[1] : 'no total'} tests, ${ids.length} lines understood`);
    const table = existsSync(TABLE) ? JSON.parse(readFileSync(TABLE, 'utf8')) : {};
    const { parts, load } = split(ids, +m[2], weigher(table));
    console.error(`runner ${m[1]}/${m[2]}: ${parts[+m[1] - 1].length} tests, about ${Math.round(load[+m[1] - 1])} s of test time ` +
      `(all runners: ${load.map(Math.round).join(' / ')} s)`);
    process.stdout.write(parts[+m[1] - 1].map(l => l + '\n').join(''));
  }
}
