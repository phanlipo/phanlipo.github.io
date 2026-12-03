// Worker of the molecule viewer: OpenChemLib (about 2.5 MB with its data) reads SMILES and Molfiles and computes
// 3D structures off the main thread – a conformer can take a few seconds on a phone. Loaded on first use.
// Messages in: { id, type: 'smiles' | 'mol', text }; out: { id, model, title } or { id, error: code }.
// Error codes (translated on the page): smiles, format, no3d, tooBig, tooBigSmiles, empty, load.
import * as OCL from '../assets/vendor/openchemlib/openchemlib.js';
import { fromSmiles, fromMolfile } from './chem.mjs';

const ready = fetch('../assets/vendor/openchemlib/resources.json')
  .then(r => { if (!r.ok) throw new Error('load'); return r.text(); })
  .then(json => OCL.Resources.register(json));

self.onmessage = async e => {
  const { id, type, text } = e.data || {};
  try {
    await ready.catch(() => { throw new Error('load'); });
    const t0 = performance.now();
    const res = type === 'smiles' ? { model: fromSmiles(OCL, text), title: '' } : fromMolfile(OCL, text);
    self.postMessage({ id, ...res, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    const code = /^(smiles|format|no3d|tooBig|tooBigSmiles|empty|load)$/.test(err && err.message) ? err.message : 'format';
    self.postMessage({ id, error: code });
  }
};
self.postMessage({ ready: true });
