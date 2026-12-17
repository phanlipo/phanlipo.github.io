/* Karaoke logic without DOM (see karaoke/README.md): pitch detection, the timeline of a song and scoring.
   window.Karaoke = { detect, toMidi, fold, timeline, Scorer, rating, MAX }
   - detect(buf, sampleRate) → { freq, clarity, rms } or null (silence / no clear pitch) – YIN on one block
     of samples (Float32Array, e.g. AnalyserNode.getFloatTimeDomainData), voices from 65 to 1100 Hz
   - toMidi(freq) → MIDI number as a float (69 = A4 = 440 Hz)
   - fold(sung, target) → sung shifted by whole octaves as close as possible to target (scoring ignores the
     octave, as in every karaoke game: children, women and men sing the same song)
   - timeline(song, { verses, speed, Songs }) → { notes, lines, end } in seconds, from a song of
     assets/shared/songs.js (melody + syllables). Notes: { t0, t1, midi, text, hold, wordEnd, line };
     lines: { t0, t1, from, to } (index range into notes). Tied notes are joined; "_" holds the previous
     syllable over a new note (hold: true, no text of its own). The format is independent of the songbook,
     so other sources (UltraStar files, see README) can produce the same timeline.
   - ultrastar(text) → { title, artist, media: { mp3, video, videogap }, start, tl } from an UltraStar .txt
     (the common karaoke format: "#BPM", "#GAP", note lines ": start length pitch syllable", "*" golden =
     double points, "F"/"R"/"G" free = not scored, "- start" line break, "E" end; duets: first singer only).
     Throws KaraokeError with a code (missing-bpm, no-notes, relative) for the page to translate.
   - new Scorer(timeline, { tolerance }) – feed(t, dt, midi|null) every frame; points() 0…MAX;
     lineResult(i) 0…1; noteHit(i) seconds sung right */
(function () {
'use strict';

const MAX = 10000;
const MIN_F = 65, MAX_F = 1100;

// YIN (de Cheveigné & Kawahara 2002): cumulative mean normalised difference, first dip under the
// threshold, parabolic interpolation. Returns null for silence or when no period is clear enough.
function detect(buf, sampleRate) {
  const n = buf.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / n);
  if (rms < 0.004) return null;
  const tauMin = Math.max(2, Math.floor(sampleRate / MAX_F));
  const tauMax = Math.min(Math.floor(n / 2), Math.ceil(sampleRate / MIN_F));
  const w = n - tauMax;
  if (w < 32 || tauMax <= tauMin) return null;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
    d[tau] = s;
  }
  // Cumulative mean normalised difference
  d[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
  const TH = 0.15;
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (d[t] < TH) {
      while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
      tau = t; break;
    }
  }
  if (tau < 0) return null;
  // Parabolic interpolation around the minimum
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b;
    if (den) better = tau + (a - c) / (2 * den);
  }
  const freq = sampleRate / better;
  if (freq < MIN_F || freq > MAX_F) return null;
  return { freq, clarity: 1 - d[tau], rms };
}

const toMidi = f => 69 + 12 * Math.log2(f / 440);
const fold = (sung, target) => sung + 12 * Math.round((target - sung) / 12);

// Units of a verse in the songbook's lyric format: "Al-le mei-ne" → [{ text: 'Al' }, { text: 'le', wordEnd }, …]
function units(verse) {
  const out = [];
  for (const w of String(verse).trim().split(/\s+/)) {
    if (!w) continue;
    const parts = w.split('-');
    parts.forEach((p, i) => {
      const end = i === parts.length - 1;
      if (p === '_') out.push({ hold: true, wordEnd: end });
      else out.push({ text: p === '*' ? '' : p, wordEnd: end });
    });
  }
  return out;
}

