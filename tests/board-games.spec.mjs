// Board games (Ludo, dominoes, Five Dice, Shifting Maze, backgammon, Wall Run, Pairs, checkers, Mill, Go): rules checked on
// hand-made states against independent expectations, whole computer games simulated with invariants,
// playing together on one device through the UI, a saved game, accessibility of every board, and a
// phone joining over real WebRTC (separate browser context – like a separate phone).
import { test, expect, clipboardText, privateClipboard, openDetails, onDialog, axe, openSettings, closeMenu } from './helpers.mjs';

const URL_ = '/board-games/';
const settings = s => ({ 'board-games.settings.v1': JSON.stringify({ speed: 'fast', ...s }) });
async function init(page, items) {
  await page.addInitScript(it => { for (const [k, v] of Object.entries(it)) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, items);
}
/** Rules in the page: run fn(BoardGames, arg) there */
const rules = (page, fn, arg) => page.evaluate(([src, a]) => new Function('B', 'arg', `return (${src})(B, arg);`)(window.BoardGames, a), [fn.toString(), arg]);
/** The next game in the page starts with this seed */
const fixSeed = (page, seed) => page.evaluate(s => { window.BoardGames.seed = () => s; }, seed);

/* ---------------- Rules ---------------- */
test.describe('rules', () => {
  test.beforeEach(async ({ page }) => { await page.goto(URL_); });

  test('Ludo: a 6 brings a token out and rolls again, three tries, start square, capture, home column', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.ludo;
      // A seed whose next roll is d (the die only depends on st.rs)
      const rollTo = (st, d) => { for (let s = 1; ; s++) if (B.die({ rs: s }) === d) { st.rs = s; return; } };
      const out = {};
      let st = g.setup(2, 1);
      out.corners = st.corner;
      out.first = g.moves(st, 0);
      out.notTurn = g.moves(st, 1);
      // All in the yard: three tries for a 6
      rollTo(st, 4); g.apply(st, 0, { a: 'roll' });
      out.try1 = { turn: st.turn, phase: st.phase, tries: st.tries };
      rollTo(st, 2); g.apply(st, 0, { a: 'roll' });
      rollTo(st, 5); g.apply(st, 0, { a: 'roll' });
      out.try3 = { turn: st.turn, phase: st.phase };
      // A 6: only one token out (all yard tokens are the same), then roll again
      st = g.setup(2, 1);
      rollTo(st, 6); g.apply(st, 0, { a: 'roll' });
      out.six = g.moves(st, 0);
      g.apply(st, 0, out.six[0]);
      out.afterSix = { tok: st.tok[0].slice(), turn: st.turn, phase: st.phase };
      // Tokens in the yard: the start square must be cleared first
      st.tok[0] = [0, 12, -1, -1]; st.phase = 'move'; st.die = 3;
      out.clear = g.moves(st, 0);
      // … unless the token on it cannot move: then the others may
      st.tok[0] = [0, 3, -1, -1]; st.die = 3;
      out.clearBlocked = g.moves(st, 0);
      // Capture: red (corner 0) moves onto blue (corner 2) – blue's absolute square 8 is its relative 28
      st = g.setup(2, 1);
      st.tok[0] = [5, -1, 40, 41]; st.tok[1] = [28, -1, -1, -1]; st.phase = 'move'; st.die = 3;
      g.apply(st, 0, { a: 'move', t: 0 });
      out.capture = { red: st.tok[0][0], blue: st.tok[1][0], turn: st.turn, hit: st.last.hit };
      // Home column: exact count, no jumping over own tokens
      st = g.setup(2, 1);
      st.tok[0] = [38, 41, 4, 9]; st.phase = 'move';
      out.home = [4, 5, 6].map(d => { st.die = d; return g.moves(st, 0).map(m => m.t); });
      st.tok[0] = [43, 42, 41, 37]; st.die = 3;
      g.apply(st, 0, { a: 'move', t: 3 });
      out.won = { winner: st.winner, result: g.result(st) };
      return out;
    });
    expect(r.corners).toEqual([0, 2]);
    expect(r.first).toEqual([{ a: 'roll' }]);
    expect(r.notTurn).toEqual([]);
    expect(r.try1).toEqual({ turn: 0, phase: 'roll', tries: 1 });
    expect(r.try3).toEqual({ turn: 1, phase: 'roll' });
    expect(r.six).toEqual([{ a: 'move', t: 0 }]);
    expect(r.afterSix).toEqual({ tok: [0, -1, -1, -1], turn: 0, phase: 'roll' });
    expect(r.clear).toEqual([{ a: 'move', t: 0 }]);
    expect(r.clearBlocked).toEqual([{ a: 'move', t: 1 }]);
    expect(r.capture).toEqual({ red: 8, blue: -1, turn: 1, hit: 1 });
    // 38 + 4 = 42 would jump over 41; 38 + 5 = 43 too; token 1 (41) + 4/5/6 is beyond 43; on the track 4 + 5 lands on the own token on 9
    expect(r.home).toEqual([[2, 3], [3], [2, 3]]);
    expect(r.won).toEqual({ winner: 0, result: { winners: [0], scores: [1, 0] } });
  });

  test('Dominoes: deal, highest double begins, matching ends, draw, pass, blocked game and points', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.domino, out = {};
      const st = g.setup(2, 5);
      out.sizes = [st.hands[0].length, st.hands[1].length, st.stock.length];
      out.all = [...st.hands.flat(), ...st.stock].sort();
      out.hands = st.hands.map(h => h.slice()); out.turn = st.turn;
      // Line 3|5 – ends 3 and 5
      st.line = [[3, 5]]; st.turn = 0; st.hands[0] = ['5-6', '1-3', '3-5', '0-0'];
      out.fits = g.moves(st, 0);
      // Both ends the same number: only one place
      st.line = [[4, 4]]; st.hands[0] = ['2-4', '1-1'];
      out.same = g.moves(st, 0);
      g.apply(st, 0, { a: 'play', t: '2-4', e: 'R' });
      out.line = st.line.map(p => p.join('|'));
      // Nothing fits: draw while there is stock, then pass
      st.turn = 1; st.hands[1] = ['0-1']; st.stock = ['6-6'];
      out.draw = g.moves(st, 1);
      g.apply(st, 1, { a: 'draw' });
      out.afterDraw = { hand: st.hands[1].slice(), turn: st.turn, moves: g.moves(st, 1) };
      g.apply(st, 1, { a: 'pass' });
      // Seat 0 cannot play either: blocked – fewest pips win (1-1 = 2 against 0-1 + 6-6 = 13)
      st.hands[0] = ['1-1'];
      out.pass0 = g.moves(st, 0);
      g.apply(st, 0, { a: 'pass' });
      out.blocked = g.result(st);
      // Going out wins the pips of the others
      const s2 = g.setup(3, 9);
      s2.line = [[2, 6]]; s2.turn = 2; s2.hands = [['0-5', '3-3'], ['6-6'], ['1-2']];
      g.apply(s2, 2, { a: 'play', t: '1-2', e: 'L' });
      out.out = g.result(s2);
      out.three = g.setup(4, 3).hands.map(h => h.length);
      return out;
    });
    expect(r.sizes).toEqual([7, 7, 14]);
    const all = [];
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push(a + '-' + b);
    expect(r.all).toEqual(all.sort());
    // Independent: the holder of the highest double begins
    // (without any double: the tile with the most pips)
    const rank = t => { const [a, b] = t.split('-').map(Number); return a === b ? 100 + a : a + b; };
    const best = r.hands.map(h => Math.max(...h.map(rank)));
    expect(r.turn).toBe(best[0] > best[1] ? 0 : 1);
    expect(r.fits).toEqual([{ a: 'play', t: '5-6', e: 'R' }, { a: 'play', t: '1-3', e: 'L' }, { a: 'play', t: '3-5', e: 'L' }, { a: 'play', t: '3-5', e: 'R' }]);
    expect(r.same).toEqual([{ a: 'play', t: '2-4', e: 'R' }]);
    expect(r.line).toEqual(['4|4', '4|2']);
    expect(r.draw).toEqual([{ a: 'draw' }]);
    expect(r.afterDraw).toEqual({ hand: ['0-1', '6-6'], turn: 1, moves: [{ a: 'pass' }] });
    expect(r.pass0).toEqual([{ a: 'pass' }]);
    expect(r.blocked).toEqual({ winners: [0], points: 13, scores: [13, 0] });
    expect(r.out).toEqual({ winners: [2], points: 5 + 6 + 12, scores: [0, 0, 23] });
    expect(r.three).toEqual([5, 5, 5, 5]);
  });

  test('Five Dice: scores of every box (checked independently), bonus, rolls, keeping dice, end', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games['five-dice'], out = {};
      // Many dice combinations
      const rs = { rs: 77 }, sets = [[1, 1, 1, 1, 1], [2, 2, 3, 3, 3], [1, 2, 3, 4, 6], [2, 3, 4, 5, 6], [6, 6, 6, 6, 2], [1, 3, 4, 5, 5]];
      for (let i = 0; i < 300; i++) sets.push([0, 0, 0, 0, 0].map(() => B.die(rs)));
      out.scores = sets.map(d => ({ d, s: g.CATS.map(c => g.score(c, d)) }));
      out.cats = g.CATS;
      out.totals = g.totals([3, 6, 9, 12, 15, 18, 0, 0, 25, 0, 0, 0, 20]);
      out.totals2 = g.totals([3, 6, 9, 12, 15, 17, null, null, null, null, null, null, null]);
      const st = g.setup(2, 11);
      out.start = g.moves(st, 0);
      out.holdBefore = B.legal(g, st, 0, { a: 'roll', hold: [true, false, false, false, false] });
      g.apply(st, 0, { a: 'roll' });
      const d1 = st.dice.slice();
      g.apply(st, 0, { a: 'hold', i: 0 });
      g.apply(st, 0, { a: 'roll' });
      out.kept = st.dice[0] === d1[0] && st.held[0];
      out.legalHold = B.legal(g, st, 0, { a: 'roll', hold: [false, true, false, true, false] });
      out.badHold = B.legal(g, st, 0, { a: 'roll', hold: [1, 0, 0, 0, 0] });
      g.apply(st, 0, { a: 'roll', hold: [false, false, false, false, false] });
      out.after3 = g.moves(st, 0).map(m => m.a);
      const dice = st.dice.slice();
      g.apply(st, 0, { a: 'score', c: 'chance' });
      out.chance = { got: st.sheet[0][12], dice, turn: st.turn, rolls: st.rolls };
      // Fill everything: the game ends after 13 boxes each
      let n = 0;
      while (!g.result(st) && n < 200) {
        const s = g.turn(st);
        if (st.rolls === 0) g.apply(st, s, { a: 'roll' });
        else g.apply(st, s, g.moves(st, s).find(m => m.a === 'score'));
        n++;
      }
      out.end = { over: !!g.result(st), full: st.sheet.every(s => s.every(v => v !== null)), turnAfter: g.turn(st), res: g.result(st), sums: st.sheet.map(s => g.totals(s).total) };
      return out;
    });
    // Independent scoring
    const cnt = d => { const c = Array(7).fill(0); for (const v of d) c[v]++; return c; };
    const indep = d => {
      const c = cnt(d), sum = d.reduce((a, b) => a + b, 0), max = Math.max(...c);
      const has = vals => vals.every(v => c[v] > 0);
      const small = has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]);
      const large = has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]);
      return [1, 2, 3, 4, 5, 6].map(v => c[v] * v).concat([max >= 3 ? sum : 0, max >= 4 ? sum : 0, c.includes(3) && c.includes(2) ? 25 : 0,
        small ? 30 : 0, large ? 40 : 0, max === 5 ? 50 : 0, sum]);
    };
    for (const { d, s } of r.scores) expect(s, d.join(' ')).toEqual(indep(d));
    expect(r.cats).toHaveLength(13);
    expect(r.totals).toEqual({ upper: 63, bonus: 35, lower: 45, total: 143 });
    expect(r.totals2).toEqual({ upper: 62, bonus: 0, lower: 0, total: 62 });
    expect(r.start).toEqual([{ a: 'roll' }]);
    expect(r.holdBefore).toBe(false);
    expect(r.kept).toBe(true);
    expect(r.legalHold).toBe(true);
    expect(r.badHold).toBe(false);
    expect(r.after3).not.toContain('roll');
    expect(r.after3).not.toContain('hold');
    expect(r.chance.got).toBe(r.chance.dice.reduce((a, b) => a + b, 0));
    expect(r.chance).toMatchObject({ turn: 1, rolls: 0 });
    expect(r.end).toMatchObject({ over: true, full: true, turnAfter: -1 });
    expect(r.end.res.scores).toEqual(r.end.sums);
    const top = Math.max(...r.end.sums);
    expect(r.end.res.winners).toEqual(r.end.sums.map((s, i) => s === top ? i : -1).filter(i => i >= 0));
  });

  test('Shifting Maze: tiles and treasures, pushing a column with a pawn on it, no pushing back, paths, treasures, home', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.maze, out = {};
      const st = g.setup(2, 21, { count: 3 });
      const tiles = [...st.grid.flat(), st.spare];
      out.count = tiles.length;
      out.treasures = tiles.map(t => t[1]).filter(t => t >= 0).sort((a, b) => a - b);
      out.corners = [st.grid[0][0][0], st.grid[0][6][0], st.grid[6][6][0], st.grid[6][0][0]];
      out.pos = JSON.parse(JSON.stringify(st.pos)); out.targets = st.targets.map(t => t.length);
      out.kinds = tiles.map(t => { const m = t[0]; const n = [1, 2, 4, 8].filter(b => m & b).length; return n === 3 ? 'T' : n === 2 && (m === 5 || m === 10) ? 'I' : 'L'; })
        .reduce((o, k) => { o[k] = (o[k] || 0) + 1; return o; }, {});
      // Push down column 1 (at 0) with the spare turned once: old bottom tile drops out, a pawn there comes in at the top
      const col = [0, 1, 2, 3, 4, 5, 6].map(r => st.grid[r][1].slice()), spare = st.spare.slice();
      st.pos[1] = [6, 1];
      g.apply(st, 0, { a: 'push', at: 0, rot: 1 });
      out.col = [0, 1, 2, 3, 4, 5, 6].map(r => st.grid[r][1]);
      out.expectCol = [[((spare[0] << 1) | (spare[0] >> 3)) & 15, spare[1]], ...col.slice(0, 6)];
      out.newSpare = st.spare; out.oldBottom = col[6];
      out.pawn = st.pos[1];
      out.phase = st.phase;
      // Walking: only along open paths – a hand-made grid with one corridor
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) st.grid[r][c] = [0, -1];
      st.grid[0][0] = [4, -1];           // S
      st.grid[1][0] = [1 | 2, -1];       // N E
      st.grid[1][1] = [8 | 4, 7];        // W S, treasure 7
      st.grid[2][1] = [1, -1];           // N
      st.grid[2][2] = [15, -1];          // open everywhere but no neighbour opens back
      st.pos[0] = [0, 0];
      out.reach = g.moves(st, 0).map(m => [m.r, m.c]);
      st.targets[0] = [7, 3, 4];
      g.apply(st, 0, { a: 'go', r: 1, c: 1 });
      out.found = { found: st.found[0], turn: st.turn, phase: st.phase, last: st.last.found };
      // Next player may not push straight back (at 6 = bottom of column 1)
      out.noBack = g.moves(st, 1).filter(m => m.at === 6).length;
      out.otherPushes = new Set(g.moves(st, 1).map(m => m.at)).size;
      // All treasures found: back home wins
      st.found[0] = 3; st.turn = 0; st.phase = 'move';
      st.grid[0][0] = [4, -1]; st.grid[1][0] = [1, -1]; st.pos[0] = [1, 0];
      out.goal = g.goal(st, 0);
      g.apply(st, 0, { a: 'go', r: 0, c: 0 });
      out.win = g.result(st);
      return out;
    });
    expect(r.count).toBe(50);
    expect(r.treasures).toEqual([...Array(24).keys()]);
    // Corners: E+S, S+W, N+W, N+E
    expect(r.corners).toEqual([6, 12, 9, 3]);
    expect(r.kinds).toEqual({ L: 4 + 16, T: 12 + 6, I: 12 });
    expect(r.pos).toEqual([[0, 0], [6, 6]]);
    expect(r.targets).toEqual([3, 3]);
    expect(r.col).toEqual(r.expectCol);
    expect(r.newSpare).toEqual(r.oldBottom);
    expect(r.pawn).toEqual([0, 1]);
    expect(r.phase).toBe('move');
    expect(r.reach.map(String).sort()).toEqual(['0,0', '1,0', '1,1', '2,1']);
    expect(r.found).toEqual({ found: 1, turn: 1, phase: 'push', last: 7 });
    expect(r.noBack).toBe(0);
    expect(r.otherPushes).toBe(11);
    expect(r.goal).toBe('home');
    expect(r.win).toEqual({ winners: [0], scores: [1, 0] });
  });

  test('Backgammon: start, entering from the bar, closed points, hitting, the higher die, bearing off, gammon', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.backgammon, out = {};
      const empty = st => { st.pts.fill(0); st.bar = [0, 0]; st.off = [0, 0]; };
      let st = g.setup(2, 3);
      out.start = { pts: st.pts.slice(), pips: [g.pips(st, 0), g.pips(st, 1)], dice: st.dice.slice(), turn: st.turn, phase: st.phase };
      // Entering: point 22 (index 21) closed for a 3 – only the 5 enters
      empty(st); st.turn = 0; st.phase = 'move'; st.bar[0] = 1; st.pts[10] = 14; st.pts[21] = -2; st.pts[0] = -13; st.dice = [3, 5];
      out.enter = g.moves(st, 0);
      // Hitting a single checker
      empty(st); st.pts[23] = 1; st.pts[20] = -1; st.pts[5] = 14; st.pts[0] = -14; st.dice = [3, 4]; st.turn = 0; st.phase = 'move';
      g.apply(st, 0, { a: 'move', from: 23, to: 20, d: 3 });
      out.hit = { bar: st.bar.slice(), at20: st.pts[20], dice: st.dice.slice(), turn: st.turn };
      // Only one die playable (not both): it must be the higher one
      empty(st); st.pts[12] = 1; st.off[0] = 14; st.pts[5] = -2; st.pts[20] = -13; st.dice = [6, 1]; st.turn = 0; st.phase = 'move';
      out.higher = g.moves(st, 0);
      // Bearing off: exact, or the highest checker with a higher die
      empty(st); st.pts[1] = 2; st.pts[3] = 1; st.off[0] = 12; st.pts[23] = -15; st.dice = [6, 2]; st.turn = 0; st.phase = 'move';
      out.bear = g.moves(st, 0).map(m => `${m.from}>${m.to}/${m.d}`).sort();
      // Winning: gammon (no checker off) and backgammon (also one in the winner's home)
      empty(st); st.pts[0] = 1; st.off[0] = 14; st.pts[18] = -15; st.dice = [1, 2]; st.turn = 0; st.phase = 'move';
      g.apply(st, 0, { a: 'move', from: 0, to: 'off', d: 1 });
      out.gammon = g.result(st);
      st = g.setup(2, 3); empty(st); st.pts[0] = 1; st.off[0] = 14; st.pts[2] = -1; st.pts[18] = -14; st.dice = [1, 2]; st.turn = 0; st.phase = 'move'; st.winner = -1;
      g.apply(st, 0, { a: 'move', from: 0, to: 'off', d: 1 });
      out.backgammon = g.result(st);
      st = g.setup(2, 3); empty(st); st.pts[0] = 1; st.off[0] = 14; st.off[1] = 1; st.pts[18] = -14; st.dice = [1, 2]; st.turn = 0; st.phase = 'move'; st.winner = -1;
      g.apply(st, 0, { a: 'move', from: 0, to: 'off', d: 1 });
      out.single = g.result(st);
      return out;
    });
    const p = r.start.pts;
    // Seat 0: 2 on point 24, 5 on 13, 3 on 8, 5 on 6; seat 1 mirrored
    expect([p[23], p[12], p[7], p[5]]).toEqual([2, 5, 3, 5]);
    expect([p[0], p[11], p[16], p[18]]).toEqual([-2, -5, -3, -5]);
    expect(p.filter(v => v > 0).reduce((a, b) => a + b, 0)).toBe(15);
    expect(r.start.pips).toEqual([167, 167]);
    expect(r.start.dice[0]).not.toBe(r.start.dice[1]);
    expect(r.start.turn).toBe(r.start.dice[0] > r.start.dice[1] ? 0 : 1);
    expect(r.start.phase).toBe('move');
    expect(r.enter).toEqual([{ a: 'move', from: 'bar', to: 19, d: 5 }]);
    expect(r.hit).toEqual({ bar: [0, 1], at20: 1, dice: [4], turn: 0 });
    expect(r.higher).toEqual([{ a: 'move', from: 12, to: 6, d: 6 }]);
    // 6: only the highest checker (point 4) goes off; 2: point 2 exactly off, point 4 moves to point 2
    expect(r.bear).toEqual(['1>off/2', '3>1/2', '3>off/6']);
    expect(r.gammon).toEqual({ winners: [0], points: 2, scores: [2, 0] });
    expect(r.backgammon).toEqual({ winners: [0], points: 3, scores: [3, 0] });
    expect(r.single).toEqual({ winners: [0], points: 1, scores: [1, 0] });
  });

  test('Backgammon: legal moves use as many dice as possible (independent search over whole turns)', async ({ page }) => {
    const res = await rules(page, B => {
      const g = B.games.backgammon, out = [];
      for (let k = 0; k < 40; k++) {
        const st = g.setup(2, 500 + k);
        let n = 0;
        while (!g.result(st) && n < 60 + k * 3) { const s = g.turn(st); g.apply(st, s, g.bot(st, s, 'easy')); n++; }
        if (g.result(st)) continue;
        const s = g.turn(st);
        if (st.phase === 'roll') g.apply(st, s, { a: 'roll' });
        if (g.turn(st) !== s) continue;
        out.push({ pts: st.pts.slice(), bar: st.bar.slice(), off: st.off.slice(), dice: st.dice.slice(), seat: s, moves: g.moves(st, s) });
      }
      return out;
    });
    expect(res.length).toBeGreaterThan(20);
    // Independent rules: single steps, then all sequences
    const single = (p, s, d) => {
      const sg = s === 0 ? 1 : -1, own = i => p.pts[i] * sg, out = [];
      const closed = i => own(i) <= -2;
      if (p.bar[s]) { const to = s === 0 ? 24 - d : d - 1; return closed(to) ? [] : [{ from: 'bar', to, d }]; }
      const home = [...Array(24).keys()].every(i => own(i) <= 0 || (s === 0 ? i < 6 : i > 17));
      for (let i = 0; i < 24; i++) {
        if (own(i) <= 0) continue;
        const to = s === 0 ? i - d : i + d;
        if (to >= 0 && to < 24) { if (!closed(to)) out.push({ from: i, to, d }); continue; }
        if (!home) continue;
        const dist = s === 0 ? i + 1 : 24 - i;
        const further = [...Array(24).keys()].some(j => own(j) > 0 && (s === 0 ? j + 1 : 24 - j) > dist);
        if (dist === d || (d > dist && !further)) out.push({ from: i, to: 'off', d });
      }
      return out;
    };
    const play = (p, s, m) => {
      const q = { pts: p.pts.slice(), bar: p.bar.slice(), off: p.off.slice(), dice: p.dice.slice() }, sg = s === 0 ? 1 : -1;
      if (m.from === 'bar') q.bar[s]--; else q.pts[m.from] -= sg;
      if (m.to === 'off') q.off[s]++; else { if (q.pts[m.to] * sg === -1) { q.pts[m.to] = 0; q.bar[1 - s]++; } q.pts[m.to] += sg; }
      q.dice.splice(q.dice.indexOf(m.d), 1);
      return q;
    };
    const longest = (p, s) => {
      let best = 0;
      for (const d of new Set(p.dice)) for (const m of single(p, s, d)) best = Math.max(best, 1 + longest(play(p, s, m), s));
      return best;
    };
    for (const p of res) {
      const firsts = [];
      for (const d of new Set(p.dice)) for (const m of single(p, p.seat, d)) firsts.push({ m, len: 1 + longest(play(p, p.seat, m), p.seat) });
      const max = Math.max(...firsts.map(f => f.len));
      let ok = firsts.filter(f => f.len === max).map(f => f.m);
      if (max === 1 && p.dice.length === 2 && p.dice[0] !== p.dice[1] && ok.some(m => m.d === Math.max(...p.dice))) ok = ok.filter(m => m.d === Math.max(...p.dice));
      const key = m => `${m.from}>${m.to}/${m.d}`;
      expect(p.moves.map(key).sort()).toEqual(ok.map(key).sort());
    }
  });

  test('Wall Run: steps, jumping, stepping aside, walls cut steps, no overlap, nobody shut in, walls per player', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.walls, out = {};
      out.left = [2, 3, 4].map(n => g.setup(n, 1).left);
      out.pos4 = g.setup(4, 1).pos;
      const st = g.setup(2, 1);
      const steps = (s) => g.moves(st, s).filter(m => m.a === 'step').map(m => `${m.r},${m.c}`).sort();
      out.first = steps(0);
      out.wallCount = g.moves(st, 0).filter(m => m.a === 'wall').length;
      // Face to face: jump over
      st.pos = [[5, 4], [4, 4]];
      out.jump = steps(0);
      // Wall behind the other pawn: step past it to the side
      st.walls = [{ r: 3, c: 4, o: 'h' }];
      out.aside = steps(0);
      // A wall cuts a step
      st.walls = [{ r: 4, c: 3, o: 'v' }]; st.pos = [[5, 4], [0, 0]];
      out.cut = steps(0);
      // Overlap and crossing are not allowed
      st.walls = [{ r: 2, c: 2, o: 'h' }];
      const has = (o, r, c) => g.moves(st, 0).some(m => m.a === 'wall' && m.o === o && m.r === r && m.c === c);
      out.overlap = [has('h', 2, 1), has('h', 2, 3), has('v', 2, 2), has('h', 2, 4), has('v', 1, 2)];
      // Shutting someone in is not allowed: walls below row 8 for columns 1–8 leave only column 0 open
      st.walls = [1, 3, 5, 7].map(c => ({ r: 7, c, o: 'h' })); st.pos = [[8, 4], [0, 4]];
      out.shut = has('v', 7, 0);
      out.notShut = has('v', 6, 0);
      g.apply(st, 0, { a: 'wall', r: 0, c: 0, o: 'h' });
      out.afterWall = { left: st.left.slice(), turn: st.turn, walls: st.walls.length };
      // Reaching the goal row wins
      st.walls = []; st.pos = [[1, 4], [8, 0]]; st.turn = 0;
      g.apply(st, 0, { a: 'step', r: 0, c: 4 });
      out.win = g.result(st);
      return out;
    });
    expect(r.left).toEqual([[10, 10], [7, 7, 7], [5, 5, 5, 5]]);
    expect(r.pos4).toEqual([[8, 4], [0, 4], [4, 0], [4, 8]]);
    expect(r.first).toEqual(['7,4', '8,3', '8,5']);
    expect(r.wallCount).toBe(128);
    expect(r.jump).toEqual(['3,4', '5,3', '5,5', '6,4']);
    expect(r.aside).toEqual(['4,3', '4,5', '5,3', '5,5', '6,4']);
    // v wall at (4,3) lies between columns 3 and 4 for rows 4 and 5: no step to the left
    expect(r.cut).toEqual(['4,4', '5,5', '6,4']);
    expect(r.overlap).toEqual([false, false, false, true, true]);
    expect(r.shut).toBe(false);
    expect(r.notShut).toBe(true);
    expect(r.afterWall).toEqual({ left: [9, 10], turn: 1, walls: 5 });
    expect(r.win).toEqual({ winners: [0], scores: [1, 0] });
  });

  test('Pairs: a pair stays with the finder who goes again, a miss passes the turn, the host turns cards back, most pairs win', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.pairs, out = {};
      out.sizes = [8, 12, 18, 24, 7].map(p => g.setup(2, 1, { pairs: p }).cards.length);
      const st = g.setup(2, 1, { pairs: 8 });
      out.pics = Object.values(st.cards.reduce((o, c) => { o[c] = (o[c] || 0) + 1; return o; }, {}));
      st.cards = [0, 1, 0, 1, 2, 2]; st.gone = st.cards.map(() => -1);
      g.apply(st, 0, { a: 'flip', i: 0 });
      out.oneOpen = g.moves(st, 0).map(m => m.i);
      g.apply(st, 0, { a: 'flip', i: 2 });
      out.twoOpen = { moves: g.moves(st, 0), auto: g.auto(st), match: st.last.match };
      g.apply(st, 0, g.auto(st));
      out.match = { turn: st.turn, gone: st.gone.slice(), got: st.got.slice() };
      g.apply(st, 0, { a: 'flip', i: 1 }); g.apply(st, 0, { a: 'flip', i: 4 }); g.apply(st, 0, { a: 'next' });
      out.miss = { turn: st.turn, open: st.open.length, tries: st.tries.slice() };
      // The computer remembers what was shown: seat 1 finds both pairs
      const b1 = g.bot(st, 1, 'hard'); g.apply(st, 1, b1);
      const b2 = g.bot(st, 1, 'hard'); g.apply(st, 1, b2);
      out.bot = st.cards[b1.i] === st.cards[b2.i] && b1.i !== b2.i;
      g.apply(st, 1, { a: 'next' });
      const b3 = g.bot(st, 1, 'hard'); g.apply(st, 1, b3);
      const b4 = g.bot(st, 1, 'hard'); g.apply(st, 1, b4);
      g.apply(st, 1, { a: 'next' });
      out.end = g.result(st);
      return out;
    });
    expect(r.sizes).toEqual([16, 24, 36, 48, 24]);
    expect(r.pics).toEqual(Array(8).fill(2));
    expect(r.oneOpen).toEqual([1, 2, 3, 4, 5]);
    expect(r.twoOpen).toEqual({ moves: [{ a: 'next' }], auto: { a: 'next' }, match: true });
    expect(r.match).toEqual({ turn: 0, gone: [0, -1, 0, -1, -1, -1], got: [1, 0] });
    expect(r.miss).toEqual({ turn: 1, open: 0, tries: [2, 0] });
    expect(r.bot).toBe(true);
    expect(r.end).toEqual({ winners: [1], scores: [1, 2], tries: [2, 2] });
  });
  test('Checkers: start, compulsory capture, men capture backwards, multiple jumps, flying kings, crowning only at the end, win, draw', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.checkers, out = {};
      // Squares by name: a–h from the left, 1–8 from seat 0's side (bottom)
      const at = n => (8 - Number(n[1])) * 8 + n.charCodeAt(0) - 97;
      const nm = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
      const st = g.setup(2, 1, {}, 0);
      out.count = [1, -1].map(v => st.b.filter(x => x === v).length);
      out.onDark = st.b.every((v, i) => !v || (Math.floor(i / 8) + i % 8) % 2 === 1);
      out.first = g.moves(st, 0).map(m => m.p.map(nm).join('-')).sort();
      out.notBlue = g.moves(st, 1).length;
      const pos = (pieces, turn = 0) => { st.b = new Array(64).fill(0); for (const [n, v] of Object.entries(pieces)) st.b[at(n)] = v; st.turn = turn; st.end = null; st.quiet = 0; return st; };
      const list = () => g.moves(st, st.turn).map(m => m.p.map(nm).join('-')).sort();
      pos({ c3: 1, d4: -1, h2: 1 }); out.must = list();
      pos({ d4: 1, c3: -1, h8: -1 }); out.back = list();
      pos({ c1: 1, d2: -1, d4: -1, h8: -1 }); out.multi = list();
      g.apply(st, 0, { a: 'move', p: [at('c1'), at('e3'), at('c5')] });
      out.afterMulti = { d2: st.b[at('d2')], d4: st.b[at('d4')], c5: st.b[at('c5')], turn: st.turn, last: st.last.taken.map(nm) };
      pos({ a1: 2, d4: -1, h6: -1 }); out.flying = list();
      pos({ a1: 2, h8: -1 }); out.kingQuiet = list().length;
      pos({ a7: 1, h2: -1 }); g.apply(st, 0, { a: 'move', p: [at('a7'), at('b8')] }); out.crown = st.b[at('b8')];
      pos({ b6: 1, c7: -1, e7: -1, a1: -1 }); out.through = list();
      g.apply(st, 0, { a: 'move', p: [at('b6'), at('d8'), at('f6')] }); out.throughMan = st.b[at('f6')];
      pos({ c3: 1, d4: -1 }); g.apply(st, 0, { a: 'move', p: [at('c3'), at('e5')] }); out.win = g.result(st);
      pos({ a1: 2, h8: -2 }); st.quiet = 49; g.apply(st, 0, { a: 'move', p: [at('a1'), at('b2')] }); out.draw = g.result(st);
      // The computer takes the piece that is offered, not the quiet move
      pos({ c3: 1, d4: -1, h2: 1, a7: -1 }); out.bot = ['easy', 'medium', 'hard'].map(l => g.bot(st, 0, l).p.map(nm).join('-'));
      // …and does not give a piece away: after e3–d4 or a3–b4 the man on c5 takes it
      pos({ e3: 1, a3: 1, c5: -1, h8: -1 }); out.safe = g.bot(st, 0, 'hard').p.map(nm).join('-');
      return out;
    });
    expect(r.count).toEqual([12, 12]);
    expect(r.onDark).toBe(true);
    expect(r.first).toEqual(['a3-b4', 'c3-b4', 'c3-d4', 'e3-d4', 'e3-f4', 'g3-f4', 'g3-h4']);
    expect(r.notBlue).toBe(0);
    expect(r.must).toEqual(['c3-e5']);
    expect(r.back).toEqual(['d4-b2']);
    expect(r.multi).toEqual(['c1-e3-c5']);
    expect(r.afterMulti).toEqual({ d2: 0, d4: 0, c5: 1, turn: 1, last: ['d2', 'd4'] });
    expect(r.flying).toEqual(['a1-e5', 'a1-f6', 'a1-g7', 'a1-h8']);
    expect(r.kingQuiet).toBe(6);
    expect(r.crown).toBe(2);
    expect(r.through).toEqual(['b6-d8-f6']);
    expect(r.throughMan).toBe(1);
    expect(r.win).toEqual({ winners: [0], scores: [1, 0] });
    expect(r.draw).toEqual({ winners: [0, 1], scores: [0, 0] });
    expect(r.bot).toEqual(['c3-e5', 'c3-e5', 'c3-e5']);
    expect(r.safe).toBe('e3-f4');
  });

  test('Mill: points and lines, placing, a mill removes a stone outside mills, moving, jumping with three, two stones or no move lose', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.mill, out = {};
      const nm = i => 'abcdefg'[g.POS[i][1]] + (7 - g.POS[i][0]);
      const at = n => g.POS.findIndex((_, i) => nm(i) === n);
      out.points = g.POS.map((_, i) => nm(i)).sort().join(' ');
      out.degrees = g.ADJ.map(a => a.length).sort().join('');
      out.mills = g.MILLS.length;
      out.adjD6 = g.ADJ[at('d6')].map(nm).sort();
      const st = g.setup(2, 1, {}, 0);
      out.start = { hand: st.hand, places: g.moves(st, 0).length, fly: st.fly };
      const pos = (stones, hand = [0, 0], turn = 0) => { st.b = new Array(24).fill(-1); for (const [n, v] of Object.entries(stones)) st.b[at(n)] = v; st.hand = hand.slice(); st.turn = turn; st.end = null; return st; };
      const list = () => g.moves(st, st.turn).map(m => (m.from != null ? nm(m.from) + '-' : '') + nm(m.to) + (m.x != null ? 'x' + nm(m.x) : '')).sort();
      // Placing g7 closes a7-d7-g7: only the blue stone outside its mill may go
      pos({ a7: 0, d7: 0, b6: 1, d6: 1, f6: 1, a1: 1 }, [5, 5]);
      out.millPlace = list().filter(m => m.startsWith('g7'));
      pos({ a7: 0, d7: 0, b6: 1, d6: 1, f6: 1 }, [5, 5]);
      out.allInMill = list().filter(m => m.startsWith('g7'));
      g.apply(st, 0, { a: 'place', to: at('g7'), x: at('d6') });
      out.afterPlace = { hand: st.hand, d6: st.b[at('d6')], turn: st.turn, last: st.last.x };
      // Moving along the lines
      pos({ d6: 0, a1: 0, g1: 0, d1: 0, a7: 1, g7: 1, a4: 1, b4: 1 });
      out.moveD6 = list().filter(m => m.startsWith('d6'));
      // Three stones: jump anywhere (or not, with the option off)
      pos({ d6: 0, a1: 0, g1: 0, a7: 1, g7: 1, a4: 1, b4: 1 });
      out.jump = list().length;
      st.fly = false; out.noJump = list().length; st.fly = true;
      // A mill that leaves the other with two stones wins
      pos({ a1: 0, d1: 0, d2: 0, a7: 1, g7: 1, b4: 1 });
      g.apply(st, 0, { a: 'move', from: at('d2'), to: at('g1'), x: at('b4') });
      out.twoLeft = g.result(st);
      // No move: lost (blue's a7, d7, g7 are shut in by red on a4, d6, g4)
      pos({ a4: 0, d6: 0, g4: 0, f2: 0, a7: 1, d7: 1, g7: 1 });
      st.fly = false;
      g.apply(st, 0, { a: 'move', from: at('f2'), to: at('f4') });
      out.blocked = { moves: g.moves(st, 1).length, result: g.result(st) };
      return out;
    });
    expect(r.points).toBe('a1 a4 a7 b2 b4 b6 c3 c4 c5 d1 d2 d3 d5 d6 d7 e3 e4 e5 f2 f4 f6 g1 g4 g7');
    // 12 corners with 2 neighbours, 8 middles of the outer and inner square with 3, 4 middles of the middle square with 4
    expect(r.degrees).toBe('2'.repeat(12) + '3'.repeat(8) + '4'.repeat(4));
    expect(r.mills).toBe(16);
    expect(r.adjD6).toEqual(['b6', 'd5', 'd7', 'f6']);
    expect(r.start).toEqual({ hand: [9, 9], places: 24, fly: true });
    expect(r.millPlace).toEqual(['g7xa1']);
    expect(r.allInMill).toEqual(['g7xb6', 'g7xd6', 'g7xf6']);
    expect(r.afterPlace).toEqual({ hand: [4, 5], d6: -1, turn: 1, last: 9 });
    expect(r.moveD6).toEqual(['d6-b6', 'd6-d5', 'd6-d7', 'd6-f6']);
    // 24 - 7 = 17 free points for each of the 3 stones; d6 jumping to d1 closes a1-d1-g1 and may take any of the 4 blue stones
    expect(r.jump).toBe(3 * 17 - 1 + 4);
    // Without jumping: d6 → b6, d5, d7, f6; a1 → d1 (a4 is blue); g1 → d1, g4
    expect(r.noJump).toBe(7);
    expect(r.twoLeft).toEqual({ winners: [0], scores: [1, 0] });
    expect(r.blocked).toEqual({ moves: 0, result: { winners: [0], scores: [1, 0] } });
  });

  test('Go: capture, no suicide, ko, area scoring with komi after two passes, the computer captures and keeps its eyes', async ({ page }) => {
    const r = await rules(page, B => {
      const g = B.games.go, out = {};
      out.sizes = [9, 13, 19, 7].map(n => g.setup(2, 1, { size: n }).b.length);
      const st = g.setup(2, 1, { size: 9 }, 0);
      out.first = g.moves(st, 0).length;
      const P = (r, c) => r * 9 + c;
      const pos = (red, blue, turn = 0) => { st.b = new Array(81).fill(-1); red.forEach(([r, c]) => { st.b[P(r, c)] = 0; }); blue.forEach(([r, c]) => { st.b[P(r, c)] = 1; }); st.turn = turn; st.ko = -1; st.passes = 0; st.end = null; st.caps = [0, 0]; return st; };
      // Capture one stone in the middle
      pos([[4, 3], [4, 5], [3, 4]], [[4, 4]]);
      out.botCapture = ['easy', 'medium', 'hard'].map(l => g.bot(st, 0, l));
      g.apply(st, 0, { a: 'play', i: P(5, 4) });
      out.captured = { caps: st.caps.slice(), gone: st.b[P(4, 4)], last: st.last.taken };
      // Suicide in the corner is not allowed …
      pos([[0, 1], [1, 0]], [], 1);
      out.suicide = g.moves(st, 1).some(m => m.i === P(0, 0));
      // … unless it captures
      pos([[0, 1], [1, 0]], [[0, 2], [1, 1], [2, 0]], 1);
      out.captureCorner = g.moves(st, 1).some(m => m.i === P(0, 0));
      // Ko: red takes the blue stone on (1,1); blue may not take back at once, but after a move elsewhere
      pos([[1, 0], [0, 1], [2, 1]], [[0, 2], [2, 2], [1, 3], [1, 1]]);
      g.apply(st, 0, { a: 'play', i: P(1, 2) });
      out.ko = { ko: st.ko === P(1, 1), retake: g.moves(st, 1).some(m => m.i === P(1, 1)) };
      g.apply(st, 1, { a: 'play', i: P(8, 8) }); g.apply(st, 0, { a: 'play', i: P(8, 0) });
      out.koLater = g.moves(st, 1).some(m => m.i === P(1, 1));
      // Area: red wall on column 3, blue wall on column 5 → 36 : 36, komi 7.5 for blue (red began)
      const rows = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      pos(rows.map(r => [r, 3]), rows.map(r => [r, 5]));
      out.area = g.area(st.b, 9);
      g.apply(st, 0, { a: 'pass' });
      out.afterOne = g.result(st);
      g.apply(st, 1, { a: 'pass' });
      out.end = g.result(st);
      // The computer does not fill its own eye: only a red eye at (0,0) is left … it passes
      st.end = null; st.passes = 0; st.b = new Array(81).fill(0); st.b[P(0, 0)] = -1; st.b[P(8, 8)] = 1; st.b[P(8, 7)] = -1; st.b[P(7, 8)] = -1; st.turn = 0;
      out.eye = g.eye(st.b, 9, 0, P(0, 0));
      out.botEye = g.bot(st, 0, 'hard');
      return out;
    });
    expect(r.sizes).toEqual([81, 169, 361, 81]);
    expect(r.first).toBe(82);
    expect(r.botCapture).toEqual(Array(3).fill({ a: 'play', i: 5 * 9 + 4 }));
    expect(r.captured).toEqual({ caps: [1, 0], gone: -1, last: 1 });
    expect(r.suicide).toBe(false);
    expect(r.captureCorner).toBe(true);
    expect(r.ko).toEqual({ ko: true, retake: false });
    expect(r.koLater).toBe(true);
    expect(r.area).toEqual([36, 36]);
    expect(r.afterOne).toBeNull();
    expect(r.end).toEqual({ winners: [1], scores: [0, 1], points: [36, 43.5] });
    expect(r.eye).toBe(true);
    // (8,7) and (7,8) would take the blue stone: capturing is fine, filling the own eye is not
    expect([{ a: 'play', i: 8 * 9 + 7 }, { a: 'play', i: 7 * 9 + 8 }]).toContainEqual(r.botEye);
  });
});

