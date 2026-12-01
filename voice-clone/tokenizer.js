// SentencePiece tokenizer (unigram model) for Pocket TTS – a small port, no library needed.
// Reads the pieces from the model's tokenizer.model (protobuf) and encodes like sentencepiece's
// EncodeOptimized: Viterbi over the characters, the best sum of piece scores wins. The settings of the
// Pocket TTS tokenizers are fixed here (checked against sentencepiece 0.2 in tests/voice-clone.spec.mjs):
// identity normalization, "▁" for every space plus one in front, unknown characters as UTF-8 bytes <0xNN>.
// Classic script: importScripts in the worker; the test runs it in Node with a `self` object.
'use strict';
(function (root) {
  const SPACE = '▁';
  const NORMAL = 1, UNKNOWN = 2, USER = 4, BYTE = 6;

  // Minimal protobuf reader: ModelProto field 1 = repeated SentencePiece { 1: piece, 2: score, 3: type }
  function readPieces(bytes) {
    const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const dec = new TextDecoder();
    let pos = 0;
    const varint = end => {
      let v = 0, mul = 1;
      while (pos < end) { const b = buf[pos++]; v += (b & 0x7f) * mul; if (b < 0x80) return v; mul *= 128; }
      throw new Error('tokenizer: bad varint');
    };
    const skip = (wire, end) => {
      if (wire === 0) varint(end);
      else if (wire === 1) pos += 8;
      else if (wire === 2) { const n = varint(end); pos += n; }
      else if (wire === 5) pos += 4;
      else throw new Error('tokenizer: bad wire type ' + wire);
    };
    const pieces = [];
    while (pos < buf.length) {
      const key = varint(buf.length), field = Math.floor(key / 8), wire = key & 7;
      if (field === 1 && wire === 2) {
        const len = varint(buf.length), end = pos + len;
        const p = { piece: '', score: 0, type: NORMAL };
        while (pos < end) {
          const k = varint(end), f = Math.floor(k / 8), w = k & 7;
          if (f === 1 && w === 2) { const n = varint(end); p.piece = dec.decode(buf.subarray(pos, pos + n)); pos += n; }
          else if (f === 2 && w === 5) { p.score = view.getFloat32(pos, true); pos += 4; }
          else if (f === 3 && w === 0) p.type = varint(end);
          else skip(w, end);
        }
        pieces.push(p);
      } else skip(wire, buf.length);
    }
    if (!pieces.length) throw new Error('tokenizer: no pieces');
    return pieces;
  }

  function create(bytes) {
    const pieces = readPieces(bytes);
    const index = new Map();         // piece text → id (pieces that can match text)
    const bytesId = new Map();       // byte value → id of <0xNN>
    let minScore = Infinity, maxScore = -Infinity, maxLen = 1, unkId = 0;
    pieces.forEach((p, id) => {
      if (p.type === UNKNOWN) unkId = id;
      if (p.type === BYTE) { const m = /^<0x([0-9A-F]{2})>$/.exec(p.piece); if (m) bytesId.set(parseInt(m[1], 16), id); return; }
      if (p.type !== NORMAL && p.type !== USER) return;
      index.set(p.piece, id);
      maxLen = Math.max(maxLen, [...p.piece].length);
      if (p.type === NORMAL) { minScore = Math.min(minScore, p.score); maxScore = Math.max(maxScore, p.score); }
    });
    const unkScore = minScore - 10;
    const enc = new TextEncoder();

    function encode(text) {
      const chars = [...(SPACE + String(text).replaceAll(' ', SPACE))];
      const n = chars.length;
      const best = new Float64Array(n + 1).fill(-Infinity);
      const from = new Int32Array(n + 1), via = new Int32Array(n + 1);
      best[0] = 0;
      for (let i = 0; i < n; i++) {
        if (best[i] === -Infinity) continue;
        let piece = '', single = false;
        for (let len = 1; len <= maxLen && i + len <= n; len++) {
          piece += chars[i + len - 1];
          const id = index.get(piece);
          if (id === undefined) continue;
          if (len === 1) single = true;
          const p = pieces[id];
          const s = best[i] + (p.type === USER ? len * maxScore - 0.1 : p.score);
          if (s > best[i + len]) { best[i + len] = s; from[i + len] = i; via[i + len] = id; }
        }
        if (!single) {
          const s = best[i] + unkScore;
          if (s > best[i + 1]) { best[i + 1] = s; from[i + 1] = i; via[i + 1] = -1; }
        }
      }
      const out = [];
      for (let e = n; e > 0; e = from[e]) {
        if (via[e] >= 0) { out.push([via[e]]); continue; }
        // Unknown character → its UTF-8 bytes (byte fallback)
        const b = [...enc.encode(chars.slice(from[e], e).join(''))].map(x => bytesId.has(x) ? bytesId.get(x) : unkId);
        out.push(b);
      }
      return out.reverse().flat();
    }

    function decode(ids) {
      const bytes = [];
      for (const id of ids) {
        const p = pieces[id];
        if (!p) continue;
        if (p.type === BYTE) bytes.push(parseInt(p.piece.slice(3, 5), 16));
        else if (p.type === NORMAL || p.type === USER) bytes.push(...enc.encode(p.piece));
      }
      return new TextDecoder().decode(new Uint8Array(bytes)).replaceAll(SPACE, ' ').replace(/^ /, '');
    }
    return { encode, decode, size: pieces.length };
  }

  root.SpmTokenizer = { create };
})(self);
