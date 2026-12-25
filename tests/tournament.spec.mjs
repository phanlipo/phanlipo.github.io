// Turnier: Mitspieler → Teams → Spielplan → Ergebnisse → Tabelle / K.-o.-Baum
import { test, expect, openMenuAt, menuClosed, onDialog, switchLang, clipboardText } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.goto('/tournament/'); });

async function addPlayers(page, text) {
  await page.fill('#nameIn', text);
  await page.click('#addForm button[type=submit]');
}
/** Singles in the entered order (no draw), so the schedule is known in advance */
async function startFixed(page, names, mode) {
  await addPlayers(page, names.join(', '));
  await page.locator('#size [data-size="1"]').click();
  await page.uncheck('#optRandom');
  await page.locator(`input[name=mode][value="${mode}"]`).check();
  await page.click('#btnStart');
  await expect(page.locator('#play')).toBeVisible();
}
async function enter(page, no, a, b) {
  await page.locator(`#games button.game[data-no="${no}"]`).click();
  await page.fill('#scoreA', String(a));
  await page.fill('#scoreB', String(b));
  await page.click('#scoreForm button[type=submit]');
}
const gameRow = (page, no) => page.locator(`#games button.game[data-no="${no}"]`);

test('players: several at once, duplicates refused, remove with undo', async ({ page }) => {
  await expect(page.locator('#btnStart')).toBeDisabled();
  await expect(page.locator('#startNote')).toBeVisible();
  await addPlayers(page, 'Anna, Ben;  Cem ');
  await expect(page.locator('#players .name')).toHaveText(['Anna', 'Ben', 'Cem']);
  await expect(page.locator('#playerCount')).toHaveText('3');
  await addPlayers(page, 'anna');
  await expect(page.locator('#addError')).toHaveText('„anna“ ist schon eingetragen.');
  await expect(page.locator('#players .name')).toHaveCount(3);
  await page.getByRole('button', { name: 'Löschen: Ben' }).click();
  await expect(page.locator('#players .name')).toHaveText(['Anna', 'Cem']);
  await page.locator('#toast button').click();
  await expect(page.locator('#players .name')).toHaveText(['Anna', 'Ben', 'Cem']);
  await page.reload();
  await expect(page.locator('#players .name')).toHaveText(['Anna', 'Ben', 'Cem']);
});

test('teams of two are drawn from everyone, uneven numbers get a bigger team, the draw survives a reload', async ({ page }) => {
  const names = ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7'];
  await addPlayers(page, names.join(','));
  await expect(page.locator('#teamPreview li')).toHaveCount(3);
  await expect(page.locator('#teamNote')).toHaveText('7 Personen ergeben 3 Teams – 1 davon mit einer Person mehr.');
  const teams = await page.locator('#teamPreview .name').allTextContents();
  const members = teams.flatMap(t => t.split(/, | & /)).sort();
  expect(members).toEqual(names);
  expect(teams.map(t => t.split(/, | & /).length).sort()).toEqual([2, 2, 3]);
  await page.reload();
  await expect(page.locator('#teamPreview .name')).toHaveText(teams);
  // Drawing again gives a different seed (and is saved)
  const seed = await page.evaluate(() => JSON.parse(localStorage.getItem('tournament.setup.v1')).seed);
  await page.click('#btnShuffle');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tournament.setup.v1')).seed)).not.toBe(seed);
  // Without drawing: pairs in the entered order
  await page.uncheck('#optRandom');
  await expect(page.locator('#teamPreview .name')).toHaveText(['A1, B2 & G7', 'C3 & D4', 'E5 & F6']);
  await expect(page.locator('[data-mode-info="rr"]')).toHaveText('3 Spiele in 3 Runden');
  await expect(page.locator('[data-mode-info="rr2"]')).toHaveText('6 Spiele in 6 Runden');
  await expect(page.locator('[data-mode-info="ko"]')).toHaveText('2 Spiele, wer verliert, scheidet aus');
});

/** Sets a strength (key: Stärke / Abwehr / Sturm) of one player in the player list */
const rate = (page, key, name, v) => page.getByRole('combobox', { name: `${key}: ${name}` }).selectOption(String(v));

