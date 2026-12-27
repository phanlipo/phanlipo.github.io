// Plays Affentour by searching: from a state it tries short inputs and keeps the most promising results (beam search).
// Used by monkey-ride.spec.mjs to prove that every level can be finished without a scratch and every golden banana
// can be reached.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const c = {}; c.self = c;
const ctx = vm.createContext({ self: c, Math, Uint8Array, Set });
for (const f of ['engine', 'levels']) vm.runInContext(readFileSync(new URL(`../monkey-ride/${f}.js`, import.meta.url), 'utf8'), ctx);
export const E = c.MonkeyEngine, L = c.MonkeyLevels;

const MOVES = [[1, false], [1, true], [0, false], [0, true], [-1, false], [-1, true]], HOLD = 0.1, BEAM = 70;
// done(g) ends the search, rank(g): the bigger the better. Returns the final game or { failed, best }
export function search(start, done, rank, { beam = BEAM, seconds = 150 } = {}) {
  let states = [{ g: start, r: rank(start) }], best = states[0];
  for (let n = 0; n < seconds / HOLD; n++) {
    const next = new Map();
    for (const { g } of states) for (const [dir, jump] of MOVES) {
      if (dir !== 1 && (g.mode === 'cart' || g.mode === 'rocket')) continue;   // steering does nothing there
      const q = E.clone(g), ev = E.step(q, { dir, jump }, HOLD);
      if (ev.some(e => e.type === 'hurt')) continue;
      if (done(q)) return { game: q };
      const key = [Math.round(q.x * 3), Math.round(q.y * 3), Math.round(q.vx / 3), Math.round(q.vy / 4), q.ground ? 1 : 0, jump ? 1 : 0].join();
      const r = rank(q), old = next.get(key);
      if (!old || old.r < r) next.set(key, { g: q, r });
    }
    states = [...next.values()].sort((a, b) => b.r - a.r).slice(0, beam);
    if (!states.length) break;
    if (states[0].r > best.r) best = states[0];
  }
  return { failed: true, best: best.g };
}
export const finish = i => search(E.createGame({ level: L.get(i) }), g => g.over === 'won', g => g.x);
// From the start of the part that holds the golden banana
export function reachGold(i, id) {
  const level = L.get(i), item = level.items.find(n => n.id === id), g = E.createGame({ level });
  const at = E.checkpoint(g, item.x);
  g.x = at + 0.9; g.section = level.sections.findIndex(s => at >= s.x0 && at < s.x1); g.mode = level.sections[g.section].mode;
  g.y = g.mode === 'fish' ? -4 : g.mode === 'bird' || g.mode === 'rocket' ? 2 : 0;
  // Climbing first, then towards the banana
  return search(g, q => q.gold.has(id), q => -Math.abs(q.x - item.x) - 1.5 * Math.abs(q.y - item.y), { seconds: 12, beam: 700 });
}
