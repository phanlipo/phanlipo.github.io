#!/usr/bin/env node
// Rides the tracks of Motocross (motocross/tracks.js) with the bot of the engine and looks for its fastest speed limits
// (hill climbing). Prints per track the best time without flips and faults, and the limits – for `medals` in tracks.js.
//   node scripts/moto-solve.mjs [track-id …]     without ids: all tracks (a few minutes; one
//   process per track is faster). TRIES=100 for a quick look
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './lib.mjs';

const ctx = {};
for (const f of ['engine.js', 'tracks.js']) vm.runInNewContext(readFileSync(join(ROOT, 'motocross', f), 'utf8'), { self: ctx, Math });
const E = ctx.MotoEngine, TRIES = Number(process.env.TRIES || 500), STEPS = 4;   // the bot decides 60 times a second
let s = 7;
const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;

function ride(track, caps) {
  const g = E.createGame(track);
  while (g.phase !== 'done' && g.time < 90 && !g.faults) { const inp = E.bot(g, caps); for (let k = 0; k < STEPS; k++) E.step(g, inp); }
  // Not finished: judged by the distance
  return { cost: g.phase === 'done' ? g.time : 1000 - g.x, g };
}
const wanted = process.argv.slice(2);
for (const def of ctx.MotoTracks) {
  if (wanted.length && !wanted.includes(def.id)) continue;
  const track = E.buildTrack(def), n = Math.ceil(track.finish / E.CAP_LEN);
  let best = null;
  for (const v of [22, 18, 15, 12, 10, 8, 6]) {
    const caps = Array(n).fill(v), r = ride(track, caps);
    if (!best || r.cost < best.cost) best = { caps, ...r };
  }
  const first = best.cost;
  for (let k = 0; k < TRIES; k++) {
    const caps = best.caps.slice(), at = Math.floor(rnd() * n), len = 1 + Math.floor(rnd() * 4), v = 5 + Math.floor(rnd() * 18);
    for (let i = at; i < Math.min(n, at + len); i++) caps[i] = v;
    const r = ride(track, caps);
    if (r.cost <= best.cost) best = { caps, ...r };
  }
  console.log(`${def.id}: ${Math.round(track.finish)} m, ${track.cps.length} checkpoints, constant ${first.toFixed(2)}, best ${best.cost > 900 ? 'NOT FINISHED at ' + (1000 - best.cost).toFixed(0) + ' m' : best.cost.toFixed(2) + ' s, flips ' + best.g.flips}\n  [${best.caps}]`);
}
