// Solver worker: builds the move tables once (about a second) and answers { id, n, state } with { id, moves } –
// moves as [a, l, q] triples (cube.js), or { id, error }. Errors are codes, the page translates them.
importScripts('cube.js', 'solver.js');
self.onmessage = e => {
  const { id, n, state } = e.data || {};
  try {
    const t0 = Date.now();
    const r = self.CubeSolver.solve(Uint8Array.from(state), n);
    if (r.error) { self.postMessage({ id, error: r.error }); return; }
    self.postMessage({ id, moves: r.moves.map(m => [m.a, m.l, m.q]), ms: Date.now() - t0 });
  } catch (err) {
    self.postMessage({ id, error: 'failed', detail: String(err && err.name || 'Error') });
  }
};
