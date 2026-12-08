// Lossless JPEG decoder (ITU-T T.81, process 14 – "JPEG Lossless" in DICOM, transfer syntaxes …4.57 and …4.70):
// Huffman-coded differences to a predicted sample, 2–16 bits, one or more components, restart markers.
// Browsers cannot decode it (they only know baseline/progressive JPEG). No DOM; used by dicom.mjs and the tests.
// Returns {width, height, components, precision, data: Uint16Array with the samples interleaved}.

export class JpegError extends Error {}

export function decodeLossless(bytes) {
  const b = bytes;
  const u16 = p => (b[p] << 8) | b[p + 1];
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new JpegError('no SOI');
  const tables = [];
  let frame = null, restart = 0, planes = null, pos = 2;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) { pos++; continue; }
    const m = b[pos + 1];
    if (m === 0xff) { pos++; continue; }
    if (m === 0xd9) break;                                    // EOI
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { pos += 2; continue; }
    const len = u16(pos + 2), seg = pos + 4, end = pos + 2 + len;
    if (end > b.length) throw new JpegError('truncated');
    if (m === 0xc3 || m === 0xc7 || m === 0xcb || m === 0xcf) {
      if (m !== 0xc3) throw new JpegError('unsupported SOF ' + m.toString(16));
      const n = b[seg + 5];
      frame = { precision: b[seg], height: u16(seg + 1), width: u16(seg + 3), comps: [] };
      for (let i = 0; i < n; i++) frame.comps.push({ id: b[seg + 6 + i * 3], hv: b[seg + 7 + i * 3] });
      if (frame.comps.some(c => c.hv !== 0x11)) throw new JpegError('subsampling');
      if (!frame.width || !frame.height) throw new JpegError('size');
      planes = frame.comps.map(() => new Uint16Array(frame.width * frame.height));
    } else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      throw new JpegError('not lossless');
    } else if (m === 0xc4) {
      let p = seg;
      while (p < end) {
        const id = b[p] & 15, counts = b.subarray(p + 1, p + 17);
        let total = 0;
        for (const c of counts) total += c;
        tables[id] = buildTable(counts, b.subarray(p + 17, p + 17 + total));
        p += 17 + total;
      }
    } else if (m === 0xdd) {
      restart = u16(seg);
    } else if (m === 0xda) {
      if (!frame) throw new JpegError('SOS before SOF');
      const ns = b[seg];
      const scan = [];
      for (let i = 0; i < ns; i++) {
        const ci = frame.comps.findIndex(c => c.id === b[seg + 1 + i * 2]);
        const table = tables[b[seg + 2 + i * 2] >> 4];
        if (ci < 0 || !table) throw new JpegError('scan component');
        scan.push({ plane: planes[ci], table });
      }
      const predictor = b[seg + 1 + ns * 2], pt = b[seg + 3 + ns * 2] & 15;
      pos = decodeScan(b, end, frame, scan, predictor, pt, restart);
      continue;
    }
    pos = end;
  }
  if (!frame) throw new JpegError('no frame');
  const n = frame.width * frame.height, nc = planes.length;
  let data = planes[0];
  if (nc > 1) {
    data = new Uint16Array(n * nc);
    for (let c = 0; c < nc; c++) { const pl = planes[c]; for (let p = 0; p < n; p++) data[p * nc + c] = pl[p]; }
  }
  return { width: frame.width, height: frame.height, components: nc, precision: frame.precision, data };
}

// Huffman table as a 16-bit lookup: entry = (code length << 8) | value
function buildTable(counts, values) {
  const lut = new Uint16Array(65536);
  let code = 0, k = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < counts[len - 1]; i++) {
      const shift = 16 - len, from = code << shift, to = (code + 1) << shift;
      if (to > 65536) throw new JpegError('huffman');
      lut.fill((len << 8) | values[k++], from, to);
      code++;
    }
    code <<= 1;
  }
  return lut;
}

function decodeScan(b, end0, frame, scan, predictor, pt, restart) {
  const W = frame.width, H = frame.height, P = frame.precision;
  const init = 1 << (P - pt - 1);
  let pos = end0, bits = 0, nbits = 0, marker = false;
  // Bit reader: 0xFF00 is a stuffed 0xFF; any other marker ends the data (zeros are fed after it)
  const fill = () => {
    while (nbits <= 24) {
      let byte = 0;
      if (!marker && pos < b.length) {
        byte = b[pos];
        if (byte === 0xff) {
          const nx = b[pos + 1];
          if (nx === 0) pos += 2;
          else { marker = true; byte = 0; }
        } else pos++;
      }
      bits = (bits << 8 | byte) >>> 0;
      nbits += 8;
    }
  };
  const peek16 = () => { if (nbits < 16) fill(); return (bits >>> (nbits - 16)) & 0xffff; };
  const take = n => { if (n === 0) return 0; if (nbits < n) fill(); nbits -= n; return (bits >>> nbits) & ((1 << n) - 1); };
  const decode = table => {
    const e = table[peek16()];
    const len = e >> 8;
    if (!len) throw new JpegError('bad code');
    nbits -= len;
    const s = e & 255;
    if (s === 0) return 0;
    if (s === 16) return 32768;
    const v = take(s);
    return v < (1 << (s - 1)) ? v - (1 << s) + 1 : v;
  };
  const nc = scan.length;
  let mcus = 0, firstLine = true, fresh = true;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (restart && mcus && mcus % restart === 0) {
        // restart marker: byte align, skip FFDn, prediction starts over as on the first line
        nbits = 0; bits = 0; marker = false;
        while (pos + 1 < b.length && !(b[pos] === 0xff && b[pos + 1] >= 0xd0 && b[pos + 1] <= 0xd7)) pos++;
        pos += 2;
        firstLine = true; fresh = true;
      }
      mcus++;
      const p = y * W + x;
      for (let c = 0; c < nc; c++) {
        const pl = scan[c].plane;
        let pred;
        if (fresh) pred = init;                                  // first sample of the image or of a restart interval
        else if (firstLine) pred = x === 0 ? pl[p - W] : pl[p - 1];
        else if (x === 0) pred = pl[p - W];
        else {
          const ra = pl[p - 1], rb = pl[p - W], rc = pl[p - W - 1];
          switch (predictor) {
            case 1: pred = ra; break;
            case 2: pred = rb; break;
            case 3: pred = rc; break;
            case 4: pred = ra + rb - rc; break;
            case 5: pred = ra + ((rb - rc) >> 1); break;
            case 6: pred = rb + ((ra - rc) >> 1); break;
            case 7: pred = (ra + rb) >> 1; break;
            default: pred = ra;
          }
        }
        pl[p] = (pred + decode(scan[c].table)) & 0xffff;
      }
      fresh = false;
      if (x === W - 1) firstLine = false;
    }
  }
  if (pt) for (const s of scan) for (let p = 0; p < W * H; p++) s.plane[p] = (s.plane[p] << pt) & 0xffff;
  // continue after the scan's data: find the next marker that is not a restart marker
  while (pos + 1 < b.length && !(b[pos] === 0xff && b[pos + 1] !== 0 && !(b[pos + 1] >= 0xd0 && b[pos + 1] <= 0xd7))) pos++;
  return pos;
}
