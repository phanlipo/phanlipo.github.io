// Molekül-Viewer: collection, display modes, measuring, own SMILES (OpenChemLib worker), files (XYZ, PDB, MOL),
// shared files, kept file, picture, languages, offline. Expected geometry is recomputed here from the coordinates.
import { test, expect, switchLang, openMenuAt, onDialog, mockLaunchQueue } from './helpers.mjs';
import { MOLECULES } from '../molecule-viewer/molecules.mjs';

const ready = page => page.waitForFunction(() => window.__molecule && window.__molecule.cur() && document.querySelector('#status').hidden);
const mol = id => MOLECULES.find(m => m.id === id);
const dist = (m, a, b) => Math.hypot(...[0, 1, 2].map(k => m.pos[a * 3 + k] - m.pos[b * 3 + k]));
const angle = (m, a, b, c) => {
  const u = [0, 1, 2].map(k => m.pos[a * 3 + k] - m.pos[b * 3 + k]), v = [0, 1, 2].map(k => m.pos[c * 3 + k] - m.pos[b * 3 + k]);
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return Math.acos(d / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI;
};
// Taps atom i on the canvas (its projected position)
async function tapAtom(page, i) {
  const p = await page.evaluate(i => { const v = window.__molecule.view; v.render(); return v.project(i); }, i);
  const box = await page.locator('#cv').boundingBox();
  await page.mouse.click(box.x + p.x, box.y + p.y);
}
async function choose(page, query, name) {
  await page.click('#btnLib');
  await page.fill('#libSearch', query);
  await page.locator('#libList .open').filter({ has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) }).click();
  await expect(page.locator('#libDlg')).not.toBeVisible();
  await expect(page.locator('#molName')).toHaveText(name);
}
const fileOf = (name, text) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
async function openFile(page, file) {
  await page.click('#btnLib');
  await page.setInputFiles('#fileInput', file);
  await expect(page.locator('#libDlg')).not.toBeVisible();
}

const XYZ = `3
Wasser aus einer Rechnung
O 0.000000 0.000000 0.117300
H 0.000000 0.757200 -0.469200
H 0.000000 -0.757200 -0.469200
`;
// Glycine as two residues would be too long; one alanine residue with its atoms in PDB columns
const pdbLine = (n, name, res, seq, x, y, z, el) =>
  'ATOM  ' + String(n).padStart(5) + ' ' + name.padEnd(4) + ' ' + res + ' A' + String(seq).padStart(4) + '    ' +
  [x, y, z].map(v => v.toFixed(3).padStart(8)).join('') + '  1.00  0.00          ' + el.padStart(2);
const PDB = ['HEADER    TEST', 'TITLE     ALANIN-TEST',
  pdbLine(1, 'N', 'ALA', 1, 0.000, 1.430, 0.000, 'N'),
  pdbLine(2, 'CA', 'ALA', 1, 0.000, 0.000, 0.000, 'C'),
  pdbLine(3, 'C', 'ALA', 1, 1.520, -0.300, 0.000, 'C'),
  pdbLine(4, 'O', 'ALA', 1, 2.250, 0.680, 0.000, 'O'),
  pdbLine(5, 'CB', 'ALA', 1, -0.700, -0.650, 1.200, 'C'),
  'HETATM    6  O   HOH A 101       5.000   5.000   5.000  1.00  0.00           O', 'END'].join('\n');
// Ethanol as a 2D Molfile (no hydrogens, z = 0): the worker computes 3D coordinates
const MOL = `Ethanol
  handmade

  3  2  0  0  0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.2990    0.7500    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.5981    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
M  END
$$$$
`;

