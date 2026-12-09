// Test reporter for CI logs (playwright.config.mjs): one line per finished test with the progress
// in front, so whoever follows the run (also on a phone) sees how far it is:
//   [1228/1750] ✓ [chromium] › tests/site.spec.mjs:583:5 › … (1.2s)
// Playwright's `list` shows only the running number, `line` writes cursor codes (ESC[1A ESC[2K) also
// without a terminal and drops ✓/✘ and the duration. Failures are printed in full when a test fails
// for good (after its retry), the totals at the end. The HTML and JSON reports stay as they are.
import { relative } from 'node:path';

const MARK = { passed: '✓', failed: '✘', timedOut: '✘', interrupted: '✘', skipped: '-' };

export default class ProgressReporter {
  printsToStdio() { return true; }

  onBegin(config, suite) {
    this.total = suite.allTests().length;
    this.done = 0;
    this.failures = [];
    console.log(`Running ${this.total} tests using ${config.workers} worker${config.workers === 1 ? '' : 's'}`);
  }

  title(test) {
    const [, project, ...rest] = test.titlePath();
    const file = relative(process.cwd(), test.location.file);
    return `[${project}] › ${file}:${test.location.line}:${test.location.column} › ${rest.slice(1).join(' › ')}`;
  }

  onTestEnd(test, result) {
    const willRetry = result.status !== 'passed' && result.status !== 'skipped' && result.retry < test.retries;
    // A retry is the same test: it counts once, the number of the first attempt stays
    if (!result.retry) this.done++;
    const retry = result.retry ? ` (retry #${result.retry})` : '';
    const secs = (result.duration / 1000).toFixed(1);
    console.log(`[${this.done}/${this.total}] ${MARK[result.status] || '?'} ${this.title(test)}${retry} (${secs}s)`);
    if (willRetry) return;
    if (test.outcome() === 'unexpected' || test.outcome() === 'flaky') {
      this.failures.push({ test, outcome: test.outcome() });
      if (test.outcome() === 'unexpected') this.printFailure(test, result, this.failures.length);
    }
  }

  printFailure(test, result, n) {
    console.log(`\n  ${n}) ${this.title(test)}\n`);
    for (const e of result.errors) {
      const text = [e.message || e.value || '', e.snippet || '', e.stack && !e.stack.startsWith(e.message || '\0') ? e.stack : '']
        .filter(Boolean).join('\n\n');
      console.log(text.replace(/^/gm, '    ') + '\n');
    }
    for (const a of result.attachments) if (a.path) console.log(`    attachment: ${a.name} → ${relative(process.cwd(), a.path)}`);
    for (const out of [...result.stdout, ...result.stderr].slice(0, 50)) process.stdout.write(`    ${String(out).replace(/\n(?!$)/g, '\n    ')}`);
    console.log('');
  }

  onError(error) {
    console.log(`Error: ${error.message || error.value || ''}${error.stack ? `\n${error.stack}` : ''}`);
  }

  onEnd(result) {
    const by = o => this.failures.filter(f => f.outcome === o).map(f => `    ${this.title(f.test)}`);
    const failed = by('unexpected'), flaky = by('flaky');
    if (failed.length) console.log(`\n  ${failed.length} failed\n${failed.join('\n')}`);
    if (flaky.length) console.log(`\n  ${flaky.length} flaky\n${flaky.join('\n')}`);
    console.log(`\n  ${this.done - failed.length - flaky.length} of ${this.total} passed or skipped – ${result.status} (${(result.duration / 1000 / 60).toFixed(1)} min)`);
  }
}