test('computer games of every game and level run to the end without losing a piece', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(URL_);
  const res = await rules(page, B => {
    const check = {
      ludo: st => st.tok.every(t => t.length === 4 && t.every(r => r >= -1 && r <= 43)),
      domino: st => { const all = [...st.hands.flat(), ...st.stock, ...st.line.map(([a, b]) => Math.min(a, b) + '-' + Math.max(a, b))]; return all.length === 28 && new Set(all).size === 28; },
      'five-dice': st => st.dice.every(d => d >= 1 && d <= 6) && st.rolls <= 3,
      maze: st => { const ts = [...st.grid.flat(), st.spare].map(t => t[1]).filter(t => t >= 0); return ts.length === 24 && new Set(ts).size === 24 && st.grid.flat().length === 49; },
      backgammon: st => [0, 1].every(p => st.pts.reduce((s, v) => s + Math.max(0, p === 0 ? v : -v), 0) + st.bar[p] + st.off[p] === 15),
      walls: st => st.left.every((l, p) => l + st.walls.filter(w => w.p === p).length === { 2: 10, 3: 7, 4: 5 }[st.n]) &&
        st.pos.every((p, i) => B.games.walls.dist(B.games.walls.wallSet(st), i, p) < Infinity),
      pairs: st => st.gone.filter(g => g >= 0).length % 2 === 0 && st.open.length <= 2,
      checkers: st => [1, -1].every(sg => st.b.filter(v => v * sg > 0).length <= 12) && st.b.every((v, i) => !v || (Math.floor(i / 8) + i % 8) % 2 === 1),
      mill: st => [0, 1].every(s => st.b.filter(v => v === s).length + st.hand[s] <= 9 && st.hand[s] >= 0),
      go: st => st.b.length === st.size ** 2 && st.b.every((v, i) => v < 0 || B.games.go.group(st.b, st.size, i).libs > 0),
    };
    const out = [];
    for (const g of B.list()) {
      for (let k = 0; k < 12; k++) {
        const n = g.players.min + (k % (g.players.max - g.players.min + 1));
        const level = ['easy', 'medium', 'hard'][k % 3];
        const opts = g.options ? Object.fromEntries(g.options.map(o => [o.id, o.values[k % o.values.length]])) : {};
        const st = g.setup(n, 9000 + k, opts, k % n);
        let steps = 0, bad = null;
        while (!g.result(st) && steps < 8000 && !bad) {
          const turn = g.turn(st);
          const m = (g.auto && g.auto(st)) || g.bot(st, turn, level);
          if (!m || !B.legal(g, st, turn, m)) { bad = 'illegal ' + JSON.stringify(m); break; }
          for (let s = 0; s < n; s++) if (s !== turn && g.moves(st, s).length) bad = 'two seats on turn';
          g.apply(st, turn, m);
          if (!check[g.id](st)) bad = 'invariant at step ' + steps;
          steps++;
        }
        const res = g.result(st);
        out.push({ id: g.id, n, level, steps, bad, over: !!res, winners: res && res.winners, json: JSON.stringify(st) === JSON.stringify(JSON.parse(JSON.stringify(st))) });
      }
    }
    return out;
  });
  expect(res).toHaveLength(10 * 12);
  for (const r of res) {
    expect(r.bad, `${r.id} ${r.n} ${r.level}`).toBeNull();
    expect(r.over, `${r.id} ${r.n} ${r.level} ended`).toBe(true);
    expect(r.winners.length).toBeGreaterThan(0);
    expect(r.json).toBe(true);
  }
});