test.describe('collection and display', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/molecule-viewer/'); await ready(page); });

  test('starts with caffeine; the details show formula, molar mass and SMILES', async ({ page }) => {
    await expect(page.locator('#molName')).toHaveText('Coffein');
    await expect(page.locator('#molFormula')).toHaveText('C8H10N4O2');
    await page.click('#btnInfo');
    await expect(page.locator('#molInfo')).toBeVisible();
    await expect(page.locator('#infoFacts')).toContainText('194,19 g/mol');
    await expect(page.locator('#infoFacts')).toContainText('24 (10 Wasserstoff)');
    await expect(page.locator('#infoFacts')).toContainText(mol('caffeine').smiles);
    await page.click('#btnCopySmiles');
    await expect(page.locator('#toast')).toHaveText('SMILES kopiert');
    await page.click('#btnInfoClose');
    await expect(page.locator('#molInfo')).toBeHidden();
  });

  test('search by German name, English name and formula; the choice and mode survive a reload', async ({ page }) => {
    await page.click('#btnLib');
    await page.fill('#libSearch', 'c6h6');
    await expect(page.locator('#libList .name')).toHaveText(['Benzol', 'Phenol']);
    await page.fill('#libSearch', 'C6 H6'); // spaces in a formula do not count
    await expect(page.locator('#libList .name')).toHaveText(['Benzol', 'Phenol']);
    await page.fill('#libSearch', 'sugar');
    await expect(page.locator('#libList .name')).toHaveText([]);
    await page.fill('#libSearch', 'sucrose');
    await expect(page.locator('#libList .name')).toHaveText(['Saccharose']);
    await page.fill('#libSearch', '');
    await page.locator('#libCats button', { hasText: 'Arzneistoffe' }).click();
    await expect(page.locator('#libList .name')).toHaveText(MOLECULES.filter(m => m.cat === 'drugs').map(m => m.de));
    await page.locator('#libList .open', { hasText: 'Ibuprofen' }).click();
    await expect(page.locator('#molFormula')).toHaveText('C13H18O2');
    await page.click('[data-mode="space"]');
    await page.reload();
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Ibuprofen');
    await expect(page.locator('[data-mode="space"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.__molecule.view.style.mode)).toBe('space');
  });

  test('structural formula: carbon as corners, heteroatoms with their hydrogens; 3D tools hide', async ({ page }) => {
    await choose(page, 'Ethanol', 'Ethanol');
    await page.click('[data-mode="flat"]');
    await expect(page.locator('#flat svg')).toBeVisible();
    await expect(page.locator('#cv')).toBeHidden();
    // C–C–O: two lines, one label "OH" (carbon without letters)
    await expect(page.locator('#flat svg line')).toHaveCount(2);
    await expect(page.locator('#flat svg text')).toHaveText([/^(OH|HO)$/]);
    await expect(page.locator('#btnMeasure')).toBeHidden();
    await choose(page, 'Benzol', 'Benzol');
    // Kekulé ring: 6 bonds + 3 second lines of the double bonds
    await expect(page.locator('#flat svg line')).toHaveCount(9);
    await page.click('[data-mode="ball"]');
    await expect(page.locator('#cv')).toBeVisible();
    await expect(page.locator('#btnMeasure')).toBeVisible();
  });

  test('tapping an atom names it with its neighbours; hydrogens can be hidden', async ({ page }) => {
    await choose(page, 'Wasser', 'Wasser');
    const water = mol('water');
    const o = water.z.indexOf(8);
    await tapAtom(page, o);
    await expect(page.locator('#atomName')).toHaveText(`Sauerstoff (O) · Atom ${o + 1}`);
    await expect(page.locator('#atomSub')).toHaveText(/Ordnungszahl 8 · 15,999 u · Gebunden an H\d, H\d/);
    await page.click('#btnHydrogens');
    await expect(page.locator('#btnHydrogens')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => window.__molecule.view.pick(-1, -1))).toBe(-1);
    await page.click('#btnAtomClose');
    await expect(page.locator('#atomPanel')).toBeHidden();
  });

  test('measuring: distance, bond angle and dihedral angle match the coordinates', async ({ page }) => {
    await choose(page, 'Ethan', 'Ethan');
    const m = mol('ethane');
    const c = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => m.z[i] === 6);
    const h1 = m.bonds.find(([a, b]) => a === c[0] && m.z[b] === 1)[1];
    const h2 = m.bonds.find(([a, b]) => a === c[1] && m.z[b] === 1)[1];
    await page.click('#btnMeasure');
    await expect(page.locator('#atomSub')).toHaveText('Tippe 2 bis 4 Atome nacheinander an.');
    for (const i of [h1, c[0], c[1], h2]) await tapAtom(page, i);
    expect(await page.evaluate(() => window.__molecule.sel())).toEqual([h1, c[0], c[1], h2]);
    const fmt = (x, d) => x.toFixed(d).replace('.', ',');
    const rows = page.locator('#measures li');
    await expect(rows.nth(1)).toHaveText(`Abstand C${c[0] + 1}–C${c[1] + 1}: ${fmt(dist(m, c[0], c[1]), 3)} Å (${Math.round(dist(m, c[0], c[1]) * 100)} pm)`);
    await expect(rows.nth(3)).toHaveText(`Winkel H${h1 + 1}–C${c[0] + 1}–C${c[1] + 1}: ${fmt(angle(m, h1, c[0], c[1]), 1)}°`);
    // C–C about 1.53 Å, H–C–C about 110°, staggered ethane: dihedral of ±60° or 180°
    expect(dist(m, c[0], c[1])).toBeGreaterThan(1.5); expect(dist(m, c[0], c[1])).toBeLessThan(1.56);
    expect(angle(m, h1, c[0], c[1])).toBeGreaterThan(108); expect(angle(m, h1, c[0], c[1])).toBeLessThan(113);
    const dihedral = Number((await rows.nth(5).textContent()).match(/: (-?[\d,]+)°/)[1].replace(',', '.'));
    expect([60, 180].some(v => Math.abs(Math.abs(dihedral) - v) < 8)).toBe(true);
    // A fifth atom starts again; tapping a chosen atom takes it out
    const h3 = m.z.findIndex((z, i) => z === 1 && i !== h1 && i !== h2);
    await tapAtom(page, h3);
    expect(await page.evaluate(() => window.__molecule.sel())).toEqual([h3]);
    await tapAtom(page, c[0]);
    await tapAtom(page, h3);
    expect(await page.evaluate(() => window.__molecule.sel())).toEqual([c[0]]);
  });

  test('labels show element symbols on the atoms', async ({ page }) => {
    await choose(page, 'Methan', 'Methan');
    await page.click('#btnLabels');
    await expect(page.locator('#labels span')).toHaveText(['C']);
    await openMenuAt(page, '#optNumbers');
    await page.check('#optNumbers');
    await expect(page.locator('#labels span')).toHaveText(['C1', 'H2', 'H3', 'H4', 'H5']);
  });

  test('saving a picture of the view', async ({ page }) => {
    await page.click('#btnInfo');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveImg')]);
    expect(dl.suggestedFilename()).toBe('Coffein.png');
    await page.click('[data-mode="flat"]');
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveImg')]);
    expect(dl2.suggestedFilename()).toBe('Coffein.png');
  });

  test('English names, groups and details', async ({ page }) => {
    await switchLang(page, 'en');
    await expect(page.locator('#molName')).toHaveText('Caffeine');
    await page.click('#btnLib');
    await expect(page.locator('#libCats button')).toHaveText(['All', 'Basics', 'Organic', 'Biomolecules', 'Drugs', 'Everyday & food', 'Shapes', 'Mine']);
    await page.fill('#libSearch', 'Wasser');   // German names are found in English too
    await expect(page.locator('#libList .name')).toHaveText(['Water', 'Hydrogen peroxide', 'Hydrogen chloride']);
    await page.locator('#libList .open').first().click();
    await tapAtom(page, mol('water').z.indexOf(8));
    await expect(page.locator('#atomName')).toHaveText(`Oxygen (O) · atom ${mol('water').z.indexOf(8) + 1}`);
    await page.click('#btnInfo');
    await expect(page.locator('#infoFacts')).toContainText('18.02 g/mol');
  });
});

