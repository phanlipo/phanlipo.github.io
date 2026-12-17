// Zauberwürfel: the cube model (notation, turns, scrambles), both solvers (3×3 two-phase, 2×2 optimal), undoing
// the history on 4×4/5×5, and the page: levels with their looks, turning by pad, keyboard and dragging, undo/redo,
// hints with the arrow, playing the solution to the end, best times, persistence and English.
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
for (const f of ['cube.js', 'solver.js']) vm.runInContext(readFileSync(new URL(`../puzzle-cube/${f}`, import.meta.url), 'utf8'), ctx);
const P = ctx.PuzzleCube, S = ctx.CubeSolver;

// Written down independently of cube.js: a face is solved when all its n² stickers match
const solvedIndep = (state, n) => [0, 1, 2, 3, 4, 5].every(f => [...state.slice(f * n * n, (f + 1) * n * n)].every(x => x === state[f * n * n]));
const run = (n, text, from = P.solved(n)) => P.applyAll(from, n, P.parseList(text, n).moves);
// Seeded random numbers, so a failure can be repeated
const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const LS = 'puzzle-cube.game.v1';

test.describe('model', () => {
  test('notation: every layer turn of 2×2 to 5×5 reads back as itself', () => {
    for (const n of [2, 3, 4, 5]) for (let a = 0; a < 3; a++) for (let l = 0; l < n; l++) for (const q of [1, -1, 2]) {
      const nm = P.name({ a, l, q }, n), m = P.parse(nm, n);
      expect(m, `${n} ${nm}`).toBeTruthy();
      expect([m.a, m.l, P.normQ(m.q)], nm).toEqual([a, l, q]);
    }
    expect(P.parse('M', 4)).toBeNull();
    expect(P.parse('3R', 3)).toBeNull();
    expect(P.parse('X', 3)).toBeNull();
    expect(P.parseList("R U2 x", 3).error).toBe('x');
  });

  test('turns go the usual way round', () => {
    const n = 3, idx = (f, r, c) => f * 9 + r * 3 + c;
    // R (clockwise seen from the right) lifts the front's right column onto the top
    let s = run(n, 'R');
    expect([0, 1, 2].map(r => s[idx(0, r, 2)])).toEqual([2, 2, 2]);
    // U (clockwise seen from above) moves the front's top row to the left side
    s = run(n, 'U');
    expect([0, 1, 2].map(c => s[idx(4, 0, c)])).toEqual([2, 2, 2]);
    // F moves the top's bottom row to the right side
    s = run(n, 'F');
    expect([0, 1, 2].map(r => s[idx(1, r, 0)])).toEqual([0, 0, 0]);
    // L, D, B are the mirror images: L brings the top's left column to the front
    s = run(n, 'L');
    expect([0, 1, 2].map(r => s[idx(2, r, 0)])).toEqual([0, 0, 0]);
    s = run(n, 'D');
    expect([0, 1, 2].map(c => s[idx(1, 2, c)])).toEqual([2, 2, 2]);
    s = run(n, 'B');
    expect([0, 1, 2].map(r => s[idx(4, r, 0)])).toEqual([0, 0, 0]);
    // M turns like L, E like D, S like F: R M' L' turns the whole cube like R (every face one colour, but moved)
    for (const w of ["R M' L'", "U E' D'", "F S B'"]) {
      const c = run(n, w);
      expect(solvedIndep(c, n), w).toBe(true);
      expect([...c], w).not.toEqual([...P.solved(n)]);
    }
    expect(solvedIndep(run(n, "R M L'"), n)).toBe(false);
  });

  test('known identities: four quarter turns, the sexy move six times, 2R on 4×4 and the checkerboard', () => {
    for (const n of [2, 3, 4, 5]) for (const f of 'RLUDFB') expect([...run(n, `${f} ${f} ${f} ${f}`)]).toEqual([...P.solved(n)]);
    expect([...run(3, "R U R' U' ".repeat(6))]).toEqual([...P.solved(3)]);
    expect(solvedIndep(run(3, "R U R' U' ".repeat(3)), 3)).toBe(false);
    expect([...run(4, "2R 2R' 3U2 3U2")]).toEqual([...P.solved(4)]);
    // M2 E2 S2: every face a checkerboard of its own and the opposite colour
    const s = run(3, 'M2 E2 S2');
    for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) expect(s[f * 9 + i]).toBe(i % 2 ? P.OPP[f] : f);
  });

  test('simplify merges and cancels turns on one axis', () => {
    const l = P.parseList("R L R' U U F2 F2", 3).moves;
    expect(P.simplify(l).map(m => P.name(m, 3)).join(' ')).toBe('L U2');
    for (const n of [4, 5]) {
      const r = rng(n), h = P.scramble(n, 60, r).concat(P.scramble(n, 30, r));
      const st = P.applyAll(P.solved(n), n, h), back = P.reverseSolution(h);
      expect(back.length).toBeLessThanOrEqual(90);
      expect(solvedIndep(P.applyAll(st, n, back), n)).toBe(true);
    }
  });

  test('scrambles: right length, not solved, 3×3 only face turns', () => {
    const r = rng(7);
    for (const lvl of P.LEVELS) {
      const { n, scramble } = P.LEVEL[lvl];
      for (let k = 0; k < 20; k++) {
        const s = P.scramble(n, scramble, r);
        expect(s).toHaveLength(scramble);
        expect(solvedIndep(P.applyAll(P.solved(n), n, s), n)).toBe(false);
        if (n === 3) expect(s.every(m => m.l !== 1)).toBe(true);
        for (let i = 1; i < s.length; i++) expect(s[i].a === s[i - 1].a && s[i].l === s[i - 1].l).toBe(false);
      }
    }
  });
});