/* ---------------- Playing on one device ---------------- */
test.describe('on one device', () => {
  test('lobby: seats with colours, human or computer, names, limits of each game, options are kept', async ({ page }) => {
    await page.goto(URL_);
    await expect(page.locator('#gamePick [aria-pressed="true"]')).toHaveText('Ludo');
    await expect(page.locator('#seatList .name')).toHaveText(['Rot', 'Blau']);
    expect(await page.locator('#seatList select').evaluateAll(s => s.map(x => x.value))).toEqual(['local', 'bot']);
    await page.click('#btnAddSeat');
    await page.click('#btnAddSeat');
    await expect(page.locator('#seatList .name')).toHaveText(['Rot', 'Blau', 'Grün', 'Gelb']);
    // Ludo has at most 4 seats
    await expect(page.locator('#btnAddSeat')).toBeDisabled();
    await page.locator('#seatList select').nth(2).selectOption('bot');
    // Rename a seat
    await onDialog(page, d => d.accept('Oma'), { once: true });
    await page.locator('#seatList .open').nth(1).click();
    await expect(page.locator('#seatList .name').nth(1)).toHaveText('Oma');
    // Backgammon: exactly two
    await page.click('#gamePick [data-game="backgammon"]');
    await expect(page.locator('#btnStart')).toBeDisabled();
    await expect(page.locator('#lobbyStatus')).toHaveText('Backgammon: höchstens 2 Spieler – Plätze entfernen.');
    await page.locator('#seatList li').nth(3).getByRole('button', { name: 'Gelb entfernen' }).click();
    await page.locator('#seatList li').nth(2).getByRole('button', { name: 'Grün entfernen' }).click();
    await expect(page.locator('#btnStart')).toBeEnabled();
    // Pairs: number of pairs
    await page.click('#gamePick [data-game="pairs"]');
    await page.click('#gameOpts [data-v="18"]');
    await page.reload();
    await expect(page.locator('#gamePick [aria-pressed="true"]')).toHaveText('Paare finden');
    await expect(page.locator('#gameOpts [aria-pressed="true"]')).toHaveText('18');
    await expect(page.locator('#seatList .name')).toHaveText(['Rot', 'Oma']);
    await page.click('#btnStart');
    await expect(page.locator('.pr-card')).toHaveCount(36);
  });

  test('Ludo for two at one device: roll, tap the token, the 6 rolls again, then the other player', async ({ page }) => {
    await init(page, settings({ seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    // A seed whose first roll is a 6
    const seed = await page.evaluate(() => { for (let s = 1; ; s++) if (window.BoardGames.die({ rs: s }) === 6) return s; });
    await fixSeed(page, seed);
    await page.click('#btnStart');
    await expect(page.locator('#turn')).toContainText('Rot ist dran');
    await page.click('#actions [data-move="roll"]');
    await expect(page.locator('#lastMsg')).toHaveText('Rot würfelt 6.');
    await expect(page.locator('.ld-mid .die i.on')).toHaveCount(6);
    // One token blinks (all yard tokens are equal): tap it, it goes to the start square
    await expect(page.locator('button.ld-tok')).toHaveCount(1);
    await page.click('button.ld-tok');
    const tok = page.locator('[data-tok="0:0"]');
    await expect(tok).toHaveAttribute('aria-label', 'Rot, Figur 1: Feld 1');
    expect(await tok.evaluate(e => [e.style.gridColumn, e.style.gridRow])).toEqual(['1', '5']);
    // A 6: red rolls again
    await expect(page.locator('#turn')).toContainText('Rot ist dran');
    await expect(page.locator('#actions [data-move="roll"]')).toBeVisible();
    // Play on until blue is on turn (blue sits in the opposite corner)
    for (let k = 0; k < 20 && !(await page.locator('#turn').textContent()).includes('Blau'); k++) {
      if (await page.locator('button.ld-tok').count()) await page.locator('button.ld-tok').first().click();
      else await page.click('#actions [data-move="roll"]');
    }
    await expect(page.locator('#turn')).toContainText('Blau ist dran');
    await expect(page.locator('#players li.active')).toContainText('Blau');
  });

  test('Five Dice together: keep a die, roll again, the boxes show the points, a zero box asks first', async ({ page }) => {
    await init(page, settings({ game: 'five-dice', seats: [{ kind: 'local', name: 'Ada' }, { kind: 'local', name: 'Ben' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('.fd-sheet thead th')).toHaveText(['Feld', 'Ada', 'Ben']);
    await expect(page.locator('.fd-pick')).toHaveCount(0);
    await page.click('#actions [data-move="roll"]');
    await expect(page.locator('#actions [data-move="roll"]')).toHaveText('Würfeln (2 übrig)');
    const dice = () => page.locator('.fd-dice .die').evaluateAll(els => els.map(e => e.querySelectorAll('i.on').length));
    const d1 = await dice();
    await page.locator('.fd-dice .die').first().click();
    await expect(page.locator('.fd-dice .die').first()).toHaveAttribute('aria-pressed', 'true');
    await page.click('#actions [data-move="roll"]');
    await expect(page.locator('#actions [data-move="roll"]')).toHaveText('Würfeln (1 übrig)');
    const d2 = await dice();
    expect(d2[0]).toBe(d1[0]);
    // The buttons in Ada's column show exactly what the dice give (independent count)
    const c = Array(7).fill(0); for (const v of d2) c[v]++;
    const sum = d2.reduce((a, b) => a + b, 0);
    await expect(page.locator('.fd-pick[data-cat="sixes"]')).toHaveText(String(c[6] * 6));
    await expect(page.locator('.fd-pick[data-cat="chance"]')).toHaveText(String(sum));
    await expect(page.locator('.fd-pick[data-cat="five"]')).toHaveText(Math.max(...c) === 5 ? '50' : '0');
    // Chance: points in the sheet, Ben's turn
    await page.click('.fd-pick[data-cat="chance"]');
    await expect(page.locator('#turn')).toContainText('Ben ist dran');
    await expect(page.locator('.fd-sheet tr').filter({ hasText: 'Chance' }).locator('td').first()).toHaveText(String(sum));
    await expect(page.locator('.fd-sheet tr.grand td').first()).toHaveText(String(sum));
    // A zero box asks first; cancelling keeps the box open
    await page.click('#actions [data-move="roll"]');
    const zero = page.locator('.fd-pick').filter({ hasText: /^0$/ }).first();
    if (await zero.count()) {
      const cat = await zero.getAttribute('data-cat');
      await onDialog(page, d => d.dismiss(), { once: true });
      await zero.click();
      await expect(page.locator(`.fd-pick[data-cat="${cat}"]`)).toBeVisible();
    }
  });

  test('Shifting Maze: rotate and push the tile, then walk; the next player may not push straight back', async ({ page }) => {
    await init(page, settings({ game: 'maze', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await fixSeed(page, 4242);
    await page.click('#btnStart');
    await expect(page.locator('button.mz-arrow')).toHaveCount(12);
    await expect(page.locator('#turn')).toContainText('Rot sucht:');
    const spare0 = await page.locator('.mz-tile.spare .arm').evaluateAll(a => a.map(e => e.className).sort().join());
    await page.click('#mzRotate');
    const spare1 = await page.locator('.mz-tile.spare .arm').evaluateAll(a => a.map(e => e.className).sort().join());
    // The arms turn clockwise: N→E, E→S, S→W, W→N
    const turn = s => s.split(',').map(c => 'arm a' + ((+c.slice(-1) + 1) % 4)).sort().join();
    expect(spare1).toBe(turn(spare0));
    // Push in from the top into column 2: the new top tile is the turned spare tile
    await page.click('.mz-arrow[data-at="0"]');
    const top = await page.locator('[data-cell="0,1"] .arm').evaluateAll(a => a.map(e => e.className).sort().join());
    expect(top).toBe(spare1);
    await expect(page.locator('button.mz-arrow')).toHaveCount(0);
    await expect(page.locator('button.mz-tile.can').first()).toBeVisible();
    // Stay where you are (always possible)
    await page.click('#actions button');
    await expect(page.locator('#turn')).toContainText('Blau sucht:');
    await expect(page.locator('button.mz-arrow')).toHaveCount(11);
    await expect(page.locator('.mz-arrow[data-at="6"]')).toHaveClass(/blocked/);
  });

  test('Backgammon: the opening roll is played by tapping a checker and its target', async ({ page }) => {
    await init(page, settings({ game: 'backgammon', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    const opening = await page.locator('#lastMsg').textContent();
    const m = opening.match(/Eröffnung: (\d) gegen (\d) – (Rot|Blau) beginnt\./);
    expect(m).toBeTruthy();
    expect(m[3]).toBe(+m[1] > +m[2] ? 'Rot' : 'Blau');
    await expect(page.locator('.bg-dice .die')).toHaveCount(2);
    // Tap the first movable point, then its first target
    const src = page.locator('button.bg-pt.can').first();
    const from = await src.getAttribute('data-i');
    const before = await page.locator(`.bg-pt[data-i="${from}"] .bg-ck`).count();
    await src.click();
    await expect(page.locator(`.bg-pt[data-i="${from}"]`)).toHaveClass(/sel/);
    await page.locator('button.bg-pt.target').first().click();
    await expect(page.locator(`.bg-pt[data-i="${from}"] .bg-ck`)).toHaveCount(Math.min(5, before - 1));
    await expect(page.locator('.bg-dice .die.used')).toHaveCount(1);
  });

  test('Wall Run: place a wall at a crossing (tap again to rotate), the wall count goes down', async ({ page }) => {
    await init(page, settings({ game: 'walls', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('#players li').first()).toContainText('10 Mauern');
    await expect(page.locator('button.wl-cell')).toHaveCount(3);
    await page.click('.wl-mode [data-mode="wall"]');
    await expect(page.locator('.wl-x')).toHaveCount(64);
    await page.click('.wl-x[data-x="3,3"]');
    await expect(page.locator('.wl-wall.preview.h')).toHaveCount(1);
    await page.click('.wl-x[data-x="3,3"]');
    await expect(page.locator('.wl-wall.preview.v')).toHaveCount(1);
    await page.getByRole('button', { name: 'Mauer setzen' }).click();
    await expect(page.locator('.wl-wall:not(.preview)')).toHaveCount(1);
    expect(await page.locator('.wl-wall:not(.preview)').evaluate(e => [e.style.gridColumn, e.style.gridRow])).toEqual(['8', '7 / span 3']);
    await expect(page.locator('#players li').first()).toContainText('9 Mauern');
    await expect(page.locator('#turn')).toContainText('Blau ist dran');
    // Blue moves: a step down
    await page.click('[data-cell="1,4"]');
    await expect(page.locator('[data-cell="1,4"] .wl-pawn')).toHaveAttribute('data-c', 'blue');
  });

  test('Checkers: tap a piece and its target, the other player must capture and taps the stops of a double jump', async ({ page }) => {
    await init(page, settings({ game: 'checkers', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('#players li').first()).toContainText('12 Steine');
    await expect(page.locator('button.ck-sq.from')).toHaveCount(4);
    await page.click('.ck-sq[data-sq="c3"]');
    await expect(page.locator('.ck-sq[data-sq="c3"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('button.ck-sq.to')).toHaveCount(2);
    await page.click('.ck-sq[data-sq="d4"]');
    await expect(page.locator('.ck-sq[data-sq="d4"] .ck-pc')).toHaveAttribute('data-c', 'red');
    await expect(page.locator('#lastMsg')).toHaveText('Rot zieht c3–d4.');
    await expect(page.locator('#turn')).toContainText('Blau ist dran');
    // Set up a double jump for blue: f6 over e5 and c3 … through the page's own rules
    await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('board-games.game.v1'));
      const at = n => (8 - Number(n[1])) * 8 + n.charCodeAt(0) - 97;
      st.state.b = new Array(64).fill(0);
      for (const [n, v] of [['f6', -1], ['e5', 1], ['c3', 1], ['h2', 1], ['a7', -1]]) st.state.b[at(n)] = v;
      localStorage.setItem('board-games.game.v1', JSON.stringify(st));
    });
    await page.reload();
    await page.click('#btnResume');
    await expect(page.locator('#turn')).toContainText('Schlagen ist Pflicht');
    await expect(page.locator('button.ck-sq.from')).toHaveCount(1);
    await page.click('.ck-sq[data-sq="f6"]');
    await page.click('.ck-sq[data-sq="d4"]');
    // Only one way on: played at once
    await expect(page.locator('#lastMsg')).toHaveText('Blau schlägt 2: f6–b2.');
    await expect(page.locator('#players li').first()).toContainText('1 Stein');
  });

  test('Mill: place stones, a mill asks which stone to take', async ({ page }) => {
    await init(page, settings({ game: 'mill', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('#players li').first()).toContainText('9 zu setzen · 0 im Spiel');
    await expect(page.locator('button.ml-pt.to')).toHaveCount(24);
    for (const p of ['a7', 'b6', 'd7', 'd6']) await page.click(`.ml-pt[data-pt="${p}"]`);
    await expect(page.locator('#players li').nth(1)).toContainText('7 zu setzen · 2 im Spiel');
    // g7 closes a7-d7-g7: blue's b6 and d6 can be taken
    await page.click('.ml-pt[data-pt="g7"]');
    await expect(page.locator('#turn')).toContainText('Mühle!');
    await expect(page.locator('button.ml-pt.x')).toHaveCount(2);
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.locator('button.ml-pt.x')).toHaveCount(0);
    await page.click('.ml-pt[data-pt="g7"]');
    await page.getByRole('button', { name: 'd6: Stein von Blau wegnehmen' }).click();
    await expect(page.locator('#lastMsg')).toHaveText('Rot setzt auf g7. Mühle – d6 ist weg.');
    await expect(page.locator('.ml-pt[data-pt="d6"] .ml-st')).toHaveCount(0);
    await expect(page.locator('#players li').nth(1)).toContainText('7 zu setzen · 1 im Spiel');
  });

  test('Go: on 9 × 9 one tap places, on 13 × 13 a second tap; capture, pass, two passes count', async ({ page }) => {
    await init(page, settings({ game: 'go', seats: [{ kind: 'local' }, { kind: 'local' }], opts: { go: { size: 13 } } }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('.go-pt')).toHaveCount(169);
    await page.click('.go-pt[data-pt="G7"]');
    await expect(page.locator('.go-pt.ghost')).toHaveCount(1);
    await page.click('.go-pt[data-pt="G7"]');
    await expect(page.locator('#lastMsg')).toHaveText('Rot setzt auf G7.');
    await expect(page.locator('#players li').nth(1)).toContainText('Komi 7,5');
    await page.click('.go-pt[data-pt="A1"]');
    await page.getByRole('button', { name: 'Setzen', exact: true }).click();
    await expect(page.locator('.go-pt[data-pt="A1"] .go-st')).toHaveAttribute('data-c', 'blue');
    await page.getByRole('button', { name: 'Passen' }).click();
    await expect(page.locator('#turn')).toContainText('Der andere hat gepasst');
    await page.getByRole('button', { name: 'Passen' }).click();
    // Red: 1 stone; the empty board touches both colours → nothing else. Blue: 1 + 7.5
    await expect(page.locator('#overText')).toHaveText('Blau gewinnt! Punkte: Rot 1 : Blau 8,5');
    // 9 × 9: a single tap places
    await page.goto(URL_);
    await page.click('#gamePick [data-game="go"]');
    await page.click('#gameOpts [data-v="9"]');
    await page.click('#btnStart');
    await page.click('.go-pt[data-pt="E5"]');
    await expect(page.locator('.go-pt[data-pt="E5"] .go-st')).toHaveAttribute('data-c', 'red');
  });

  test('Dominoes: tapping a tile plays it; a tile that fits both ends asks for the end', async ({ page }) => {
    await init(page, settings({ game: 'domino', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    const first = page.locator('button.dm-tile').first();
    const tile = await first.getAttribute('data-tile');
    await first.click();
    await expect(page.locator('.dm-line .dm-tile')).toHaveCount(1);
    await expect(page.locator(`.dm-hand [data-tile="${tile}"]`)).toHaveCount(0);
    await expect(page.locator('#lastMsg')).toContainText(tile.replace('-', ' | '));
    // A saved game with a tile that fits both ends (line 3|5, tile 3-5): choose the end
    await page.evaluate(() => {
      const st = window.BoardGames.games.domino.setup(2, 1);
      st.line = [[3, 5]]; st.turn = 0; st.hands = [['3-5', '0-0'], ['1-1', '2-2']]; st.stock = [];
      localStorage.setItem('board-games.game.v1', JSON.stringify({ v: 1, game: 'domino', opts: {}, seats: [{ kind: 'local', name: '' }, { kind: 'local', name: '' }], state: st, round: 1, tally: null, counted: 0, tallyKey: '' }));
    });
    await page.reload();
    await page.click('#btnResume');
    await page.click('.dm-hand [data-tile="3-5"]');
    await expect(page.locator('#turn')).toContainText('Wo anlegen?');
    await expect(page.locator('.dm-end')).toHaveText(['Links anlegen', 'Rechts anlegen']);
    await page.getByRole('button', { name: 'Links anlegen' }).click();
    await expect(page.locator('.dm-line .dm-tile')).toHaveCount(2);
    expect(await page.locator('.dm-line .dm-tile').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).toEqual(['Stein 5 zu 3', 'Stein 3 zu 5']);
    // Blue cannot play and the stock is empty: pass
    await expect(page.locator('#actions')).toHaveText('Passen');
  });

  test('Pairs alone: a pair stays open, a miss turns back by itself, the tries count', async ({ page }) => {
    await init(page, settings({ game: 'pairs', seats: [{ kind: 'local' }], opts: { pairs: { pairs: 8 } } }));
    await page.goto(URL_);
    await fixSeed(page, 99);
    const cards = await page.evaluate(() => window.BoardGames.games.pairs.setup(1, 99, { pairs: 8 }, 0).cards);
    await page.click('#btnStart');
    await expect(page.locator('.pr-card')).toHaveCount(16);
    const mate = cards.indexOf(cards[0], 1);
    await page.click('.pr-card[data-i="0"]');
    await expect(page.locator('.pr-card[data-i="0"]')).toHaveClass(/open/);
    await page.click(`.pr-card[data-i="${mate}"]`);
    await expect(page.locator('#lastMsg')).toHaveText('Rot findet ein Paar!');
    await expect(page.locator('.pr-card[data-i="0"]')).toHaveClass(/gone/);
    // A miss: two different cards
    const a = cards.findIndex((c, i) => i !== 0 && i !== mate), b = cards.findIndex((c, i) => i !== 0 && i !== mate && c !== cards[a]);
    await page.click(`.pr-card[data-i="${a}"]`);
    await page.click(`.pr-card[data-i="${b}"]`);
    await expect(page.locator('#lastMsg')).toHaveText('Kein Paar.');
    await expect(page.locator(`.pr-card[data-i="${a}"]`)).not.toHaveClass(/open/, { timeout: 5000 });
    await expect(page.locator('#players li')).toContainText('2 Versuche');
  });

  test('Pairs: the board does not move when the Continue button comes and goes', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await init(page, settings({ speed: 'slow', game: 'pairs', seats: [{ kind: 'local' }, { kind: 'local' }], opts: { pairs: { pairs: 12 } } }));
    await page.goto(URL_);
    await fixSeed(page, 99);
    const cards = await page.evaluate(() => window.BoardGames.games.pairs.setup(2, 99, { pairs: 12 }, 0).cards);
    await page.click('#btnStart');
    const box = () => page.locator('.pr-grid').boundingBox();
    const start = await box();
    await page.click('.pr-card[data-i="0"]');
    expect(await box()).toEqual(start);
    await page.click(`.pr-card[data-i="${cards.findIndex(c => c !== cards[0])}"]`);
    await expect(page.locator('#actions')).toHaveText('Weiter');
    expect(await box()).toEqual(start);
    await page.click('#actions button');
    await expect(page.locator('#actions button')).toHaveCount(0);
    expect(await box()).toEqual(start);
  });

  test('a game on this device is saved and continues after a reload', async ({ page }) => {
    await init(page, settings({ game: 'walls', seats: [{ kind: 'local' }, { kind: 'local' }] }));
    await page.goto(URL_);
    await expect(page.locator('#btnResume')).toBeHidden();
    await page.click('#btnStart');
    await page.click('[data-cell="7,4"]');
    await expect(page.locator('#turn')).toContainText('Blau ist dran');
    await page.reload();
    await expect(page.locator('#btnResume')).toHaveText('Weiterspielen: Mauerlauf');
    await page.click('#btnResume');
    await expect(page.locator('[data-cell="7,4"] .wl-pawn')).toHaveAttribute('data-c', 'red');
    await expect(page.locator('#turn')).toContainText('Blau ist dran');
    // Leaving keeps it, a new game asks first
    await onDialog(page, d => d.accept());
    await page.click('#btnLeave');
    await expect(page.locator('#btnResume')).toBeVisible();
    await page.click('#btnStart');
    await expect(page.locator('[data-cell="7,4"] .wl-pawn')).toHaveCount(0);
  });

  test('computer opponents play on their own and the result shows the winner', async ({ page }) => {
    test.setTimeout(60000);
    await init(page, settings({ game: 'walls', seats: [{ kind: 'bot' }, { kind: 'bot' }] }));
    await page.goto(URL_);
    await page.click('#btnStart');
    await expect(page.locator('#over')).toBeVisible({ timeout: 40000 });
    await expect(page.locator('#overText')).toHaveText(/^(Rot|Blau) gewinnt!$/);
    // Slow computer, so the first move can be seen
    await openSettings(page);
    await page.selectOption('#optSpeed', 'slow');
    await closeMenu(page);
    await page.click('#btnAgain');
    await expect(page.locator('#over')).toBeHidden();
    // The other seat begins the second game
    await expect(page.locator('#players li.active')).toContainText('Blau');
  });

  test('every board is accessible (light and dark, during play)', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto(URL_);
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const game of ['ludo', 'domino', 'five-dice', 'maze', 'backgammon', 'walls', 'pairs', 'checkers', 'mill', 'go']) {
        await page.evaluate(([g]) => { localStorage.clear(); localStorage.setItem('board-games.settings.v1', JSON.stringify({ speed: 'slow', game: g, seats: [{ kind: 'local' }, { kind: 'local' }] })); }, [game]);
        await page.goto(URL_);
        await page.click('#btnStart');
        // One step into the game so selections and highlights show
        const roll = page.locator('#actions [data-move="roll"]');
        if (await roll.count()) await roll.click();
        if (game === 'walls') { await page.click('.wl-mode [data-mode="wall"]'); await page.click('.wl-x[data-x="2,2"]'); }
        if (game === 'pairs') await page.click('.pr-card[data-i="0"]');
        if (game === 'checkers') await page.click('.ck-sq[data-sq="c3"]');
        if (game === 'mill') await page.click('.ml-pt[data-pt="d7"]');
        const r = await axe(page).analyze();
        expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`), `${game} ${scheme}`).toEqual([]);
      }
    }
  });
});

/* ---------------- Several devices ---------------- */
async function phone(browser, baseURL, opts = {}) {
  const context = await browser.newContext({ baseURL, locale: 'de-DE', serviceWorkers: 'allow', ...opts });
  const page = await context.newPage();
  await privateClipboard(page);
  const problems = [];
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(baseURL) && !/^(data|blob):/.test(u)) problems.push(`external request: ${u}`); });
  return { context, page, problems };
}
/** Host invites one guest by copied codes */
async function invite(host, guest) {
  await host.click('#btnInvite');
  await expect(host.locator('#qrOffer')).toHaveAttribute('data-text', /#join=O1~/);
  await host.click('#btnCopyOffer');
  const link = await clipboardText(host);
  await openDetails(guest, 'Spiel-Code von Hand eingeben');
  await guest.fill('#offerIn', link);
  await guest.click('#btnOfferIn');
  await expect(guest.locator('#qrAnswer')).toHaveAttribute('data-text', /^A1~/);
  await guest.click('#btnCopyAnswer');
  const reply = await clipboardText(guest);
  await openDetails(host, 'Antwort-Code von Hand eingeben');
  await host.fill('#answerIn', reply);
  await host.click('#btnAnswerIn');
  await expect(host.locator('#scrLobby')).toBeVisible({ timeout: 15000 });
  await expect(guest.locator('#scrWait')).toBeVisible({ timeout: 15000 });
}

test('a phone joins the tablet: everyone sees the whole board, only the player on turn can move, a phone that leaves is replaced', async ({ page: host, browser, baseURL }) => {
  test.setTimeout(90000);
  await init(host, settings({ game: 'five-dice', seats: [{ kind: 'local', name: 'Ada' }] }));
  const g = await phone(browser, baseURL);
  await init(g.page, settings({ name: 'Ben' }));
  await host.goto(URL_);
  await g.page.goto(URL_);
  await invite(host, g.page);
  await expect(host.locator('#seatList .name')).toHaveText(['Ada', 'Ben']);
  await expect(host.locator('#seatList li').nth(1)).toContainText('Handy');
  await expect(g.page.locator('#waitGame')).toHaveText('Spiel: Fünf Würfel');
  await expect(g.page.locator('#waitPlayers li')).toHaveCount(2);
  await expect(g.page.locator('#waitPlayers li').nth(1)).toContainText('Ben (Du spielst Blau)');
  // The host switches the game: the phone follows
  await host.click('#gamePick [data-game="walls"]');
  await expect(g.page.locator('#waitGame')).toHaveText('Spiel: Mauerlauf');
  await host.click('#btnStart');
  await expect(g.page.locator('#scrPlay')).toBeVisible();
  // Red (tablet) on turn: the phone shows the board but cannot move
  await expect(g.page.locator('#turn')).toContainText('Ada ist dran');
  await expect(g.page.locator('button.wl-cell')).toHaveCount(0);
  await host.click('[data-cell="7,4"]');
  await expect(g.page.locator('[data-cell="7,4"] .wl-pawn')).toHaveAttribute('data-c', 'red');
  await expect(g.page.locator('#turn')).toContainText('Du bist dran');
  await expect(host.locator('button.wl-cell')).toHaveCount(0);
  // The phone places a wall – the tablet sees it
  await g.page.click('.wl-mode [data-mode="wall"]');
  await g.page.click('.wl-x[data-x="5,4"]');
  await g.page.getByRole('button', { name: 'Mauer setzen' }).click();
  await expect(host.locator('.wl-wall:not(.preview)')).toHaveCount(1);
  await expect(host.locator('#players li').nth(1)).toContainText('9 Mauern');
  await expect(host.locator('#turn')).toContainText('Ada ist dran');
  // The phone leaves: the computer plays on for Ben
  await onDialog(g.page, d => d.accept());
  await g.page.click('#btnLeave');
  await expect(g.page.locator('#scrLobby')).toBeVisible();
  await host.click('[data-cell="6,4"]');
  await expect(host.locator('#players li').nth(1).locator('.sr-only')).toHaveText('Computer');
  await expect(host.locator('#turn')).toContainText('Ada ist dran', { timeout: 10000 });
  expect(g.problems).toEqual([]);
  await g.context.close();
});

/* ---------------- WebMCP ---------------- */
test('WebMCP: get_game and play_move for the human on turn', async ({ page }) => {
  await page.addInitScript(() => {
    const tools = [];
    Object.defineProperty(Document.prototype, 'modelContext', { configurable: true, get: () => ({
      registerTool: tool => { tools.push(tool); return Promise.resolve(); } }) });
    window.__call = (name, input) => tools.find(t => t.name === name).execute(input).then(r => ({ ok: true, r: JSON.parse(JSON.stringify(r)) }), e => ({ ok: false, e: e.message }));
  });
  await init(page, settings({ speed: 'slow', game: 'five-dice', seats: [{ kind: 'local' }, { kind: 'bot' }] }));
  await page.goto(URL_);
  let r = await page.evaluate(() => window.__call('board_games_get_game', {}));
  expect(r.r).toMatchObject({ phase: 'lobby', game: 'five-dice' });
  expect(r.r.games.map(x => x.id)).toEqual(['ludo', 'domino', 'five-dice', 'maze', 'backgammon', 'walls', 'pairs', 'checkers', 'mill', 'go']);
  r = await page.evaluate(() => window.__call('board_games_play_move', { index: 0 }));
  expect(r).toEqual({ ok: false, e: 'No game is running.' });
  await page.click('#btnStart');
  r = await page.evaluate(() => window.__call('board_games_get_game', {}));
  expect(r.r).toMatchObject({ phase: 'playing', game: 'five-dice', seat_on_turn: 0, you_may_move_for_seat: 0 });
  expect(r.r.players[1]).toMatchObject({ seat: 1, colour: 'blue', kind: 'computer', on_turn: false });
  expect(r.r.legal_moves).toEqual([{ index: 0, move: 'Roll all five dice' }]);
  r = await page.evaluate(() => window.__call('board_games_play_move', { index: 0 }));
  expect(r.r.done).toBe('Roll all five dice');
  const dice = r.r.game.table.dice;
  expect(dice).toHaveLength(5);
  // The dice in the app are the ones the agent read
  expect(await page.locator('.fd-dice .die').evaluateAll(els => els.map(e => e.querySelectorAll('i.on').length))).toEqual(dice);
  const chance = r.r.game.legal_moves.find(m => /in Chance$/.test(m.move));
  expect(chance.move).toBe(`Score ${dice.reduce((a, b) => a + b, 0)} in Chance`);
  r = await page.evaluate(i => window.__call('board_games_play_move', { index: i }), chance.index);
  expect(r.ok).toBe(true);
  await expect(page.locator('.fd-sheet tr').filter({ hasText: 'Chance' }).locator('td').first()).toHaveText(String(dice.reduce((a, b) => a + b, 0)));
  // Now the computer is on turn: no moves for the agent
  r = await page.evaluate(() => window.__call('board_games_play_move', { index: 0 }));
  expect(r).toEqual({ ok: false, e: 'No human at this device is on turn right now.' });
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('lobby, colours, game texts and results in English', async ({ page }) => {
    await init(page, settings({ game: 'pairs', seats: [{ kind: 'local' }, { kind: 'local' }], opts: { pairs: { pairs: 8 } } }));
    await page.goto(URL_);
    await expect(page.locator('#gamePick button')).toHaveText(['Ludo', 'Dominoes', 'Five Dice', 'Shifting Maze', 'Backgammon', 'Wall Run', 'Pairs', 'Checkers', 'Mill', 'Go']);
    await expect(page.locator('#seatList .name')).toHaveText(['Red', 'Blue']);
    await expect(page.locator('#gameOpts legend')).toHaveText('Pairs');
    await page.click('#btnStart');
    await expect(page.locator('#turn')).toContainText('Red’s turn');
    await expect(page.locator('#turn')).toContainText('Turn over two cards');
    await expect(page.locator('#players li').first()).toContainText('0 pairs');
  });
});