function timeline(song, opts) {
  const S = opts.Songs;
  const verses = opts.verses && opts.verses.length ? opts.verses : [0];
  const spb = 60 / (song.bpm * (opts.speed || 100) / 100);  // seconds per beat (quarter note)
  const toks = S.tokens(song.melody);
  const len = toks.reduce((m, x) => m + x.d, 0);
  const gap = S.barBeats(song.meter);
  const notes = [], lines = [];
  let beat0 = 0;
  for (const v of verses) {
    const u = units(song.lyrics[v] || '');
    const sung = toks.filter(x => x.n != null).length;
    if (u.length !== sung) throw new Error(`${song.id}: verse ${v + 1} has ${u.length} syllables for ${sung} notes`);
    let k = 0, prevTie = false;
    const first = notes.length;
    toks.forEach((x, i) => {
      if (x.n == null) { prevTie = false; return; }
      const unit = u[k++];
      const t0 = (beat0 + x.t) * spb, t1 = (beat0 + x.t + x.d) * spb;
      if (prevTie && notes.length > first) {
        // Tied to the previous note: one longer note (its syllable is "_")
        notes[notes.length - 1].t1 = t1;
      } else {
        notes.push({ t0, t1, midi: x.n, text: unit.hold ? '' : unit.text, hold: !!unit.hold, wordEnd: !!unit.wordEnd, tok: i });
      }
      prevTie = x.tie;
    });
    // Lines: break at a word end after punctuation, when the line gets long, or before a rest of a beat or more
    let from = first, chars = 0;
    for (let i = first; i < notes.length; i++) {
      const nt = notes[i];
      chars += nt.text.length + (nt.wordEnd ? 1 : 0);
      const next = notes[i + 1];
      const last = i === notes.length - 1;
      const pause = next ? next.t0 - nt.t1 : 0;
      const endsWord = !(next && next.hold) && syllable(notes, i, first).wordEnd;
      const punct = /[.,;:!?]$/.test(syllable(notes, i, first).text);
      if (last || (endsWord && ((punct && i - from >= 2) || chars >= 26 || (pause >= spb * 0.99 && i - from >= 2)))) {
        lines.push({ t0: notes[from].t0, t1: nt.t1, from, to: i });
        from = i + 1; chars = 0;
      }
    }
    beat0 += len + gap;
  }
  notes.forEach((n, i) => { n.line = lines.findIndex(l => i >= l.from && i <= l.to); });
  return { notes, lines, end: notes.length ? notes[notes.length - 1].t1 : 0, spb };
}
// The note with the syllable that note i sings (held notes belong to the one before)
function syllable(notes, i, first) { while (i > first && notes[i].hold) i--; return notes[i]; }

// Scoring: per note the time sung within the tolerance; a note counts full at 80 % of its length
// (the voice needs a moment to start and to be detected). Points are weighted by note length; golden notes
// (UltraStar) count twice, free notes not at all. lineResult is -1 for a line without scored notes.
class Scorer {
  constructor(tl, opts) {
    this.tl = tl;
    this.tol = (opts && opts.tolerance) || 1;
    this.hit = new Float32Array(tl.notes.length);
    this.w = tl.notes.map(n => n.free ? 0 : (n.t1 - n.t0) * (n.gold ? 2 : 1));
    this.total = this.w.reduce((m, x) => m + x, 0) || 1;
    this.i = 0;
  }
  // The note sounding at time t (index) or -1
  at(t) {
    const ns = this.tl.notes;
    if (this.i > 0 && ns[this.i - 1] && t < ns[this.i - 1].t0) this.i = 0;
    while (this.i < ns.length && ns[this.i].t1 <= t) this.i++;
    return this.i < ns.length && ns[this.i].t0 <= t ? this.i : -1;
  }
  feed(t, dt, midi) {
    const i = this.at(t);
    if (i < 0 || midi == null || this.tl.notes[i].free) return false;
    const target = this.tl.notes[i].midi;
    if (Math.abs(fold(midi, target) - target) > this.tol) return false;
    this.hit[i] += dt;
    return true;
  }
  credit(i) { const n = this.tl.notes[i], d = n.t1 - n.t0; return Math.min(1, this.hit[i] / (d * 0.8)); }
  noteHit(i) { return this.hit[i]; }
  points() {
    let s = 0;
    this.w.forEach((w, i) => { s += this.credit(i) * w; });
    return Math.round(MAX * s / this.total);
  }
  lineResult(li) {
    const l = this.tl.lines[li];
    let s = 0, d = 0;
    for (let i = l.from; i <= l.to; i++) { s += this.credit(i) * this.w[i]; d += this.w[i]; }
    return d ? s / d : -1;
  }
}

