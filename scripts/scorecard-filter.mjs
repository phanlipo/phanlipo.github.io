// Removes the expected "binary detected" findings from a Scorecard SARIF file before it is uploaded:
//   node scripts/scorecard-filter.mjs <in.sarif> <out.sarif>
// (a new file, because the Scorecard action runs in a container and its file may belong to root)
// Expected are only the .wasm files listed by name in scripts/vendor.json. Every other binary and every
// other check is still reported.
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
if (!input || !output) { console.error('Usage: node scripts/scorecard-filter.mjs <in.sarif> <out.sarif>'); process.exit(2); }

// Same path as in vendor.mjs: assets/vendor/<name>/<file without "strip">
const vendor = JSON.parse(readFileSync(new URL('./vendor.json', import.meta.url), 'utf8'));
const expected = new Set(Object.entries(vendor).flatMap(([name, { files, strip }]) => files
  .filter(f => f.endsWith('.wasm') && !f.includes('*'))
  .map(f => `assets/vendor/${name}/${strip && f.startsWith(strip) ? f.slice(strip.length) : f}`)));

const sarif = JSON.parse(readFileSync(input, 'utf8'));
let removed = 0;
for (const run of sarif.runs) {
  run.results = (run.results || []).filter(({ ruleId, locations = [] }) => {
    const paths = locations.map(l => l.physicalLocation?.artifactLocation?.uri);
    if (ruleId !== 'BinaryArtifactsID' || !paths.length || !paths.every(p => expected.has(p))) return true;
    console.log(`Expected, not reported: ${paths.join(', ')}`);
    removed++;
    return false;
  });
}
writeFileSync(output, JSON.stringify(sarif));
console.log(`${removed} expected finding(s) removed.`);