test('balanced by strength: equal teams, strength shown, kept on reload and after a remove with undo', async ({ page }) => {
  // Strengths 5,5,5,4,4,3,3,2,2,1,1,1: six pairs of exactly 6 each are possible (5+1, 5+1, 5+1, 4+2, 4+2, 3+3)
  const ratings = { A: 5, B: 5, C: 5, D: 4, E: 4, F: 3, G: 3, H: 2, I: 2, J: 1, K: 1, L: 1 };
  await addPlayers(page, Object.keys(ratings).join(','));
  await expect(page.locator('#players select')).toHaveCount(0);
  await expect(page.locator('#positionsWrap')).toBeHidden();
  await page.check('#optBalance');
  await expect(page.locator('#positionsWrap')).toBeVisible();
  for (const [name, v] of Object.entries(ratings)) await rate(page, 'Stärke', name, v);
  const check = async () => {
    await expect(page.locator('#teamPreview li')).toHaveCount(6);
    await expect(page.locator('#teamPreview .badge')).toHaveText(Array(6).fill('Stärke 3,0'));
    // Independently: each pair adds up to 6
    for (const t of await page.locator('#teamPreview .name').allTextContents()) {
      expect(t.split(' & ').reduce((x, n) => x + ratings[n], 0)).toBe(6);
    }
  };
  await check();
  const before = await page.locator('#teamPreview .name').allTextContents();
  await page.click('#btnShuffle');
  await check();
  await page.reload();
  await check();
  await expect(page.getByRole('combobox', { name: 'Stärke: A' })).toHaveValue('5');
  await page.getByRole('button', { name: 'Löschen: A' }).click();
  await expect(page.getByRole('combobox', { name: 'Stärke: A' })).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(page.getByRole('combobox', { name: 'Stärke: A' })).toHaveValue('5');
  await check();
  expect(before).toHaveLength(6);
  // Singles: nothing to balance
  await page.locator('#size [data-size="1"]').click();
  await expect(page.locator('#balanceWrap')).toBeHidden();
  await expect(page.locator('#players select')).toHaveCount(0);
});

test('strength per position: everyone plays where they help most, positions are shown in the tournament', async ({ page }) => {
  await addPlayers(page, 'Abby, Bert, Carl, Dana');
  await page.check('#optBalance');
  await page.check('#optPositions');
  // Abby and Carl are defenders, Bert and Dana strikers: only defender + striker pairs give 5 and 5
  for (const n of ['Abby', 'Carl']) { await rate(page, 'Abwehr', n, 5); await rate(page, 'Sturm', n, 1); }
  for (const n of ['Bert', 'Dana']) { await rate(page, 'Abwehr', n, 1); await rate(page, 'Sturm', n, 5); }
  await expect(page.locator('#teamPreview .badge')).toHaveText(['Stärke 5,0', 'Stärke 5,0']);
  const lines = await page.locator('#teamPreview small').allTextContents();
  expect(lines).toHaveLength(2);
  for (const l of lines) expect(l).toMatch(/^Abwehr: (Abby|Carl) · Sturm: (Bert|Dana)$/);
  await page.click('#btnStart');
  await openMenuAt(page, '#teamList small');
  await expect(page.locator('#teamList small')).toHaveText(lines);
  await expect(page.locator('#teamList .badge')).toHaveText(['Stärke 5,0', 'Stärke 5,0']);
  await page.reload();
  await openMenuAt(page, '#teamList small');
  await expect(page.locator('#teamList small')).toHaveText(lines);
});