test.describe('solvers', () => {
  test('cubie moves derived from the sticker model agree with it', () => {
    const r = rng(11), id = [0, 1, 2, 3, 4, 5];
    for (let k = 0; k < 100; k++) {
      let st = P.solved(3), c = S.identity();
      for (let i = 0; i < 25; i++) { const m = Math.floor(r() * 18); st = P.apply(st, 3, S.moveOf(m)); c = S.applyMove(c, m); }
      expect(JSON.stringify(S.toCubies(st, 3, id))).toBe(JSON.stringify(c));
    }
  });

  test('3×3: the two-phase solver solves random cubes in at most 22 turns', () => {
    const r = rng(42);
    for (let k = 0; k < 12; k++) {
      const st = P.applyAll(P.solved(3), 3, P.scramble(3, 30, r));
      const res = S.solve(st, 3, { timeLimit: 300 });
      expect(res.error).toBeUndefined();
      expect(res.moves.length).toBeLessThanOrEqual(22);
      expect(solvedIndep(P.applyAll(st, 3, res.moves), 3)).toBe(true);
    }
  });

  test('3×3: superflip, a cube with turned middle layers and a solved cube', () => {
    // Superflip (all edges flipped in place) – known to need 20 turns
    const flip = run(3, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
    const res = S.solve(flip, 3, { timeLimit: 2000 });
    expect(solvedIndep(P.applyAll(flip, 3, res.moves), 3)).toBe(true);
    expect(res.moves.length).toBeGreaterThanOrEqual(20);
    // Middle layers move the centres: the solution is read relative to them
    const mid = run(3, "M E' S R U2 M2 F");
    const r2 = S.solve(mid, 3);
    expect(solvedIndep(P.applyAll(mid, 3, r2.moves), 3)).toBe(true);
    expect(S.solve(P.solved(3), 3).moves).toEqual([]);
  });

  test('3×3 and 2×2: impossible stickers are refused', () => {
    const s3 = P.solved(3); [s3[0], s3[9]] = [s3[9], s3[0]];
    expect(S.solve(s3, 3).error).toBe('invalid');
    // a single flipped edge (UF stickers swapped)
    const e = P.solved(3), u = 7, f = 2 * 9 + 1; [e[u], e[f]] = [e[f], e[u]];
    expect(S.solve(e, 3).error).toBe('invalid');
    // a single twisted corner on 2×2 (URF stickers rotated)
    const c = P.solved(2), a = 3, b = 4 + 0, d = 8 + 1; [c[a], c[b], c[d]] = [c[b], c[d], c[a]];
    expect(S.solve(c, 2).error).toBe('invalid');
    expect(S.solve(P.solved(4), 4).error).toBe('size');
  });

  test('2×2: optimal – never more than 11 turns, never longer than the scramble', () => {
    const r = rng(3);
    for (let k = 0; k < 25; k++) {
      const scr = P.scramble(2, 1 + (k % 12), r);
      const st = P.applyAll(P.solved(2), 2, scr);
      const res = S.solve(st, 2);
      expect(res.moves.length).toBeLessThanOrEqual(Math.min(11, P.simplify(scr).length));
      expect(solvedIndep(P.applyAll(st, 2, res.moves), 2)).toBe(true);
    }
    // R U R' U' needs 4 turns (no shorter way back)
    expect(S.solve(run(2, "R U R' U'"), 2).moves).toHaveLength(4);
  });
});

/* ---------- Page ---------- */
const ready = page => page.waitForFunction(() => window.__cube && window.__cube.game());
const game = page => page.evaluate(() => { const g = window.__cube.game(); return { level: g.level, n: g.n, moves: g.moves.length, done: g.done, hints: g.hints, solved: window.__cube.P.isSolved(g.state, g.n) }; });
// Fixed scramble so the tests know the cube. Written before the page's scripts run on the next load (once):
// the page saves its own game when it is left, which would overwrite a value set from outside
let token = 0;
async function setGame(page, level, scramble, extra = {}) {
  await page.addInitScript(([k, v, tok]) => {
    if (sessionStorage.getItem(tok)) return;
    sessionStorage.setItem(tok, '1');
    localStorage.setItem(k, JSON.stringify(v));
  }, [LS, { level, scramble, moves: '', redo: '', elapsed: 0, hints: 0, ...extra }, `setGame${++token}`]);
  await page.reload();
  await ready(page);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/puzzle-cube/');
    await ready(page);
  });

  test('starts scrambled on medium 3×3 and turns with the pad and the keyboard', async ({ page }) => {
    let g = await game(page);
    expect(g).toMatchObject({ level: 'medium', n: 3, moves: 0, done: false, solved: false });
    await expect(page.locator('#lvlName')).toHaveText('Mittel · 3×3');
    await expect(page.locator('#status')).toHaveText('Ziehe an einer Reihe, um sie zu drehen.');
    await setGame(page, 'medium', "R U");
    await page.click('#btnPad');
    await expect(page.locator('#padGrid button')).toHaveCount(12);
    await expect(page.locator('#padGrid button[data-mv="U\'"]')).toHaveAttribute('aria-label', 'Oben, gegen den Uhrzeigersinn');
    await page.click('#padGrid button[data-mv="U\'"]');
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    // keyboard: Shift+R = R'
    await page.locator('#cv').focus();
    await page.keyboard.press('Shift+R');
    await page.waitForFunction(() => window.__cube.game().done);
    await expect(page.locator('#status')).toHaveText(/^Gelöst in 0:0\d mit 2 Zügen – neue Bestzeit!$/);
    await expect(page.locator('#doneActions')).toBeVisible();
    await expect(page.locator('#btnHint')).toBeDisabled();
    const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('puzzle-cube.stats.v1')));
    expect(stats.medium).toMatchObject({ solved: 1, bestMoves: 2 });
    await page.click('#btnAgain');
    expect(await game(page)).toMatchObject({ moves: 0, done: false, solved: false });
  });

  test('undo and redo, also with Ctrl+Z, and the state survives a reload', async ({ page }) => {
    await setGame(page, 'medium', "F");
    await page.click('#btnPad');
    for (const mv of ['R', 'U', "R'"]) await page.click(`#padGrid button[data-mv="${mv}"]`);
    await expect(page.locator('#moveCount')).toHaveText('3 Züge');
    await page.click('#btnUndo');
    await expect(page.locator('#moveCount')).toHaveText('2 Züge');
    await page.locator('#cv').focus();
    await page.keyboard.press('Control+z');
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    await expect(page.locator('#btnRedo')).toBeEnabled();
    await page.click('#btnRedo');
    await expect(page.locator('#moveCount')).toHaveText('2 Züge');
    const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
    expect(stored).toMatchObject({ scramble: 'F', moves: 'R U', redo: "R'" });
    await page.reload();
    await ready(page);
    await expect(page.locator('#moveCount')).toHaveText('2 Züge');
    // a new move drops what could be redone
    await page.click('#btnPad');
    await page.click('#padGrid button[data-mv="D"]');
    await expect(page.locator('#btnRedo')).toBeDisabled();
  });

  test('hint shows the arrow and the move; the solution plays to the end and is no best time', async ({ page }) => {
    await setGame(page, 'medium', "R U F' L2 D B'");
    await page.click('#btnHint');
    await expect(page.locator('#status')).toHaveText(/^Tipp: \S+ – siehe Pfeil\.$/, { timeout: 15000 });
    expect(await page.evaluate(() => !!window.__cube.view().hint)).toBe(true);
    expect((await game(page)).hints).toBe(1);
    await page.click('#btnSolution');
    await expect(page.locator('#solPanel')).toBeVisible();
    const n = await page.locator('#solMoves span:not(.sr-only)').count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(22);
    await page.click('#btnStep');
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    await expect(page.locator('#solMoves span:not(.sr-only)')).toHaveCount(n - 1);
    await page.click('#btnPlay');
    await page.waitForFunction(() => window.__cube.game().done, null, { timeout: 30000 });
    await expect(page.locator('#status')).toHaveText(/^Gelöst in .* \(mit Hilfe\)\.$/);
    const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('puzzle-cube.stats.v1')));
    expect(stats.medium.solved).toBe(1);
    expect(stats.medium.best).toBeNull();
    expect(stats.medium.bestMoves).toBeNull();
  });

  test('2×2 hint comes from the optimal solver, 4×4 from undoing the history', async ({ page }) => {
    await setGame(page, 'easy', "R U R' U'");
    await page.click('#btnSolution');
    await expect(page.locator('#solMoves span:not(.sr-only)')).toHaveCount(4, { timeout: 15000 });
    await setGame(page, 'hard', "2R U 3F'");
    await expect(page.locator('#lvlName')).toHaveText('Schwer · 4×4');
    await page.click('#btnSolution');
    await expect(page.locator('#solMoves')).toHaveText('Noch 3 Züge bis zum Ziel:2B′U′2R′');
    // the pad offers the inner layer on 4×4
    await page.click('#btnPad');
    await page.click('#layerSeg button:has-text("2. Schicht")');
    await expect(page.locator('#padGrid button[data-mv="2R"]')).toBeVisible();
    await page.click('#padGrid button[data-mv="2R"]');
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    await expect(page.locator('#solMoves span:not(.sr-only)')).toHaveCount(4);
  });

  test('levels: the dialog shows all five looks, switching asks once there are moves', async ({ page }) => {
    await page.click('#btnLevel');
    const tiles = page.locator('#levels button');
    await expect(tiles).toHaveCount(5);
    await expect(tiles.nth(0)).toContainText('Einstieg3×3 · Pastell4 Züge gemischt');
    await expect(tiles.nth(4)).toContainText('Profi5×5 · Metall');
    await expect(page.locator('#levels button[aria-pressed="true"]')).toHaveAttribute('data-level', 'medium');
    await tiles.nth(4).click();
    await expect(page.locator('#lvlName')).toHaveText('Profi · 5×5');
    expect(await game(page)).toMatchObject({ level: 'expert', n: 5, moves: 0 });
    expect(await page.evaluate(() => window.__cube.view().stickers.length)).toBe(150);
    expect(await page.evaluate(() => window.__cube.view().style.colors[0])).toBe('#f5f5f5');
    // with a move made the switch needs a confirmation
    await page.click('#btnPad');
    await page.click('#padGrid button[data-mv="R"]');
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnScramble');
    expect((await game(page)).moves).toBe(1);
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnLevelMenu');
    await page.click('#btnLevelMenu');
    await page.locator('#levels button[data-level="intro"]').click();
    await expect(page.locator('#lvlName')).toHaveText('Einstieg · 3×3');
    expect(await game(page)).toMatchObject({ level: 'intro', n: 3, moves: 0 });
    const g = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
    expect(g.scramble.split(' ')).toHaveLength(4);
  });

  test('dragging a row on the cube turns that layer', async ({ page }) => {
    await setGame(page, 'medium', 'U2');
    // Drag the front's right column (F row 1, col 2 → sticker 2·9+5) upwards: that is R
    const box = await page.locator('#cv').boundingBox();
    const at = s => page.evaluate(s => window.__cube.view().stickerPoint(s), s);
    const from = await at(2 * 9 + 5), to = await at(2 * 9 + 2);
    await page.mouse.move(box.x + from.x, box.y + from.y);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(box.x + from.x + (to.x - from.x) * k / 4, box.y + from.y + (to.y - from.y) * k / 4);
    await page.mouse.up();
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
    const mv = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).moves, LS);
    expect(['R', 'R2']).toContain(mv);
    // dragging next to the cube only turns the view
    await page.mouse.move(box.x + 8, box.y + 8);
    await page.mouse.down();
    await page.mouse.move(box.x + 80, box.y + 20, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('#moveCount')).toHaveText('1 Zug');
  });

  test('start over keeps the scramble and clears moves and hints', async ({ page }) => {
    await setGame(page, 'medium', "R U'", { moves: 'F', hints: 2, elapsed: 30 });
    await onDialog(page, d => d.accept(), { once: true });
    await openMenuAt(page, '#btnRestart');
    await page.click('#btnRestart');
    await expect(page.locator('#moveCount')).toHaveText('0 Züge');
    const g = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
    expect(g).toMatchObject({ scramble: "R U'", moves: '', hints: 0, elapsed: 0 });
  });

  test('a broken stored game scrambles a new cube', async ({ page }) => {
    await setGame(page, 'medium', 'R Q');
    expect(await game(page)).toMatchObject({ level: 'medium', moves: 0, solved: false });
    const g = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);
    expect(g.scramble.split(' ')).toHaveLength(25);
  });

  test('English', async ({ page }) => {
    await switchLang(page, 'en');
    await expect(page.locator('#lvlName')).toHaveText('Medium · 3×3');
    await expect(page.locator('#status')).toHaveText('Drag a row to turn it.');
    await page.click('#btnPad');
    await expect(page.locator('#padGrid button[data-mv="R"]')).toHaveAttribute('aria-label', 'Right, clockwise');
    await page.click('#btnLevel');
    await expect(page.locator('#levels button').nth(1)).toContainText('Easy2×2 · Candy');
  });
});