test.describe('own structures', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/molecule-viewer/'); await ready(page); });

  test('SMILES becomes a 3D structure, is kept as own molecule, renamed, removed with undo', async ({ page }) => {
    await page.click('#btnLib');
    await page.fill('#smilesInput', 'C1CC1');
    await page.click('#btnSmiles');
    await expect(page.locator('#libDlg')).not.toBeVisible({ timeout: 30000 });
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Eigenes Molekül');
    await expect(page.locator('#molFormula')).toHaveText('C3H6');
    // Cyclopropane: C–C–C angles of 60°
    const cur = await page.evaluate(() => { const c = window.__molecule.cur(); return { z: c.model.z, pos: c.model.pos }; });
    expect(Math.abs(angle(cur, 0, 1, 2) - 60)).toBeLessThan(1);
    await page.click('#btnInfo');
    await onDialog(page, d => d.accept('Cyclopropan'), { once: true });
    await page.click('#btnRename');
    await expect(page.locator('#molName')).toHaveText('Cyclopropan');
    await page.reload();
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Cyclopropan');
    await page.click('#btnLib');
    await page.locator('#libCats button', { hasText: 'Eigene' }).click();
    await expect(page.locator('#libList .name')).toHaveText(['Cyclopropan']);
    await page.click('#libList .btn.icon');
    await expect(page.locator('#libList li')).toHaveText(['Noch keine eigenen Moleküle – unten SMILES eingeben oder eine Datei öffnen.']);
    await page.locator('#toast button').click();
    await expect(page.locator('#libList .name')).toHaveText(['Cyclopropan']);
  });

  test('invalid SMILES gives a clear error and keeps the molecule', async ({ page }) => {
    await page.click('#btnLib');
    await page.click('#btnSmiles');
    await expect(page.locator('#smilesError')).toHaveText('Bitte ein SMILES eingeben.');
    await page.fill('#smilesInput', 'C1CC(');
    await page.click('#btnSmiles');
    await expect(page.locator('#smilesError')).toContainText('kein gültiges SMILES', { timeout: 30000 });
    await page.keyboard.press('Escape');
    await expect(page.locator('#molName')).toHaveText('Coffein');
    await expect(page.locator('#status')).toBeHidden();
  });

  test('XYZ file: bonds from distances, no structural formula; it survives a reload', async ({ page }) => {
    await openFile(page, fileOf('wasser.xyz', XYZ));
    await expect(page.locator('#molName')).toHaveText('Wasser aus einer Rechnung');
    await expect(page.locator('#molFormula')).toHaveText('H2O');
    expect(await page.evaluate(() => window.__molecule.cur().model.bonds)).toEqual([[0, 1, 1], [0, 2, 1]]);
    await expect(page.locator('[data-mode="flat"]')).toBeDisabled();
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:molecule-viewer')).keys()).length)).toBe(1);
    await page.reload();
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Wasser aus einer Rechnung');
    // Choosing another molecule drops the kept file
    await choose(page, 'Methan', 'Methan');
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:molecule-viewer')).keys()).length)).toBe(0);
  });

  test('PDB file: residues in the atom details, water left out', async ({ page }) => {
    await openFile(page, fileOf('ala.pdb', PDB));
    await expect(page.locator('#molName')).toHaveText('ALANIN-TEST');
    await expect(page.locator('#molFormula')).toHaveText('C3NO');
    await tapAtom(page, 1);
    await expect(page.locator('#atomSub')).toContainText('ALA 1 A · CA');
    await expect(page.locator('#atomSub')).toContainText('Gebunden an N1, C3, C5');
  });

  test('2D Molfile gets 3D coordinates from the worker and keeps its structural formula', async ({ page }) => {
    await openFile(page, fileOf('ethanol.mol', MOL));
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Ethanol');
    await expect(page.locator('#molFormula')).toHaveText('C2H6O');
    const z = await page.evaluate(() => { const p = window.__molecule.cur().model.pos; return Math.max(...p.filter((_, i) => i % 3 === 2).map(Math.abs)); });
    expect(z).toBeGreaterThan(0.3);
    await page.click('[data-mode="flat"]');
    await expect(page.locator('#flat svg text')).toHaveText([/^(OH|HO)$/]);
  });

  test('a damaged file shows an error; a damaged kept file is dropped at start', async ({ page }) => {
    await openFile(page, fileOf('kaputt.xyz', '5\nnur zwei\nC 0 0 0\n'));
    await expect(page.locator('#message')).toContainText('konnte nicht gelesen werden');
    await expect(page.locator('#molName')).toHaveText('Coffein');
    await page.evaluate(async () => {
      const c = await caches.open('file:molecule-viewer');
      await c.put('molecule-file', new Response(new Blob(['3\nx\nC 0 0']), { headers: { 'X-File-Name': 'x.xyz' } }));
      const s = JSON.parse(localStorage.getItem('molecule-viewer.settings.v1'));
      localStorage.setItem('molecule-viewer.settings.v1', JSON.stringify({ ...s, mol: 'file' }));
    });
    await page.reload();
    await ready(page);
    await expect(page.locator('#molName')).toHaveText('Coffein');
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('file:molecule-viewer')).keys()).length)).toBe(0);
  });
});

test('a shared PDB file opens at start', async ({ page }) => {
  await mockLaunchQueue(page, [fileOf('ala.pdb', PDB)]);
  await page.goto('/molecule-viewer/?opened=1');
  await expect(page.locator('#molName')).toHaveText('ALANIN-TEST');
});

test('offline: SMILES are computed with the cached chemistry library', async ({ page, context }) => {
  await page.goto('/molecule-viewer/');
  await ready(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await page.click('#btnLib');
  await page.fill('#smilesInput', 'CC(=O)C');
  await page.click('#btnSmiles');
  await expect(page.locator('#molFormula')).toHaveText('C3H6O', { timeout: 30000 });
  await context.setOffline(false);
});