test('balanceTeams: same seed same teams, uneven sizes, best position split', async ({ page }) => {
  const r = await page.evaluate(() => {
    const T = window.Tournament;
    const players = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const ratings = { a: { s: 5 }, b: { s: 1 }, c: { s: 4 }, d: { s: 2 }, e: { s: 3 }, f: { s: 3 }, g: { s: 3 } };
    return {
      same: JSON.stringify(T.balanceTeams(players, 2, 7, ratings, false)) === JSON.stringify(T.balanceTeams(players, 2, 7, ratings, false)),
      sizes: T.balanceTeams(players, 2, 7, ratings, false).map(t => t.members.length).sort(),
      all: T.balanceTeams(players, 2, 7, ratings, false).flatMap(t => t.members).sort(),
      split: T.teamStrength(['x', 'y', 'z'], { x: { d: 1, a: 4 }, y: { d: 5, a: 5 }, z: { d: 4, a: 1 } }, 'da'),
      // y is the best goalkeeper; then z defends (d4) and x attacks (a4) → (5 + 4 + 4) / 3
      keeper: T.teamStrength(['x', 'y', 'z'], { x: { g: 1, d: 1, a: 4 }, y: { g: 5, d: 5, a: 5 }, z: { g: 1, d: 4, a: 1 } }, 'gda'),
      // Fixed number of teams: 13 → 7 and 6
      count: T.makeTeams(Array.from({ length: 13 }, (_, i) => 'p' + i), 2, 1, 2).map(t => t.members.length),
    };
  });
  expect(r.same).toBe(true);
  expect(r.sizes).toEqual([2, 2, 3]);
  expect(r.all).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  // Two defend, one attacks: z (d4) and y (d5) defend, x (a4) attacks → (4 + 5 + 4) / 3
  expect(r.split.pos).toEqual(['d', 'd', 'a']);
  expect(r.split.members).toEqual(['z', 'y', 'x']);
  expect(r.split.avg).toBeCloseTo(13 / 3);
  expect(r.keeper.members).toEqual(['y', 'z', 'x']);
  expect(r.keeper.pos).toEqual(['g', 'd', 'a']);
  expect(r.keeper.avg).toBeCloseTo(13 / 3);
  expect(r.count).toEqual([7, 6]);
});

test('fixed number of teams with goalkeeper: two sides, one keeper each, named by number', async ({ page }) => {
  const players = { Kai: [5, 1, 1], Kim: [5, 1, 1], Dirk: [1, 5, 1], Dana: [1, 5, 1], Sven: [1, 1, 5], Sara: [1, 1, 5] };
  await addPlayers(page, Object.keys(players).join(','));
  await page.getByRole('button', { name: 'Anzahl Teams' }).click();
  await expect(page.locator('#size')).toBeHidden();
  await expect(page.locator('#count [data-count="2"]')).toHaveAttribute('aria-pressed', 'true');
  await page.check('#optBalance');
  await page.check('#optPositions');
  await expect(page.locator('#keeperWrap')).toBeVisible();
  await page.check('#optKeeper');
  for (const [n, [g, d, a]] of Object.entries(players)) { await rate(page, 'Tor', n, g); await rate(page, 'Abwehr', n, d); await rate(page, 'Sturm', n, a); }
  // Only keeper + defender + striker in each team gives 5 and 5
  await expect(page.locator('#teamPreview .badge')).toHaveText(['Stärke 5,0', 'Stärke 5,0']);
  for (const l of await page.locator('#teamPreview small').allTextContents()) expect(l).toMatch(/^Tor: (Kai|Kim) · Abwehr: (Dirk|Dana) · Sturm: (Sven|Sara)$/);
  // More than 4 per team: named by number
  await page.locator('#players input[data-present]').first().focus();
  await addPlayers(page, 'Ute, Udo, Uwe, Ulf, Ulla');
  await expect(page.locator('#teamPreview .name')).toHaveText(['Team 1', 'Team 2']);
  await expect(page.locator('#teamNote')).toHaveText('11 Personen ergeben 2 Teams – 1 davon mit einer Person mehr.');
  await page.locator('input[name=mode][value="ko"]').check();
  await page.click('#btnStart');
  await expect(page.locator('#games button.game .who')).toHaveText(['Team 1 – Team 2']);
  await openMenuAt(page, '#teamList small');
  await expect(page.locator('#teamList .name')).toHaveText(['Team 1', 'Team 2']);
  await expect(page.locator('#teamList small').first()).toContainText('Tor: ');
});

