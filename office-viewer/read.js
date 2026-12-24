/* Office viewer – detect the format from the content (not the file name) and read it into a model.
   Office.read(file, {locale, trueText, falseText}) → {model, format, media}
   format: docx/xlsx/pptx, odt/ods/odp (also flat .fodt/.fods/.fodp), doc/xls/ppt, rtf, csv. */
(function(){
'use strict';
const O = window.Office;

O.FORMATS = {
  docx: { kind: 'doc', label: 'Word (DOCX)' }, odt: { kind: 'doc', label: 'OpenDocument Text (ODT)' }, doc: { kind: 'doc', label: 'Word 97–2003 (DOC)' }, rtf: { kind: 'doc', label: 'Rich Text (RTF)' },
  xlsx: { kind: 'sheet', label: 'Excel (XLSX)' }, ods: { kind: 'sheet', label: 'OpenDocument Tabelle (ODS)', labelEn: 'OpenDocument Spreadsheet (ODS)' }, xls: { kind: 'sheet', label: 'Excel 97–2003 (XLS)' }, csv: { kind: 'sheet', label: 'CSV' },
  pptx: { kind: 'slides', label: 'PowerPoint (PPTX)' }, odp: { kind: 'slides', label: 'OpenDocument Präsentation (ODP)', labelEn: 'OpenDocument Presentation (ODP)' }, ppt: { kind: 'slides', label: 'PowerPoint 97–2003 (PPT)' },
};

O.detect = async function (bytes, name) {
  const lower = String(name || '').toLowerCase();
  if (await Zip.is(new Blob([bytes]))) {
    const zip = await O.openZip(bytes);
    if (zip.has('word/document.xml') || zip.names().some(n => /^word\/document\d*\.xml$/i.test(n))) return { format: 'docx', zip };
    if (zip.has('xl/workbook.xml') || zip.names().some(n => /^xl\/workbook.*\.xml$/i.test(n))) return { format: 'xlsx', zip };
    if (zip.has('ppt/presentation.xml')) return { format: 'pptx', zip };
    let mime = (await zip.text('mimetype') || '').trim();
    if (!mime && zip.has('content.xml')) {
      const c = await zip.text('content.xml');
      mime = /<office:spreadsheet/.test(c) ? 'opendocument.spreadsheet' : /<office:presentation/.test(c) ? 'opendocument.presentation' : /<office:text/.test(c) ? 'opendocument.text' : '';
    }
    const kind = O.odfType(mime);
    if (kind) return { format: { doc: 'odt', sheet: 'ods', slides: 'odp' }[kind], zip };
    throw O.err('unknown', 'zip without office document');
  }
  if (O.isCfb(bytes)) {
    const cfb = O.openCfb(bytes);
    if (cfb.has('EncryptionInfo') || cfb.has('EncryptedPackage')) throw O.err('encrypted');
    if (cfb.has('WordDocument')) return { format: 'doc', cfb };
    if (cfb.has('Workbook') || cfb.has('Book')) return { format: 'xls', cfb };
    if (cfb.has('PowerPoint Document')) return { format: 'ppt', cfb };
    throw O.err('unknown', 'compound file without office stream');
  }
  const head = new TextDecoder('utf-8').decode(bytes.subarray(0, 2000));
  if (/^\s*\{\\rtf/.test(head)) return { format: 'rtf' };
  // Flat OpenDocument XML
  if (/^\s*(<\?xml[^>]*>\s*)?<office:document[\s>]/.test(head) || /<office:document\s/.test(head)) {
    const doc = O.parseXml(new TextDecoder('utf-8').decode(bytes));
    const mime = O.attr(doc.documentElement, 'mimetype') || '';
    const kind = O.odfType(mime) || (O.first(doc, 'spreadsheet') ? 'sheet' : O.first(doc, 'presentation') ? 'slides' : 'doc');
    return { format: { doc: 'odt', sheet: 'ods', slides: 'odp' }[kind], zip: { flat: doc, bytes: async () => null } };
  }
  if (/\.(csv|tsv|txt)$/.test(lower) || isText(bytes)) {
    if (/\.(csv|tsv)$/.test(lower) || /[;,\t]/.test(head)) return { format: 'csv' };
  }
  throw O.err('unknown', 'unknown format');
};
function isText(b) {
  const n = Math.min(b.length, 4000);
  for (let i = 0; i < n; i++) { const c = b[i]; if (c === 0 || (c < 9) || (c > 13 && c < 32 && c !== 27)) return false; }
  return n > 0;
}

O.read = async function (file, opts = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const media = O.media();
  const { format, zip, cfb } = await O.detect(bytes, file.name);
  let model;
  try {
    switch (format) {
      case 'docx': model = await O.readDocx(zip, media); break;
      case 'xlsx': model = await O.readXlsx(zip, opts); break;
      case 'pptx': model = await O.readPptx(zip, media); break;
      case 'odt': model = await O.readOdt(zip, media, opts); break;
      case 'ods': model = await O.readOds(zip, opts); break;
      case 'odp': model = await O.readOdp(zip, media, opts); break;
      case 'doc': model = O.readDoc(cfb); break;
      case 'xls': model = O.readXls(cfb, opts); break;
      case 'ppt': model = O.readPpt(cfb); break;
      case 'rtf': model = O.readRtf(bytes, media); break;
      case 'csv': model = O.readCsv(bytes, file.name); break;
    }
  } catch (e) {
    for (const u of media.urls) URL.revokeObjectURL(u);
    if (!e.code) e.code = 'corrupt';
    throw e;
  }
  return { model, format, media };
};

// Plain text of the whole model or one part (slide/sheet number, 1-based) – for WebMCP
O.text = function (model, part) {
  if (model.kind === 'doc') return O.blocksText(model.blocks);
  if (model.kind === 'sheet') {
    const list = part ? [model.sheets[part - 1]].filter(Boolean) : model.sheets;
    return list.map(s => (list.length > 1 ? `# ${s.name}\n` : '') + (s.rows || []).map(r => r ? Array.from(r, c => c ? c.v.replace(/[\t\n]/g, ' ') : '').join('\t') : '').join('\n').replace(/\n+$/, '')).join('\n\n');
  }
  const list = part ? [model.slides[part - 1]].filter(Boolean) : model.slides;
  return list.map((s, i) => {
    const n = part || i + 1;
    const t = s.items.map(it => it.text ? O.blocksText(it.text.blocks) : it.table ? O.blocksText([it.table]) : '').filter(x => x.trim()).join('\n');
    return (list.length > 1 || part ? `# ${n}\n` : '') + t + (s.notes ? `\n(${s.notes})` : '');
  }).join('\n\n');
};
})();
