// DWG Viewer worker: reads a DWG or DXF file with GNU LibreDWG (WebAssembly) and turns
// it into drawing geometry (geometry.mjs). Started from the app folder so it stays inside the service worker's
// scope and works offline. The WebAssembly file (≈ 8 MB) is loaded on first use and then cached.
//
// Message in:  { id, buf: ArrayBuffer, kind: 'dwg' | 'dxf' }
// Messages out: { id, step: 'load' | 'read' | 'convert' } progress, then { id, ok: true, model } or
//               { id, ok: false, code } – codes are translated on the page (AGENTS.md "Sprachen").
import { LibreDwg, Dwg_File_Type, createModule } from '../assets/vendor/libredwg/dist/libredwg-web.js';
import { build, dxfLayers, fixUtf8 } from './geometry.mjs';

let lib = null;
let libMessages = 0;

// DWG version from the first 6 bytes (AC1032 = AutoCAD 2018 …)
const VERSIONS = {
  AC1032: '2018–2025', AC1027: '2013–2017', AC1024: '2010–2012', AC1021: '2007–2009', AC1018: '2004–2006',
  AC1015: '2000–2002', AC1014: 'R14', AC1012: 'R13', AC1009: 'R11/R12', AC1006: 'R10',
};

self.onmessage = async ev => {
  const { id, buf, kind } = ev.data;
  const post = (msg, transfer) => self.postMessage({ id, ...msg }, transfer || []);
  try {
    post({ step: 'load' });
    if (!lib) {
      // LibreDWG's own console output (warnings about single objects) is counted, not printed
      try { lib = LibreDwg.createByWasmInstance(await createModule({ print: () => {}, printErr: () => { libMessages++; } })); }
      catch (e) { post({ ok: false, code: /memory|Memory|RangeError/.test(String(e)) ? 'memory' : 'load', detail: String(e && e.message || e).slice(0, 160) }); return; }
    }
    post({ step: 'read' });
    const bytes = new Uint8Array(buf);
    const magic = String.fromCharCode(...bytes.subarray(0, 6));
    let data, readError = 0;
    libMessages = 0;
    // The wrapper reports non-fatal read problems with console.warn("… error code: N") – kept for the diagnostics
    const warn = console.warn;
    console.warn = (...a) => { const m = /error code:?\s*(\d+)/i.exec(a.map(String).join(' ')); if (m) readError = +m[1]; };
    try { data = lib.dwg_read_data(bytes, kind === 'dxf' ? Dwg_File_Type.DXF : Dwg_File_Type.DWG); }
    catch (e) {
      const msg = String(e && e.message || e);
      post({ ok: false, code: /memory/i.test(msg) ? 'memory' : 'corrupt', detail: msg.slice(0, 160) });
      lib = null; // the module may be in a broken state – start fresh next time
      return;
    } finally { console.warn = warn; }
    if (!data) { post({ ok: false, code: 'corrupt' }); return; }
    post({ step: 'convert' });
    let db;
    try { db = lib.convert(data); } finally { lib.dwg_free(data); }
    let opts = {};
    if (kind === 'dxf' && !/^AutoCAD Binary DXF/.test(String.fromCharCode(...bytes.subarray(0, 18)))) {
      // ASCII DXF: layer on/off from the file itself; texts are UTF-8 from AutoCAD 2007 on
      const text = new TextDecoder('utf-8').decode(bytes);
      opts = { dxfLayers: dxfLayers(text), fixText: fixUtf8 };
    }
    const model = build(db, opts);
    if (!model.stats.entities) {
      // no block table at all: the file could not be read; else the model space is just empty
      const blocks = db.tables && db.tables.BLOCK_RECORD && db.tables.BLOCK_RECORD.entries;
      post({ ok: false, code: blocks && blocks.length ? 'empty' : 'corrupt' });
      return;
    }
    model.stats.readError = readError;
    model.stats.libMessages = libMessages;
    model.version = kind === 'dxf' ? 'DXF' : (VERSIONS[magic] || magic.replace(/[^\w]/g, ''));
    const transfer = [model.boxes.buffer];
    for (const b of model.strokes) transfer.push(b.pts.buffer, b.starts.buffer);
    for (const b of model.fills) transfer.push(b.pts.buffer, b.starts.buffer, b.shapes.buffer);
    for (const h of model.hatches) for (const r of h.rings) transfer.push(r.buffer);
    post({ ok: true, model }, transfer);
  } catch (e) {
    const msg = String(e && e.message || e);
    post({ ok: false, code: /memory|RangeError/i.test(msg) ? 'memory' : 'corrupt', detail: msg.slice(0, 160) });
    lib = null;
  }
};
