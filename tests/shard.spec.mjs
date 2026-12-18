// Split of the Chromium tests over the CI runners by expected duration (tests/shard.mjs).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parseLog, durationTable, parseList, weigher, split } from './shard.mjs';
import { select } from './select.mjs';

const id = (file, line, title) => `[chromium] › ${file}:${line}:5 › ${title}`;

test('durations come from the CI log, retries do not count', () => {
  const log = [
    '2026-12-06T15:30:01.1Z   ✓   12 [chromium] › tests/menu.spec.mjs:129:5 › paint · menu › back closes the menu (1.4s)',
    '2026-12-06T15:30:02.1Z   ✓   13 [chromium] › tests/menu.spec.mjs:129:5 › sensors · menu › back closes the menu (600ms)',
    '2026-12-06T15:30:03.1Z   ✘   14 [chromium] › tests/anatomy.spec.mjs:197:3 › 3D view › layers (30.6s)',
    '2026-12-06T15:30:04.1Z   ✓   15 [chromium] › tests/anatomy.spec.mjs:197:3 › 3D view › layers (retry #1) (29.3s)',
    '2026-12-06T15:30:05.1Z   ✓   16 [webkit] › tests/browsers.spec.mjs:9:3 › paint (2.0s)',
    'Running 1760 tests using 4 workers',
  ].join('\n');
  expect(durationTable(parseLog(log))).toEqual({ 'anatomy.spec.mjs:197': 30.6, 'menu.spec.mjs:129': 1 });
});

test('the list of Playwright keeps exactly the test lines', () => {
  expect(parseList('Listing tests:\n  [chromium] › a11y.spec.mjs:10:5 › start page (light)\n  [webkit] › browsers.spec.mjs:9:3 › x\nTotal: 2 tests in 2 files\n'))
    .toEqual(['[chromium] › a11y.spec.mjs:10:5 › start page (light)']);
});

test('the split lists the tests also with the CI reporter (CI=1), and fails instead of listing none', () => {
  const run = env => spawnSync('node', ['tests/shard.mjs', '1/1', '--grep', 'durations come from the CI log'],
    { encoding: 'utf8', env: { ...process.env, ...env } });
  for (const env of [{ CI: '' }, { CI: '1' }]) {
    const r = run(env);
    expect(r.status, r.stderr).toBe(0);
    const lines = r.stdout.trim().split('\n');
    expect(lines, `CI=${env.CI}`).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[chromium\] › shard\.spec\.mjs:\d+:1 › durations come from the CI log, retries do not count$/);
  }
});

test('weights: the line, else the mean of the file, else 1 s', () => {
  const w = weigher({ 'a.spec.mjs:10': 4, 'a.spec.mjs:20': 2 });
  expect(w(id('a.spec.mjs', 10, 'x'))).toBe(4);
  expect(w(id('a.spec.mjs', 99, 'new test'))).toBe(3);
  expect(w(id('b.spec.mjs', 1, 'new file'))).toBe(1);
});

test('every test runs on exactly one runner, the runners get about the same work, the same input gives the same split', () => {
  const ids = [];
  for (let i = 0; i < 300; i++) ids.push(id(i < 100 ? 'heavy.spec.mjs' : 'light.spec.mjs', 10, `test ${i}`));
  ids.push(id('heavy.spec.mjs', 10, 'twice'), id('heavy.spec.mjs', 10, 'twice'));
  const w = x => (x.includes('heavy') ? 5 : 0.5);
  const { parts, load } = split(ids, 4, w);
  const all = parts.flat();
  expect(all.length).toBe(301); // the doubled title once, --test-list runs both tests of that line
  expect(new Set(all).size).toBe(301);
  expect(parts.filter(p => p.includes(id('heavy.spec.mjs', 10, 'twice')))).toHaveLength(1);
  // the count-based split would have put all heavy tests (500 s) on the first runner
  expect(Math.max(...load) - Math.min(...load)).toBeLessThanOrEqual(5);
  expect(split([...ids].reverse(), 4, w)).toEqual({ parts, load });
});

test('the table is valid and the workflow uses the split; a new table runs only these tests', () => {
  const table = JSON.parse(readFileSync(new URL('./durations.json', import.meta.url), 'utf8'));
  const entries = Object.entries(table);
  expect(entries.length).toBeGreaterThan(100);
  for (const [k, v] of entries) {
    expect(k).toMatch(/^[\w.-]+\.spec\.mjs:\d+$/);
    expect(v).toBeGreaterThan(0);
  }
  const wf = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
  expect(wf).toContain('node tests/shard.mjs "$SHARD"');
  expect(wf).toContain('--test-list');
  expect(wf).not.toContain('--shard=');
  const sel = select(['tests/durations.json']);
  expect(sel.all).toBeFalsy();
  expect(sel.specs).toEqual(['shard.spec.mjs']);
  expect(select(['tests/shard.mjs']).partial).toEqual(['shard.spec.mjs']);
});
