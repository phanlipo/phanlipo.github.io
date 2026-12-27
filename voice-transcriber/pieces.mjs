// Cuts a recording into pieces of at most 30 s (Whisper's window), without DOM and without a model (used by worker.js,
// tested in tests/voice-transcriber.spec.mjs). Every finished piece is safe on the page: when the phone takes the
// graphics card away in the background, the page goes on with the next piece instead of starting over.
export const MAX_S = 29;       // a little under 30 s
const MIN_S = 18, REST_S = 8, BLOCK_S = 0.1, PAUSE_BLOCKS = 3;

/** End (sample index) of the piece starting at `from`: the quietest 0.3 s between 18 and 29 s, so no word is cut. */
export function pieceEnd(samples, from, rate = 16000) {
  const left = samples.length - from;
  if (left <= MAX_S * rate) return samples.length;
  const block = Math.round(BLOCK_S * rate);
  // Shortly before the end cut earlier: Whisper guesses when the last piece is only a few syllables
  const last = from + Math.min(MAX_S * rate, left - REST_S * rate);
  const first = from + Math.floor(Math.min(MIN_S * rate, left / 2) / block) * block;
  const energy = [];
  for (let i = first; i + block <= last; i += block) {
    let e = 0;
    for (let k = i; k < i + block; k++) e += samples[k] * samples[k];
    energy.push(e);
  }
  let best = 0, bestE = Infinity;
  for (let i = 0; i + PAUSE_BLOCKS <= energy.length; i++) {
    let e = 0;
    for (let k = 0; k < PAUSE_BLOCKS; k++) e += energy[i + k];
    if (e <= bestE) { bestE = e; best = i; }   // equally quiet: the later one, fewer pieces
  }
  return first + best * block + Math.floor(PAUSE_BLOCKS * block / 2);
}
