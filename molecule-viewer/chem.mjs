// OpenChemLib → molecule model (molecule-viewer/structure.mjs). No DOM; the library object is passed in, so the
// same code runs in the worker (chem-worker.mjs) and in scripts/molecules/build.mjs (library with fixed coordinates).
import { finish } from './structure.mjs';

export const MAX_HEAVY = 250;       // larger molecules take too long for the conformer generator on a phone
const SEED = 7;                     // fixed: the same SMILES always gives the same 3D structure

/** Model from an OCL molecule with 3D coordinates (hydrogens last, as OCL keeps them) */
function toModel(OCL, mol) {
  mol.ensureHelperArrays(OCL.Molecule.cHelperRings);
  const n = mol.getAllAtoms(), z = [], charge = [], pos = [], bonds = [];
  for (let i = 0; i < n; i++) {
    z.push(mol.getAtomicNo(i)); charge.push(mol.getAtomCharge(i));
    pos.push(mol.getAtomX(i), mol.getAtomY(i), mol.getAtomZ(i));
  }
  for (let b = 0; b < mol.getAllBonds(); b++) {
    bonds.push([mol.getBondAtom(0, b), mol.getBondAtom(1, b), Math.min(3, Math.max(1, mol.getBondOrder(b)))]);
  }
  // Structural formula: the same molecule without hydrogens, laid out flat. Only kept if the atoms stay in order.
  let xy = null;
  try {
    const flat = mol.getCompactCopy();
    flat.removeExplicitHydrogens();
    flat.inventCoordinates();
    const m = flat.getAllAtoms();
    let same = m > 0 && m <= n;
    for (let i = 0; same && i < m; i++) same = flat.getAtomicNo(i) === z[i];
    for (let i = m; same && i < n; i++) same = z[i] === 1;
    if (same) { xy = []; for (let i = 0; i < m; i++) xy.push(flat.getAtomX(i), flat.getAtomY(i)); }
  } catch (_) { xy = null; }
  return finish({ z, charge, pos, bonds, xy });
}

/** 3D structure of a molecule without (useful) 3D coordinates: conformer, then a short MMFF94s+ minimisation */
function embed(OCL, mol) {
  let heavy = 0;
  for (let i = 0; i < mol.getAllAtoms(); i++) if (mol.getAtomicNo(i) !== 1) heavy++;
  if (heavy > MAX_HEAVY) throw new Error('tooBigSmiles');
  const conf = new OCL.ConformerGenerator(SEED).getOneConformerAsMolecule(mol);
  if (!conf) throw new Error('no3d');
  try {
    const ff = new OCL.ForceFieldMMFF94(conf, OCL.ForceFieldMMFF94.MMFF94SPLUS, {});
    ff.minimise({ maxIts: 2000 });
  } catch (_) { /* elements without MMFF parameters (metals …): the conformer stays as it is */ }
  return conf;
}

/** SMILES → model. Throws 'smiles' for text OCL cannot read. */
export function fromSmiles(OCL, smiles) {
  let mol;
  try { mol = OCL.Molecule.fromSmiles(String(smiles).trim()); } catch (_) { throw new Error('smiles'); }
  if (!mol.getAllAtoms()) throw new Error('smiles');
  return toModel(OCL, embed(OCL, mol));
}

/** Molfile or SD file (first record) → { model, title }. 3D coordinates in the file are kept, 2D ones replaced. */
export function fromMolfile(OCL, text) {
  const first = String(text).split(/\$\$\$\$/)[0];
  let mol;
  try { mol = OCL.Molecule.fromMolfile(first); } catch (_) { throw new Error('format'); }
  if (!mol.getAllAtoms()) throw new Error('format');
  const title = first.split(/\r?\n/)[0].trim().slice(0, 80);
  let flat = true;
  for (let i = 0; i < mol.getAllAtoms() && flat; i++) flat = Math.abs(mol.getAtomZ(i)) < 1e-4;
  return { model: toModel(OCL, flat ? embed(OCL, mol) : mol), title };
}
