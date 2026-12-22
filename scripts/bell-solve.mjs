#!/usr/bin/env node
// Plays the levels of Glockenwurf (bell-toss/levels.js) at random and prints the shortest solutions found, one JSON
// array [angle, power, splitTime] per ball – for SOLUTIONS in tests/bell-toss.spec.mjs and `par` in levels.js.
//   node scripts/bell-solve.mjs [level …]     without numbers: all levels
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './lib.mjs';

const ctx = {};
for (const f of ['engine.js', 'levels.js']) vm.runInNewContext(readFileSync(join(ROOT, 'bell-toss', f), 'utf8'), { self: ctx, Math });
const E = ctx.BellEngine, levels = ctx.BellLevels;
const TRIES = 60, KEEP = 5;
let s = 7;
const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;

function play(level, shots) {
  const g = E.createGame(level);
  for (const [angle, power, at] of shots) {
    if (!E.shoot(g, angle, power)) break;
    while (g.phase === 'fly') { if (at && g.shotTime >= at) E.split(g); E.step(g); }
  }
  return g;
}
const wanted = process.argv.slice(2).map(Number);
levels.forEach((level, i) => {
  if (wanted.length && !wanted.includes(i + 1)) return;
  // Beam search: the best few sequences are continued with random shots
  let front = [[]], found = null;
  for (let n = 0; n < level.balls.length && !found; n++) {
    const next = [];
    for (const base of front) for (let k = 0; k < TRIES; k++) {
      const shot = [Math.round(rnd() * 78), Math.round((0.35 + rnd() * 0.65) * 100) / 100];
      if (level.balls[n] === 'trio') shot.push(Math.round((0.3 + rnd() * 0.9) * 100) / 100);
      const shots = [...base, shot], g = play(level, shots);
      next.push({ shots, n: E.rungCount(g) });
      if (g.phase === 'won') { found = shots; break; }
    }
    front = next.sort((a, b) => b.n - a.n).slice(0, KEEP).map(x => x.shots);
  }
  console.log(`${i + 1}: par ${level.par}, ${found ? found.length + ' balls ' + JSON.stringify(found) : 'NOT SOLVED'}`);
});
