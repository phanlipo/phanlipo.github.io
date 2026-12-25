/* Bowling & Kegeln – whose turn it is and what counts (window.BowlRules), without DOM. A match is plain JSON, so it can be
   stored: { game, turn, players: [{ rolls: [pins per throw], left: [indexes of the pins that stand] }] }. See README.md. */
(function (root) {
  'use strict';
  const PINS = { bowling: 10, kegeln: 9 };
  const FRAMES = 10, BLOCK = 5, BLOCKS = 4, KEGEL_THROWS = BLOCK * BLOCKS, FULL_THROWS = 2 * BLOCK;
  const full = game => Array.from({ length: PINS[game] }, (_, i) => i);
  const sum = a => a.reduce((x, y) => x + y, 0);

  /* Ten frames with their throws and the running total; total is null while throws that count for it are missing */
  function frames(rolls) {
    const out = [];
    let i = 0, total = 0;
    for (let f = 0; f < FRAMES; f++) {
      let own, need;
      if (f === FRAMES - 1) {
        own = rolls.slice(i, i + 3);
        need = own.length >= 2 && own[0] + own[1] < 10 ? 2 : 3;
      } else {
        own = rolls.slice(i, i + (rolls[i] === 10 ? 1 : 2));
        need = rolls[i] === 10 || own.length === 2 && sum(own) === 10 ? 3 : 2;
      }
      const counted = rolls.slice(i, i + need), known = total !== null && counted.length === need;
      total = known ? total + sum(counted) : null;
      const done = f === FRAMES - 1 ? own.length === need : own[0] === 10 || own.length === 2;
      out.push({ rolls: own, total, done });
      i += own.length;
    }
    return out;
  }
  // Marks as on a score sheet: X strike, / spare, – nothing
  function marks(own) {
    let left = 10, first = true;
    return own.map(n => {
      const all = n === left, fresh = first;
      first = all || !fresh; left = first ? 10 : left - n;
      return all ? (fresh ? 'X' : '/') : n ? String(n) : '–';
    });
  }
  // Pins that count so far (open strikes and spares with the throws there are)
  function score(game, rolls) {
    if (game === 'kegeln') return sum(rolls);
    let i = 0, s = 0;
    for (let f = 0; f < FRAMES && i < rolls.length; f++) {
      const strike = rolls[i] === 10, two = (rolls[i] || 0) + (rolls[i + 1] || 0);
      s += sum(rolls.slice(i, i + (strike || two === 10 || f === FRAMES - 1 ? 3 : 2)));
      i += strike ? 1 : 2;
    }
    return s;
  }
  const blocks = rolls => Array.from({ length: BLOCKS }, (_, b) => { const own = rolls.slice(b * BLOCK, (b + 1) * BLOCK); return { rolls: own, sum: sum(own), full: b < BLOCKS / 2 }; });
  // Turns a player has finished: frames or blocks of five
  const turns = (game, rolls) => game === 'bowling' ? frames(rolls).filter(f => f.done).length : Math.floor(rolls.length / BLOCK);
  const finished = (game, p) => turns(game, p.rolls) === (game === 'bowling' ? FRAMES : BLOCKS);

  const create = (game, players) => ({ game, turn: 0, players: Array.from({ length: players }, () => ({ rolls: [], left: full(game) })) });
  const over = m => m.players.every(p => finished(m.game, p));

  /* Enters a throw: `down` = indexes of the pins that fell. Returns what it was:
     kind 'strike' | 'spare' | 'nine' (all nine at once) | 'wreath' (all but the king) | 'cleared' | 'miss' | 'pins',
     strikes in a row, turnOver, over */
  function enter(m, down) {
    const p = m.players[m.turn], fresh = p.left.length === PINS[m.game], before = turns(m.game, p.rolls);
    const left = p.left.filter(i => !down.includes(i)), n = p.left.length - left.length;
    p.rolls.push(n);
    let kind = n ? 'pins' : 'miss';
    if (m.game === 'bowling') { if (!left.length) kind = fresh ? 'strike' : 'spare'; }
    else if (fresh && n === 9) kind = 'nine';
    else if (fresh && n === 8 && left[0] === 4) kind = 'wreath';
    else if (!left.length) kind = 'cleared';
    const turnOver = turns(m.game, p.rolls) > before;
    // In the first half of ninepins every throw is at all nine
    const refill = !left.length || (m.game === 'bowling' ? turnOver : p.rolls.length <= FULL_THROWS);
    p.left = refill ? full(m.game) : left;
    let row = 0;
    if (kind === 'strike') { row = 1; for (let i = p.rolls.length - 2; i >= 0 && p.rolls[i] === 10 && p.rolls[i + 1] === 10; i--) row++; }
    if (turnOver && !over(m)) do m.turn = (m.turn + 1) % m.players.length; while (finished(m.game, m.players[m.turn]));
    return { n, kind, strikes: row, turnOver, over: over(m) };
  }
  // Places: players with the same score share one
  function ranking(m) {
    const list = m.players.map((p, i) => ({ i, score: score(m.game, p.rolls) })).sort((a, b) => b.score - a.score || a.i - b.i);
    for (const r of list) r.place = 1 + list.filter(o => o.score > r.score).length;
    return list;
  }
  // A stored match, checked by playing it again is not possible (which pins fell is not kept): plain checks of shape and range
  function valid(m) {
    if (!m || !Object.hasOwn(PINS, m.game) || !Array.isArray(m.players) || !m.players.length || m.players.length > 4) return false;
    const max = PINS[m.game], int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
    return int(m.turn, 0, m.players.length - 1) && !over({ ...m, players: m.players.map(p => ({ rolls: Array.isArray(p?.rolls) ? p.rolls : [] })) }) && m.players.every(p =>
      Array.isArray(p.rolls) && p.rolls.length <= 21 && p.rolls.every(n => int(n, 0, max)) &&
      Array.isArray(p.left) && p.left.length && new Set(p.left).size === p.left.length && p.left.every(i => int(i, 0, max - 1)));
  }
  root.BowlRules = { PINS, FRAMES, BLOCK, KEGEL_THROWS, FULL_THROWS, create, enter, over, frames, marks, blocks, score, turns, ranking, valid };
})(typeof window === 'undefined' ? self : window);
