// Handschrift zu Text: logic without DOM, shared by the page (index.html) and read-worker.js.
//   - model addresses and sizes (fixed revisions), the characters the recognition may return
//   - picture → input of the line finder; its probability map → text lines (rotated boxes) in reading order
//   - line box → straightened strip of 48 px height → recognition output → words with a confidence
(function (root) {
  'use strict';

  const HF = 'https://huggingface.co/PaddlePaddle/';
  const MODELS = {
    det: { url: HF + 'PP-OCRv6_small_det_onnx/resolve/28fe5895c24fd108c19eb3e8479f4ab385fbfc62/inference.onnx', bytes: 9880512 },
    rec: { url: HF + 'PP-OCRv6_small_rec_onnx/resolve/b8f84f0b80c529de40b4fbb3544b84fa7233a513/inference.onnx', bytes: 21159378 },
  };
  const CACHE = 'handwriting-models';

  // Latin part of the model's 18,710 characters (inference.yml): [index of the first one, characters in a row].
  // 0 = blank. The rest (mostly Chinese and Japanese) is ignored.
  const CHARS = [
    [1, '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'],
    [100, '§'], [104, '«'], [108, '°±²³'], [113, 'µ'], [119, '»¼½¾'],
    [124, 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ'
      + 'ĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķĸĹĺĻļĽľĿŀŁłŃńŅņŇňŉŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžſ'],
    [698, '–—'], [702, '‘’“”'], [708, '•'], [710, '…'], [757, '€'], [821, '←'], [823, '→'], [18709, ' '],
  ];
  const TABLE = CHARS.flatMap(([at, s]) => [...s].map((c, i) => [at + i, c]));

  const DET_MAX = 1280;       // long side for the line finder
  const LINE_H = 48;          // height the recognition was trained with
  const LINE_MAX_W = 3200;
  const THRESH = 0.2, BOX_SCORE = 0.45;   // values of the model's configuration
  // The finder marks only the core of a line; ascenders and descenders need more. Larger values take in the
  // neighbouring lines. This and UNSURE are measured on real pages (README.md)
  const GROW = 1.0;
  const UNSURE = 0.7;         // below: the page asks the user to check the word

  /** Size for the line finder: never enlarged, sides are multiples of 32 */
  function detSize(w, h) {
    const f = Math.min(1, DET_MAX / Math.max(w, h));
    const r = v => Math.max(32, Math.round(v * f / 32) * 32);
    return { w: r(w), h: r(h) };
  }

  /** Pixels (RGBA) at a position with bilinear filtering, averaged over n × n points when shrinking.
   *  Maps every target pixel (x, y) to the source with ax·x + bx·y + cx, ay·x + by·y + cy; outside = edge pixel.
   *  Returns planar B, G, R (0…255), the channel order of the models. */
  function sample(src, sw, sh, w, h, [ax, bx, cx, ay, by, cy]) {
    const out = new Float32Array(3 * w * h), size = w * h;
    const n = Math.max(1, Math.min(8, Math.ceil(Math.hypot(bx, by) - 0.25)));
    const maxX = sw - 1, maxY = sh - 1, k = 1 / (n * n);
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = x + (i + 0.5) / n, v = y + (j + 0.5) / n;
        const px = Math.min(maxX, Math.max(0, ax * u + bx * v + cx - 0.5)), py = Math.min(maxY, Math.max(0, ay * u + by * v + cy - 0.5));
        const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0;
        const p = (y0 * sw + x0) * 4, q = x0 < maxX ? 4 : 0, d = y0 < maxY ? sw * 4 : 0;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        r += src[p] * w00 + src[p + q] * w10 + src[p + d] * w01 + src[p + d + q] * w11;
        g += src[p + 1] * w00 + src[p + q + 1] * w10 + src[p + d + 1] * w01 + src[p + d + q + 1] * w11;
        b += src[p + 2] * w00 + src[p + q + 2] * w10 + src[p + d + 2] * w01 + src[p + d + q + 2] * w11;
      }
      out[o] = b * k; out[size + o] = g * k; out[2 * size + o] = r * k;
    }
    return out;
  }

  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  function detInput(src, sw, sh, w, h) {
    const t = sample(src, sw, sh, w, h, [sw / w, 0, 0, 0, sh / h, 0]);
    for (let c = 0, i = 0; c < 3; c++) for (const end = i + w * h; i < end; i++) t[i] = (t[i] / 255 - MEAN[c]) / STD[c];
    return t;
  }

  /* ---------- Probability map → boxes ---------- */
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function hull(pts) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = list => {
      const s = [];
      for (const p of list) { while (s.length > 1 && cross(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); }
      s.pop(); return s;
    };
    return [...half(pts), ...half(pts.reverse())];
  }
  /** Smallest rectangle around the points: centre, w ≥ h along the text, angle in radians (−π/2 … π/2) */
  function minRect(pts) {
    const hl = hull(pts);
    let best = null;
    for (let i = 0; i < hl.length; i++) {
      const p = hl[i], q = hl[(i + 1) % hl.length], a = Math.atan2(q[1] - p[1], q[0] - p[0]), c = Math.cos(a), s = Math.sin(a);
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, y] of hl) {
        const u = x * c + y * s, v = y * c - x * s;
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
      }
      const w = u1 - u0, h = v1 - v0;
      if (!best || w * h < best.w * best.h) {
        const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
        best = { cx: u * c - v * s, cy: u * s + v * c, w, h, a };
      }
    }
    if (!best) return null;
    if (best.w < best.h) { [best.w, best.h] = [best.h, best.w]; best.a += Math.PI / 2; }
    while (best.a > Math.PI / 2) best.a -= Math.PI;
    while (best.a <= -Math.PI / 2) best.a += Math.PI;
    return best;
  }

  /** Text lines in the map (w × h), in pixels of the picture (sw × sh), already grown to full letter height */
  function findLines(map, w, h, sw, sh) {
    const seen = new Uint8Array(w * h), stack = [], lines = [];
    for (let start = 0; start < seen.length; start++) {
      if (seen[start] || map[start] <= THRESH) continue;
      seen[start] = 1; stack.push(start);
      let n = 0, sum = 0;
      const rows = new Map();                    // y → [first x, last x]: enough for the hull
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i - x) / w;
        n++; sum += map[i];
        const r = rows.get(y);
        if (!r) rows.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
        for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
          const j = yy * w + xx;
          if (!seen[j] && map[j] > THRESH) { seen[j] = 1; stack.push(j); }
        }
      }
      if (n < 30 || sum / n < BOX_SCORE) continue;
      const pts = [];
      for (const [y, [a, b]] of rows) pts.push([a * sw / w, y * sh / h], [(b + 1) * sw / w, y * sh / h], [a * sw / w, (y + 1) * sh / h], [(b + 1) * sw / w, (y + 1) * sh / h]);
      const box = minRect(pts);
      if (!box) continue;
      // A single narrow letter ("1", "I") is higher than wide, but still upright text
      if (Math.abs(box.a) > Math.PI / 4 && box.w < box.h * 3) { [box.w, box.h] = [box.h, box.w]; box.a += box.a > 0 ? -Math.PI / 2 : Math.PI / 2; }
      const g = GROW * Math.min(box.w, box.h);
      lines.push({ ...box, w: box.w + g, h: box.h + g });
    }
    return lines;
  }

  /** Reading order: rows from top to bottom (along the slant of the page), parts of a row from left to right */
  function rows(lines) {
    if (!lines.length) return [];
    const angles = lines.map(l => l.a).sort((a, b) => a - b), a = angles[angles.length >> 1], c = Math.cos(a), s = Math.sin(a);
    const items = lines.map(l => ({ l, u: l.cx * c + l.cy * s, v: l.cy * c - l.cx * s })).sort((p, q) => p.v - q.v);
    const out = [];
    for (const it of items) {
      const row = out[out.length - 1];
      // Same row: the centre is close to the row's centre and the parts do not lie above each other
      const same = row && Math.abs(it.v - row[0].v) < 0.25 * Math.min(it.l.h, row[0].l.h)
        && row.every(o => Math.abs(o.u - it.u) > 0.4 * (o.l.w + it.l.w));
      if (same) row.push(it); else out.push([it]);
    }
    return out.map(r => r.sort((p, q) => p.u - q.u).map(p => p.l));
  }

  /* ---------- Line → text ---------- */
  /** Straightened strip of a line for the recognition: { data (planar, −1…1), w, h } */
  function lineInput(src, sw, sh, line) {
    const f = line.h / LINE_H, w = Math.max(LINE_H, Math.min(LINE_MAX_W, Math.round(line.w / f)));
    const c = Math.cos(line.a), s = Math.sin(line.a), fx = line.w / w;
    const data = sample(src, sw, sh, w, LINE_H, [fx * c, -f * s, line.cx - line.w / 2 * c + line.h / 2 * s, fx * s, f * c, line.cy - line.w / 2 * s - line.h / 2 * c]);
    for (let i = 0; i < data.length; i++) data[i] = data[i] / 127.5 - 1;
    return { data, w, h: LINE_H };
  }

  /** Recognition output (steps × classes, probabilities) → [{ text, sure 0…1 }] per word; sure = its weakest letter */
  function decode(probs, steps, classes) {
    const words = [];
    let last = 0, word = null, peak = 0;
    const end = () => { if (word && peak) word.sure = Math.min(word.sure, peak); peak = 0; };
    for (let t = 0; t < steps; t++) {
      const o = t * classes;
      let best = 0, p = probs[o], ch = '';
      for (const [i, c] of TABLE) if (probs[o + i] > p) { p = probs[o + i]; best = i; ch = c; }
      if (best && best === last) { if (ch !== ' ' && p > peak) peak = p; continue; }   // the same letter goes on
      if (last) end();
      last = best;
      if (!best) continue;
      if (ch === ' ') { word = null; continue; }
      if (!word) words.push(word = { text: '', sure: 1 });
      word.text += ch; peak = p;
    }
    end();
    return words;
  }

  /** Lines of a page as flowing text: joined with spaces, words split by a hyphen put together, blank lines stay */
  function flow(text) {
    return text.split(/\n\s*\n/).map(par => par.split('\n').map(l => l.trim()).filter(Boolean)
      .reduce((a, l) => !a ? l : /\p{L}[-=]$/u.test(a) && /^\p{L}/u.test(l) ? (/^\p{Ll}/u.test(l) ? a.slice(0, -1) : a) + l : a + ' ' + l, '')).filter(Boolean).join('\n\n');
  }

  root.Reader = { MODELS, CACHE, UNSURE, LINE_H, detSize, detInput, findLines, rows, lineInput, decode, flow };
})(typeof self !== 'undefined' ? self : globalThis);
