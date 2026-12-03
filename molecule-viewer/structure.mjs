// Molecule model of the molecule viewer and everything that needs no chemistry library (no DOM): reading XYZ and
// PDB files, finding bonds from distances, formula and molar mass, centring and turning a molecule so that it
// spreads across the screen. Used by the page, the worker (chem-worker.mjs) and scripts/molecules/build.mjs.
// Architecture: molecule-viewer/README.md.
//
// A model is a plain object (structured-clone and JSON safe):
//   z       atomic numbers, one per atom
//   charge  formal charges (0 if unknown)
//   pos     coordinates in Ångström, flat [x0, y0, z0, x1, …]
//   bonds   [[a, b, order], …] with order 1–3 (aromatic rings as Kekulé structure)
//   xy      2D coordinates of the structural formula for the first n2d atoms (non-hydrogens), flat, or null
//   info    per-atom text from the file (PDB: residue and atom name), or null
//   formula, mass   Hill formula and molar mass (g/mol)
import { element, atomicNumber } from './elements.mjs';

export const MAX_ATOMS = 20000;

/** Hill formula: C first, then H, then the rest alphabetically; without carbon all alphabetically */
export function formulaOf(z) {
  const n = new Map();
  for (const a of z) { const s = element(a).symbol; n.set(s, (n.get(s) || 0) + 1); }
  const keys = [...n.keys()].sort();
  const order = n.has('C') ? ['C', ...(n.has('H') ? ['H'] : []), ...keys.filter(k => k !== 'C' && k !== 'H')] : keys;
  return order.map(k => k + (n.get(k) > 1 ? n.get(k) : '')).join('');
}
export const massOf = z => z.reduce((s, a) => s + element(a).mass, 0);
export const netCharge = charge => (charge || []).reduce((s, c) => s + c, 0);

/** Bonds from distances (files without bond table): two atoms are bonded when closer than their covalent radii + 0.4 Å */
export function perceiveBonds(z, pos) {
  const n = z.length, cell = 3.2, grid = new Map(), bonds = [];
  const key = (i, j, k) => i + ',' + j + ',' + k;
  for (let a = 0; a < n; a++) {
    const k = key(Math.floor(pos[a * 3] / cell), Math.floor(pos[a * 3 + 1] / cell), Math.floor(pos[a * 3 + 2] / cell));
    (grid.get(k) || grid.set(k, []).get(k)).push(a);
  }
  for (let a = 0; a < n; a++) {
    const ci = Math.floor(pos[a * 3] / cell), cj = Math.floor(pos[a * 3 + 1] / cell), ck = Math.floor(pos[a * 3 + 2] / cell);
    const ra = element(z[a]).cov;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (let dk = -1; dk <= 1; dk++) {
      const list = grid.get(key(ci + di, cj + dj, ck + dk));
      if (!list) continue;
      for (const b of list) {
        if (b <= a || (z[a] === 1 && z[b] === 1)) continue;
        const dx = pos[a * 3] - pos[b * 3], dy = pos[a * 3 + 1] - pos[b * 3 + 1], dz = pos[a * 3 + 2] - pos[b * 3 + 2];
        const d2 = dx * dx + dy * dy + dz * dz, max = ra + element(z[b]).cov + 0.4;
        if (d2 > 0.16 && d2 < max * max) bonds.push([a, b, 1]);
      }
    }
  }
  return bonds.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}

/* ---------- Orientation: centre of the molecule at 0, longest axis along x, second along y ---------- */
// Eigenvectors of a symmetric 3×3 matrix (Jacobi rotations); columns of v, sorted by eigenvalue, largest first
function eigen3(m) {
  const a = m.map(r => r.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = a[0][1] ** 2 + a[0][2] ** 2 + a[1][2] ** 2;
    if (off < 1e-18) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-30) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  return [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]).map(i => [v[0][i], v[1][i], v[2][i]]);
}

/** Centres the coordinates and turns them (a proper rotation – never a mirror image, which would swap R and S) */
export function orient(pos) {
  const n = pos.length / 3;
  if (!n) return pos;
  const c = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k] / n;
  const out = new Array(pos.length);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = pos[i * 3 + k] - c[k];
  if (n < 2) return out;
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) m[r][s] += out[i * 3 + r] * out[i * 3 + s];
  const [e1, e2] = eigen3(m);
  const e3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  for (let i = 0; i < n; i++) {
    const x = out[i * 3], y = out[i * 3 + 1], z = out[i * 3 + 2];
    out[i * 3] = x * e1[0] + y * e1[1] + z * e1[2];
    out[i * 3 + 1] = x * e2[0] + y * e2[1] + z * e2[2];
    out[i * 3 + 2] = x * e3[0] + y * e3[1] + z * e3[2];
  }
  return out;
}

