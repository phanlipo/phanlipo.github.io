import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Codex setup enables hooks, reuses tools and refreshes on lockfile changes', () => {
  const info = test.info();
  test.skip(process.platform !== 'linux', 'Codex Cloud runs on Linux');
  const cwd = info.outputPath('checkout');
  const hook = '.codex/hooks/session-start.sh';
  mkdirSync(join(cwd, '.codex/hooks'), { recursive: true });
  copyFileSync(hook, join(cwd, hook));
  for (const file of ['package.json', 'package-lock.json']) writeFileSync(join(cwd, file), '{}');
  execFileSync('git', ['init', '-q'], { cwd });
  // Simulate installation and browser discovery without downloads or touching the actual checkout.
  writeFileSync(join(cwd, 'npm'), `#!/bin/bash
set -eu
test "$1" = ci
mkdir -p node_modules/.bin
touch node_modules/.bin/playwright
chmod +x node_modules/.bin/playwright
echo ci >> installs
`, { mode: 0o755 });
  const browser = join(cwd, 'chromium');
  writeFileSync(browser, '#!/bin/bash\ntest "$1" = --version\n', { mode: 0o755 });
  const env = { ...process.env, PATH: cwd + ':' + process.env.PATH, PW_CHROMIUM_PATH: '' };
  const run = () => execFileSync('bash', [hook, 'printenv', 'PW_CHROMIUM_PATH'], { cwd, env, encoding: 'utf8' }).trim();
  expect(run()).toBe(browser);
  expect(execFileSync('git', ['config', '--local', 'core.hooksPath'], { cwd, encoding: 'utf8' }).trim()).toBe('.githooks');
  run();
  expect(readFileSync(join(cwd, 'installs'), 'utf8')).toBe('ci\n');
  writeFileSync(join(cwd, 'package-lock.json'), '{"changed":true}');
  run();
  expect(readFileSync(join(cwd, 'installs'), 'utf8')).toBe('ci\nci\n');
});