test('squad: who is not ticked is not drawn, stays saved with the strengths', async ({ page }) => {
  await addPlayers(page, 'Anna, Ben, Cem, Dora, Emil');
  await page.check('#optBalance');
  await rate(page, 'Stärke', 'Cem', 5);
  await expect(page.locator('#allInRow')).toBeHidden();
  await page.getByRole('checkbox', { name: 'Cem' }).uncheck();
  await expect(page.locator('#playerCount')).toHaveText('4 von 5');
  await expect(page.locator('#players li.out .name')).toHaveText('Cem');
  await expect(page.getByRole('combobox', { name: 'Stärke: Cem' })).toHaveCount(0);
  const drawn = (await page.locator('#teamPreview .name').allTextContents()).flatMap(t => t.split(/, | & /)).sort();
  expect(drawn).toEqual(['Anna', 'Ben', 'Dora', 'Emil']);
  await page.reload();
  await expect(page.locator('#playerCount')).toHaveText('4 von 5');
  await expect(page.getByRole('checkbox', { name: 'Cem' })).not.toBeChecked();
  await page.click('#btnAllIn');
  await expect(page.locator('#playerCount')).toHaveText('5');
  await expect(page.getByRole('combobox', { name: 'Stärke: Cem' })).toHaveValue('5');
  await expect(page.locator('#allInRow')).toBeHidden();
});

test('profiles: own players, settings and tournament each; switch, rename, delete with undo', async ({ page }) => {
  // Data from before profiles: becomes the default profile
  await addPlayers(page, 'Anna, Ben, Cem');
  await page.locator('#size [data-size="1"]').click();
  await page.uncheck('#optRandom');
  await page.click('#btnStart');
  await expect(page.locator('#profileRow')).toBeHidden();

  await openMenuAt(page, '#btnNewProfile');
  await expect(page.locator('#profileList .name')).toHaveText(['Standard']);
  await onDialog(page, d => d.accept('Fußball Montag'), { once: true });
  await page.click('#btnNewProfile');
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#players .name')).toHaveCount(0);
  await expect(page.locator('#btnProfile')).toHaveText('Profil: Fußball Montag');
  await addPlayers(page, 'Kai, Kim, Uwe, Ute');
  await page.getByRole('button', { name: 'Anzahl Teams' }).click();

  // Back to the default profile: its tournament is still running
  await page.click('#btnProfile');
  await expect(page.locator('#profileList .name')).toHaveText(['Standard', 'Fußball Montag']);
  await expect(page.locator('#profileList .meta')).toHaveText(['3 Mitspieler · Turnier läuft', '4 Mitspieler · gewählt']);
  await page.locator('#profileList button.open', { hasText: 'Standard' }).click();
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#btnProfile')).toHaveText('Profil: Standard');
  await menuClosed(page); // choosing a profile closes the menu – reload only when its history step is done
  await page.reload();
  await expect(page.locator('#play')).toBeVisible();

  // Rename, then switch: players and settings come back
  await page.click('#btnProfile');
  await onDialog(page, d => d.accept('Kicker Büro'), { once: true });
  await page.getByRole('button', { name: 'Umbenennen: Standard' }).click();
  await expect(page.locator('#profileList .name')).toHaveText(['Kicker Büro', 'Fußball Montag']);
  await onDialog(page, d => d.accept('fußball montag'), { once: true });
  await page.click('#btnNewProfile');
  await expect(page.locator('#toast')).toHaveText('„fußball montag“ gibt es schon.');
  await page.locator('#profileList button.open', { hasText: 'Fußball Montag' }).click();
  await expect(page.locator('#players .name')).toHaveText(['Kai', 'Kim', 'Uwe', 'Ute']);
  await expect(page.locator('#split [data-split="count"]')).toHaveAttribute('aria-pressed', 'true');

  // Deleting the selected profile switches to the other one; undo brings it back
  await page.click('#btnProfile');
  await page.getByRole('button', { name: 'Löschen: Fußball Montag' }).click();
  await expect(page.locator('#profileRow')).toBeHidden();
  await expect(page.locator('#play')).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.locator('#btnProfile')).toHaveText('Profil: Fußball Montag');
  await expect(page.locator('#players .name')).toHaveText(['Kai', 'Kim', 'Uwe', 'Ute']);
  await page.reload();
  await expect(page.locator('#players .name')).toHaveText(['Kai', 'Kim', 'Uwe', 'Ute']);
});

