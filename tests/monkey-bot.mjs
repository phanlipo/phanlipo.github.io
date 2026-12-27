// Plays Affentour by searching: from a state it tries short inputs and keeps the most promising results (beam search).
// Used by monkey-ride.spec.mjs to prove that every level can be finished without a scratch, that every golden banana,
// letter and door can be reached, that every bonus room can be solved in time and every boss beaten unhurt.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const c = {}; c.self = c;
const ctx = vm.createContext({ self: c, Math, Uint8Array, Set });
for (const f of ['bosses', 'engine', 'levels']) vm.runInContext(readFileSync(new URL(`../monkey-ride/${f}.js`, import.meta.url), 'utf8'), ctx);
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
      if (ev.some(e => ['hurt', 'unseated', 'roomLost'].includes(e.type))) continue;
      if (done(q)) return { game: q };
      const key = [Math.round(q.x * 3), Math.round(q.y * 3), Math.round(q.vx / 3), Math.round(q.vy / 4), q.ground ? 1 : 0, jump ? 1 : 0, q.barrel ?? ''].join();
      const r = rank(q), old = next.get(key);
      if (!old || old.r < r) next.set(key, { g: q, r });
    }
    // Waiting in a barrel always stays an option: it is safe, while states that look closer may be falling
    states = [...next.values()].sort((a, b) => b.r - a.r).filter((s, k) => k < beam || s.g.barrel !== null);
    if (!states.length) break;
    if (states[0].r > best.r) best = states[0];
  }
  return { failed: true, best: best.g };
}
// Doors count as used, so the way through the level never leads into a bonus room
const shut = g => { for (const n of [0, 1]) g.rooms.add(n); return g; };
export const finish = (i, change = () => {}, seconds) => { const g = shut(E.createGame({ level: L.get(i) })); change(g); return search(g, q => q.over === 'won', q => q.x, { seconds }); };
// A game at the start of the part that holds this thing
function before(i, item, options) {
  const level = L.get(i), g = E.createGame({ level, ...options }), at = E.checkpoint(g, item.x);
  g.x = at + 0.9; g.section = level.sections.findIndex(s => at >= s.x0 && at < s.x1);
  if (level.sections[g.section].mode === 'fish') g.mounted.add(g.section);
  g.mode = E.startMode(g, g.section);
  g.y = E.wet(g.mode) ? -4 : g.mode === 'bird' || g.mode === 'rocket' ? 2 : 0;
  return g;
}
// Climbing first, then towards the thing
const towards = item => q => -Math.abs(q.x - item.x) - 1.5 * Math.abs(q.y - item.y);
const reach = (g, item, done) => search(g, done, towards(item), { seconds: 12, beam: 700 });
export function reachItem(i, item) {
  const has = q => item.kind === 'letter' ? q.letters.has(item.n) : item.kind === 'gold' ? q.gold.has(item.id) : q.taken.has(item.id);
  return reach(shut(before(i, item)), item, has);
}
// With the partner or ride the door asks for
export function enterDoor(i, door) {
  const g = before(i, door, { partner: E.PARTNERS.includes(door.need) ? door.need : null });
  if (door.need === 'boar') g.mode = 'boar';
  return reach(g, door, q => q.room);
}
// From the door: search inside the room until it is solved
export function solveRoom(i, door) {
  const { game } = enterDoor(i, door); if (!game) return { failed: true };
  const rank = q => {
    const rest = E.roomRest(q); let near = 0;
    const list = q.room.task === 'collect' ? q.level.items.filter(n => n.kind === 'banana' && !q.taken.has(n.id)) : q.room.task === 'stomp' ? q.level.foes.filter(f => !q.dead.has(f.id)) : q.room.task === 'medal' ? q.level.items.filter(n => n.kind === 'gold') : [];
    if (list.length) near = Math.min(...list.map(n => Math.abs(n.x - q.x) * (q.room.task === 'medal' && !E.wet(q.mode) ? 0.3 : 1) + (E.wet(q.mode) && q.room.task === 'medal' ? 0 : 1.5) * Math.abs(n.y - q.y - 0.5)));
    return -rest * 20 - near + (q.room.task === 'crates' ? q.x * 0.1 : 0);
  };
  // Climbing (or getting over a wall under water) counts before the way across
  return search(game, q => q.rooms.has(door.n), rank, { seconds: 27, beam: 150 });
}
// From the start of the arena: boss down without a scratch
export function beatBoss(i) {
  const level = L.get(i), g = E.createGame({ level });
  g.x = level.boss.x0 + 5;
  return search(g, q => q.boss.mode === 'down', q => -q.boss.hp * 100 - Math.abs(q.x - q.boss.x) * (E.bossOpen(q) ? 1 : -0.1), { seconds: 60, beam: 90 });
}