// Rating of the points (0 = keep practising … 4 = superstar)
const rating = p => p >= 8000 ? 4 : p >= 6000 ? 3 : p >= 4000 ? 2 : p >= 2000 ? 1 : 0;

// ---------- UltraStar .txt ----------
class KaraokeError extends Error { constructor(code, text) { super(text); this.code = code; } }
const num = v => Number(String(v).trim().replace(',', '.'));
function ultrastar(text) {
  const head = {}, notes = [], lines = [];
  let player = 0, lineFrom = 0;
  const raw = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  for (const ln of raw) {
    if (!ln.trim()) continue;
    if (ln[0] === '#') {
      const m = /^#([^:]+):(.*)$/.exec(ln);
      if (m) head[m[1].trim().toUpperCase()] = m[2].trim();
      continue;
    }
    const kind = ln[0];
    if (kind === 'E') break;
    if (kind === 'P') { player = Number(ln.slice(1).trim()) || 0; continue; }
    if (player > 1) continue;                       // duets: first singer
    if (kind === '-') {
      if (notes.length > lineFrom) { lines.push({ from: lineFrom, to: notes.length - 1 }); lineFrom = notes.length; }
      continue;
    }
    const m = /^([:*FRG])\s+(-?\d+)\s+(\d+)\s+(-?\d+)\s?(.*)$/.exec(ln);
    if (!m) continue;
    const syl = m[5];
    notes.push({ beat: Number(m[2]), len: Number(m[3]), midi: 60 + Number(m[4]), raw: syl,
      gold: m[1] === '*', free: m[1] === 'F' || m[1] === 'R' || m[1] === 'G' });
  }
  if (notes.length > lineFrom) lines.push({ from: lineFrom, to: notes.length - 1 });
  if (/^yes$/i.test(head.RELATIVE || '')) throw new KaraokeError('relative', 'Relative UltraStar files are not supported');
  const bpm = num(head.BPM || '');
  if (!(bpm > 0)) throw new KaraokeError('missing-bpm', 'No #BPM');
  if (!notes.length) throw new KaraokeError('no-notes', 'No notes');
  // UltraStar beats are quarters of a beat: one beat lasts 60 / (BPM × 4) seconds, from #GAP (ms) on
  const spb = 60 / (bpm * 4), gap = (num(head.GAP || '0') || 0) / 1000;
  const out = notes.map((n, i) => {
    const txt = n.raw.replace(/\s+$/, '');
    const hold = /^\s*~\s*$/.test(txt) || txt.trim() === '';
    // The word ends before the next syllable with a leading space – held notes ("~") in between do not count
    let j = i + 1;
    while (j < notes.length && /^\s*~\s*$/.test(notes[j].raw) && !lines.some(l => l.from === j)) j++;
    const next = notes[j];
    const lastInLine = lines.some(l => l.to === j - 1);
    const wordEnd = /\s$/.test(n.raw) || lastInLine || !next || /^\s/.test(next.raw) || lines.some(l => l.from === j);
    return { t0: gap + n.beat * spb, t1: gap + (n.beat + Math.max(1, n.len)) * spb, midi: n.midi,
      text: hold ? '' : txt.trim().replace(/^~/, ''), hold: hold && i > 0, wordEnd, gold: n.gold, free: n.free };
  });
  const tlLines = lines.map(l => ({ t0: out[l.from].t0, t1: out[l.to].t1, from: l.from, to: l.to }));
  out.forEach((n, i) => { n.line = tlLines.findIndex(l => i >= l.from && i <= l.to); });
  return {
    title: head.TITLE || '', artist: head.ARTIST || '',
    media: { mp3: head.MP3 || head.AUDIO || '', video: head.VIDEO || '', videogap: num(head.VIDEOGAP || '0') || 0 },
    start: num(head.START || '0') || 0,
    tl: { notes: out, lines: tlLines, end: out[out.length - 1].t1, spb }
  };
}

window.Karaoke = { detect, toMidi, fold, timeline, units, ultrastar, KaraokeError, Scorer, rating, MAX };
})();