test('round robin: everyone meets everyone once, results make the table and the winner', async ({ page }) => {
  await startFixed(page, ['Anna', 'Ben', 'Cem', 'Dora'], 'rr');
  // Circle method: round 1 A–D, B–C; round 2 C–A, D–B; round 3 A–B, C–D
  await expect(page.locator('#games h3')).toHaveText(['Runde 1', 'Runde 2', 'Runde 3']);
  await expect(page.locator('#games button.game .who')).toHaveText(['Anna – Dora', 'Ben – Cem', 'Cem – Anna', 'Dora – Ben', 'Anna – Ben', 'Cem – Dora']);
  await expect(page.locator('#gamesDone')).toHaveText('0 von 6');
  await expect(page.locator('#nextVs')).toContainText('Anna gegen Dora');
  await expect(page.locator('#nextLater')).toHaveText('Danach: Ben gegen Cem');

  await page.click('#btnNext');
  await expect(page.locator('#labelA')).toHaveText('Anna');
  // +/− buttons count goals
  for (let i = 0; i < 10; i++) await page.locator('[data-step="a"][data-d="1"]').click();
  await page.fill('#scoreB', '5');
  await page.click('#scoreForm button[type=submit]');
  await expect(gameRow(page, 1).locator('.res')).toHaveText('10 : 5');
  await expect(gameRow(page, 1).locator('.win')).toHaveText('Anna');
  await enter(page, 2, 10, 8);
  await enter(page, 3, 7, 10);
  await enter(page, 4, 10, 10);
  await enter(page, 5, 6, 10);
  await expect(page.locator('#champCard')).toBeHidden();
  await enter(page, 6, 10, 2);
  await expect(page.locator('#gamesDone')).toHaveText('6 von 6');
  await expect(page.locator('#nextCard')).toBeHidden();
  await expect(page.locator('#champName')).toHaveText('Ben');

  await page.locator('#view [data-view="table"]').click();
  // Ben 7 (30:24), Anna 6 (26:22), Cem 3 (25:22), Dora 1 (17:30)
  const rows = await page.locator('#standings tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(c => c.textContent)));
  expect(rows).toEqual([
    ['1', 'Ben', '3', '2', '1', '0', '30:24', '+6', '7'],
    ['2', 'Anna', '3', '2', '0', '1', '26:22', '+4', '6'],
    ['3', 'Cem', '3', '1', '0', '2', '25:22', '+3', '3'],
    ['4', 'Dora', '3', '0', '1', '2', '17:30', '-13', '1'],
  ]);
  // Survives a reload, view included
  await page.reload();
  await expect(page.locator('#tableCard')).toBeVisible();
  await expect(page.locator('#standings tr').first()).toContainText('Ben');
});

test('round robin with an odd number: one team sits out each round; home and away plays twice', async ({ page }) => {
  await startFixed(page, ['A', 'B', 'C'], 'rr2');
  await expect(page.locator('#games h3')).toHaveCount(6);
  await expect(page.locator('#games button.game')).toHaveCount(6);
  await expect(page.locator('#games li.muted')).toHaveText(['Spielfrei: A', 'Spielfrei: B', 'Spielfrei: C', 'Spielfrei: A', 'Spielfrei: B', 'Spielfrei: C']);
  const pairs = await page.locator('#games button.game .who').evaluateAll(els => els.map(e => e.textContent.replace(' – ', '-')));
  // Each pairing twice, with sides swapped in the second half
  expect(pairs.slice(3)).toEqual(pairs.slice(0, 3).map(p => p.split('-').reverse().join('-')));
  expect(new Set(pairs.slice(0, 3).map(p => p.split('-').sort().join('-')))).toEqual(new Set(['A-B', 'A-C', 'B-C']));
});

test('knockout with 6 teams: byes, winners move on, no draws, a changed result resets the branch', async ({ page }) => {
  await startFixed(page, ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], 'ko');
  await expect(page.locator('#view')).toBeHidden();
  await expect(page.locator('#games h3')).toHaveText(['Viertelfinale', 'Halbfinale', 'Finale']);
  await expect(page.locator('#games li.muted')).toHaveText(['Freilos: P1', 'Freilos: P2']);
  await expect(page.locator('#games button.game .who')).toHaveText(['P4 – P5', 'P3 – P6', 'P1 – Sieger Spiel 1', 'P2 – Sieger Spiel 2', 'Sieger Spiel 3 – Sieger Spiel 4']);
  await expect(gameRow(page, 3)).toBeDisabled();

  await page.locator('#games button.game[data-no="1"]').click();
  await page.fill('#scoreA', '5');
  await page.fill('#scoreB', '5');
  await page.click('#scoreForm button[type=submit]');
  await expect(page.locator('#scoreError')).toHaveText('Im K.-o.-System braucht es einen Sieger – kein Unentschieden.');
  await page.fill('#scoreA', '10');
  await page.click('#scoreForm button[type=submit]');
  await expect(page.locator('#scoreDlg')).toBeHidden();
  await expect(gameRow(page, 3).locator('.who')).toHaveText('P1 – P4');
  await enter(page, 3, 10, 4);
  await expect(gameRow(page, 5).locator('.who')).toHaveText('P1 – Sieger Spiel 4');

  // P5 wins match 1 after all: match 3 loses its result
  await enter(page, 1, 3, 10);
  await expect(page.locator('#toast')).toHaveText('Spätere Spiele dieses Zweigs zurückgesetzt.');
  await expect(gameRow(page, 3).locator('.who')).toHaveText('P1 – P5');
  await expect(gameRow(page, 3).locator('.res')).toHaveText('offen');

  await enter(page, 2, 10, 0);
  await enter(page, 3, 10, 9);
  await enter(page, 4, 8, 10);
  await expect(gameRow(page, 5).locator('.who')).toHaveText('P1 – P3');
  await enter(page, 5, 7, 10);
  await expect(page.locator('#champName')).toHaveText('P3');

  // Deleting a result can be undone
  await gameRow(page, 5).click();
  await page.click('#btnClear');
  await expect(page.locator('#champCard')).toBeHidden();
  await page.locator('#toast button').click();
  await expect(page.locator('#champName')).toHaveText('P3');
});