const round = (a, d = 1000) => a.map(v => Math.round(v * d) / d || 0);

/** Fills formula and mass, orients and rounds the coordinates. Throws 'empty' / 'tooBig'. */
export function finish(m) {
  if (!m.z.length) throw new Error('empty');
  if (m.z.length > MAX_ATOMS) throw new Error('tooBig');
  return {
    z: m.z, charge: m.charge || m.z.map(() => 0), pos: round(orient(m.pos)), bonds: m.bonds,
    xy: m.xy ? round(m.xy, 100) : null, n2d: m.xy ? m.xy.length / 2 : 0, info: m.info || null,
    formula: formulaOf(m.z), mass: Math.round(massOf(m.z) * 100) / 100,
  };
}

/* ---------- File formats ---------- */
/** XYZ: atom count, comment line, then "symbol x y z" (first frame only). Returns { model, title }. */
export function parseXYZ(text) {
  const lines = text.split(/\r?\n/);
  const n = parseInt(lines[0], 10);
  if (!(n > 0)) throw new Error('format');
  if (n > MAX_ATOMS) throw new Error('tooBig');
  const z = [], pos = [];
  for (let i = 0; i < n; i++) {
    const f = (lines[i + 2] || '').trim().split(/\s+/);
    if (f.length < 4) throw new Error('format');
    const num = /^\d+$/.test(f[0]) ? +f[0] : atomicNumber(f[0].replace(/[^A-Za-z].*$/, ''));
    const xyz = f.slice(1, 4).map(Number);
    if (xyz.some(v => !Number.isFinite(v))) throw new Error('format');
    z.push(num); pos.push(...xyz);
  }
  return { model: finish({ z, pos, bonds: perceiveBonds(z, pos) }), title: (lines[1] || '').trim().slice(0, 80) };
}

const WATER = new Set(['HOH', 'WAT', 'DOD', 'H2O', 'SOL']);
/** PDB: ATOM/HETATM of the first model, alternative positions A only, without water. Returns { model, title }. */
export function parsePDB(text) {
  const z = [], pos = [], info = [];
  let title = '', any = false;
  for (const line of text.split(/\r?\n/)) {
    const rec = line.slice(0, 6).trim();
    if (rec === 'ENDMDL' && any) break;
    if (rec === 'TITLE') { title = (title ? title + ' ' : '') + line.slice(10).trim(); continue; }
    if (rec !== 'ATOM' && rec !== 'HETATM') continue;
    any = true;
    const alt = line[16];
    if (alt && alt !== ' ' && alt !== 'A' && alt !== '1') continue;
    const res = line.slice(17, 20).trim();
    if (WATER.has(res)) continue;
    const name = line.slice(12, 16).trim();
    let num = atomicNumber(line.slice(76, 78));
    if (!num) num = atomicNumber(name.replace(/[^A-Za-z]/g, '').slice(0, /^[A-Z]{2}/.test(line.slice(12, 14)) ? 2 : 1));
    const xyz = [line.slice(30, 38), line.slice(38, 46), line.slice(46, 54)].map(Number);
    if (xyz.some(v => !Number.isFinite(v))) throw new Error('format');
    if (z.length >= MAX_ATOMS) throw new Error('tooBig');
    z.push(num); pos.push(...xyz);
    const chain = line[21] && line[21] !== ' ' ? ' ' + line[21] : '';
    info.push(`${res} ${line.slice(22, 26).trim()}${chain} · ${name}`);
  }
  if (!z.length) throw new Error('format');
  return { model: finish({ z, pos, bonds: perceiveBonds(z, pos), info }), title: title.slice(0, 80) };
}

/** Guesses the format of a text: 'mol' (Molfile/SDF), 'pdb', 'xyz', 'smiles' or null */
export function sniff(text, fileName = '') {
  const ext = (/\.([a-z0-9]+)$/i.exec(fileName) || [])[1]?.toLowerCase();
  if (ext === 'mol' || ext === 'sdf' || ext === 'sd') return 'mol';
  if (ext === 'pdb' || ext === 'ent') return 'pdb';
  if (ext === 'xyz') return 'xyz';
  if (ext === 'smi' || ext === 'smiles') return 'smiles';
  const head = text.slice(0, 4000);
  if (/V[23]000/.test(head)) return 'mol';
  if (/^(ATOM {2}|HETATM|HEADER|COMPND|CRYST1)/m.test(head)) return 'pdb';
  if (/^\s*\d+\s*\r?\n/.test(head)) return 'xyz';
  const t = text.trim();
  if (t && !/\s/.test(t) && t.length <= 1000) return 'smiles';
  return null;
}
