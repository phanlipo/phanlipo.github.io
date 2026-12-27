#!/usr/bin/env node
// Generates gem-swap/levels.js: takes the hand-written maps and goals below and measures with a simple player how
// many moves each level needs. The player takes the best of the possible swaps without planning ahead, so the moves
// given (its median plus room for the level) are fair for people.
//   node scripts/gem-levels.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './lib.mjs';

const ctx = {}; vm.runInNewContext(readFileSync(join(ROOT, 'gem-swap/engine.js'), 'utf8'), { self: ctx, Math });
const E = ctx.GemEngine;

// Maps: . free, # hole, 1 / 2 ice of one or two layers. Goals: score, collect { colour: number }; ice is always a goal.
const FULL = Array(8).fill('.......');
const MAPS = {
  full: FULL,
  corners: ['#.....#', '.......', '.......', '.......', '.......', '.......', '.......', '#.....#'],
  waist: ['.......', '.......', '.......', '##...##', '##...##', '.......', '.......', '.......'],
  middle: ['.......', '.......', '.......', '..###..', '..###..', '.......', '.......', '.......'],
  cross: ['##...##', '##...##', '.......', '.......', '.......', '.......', '##...##', '##...##'],
  split: ['...#...', '...#...', '...#...', '.......', '.......', '...#...', '...#...', '...#...'],
  steps: ['....###', '.....##', '......#', '.......', '.......', '#......', '##.....', '###....'],
  heart: ['#..#..#', '.......', '.......', '.......', '.......', '#.....#', '##...##', '###.###'],
};
const ice = (name, rows) => MAPS[name].map((r, y) => [...r].map((c, x) => c === '#' ? '#' : (rows[y] || '')[x] && rows[y][x] !== ' ' ? rows[y][x] : '.').join(''));
const S = (map, score, colors = 5) => ({ map: MAPS[map], score, colors });
const C = (map, collect, colors = 5) => ({ map: MAPS[map], collect, colors });
const I = (map, rows, colors = 5, more = {}) => ({ map: ice(map, rows), colors, ...more });
const LEVELS = [
  S('full', 1800, 4), C('full', { 0: 28 }, 4), I('full', ['', '', ' 11111 ', ' 11111 ', ' 11111 '], 4), C('full', { 1: 28, 3: 28 }, 4), S('corners', 2000),
  I('corners', ['', '', ' 11111 ', '', '', ' 11111 ']), C('corners', { 2: 25 }), S('waist', 2200), I('waist', ['1111111', '', '', '', '', '', '', '1111111']), C('middle', { 0: 18, 4: 18 }),
  I('middle', ['', '', '1111111', '', '', '1111111']), S('cross', 2000), C('cross', { 1: 16, 2: 16 }), I('cross', ['', '', '1111111', '1111111', '1111111', '1111111']), S('split', 2800),
  I('full', ['1     1', ' 1   1 ', '  1 1  ', '   1   ', '   1   ', '  1 1  ', ' 1   1 ', '1     1']), C('split', { 0: 14, 1: 14, 2: 14 }), I('split', ['222 222']), S('steps', 2600), C('steps', { 3: 26 }),
  I('steps', ['1111', '', '', '1111111', '1111111', '', '', '   1111']), S('heart', 2600), I('heart', [' 11 11 ', '1111111', '1     1', '1     1', '1     1', ' 1   1 ', '  1 1  ', '   1   ']), C('heart', { 0: 30 }), S('full', 3000, 6),
  C('full', { 5: 18, 0: 18 }, 6), I('full', ['', '', '  222  ', '  222  ', '  222  ', '  222  '], 5), S('corners', 2800, 6), C('waist', { 2: 16, 4: 16 }, 6), I('corners', ['  111  ', '', '1     1', '1     1', '1     1', '1     1', '', '  111  '], 6),
  I('middle', ['2222222', '', '', '', '', '', '', '2222222']), C('cross', { 0: 12, 1: 12, 2: 12 }, 6), S('split', 2800, 6), I('steps', ['1111', '11111', '111111', '1111111', '1111111', ' 111111', '  11111', '   1111']), C('heart', { 1: 15, 3: 15, 5: 15 }, 6),
  I('waist', ['1111111', '1111111', '1111111', '  111  ', '  111  ', '1111111', '1111111', '1111111']), I('full', ['2     2', '', '', '  222  ', '  222  ', '', '', '2     2'], 5, { score: 3000 }), C('full', { 0: 15, 1: 15, 2: 15, 3: 15 }, 6),
  I('heart', [' 22 22 ', '2222222', '2222222'], 5), I('full', ['1111111', '1111111', '1111111', '1112111', '1112111', '1111111', '1111111', '1111111'], 6),
];

const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
// Value of a swap: what the first clearing brings towards the goals
function value(g, [a, b], rnd) {
  const p = g.cells[a], q = g.cells[b];
  if (p.s && q.s) return 60;
  if (p.s === 'star' || q.s === 'star') return 40;
  [g.cells[a], g.cells[b]] = [q, p];
  let v = rnd() * 0.5;
  for (const gr of E.groups(g)) {
    v += gr.cells.length > 3 ? 8 * (gr.cells.length - 3) : 0;
    for (const i of gr.cells) v += 1 + (g.ice[i] ? 6 : 0) + (g.collect && g.collect[g.cells[i].c] > 0 ? 4 : 0) + (g.cells[i].s ? 6 : 0);
  }
  [g.cells[a], g.cells[b]] = [p, q];
  return v;
}
export function play(level, seed, limit) {
  const rnd = lcg(seed), g = E.createGame({ level: { ...level, moves: limit }, rng: rnd });
  while (!g.over) {
    let best = null, bv = -1;
    for (const m of E.moves(g)) { const v = value(g, m, rnd); if (v > bv) { bv = v; best = m; } }
    E.swap(g, ...best);
  }
  return g.over === 'won' ? g.used : Infinity;
}
if (process.argv[1] && process.argv[1].endsWith('gem-levels.mjs')) {
  const RUNS = 60, out = LEVELS.map((l, n) => {
    const used = Array.from({ length: RUNS }, (_, k) => play(l, 1000 * n + k + 1, 150)).sort((a, b) => a - b);
    const median = used[RUNS / 2], moves = Math.max(8, Math.round(median * (n < 10 ? 1.6 : n < 25 ? 1.4 : 1.25)));
    console.log(`${n + 1}: median ${median}, 90 % ${used[Math.floor(RUNS * 0.9)]} → ${moves} moves, solved ${used.filter(u => u <= moves).length}/${RUNS}`);
    return { ...l, moves };
  });
  writeFileSync(join(ROOT, 'gem-swap/levels.js'), `/* Levels of Edelstein-Tausch – generated by scripts/gem-levels.mjs (maps and goals are written there), never edit by hand. */
(function (root) {
  'use strict';
  root.GemLevels = [
${out.map(l => '    ' + JSON.stringify(l)).join(',\n')}
  ];
})(typeof self !== 'undefined' ? self : globalThis);
`);
}