test('menu: teams page, copy as text, new tournament asks and keeps the players', async ({ page }) => {
  await startFixed(page, ['Anna', 'Ben', 'Cem'], 'rr');
  await enter(page, 1, 10, 3);
  await openMenuAt(page, '#teamList .name');
  await expect(page.locator('#teamList .name')).toHaveText(['Anna', 'Ben', 'Cem']);
  await openMenuAt(page, '#btnCopy');
  await page.click('#btnCopy');
  const text = await clipboardText(page);
  expect(text).toContain('Tabelle\n1. ');
  expect(text).toContain('Spielplan\n\nRunde 1\n1. ');
  expect(text).toContain('10:3');

  await openMenuAt(page, '#btnNew');
  await onDialog(page, d => d.dismiss(), { once: true });
  await page.click('#btnNew');
  await expect(page.locator('#play')).toBeVisible();
  await onDialog(page, d => d.accept(), { once: true });
  await page.click('#btnNew');
  await expect(page.locator('#appMenu')).toBeHidden();
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('#players .name')).toHaveText(['Anna', 'Ben', 'Cem']);
  expect(await page.evaluate(() => localStorage.getItem('tournament.current.v1'))).toBeNull();
});

test('a broken stored tournament is discarded instead of breaking the app', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tournament.current.v1', JSON.stringify({ mode: 'ko', teams: [{ members: [] }], results: {} })));
  await page.reload();
  await expect(page.locator('#setup')).toBeVisible();
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('texts written by the script follow the language', async ({ page }) => {
    await startFixed(page, ['A', 'B', 'C', 'D', 'E'], 'ko');
    await expect(page.locator('#games h3')).toHaveText(['Quarter-finals', 'Semi-finals', 'Final']);
    await expect(page.locator('#games li.muted').first()).toHaveText('Bye: A');
    await expect(page.locator('#nextVs')).toContainText('D vs E');
    await switchLang(page, 'de');
    await expect(page.locator('#games h3').first()).toHaveText('Viertelfinale');
  });
});
