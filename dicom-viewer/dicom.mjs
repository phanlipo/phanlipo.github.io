// DICOM reader without DOM: file → data set (elements), image description, frames as pixel arrays, VOI window.
// Used by the page (index.html) and imported by the tests. JPEG baseline frames are decoded by the browser
// (a callback from the page); JPEG lossless by jpeg-lossless.mjs; RLE and uncompressed pixel data here.
// Structure of the file (DICOM PS3.10): 128 bytes preamble, "DICM", group 0002 (explicit VR little endian,
// names the transfer syntax), then the data set in that transfer syntax. Details in README.md.
import { decodeLossless } from './jpeg-lossless.mjs';

/* ---------- Transfer syntaxes ---------- */
export const TS = {
  '1.2.840.10008.1.2': { name: 'Implicit VR Little Endian', explicit: false, le: true },
  '1.2.840.10008.1.2.1': { name: 'Explicit VR Little Endian', explicit: true, le: true },
  '1.2.840.10008.1.2.1.99': { name: 'Deflated Explicit VR Little Endian', explicit: true, le: true, deflate: true },
  '1.2.840.10008.1.2.2': { name: 'Explicit VR Big Endian', explicit: true, le: false },
  '1.2.840.10008.1.2.4.50': { name: 'JPEG Baseline', codec: 'jpeg' },
  '1.2.840.10008.1.2.4.51': { name: 'JPEG Extended (12 bit)', codec: 'jpeg' },
  '1.2.840.10008.1.2.4.57': { name: 'JPEG Lossless', codec: 'jpeg-lossless' },
  '1.2.840.10008.1.2.4.70': { name: 'JPEG Lossless SV1', codec: 'jpeg-lossless' },
  '1.2.840.10008.1.2.4.80': { name: 'JPEG-LS Lossless', codec: 'jpeg-ls' },
  '1.2.840.10008.1.2.4.81': { name: 'JPEG-LS Near-Lossless', codec: 'jpeg-ls' },
  '1.2.840.10008.1.2.4.90': { name: 'JPEG 2000 Lossless', codec: 'jpeg2000' },
  '1.2.840.10008.1.2.4.91': { name: 'JPEG 2000', codec: 'jpeg2000' },
  '1.2.840.10008.1.2.4.201': { name: 'HTJ2K Lossless', codec: 'jpeg2000' },
  '1.2.840.10008.1.2.4.202': { name: 'HTJ2K Lossless RPCL', codec: 'jpeg2000' },
  '1.2.840.10008.1.2.4.203': { name: 'HTJ2K', codec: 'jpeg2000' },
  '1.2.840.10008.1.2.4.100': { name: 'MPEG-2', codec: 'video' },
  '1.2.840.10008.1.2.4.101': { name: 'MPEG-2', codec: 'video' },
  '1.2.840.10008.1.2.4.102': { name: 'MPEG-4 AVC/H.264', codec: 'video' },
  '1.2.840.10008.1.2.4.103': { name: 'MPEG-4 AVC/H.264', codec: 'video' },
  '1.2.840.10008.1.2.4.104': { name: 'MPEG-4 AVC/H.264', codec: 'video' },
  '1.2.840.10008.1.2.4.105': { name: 'MPEG-4 AVC/H.264', codec: 'video' },
  '1.2.840.10008.1.2.4.106': { name: 'MPEG-4 AVC/H.264', codec: 'video' },
  '1.2.840.10008.1.2.4.107': { name: 'HEVC/H.265', codec: 'video' },
  '1.2.840.10008.1.2.4.108': { name: 'HEVC/H.265', codec: 'video' },
  '1.2.840.10008.1.2.5': { name: 'RLE Lossless', codec: 'rle' },
};

/* ---------- Dictionary: tag → VR and keyword (the tags the viewer reads plus common ones for the tag list) ----------
   In implicit VR files the VR is not in the file; it comes from here (unknown tags are shown as bytes or text). */
const DICT_SRC = `
00020000 UL FileMetaInformationGroupLength|00020001 OB FileMetaInformationVersion|00020002 UI MediaStorageSOPClassUID
00020003 UI MediaStorageSOPInstanceUID|00020010 UI TransferSyntaxUID|00020012 UI ImplementationClassUID
00020013 SH ImplementationVersionName|00020016 AE SourceApplicationEntityTitle
00080005 CS SpecificCharacterSet|00080008 CS ImageType|00080012 DA InstanceCreationDate|00080013 TM InstanceCreationTime
00080016 UI SOPClassUID|00080018 UI SOPInstanceUID|00080020 DA StudyDate|00080021 DA SeriesDate|00080022 DA AcquisitionDate
00080023 DA ContentDate|00080030 TM StudyTime|00080031 TM SeriesTime|00080032 TM AcquisitionTime|00080033 TM ContentTime
00080050 SH AccessionNumber|00080060 CS Modality|00080064 CS ConversionType|00080070 LO Manufacturer|00080080 LO InstitutionName
00080081 ST InstitutionAddress|00080090 PN ReferringPhysicianName|00081010 SH StationName|00081030 LO StudyDescription
0008103E LO SeriesDescription|00081040 LO InstitutionalDepartmentName|00081050 PN PerformingPhysicianName
00081060 PN NameOfPhysiciansReadingStudy|00081070 PN OperatorsName|00081090 LO ManufacturerModelName
00081140 SQ ReferencedImageSequence|00081150 UI ReferencedSOPClassUID|00081155 UI ReferencedSOPInstanceUID
00082111 ST DerivationDescription|00082112 SQ SourceImageSequence|00082218 SQ AnatomicRegionSequence
00080100 SH CodeValue|00080102 SH CodingSchemeDesignator|00080104 LO CodeMeaning
00100010 PN PatientName|00100020 LO PatientID|00100030 DA PatientBirthDate|00100040 CS PatientSex|00101010 AS PatientAge
00101020 DS PatientSize|00101030 DS PatientWeight|00104000 LT PatientComments
00180010 LO ContrastBolusAgent|00180015 CS BodyPartExamined|00180020 CS ScanningSequence|00180021 CS SequenceVariant
00180022 CS ScanOptions|00180023 CS MRAcquisitionType|00180050 DS SliceThickness|00180060 DS KVP|00180080 DS RepetitionTime
00180081 DS EchoTime|00180082 DS InversionTime|00180083 DS NumberOfAverages|00180084 DS ImagingFrequency
00180087 DS MagneticFieldStrength|00180088 DS SpacingBetweenSlices|00180091 IS EchoTrainLength|00180095 DS PixelBandwidth
00181000 LO DeviceSerialNumber|00181020 LO SoftwareVersions|00181030 LO ProtocolName|00181040 LO ContrastBolusRoute
00181063 DS FrameTime|00181065 DS FrameTimeVector|00181088 IS HeartRate|00181100 DS ReconstructionDiameter
00181110 DS DistanceSourceToDetector|00181111 DS DistanceSourceToPatient|00181120 DS GantryDetectorTilt|00181130 DS TableHeight
00181140 CS RotationDirection|00181150 IS ExposureTime|00181151 IS XRayTubeCurrent|00181152 IS Exposure|00181160 SH FilterType
00181164 DS ImagerPixelSpacing|00181190 DS FocalSpots|00181210 SH ConvolutionKernel|00181242 IS ActualFrameDuration
00181250 SH ReceiveCoilName|00181310 US AcquisitionMatrix|00181312 CS InPlanePhaseEncodingDirection|00181314 DS FlipAngle
00181316 DS SAR|00181500 CS PositionerMotion|00181510 DS PositionerPrimaryAngle|00181511 DS PositionerSecondaryAngle
00185100 CS PatientPosition|00185101 CS ViewPosition|00186011 SQ SequenceOfUltrasoundRegions
00186012 US RegionSpatialFormat|00186014 US RegionDataType|00186016 UL RegionFlags|00186018 UL RegionLocationMinX0
0018601A UL RegionLocationMinY0|0018601C UL RegionLocationMaxX1|0018601E UL RegionLocationMaxY1
00186024 US PhysicalUnitsXDirection|00186026 US PhysicalUnitsYDirection|0018602C FD PhysicalDeltaX|0018602E FD PhysicalDeltaY
00181063 DS FrameTime|00080015 CS ConversionType
0020000D UI StudyInstanceUID|0020000E UI SeriesInstanceUID|00200010 SH StudyID|00200011 IS SeriesNumber
00200012 IS AcquisitionNumber|00200013 IS InstanceNumber|00200020 CS PatientOrientation|00200032 DS ImagePositionPatient
00200037 DS ImageOrientationPatient|00200052 UI FrameOfReferenceUID|00200060 CS Laterality|00201040 LO PositionReferenceIndicator
00201041 DS SliceLocation|00204000 LT ImageComments|00209056 SH StackID|00209057 UL InStackPositionNumber
00280002 US SamplesPerPixel|00280004 CS PhotometricInterpretation|00280006 US PlanarConfiguration|00280008 IS NumberOfFrames
00280009 AT FrameIncrementPointer|00280010 US Rows|00280011 US Columns|00280030 DS PixelSpacing|00280034 IS PixelAspectRatio
00280100 US BitsAllocated|00280101 US BitsStored|00280102 US HighBit|00280103 US PixelRepresentation
00280106 US SmallestImagePixelValue|00280107 US LargestImagePixelValue|00280120 US PixelPaddingValue
00281040 CS PixelIntensityRelationship|00281050 DS WindowCenter|00281051 DS WindowWidth|00281052 DS RescaleIntercept
00281053 DS RescaleSlope|00281054 LO RescaleType|00281055 LO WindowCenterWidthExplanation|00281056 CS VOILUTFunction
00281101 US RedPaletteColorLookupTableDescriptor|00281102 US GreenPaletteColorLookupTableDescriptor
00281103 US BluePaletteColorLookupTableDescriptor|00281199 UI PaletteColorLookupTableUID
00281201 OW RedPaletteColorLookupTableData|00281202 OW GreenPaletteColorLookupTableData|00281203 OW BluePaletteColorLookupTableData
00282110 CS LossyImageCompression|00282112 DS LossyImageCompressionRatio|00282114 CS LossyImageCompressionMethod
00283010 SQ VOILUTSequence|00283000 SQ ModalityLUTSequence|00286040 US RWavePointer|20500020 CS PresentationLUTShape
00321060 LO RequestedProcedureDescription|00400244 DA PerformedProcedureStepStartDate|00400254 LO PerformedProcedureStepDescription
00540081 US NumberOfSlices|00082144 IS RecommendedDisplayFrameRate|00180040 IS CineRate|00280051 CS CorrectedImage
7FE00001 OV ExtendedOffsetTable|7FE00002 OV ExtendedOffsetTableLengths|7FE00008 OF FloatPixelData|7FE00009 OD DoubleFloatPixelData
7FE00010 OW PixelData|00041130 CS FileSetID|00041220 SQ DirectoryRecordSequence|00041430 CS DirectoryRecordType
00041500 CS ReferencedFileID|FFFEE000 NONE Item|FFFEE00D NONE ItemDelimitationItem|FFFEE0DD NONE SequenceDelimitationItem`;
export const DICT = new Map();
for (const entry of DICT_SRC.split(/[|\n]/)) {
  const m = /^\s*([0-9A-F]{8}) (\w+) (\w+)/.exec(entry);
  if (m) DICT.set(parseInt(m[1], 16) >>> 0, { vr: m[2], name: m[3] });
}
export const T = Object.fromEntries([...DICT].map(([tag, d]) => [d.name, tag]));

export const tagHex = tag => '(' + (tag >>> 16).toString(16).toUpperCase().padStart(4, '0') + ',' + (tag & 0xffff).toString(16).toUpperCase().padStart(4, '0') + ')';
export function tagName(tag) {
  const d = DICT.get(tag);
  if (d) return d.name;
  const g = tag >>> 16, e = tag & 0xffff;
  if (e === 0) return 'GroupLength';
  if (g % 2 === 1) return e >= 0x10 && e <= 0xff ? 'PrivateCreator' : 'Private';
  if (g >= 0x6000 && g <= 0x60ff && !(g & 1)) return 'Overlay';
  if (g >= 0x5000 && g <= 0x50ff && !(g & 1)) return 'Curve';
  return '';
}

/* ---------- Errors: codes, translated on the page ---------- */
export class DicomError extends Error {
  constructor(code, detail) { super(code + (detail ? ': ' + detail : '')); this.code = code; this.detail = detail || ''; }
}

/* ---------- Parsing ---------- */
const LONG_VR = new Set(['OB', 'OD', 'OF', 'OL', 'OV', 'OW', 'SQ', 'UC', 'UR', 'UT', 'UN', 'SV', 'UV']);
const VALID_VR = new Set(['AE', 'AS', 'AT', 'CS', 'DA', 'DS', 'DT', 'FL', 'FD', 'IS', 'LO', 'LT', 'OB', 'OD', 'OF', 'OL', 'OV', 'OW',
  'PN', 'SH', 'SL', 'SQ', 'SS', 'ST', 'SV', 'TM', 'UC', 'UI', 'UL', 'UN', 'UR', 'US', 'UT', 'UV']);
const UNDEF = 0xffffffff;
const ITEM = 0xfffee000, ITEM_END = 0xfffee00d, SEQ_END = 0xfffee0dd;
const PIXEL_DATA = 0x7fe00010;
const MAX_DEPTH = 32;

class Reader {
  constructor(bytes, le, explicit) {
    this.b = bytes; this.v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); this.le = le; this.explicit = explicit;
  }
  u16(p) { return this.v.getUint16(p, this.le); }
  u32(p) { return this.v.getUint32(p, this.le); }
  tag(p) { return ((this.u16(p) << 16) | this.u16(p + 2)) >>> 0; }
}

/** A data set: elements by tag (Map, in file order) plus the bytes and byte order they were read from. */
export class DataSet {
  constructor(r) { this.r = r; this.el = new Map(); }
  has(tag) { return this.el.has(tag); }
  get(tag) { return this.el.get(tag); }
  bytes(tag) { const e = this.el.get(tag); return e && e.length != null ? this.r.b.subarray(e.offset, e.offset + e.length) : null; }
  /** Text value(s) of a string element (trailing spaces and NULs removed); multiple values split at "\" */
  string(tag, i) {
    const e = this.el.get(tag);
    if (!e || e.items || e.fragments) return undefined;
    const s = decodeText(this.r.b.subarray(e.offset, e.offset + e.length), this.charset, e.vr);
    if (i == null) return s;
    return s.split('\\')[i]?.trim();
  }
  /** All values of an element as numbers (binary VRs and DS/IS) */
  numbers(tag) {
    const e = this.el.get(tag);
    if (!e || e.items || e.fragments || !e.length) return [];
    return numbersOf(this.r, e.offset, e.length, e.vr);
  }
  number(tag, i = 0) { const n = this.numbers(tag)[i]; return n == null || Number.isNaN(n) ? undefined : n; }
  items(tag) { return this.el.get(tag)?.items || []; }
}

function decodeText(bytes, charset, vr) {
  let end = bytes.length;
  while (end > 0 && (bytes[end - 1] === 0 || (bytes[end - 1] === 0x20 && vr !== 'UT' && vr !== 'LT' && vr !== 'ST'))) end--;
  bytes = bytes.subarray(0, end);
  let s;
  if (charset === 'utf-8') s = new TextDecoder('utf-8').decode(bytes);
  else s = new TextDecoder('latin1').decode(bytes);
  return vr === 'UT' || vr === 'LT' || vr === 'ST' ? s.replace(/\s+$/, '') : s.trim();
}

function numbersOf(r, off, len, vr) {
  const v = r.v, le = r.le, out = [];
  const step = { US: 2, SS: 2, OW: 2, UL: 4, SL: 4, OL: 4, FL: 4, OF: 4, FD: 8, OD: 8, AT: 4, SV: 8, UV: 8, OV: 8 }[vr];
  if (step) {
    const n = Math.min(Math.floor(len / step), 100000);
    for (let i = 0; i < n; i++) {
      const p = off + i * step;
      switch (vr) {
        case 'US': case 'OW': out.push(v.getUint16(p, le)); break;
        case 'SS': out.push(v.getInt16(p, le)); break;
        case 'UL': case 'OL': out.push(v.getUint32(p, le)); break;
        case 'SL': out.push(v.getInt32(p, le)); break;
        case 'FL': case 'OF': out.push(v.getFloat32(p, le)); break;
        case 'FD': case 'OD': out.push(v.getFloat64(p, le)); break;
        case 'AT': out.push(((v.getUint16(p, le) << 16) | v.getUint16(p + 2, le)) >>> 0); break;
        case 'SV': out.push(Number(v.getBigInt64(p, le))); break;
        default: out.push(Number(v.getBigUint64(p, le)));
      }
    }
    return out;
  }
  const s = new TextDecoder('latin1').decode(r.b.subarray(off, off + len)).replace(/\0+$/, '');
  return s.split('\\').map(x => x.trim() === '' ? NaN : Number(x.trim()));
}

// One data set from pos to end (or to an item delimiter when inItem). Returns the position after it.
function readDataSet(r, pos, end, ds, depth, inItem) {
  const b = r.b;
  while (pos + 8 <= end) {
    const tag = r.tag(pos);
    if (tag === ITEM_END) return pos + 8;
    if (tag === SEQ_END) return inItem ? pos : pos + 8;   // stray delimiter: stop
    let vr, len, hdr;
    const g = tag >>> 16;
    const c1 = b[pos + 4], c2 = b[pos + 5];
    const vrHere = String.fromCharCode(c1, c2);
    if (r.explicit && g !== 0xfffe && VALID_VR.has(vrHere)) {
      vr = vrHere;
      if (LONG_VR.has(vr)) { if (pos + 12 > end) break; len = r.u32(pos + 8); hdr = 12; }
      else { len = r.u16(pos + 6); hdr = 8; }
    } else {
      vr = DICT.get(tag)?.vr || (g !== 0xfffe && (tag & 0xffff) === 0 ? 'UL' : 'UN');
      len = r.u32(pos + 4); hdr = 8;
    }
    const start = pos + hdr;
    const e = { tag, vr, offset: start, length: len };
    if (tag === PIXEL_DATA && len === UNDEF) {
      e.length = null;
      pos = readFragments(r, start, end, e);
    } else if (vr === 'SQ' || len === UNDEF || (vr === 'UN' && looksLikeSequence(r, start, len, end))) {
      if (depth > MAX_DEPTH) throw new DicomError('corrupt', 'nesting');
      e.length = null;
      // UN with undefined length is a sequence in implicit VR little endian (PS3.5 6.2.2)
      const sub = vr === 'UN' && r.explicit ? new Reader(b, true, false) : r;
      pos = readSequence(sub, start, len === UNDEF ? end : Math.min(start + len, end), e, depth, len === UNDEF);
      if (len !== UNDEF) pos = start + len;
    } else {
      if (start + len > end) {
        // truncated file: keep what is there (pixel data is checked when frames are read)
        e.length = Math.max(0, end - start);
        e.truncated = true;
        ds.el.set(tag, e);
        return end;
      }
      pos = start + len;
    }
    if (!ds.el.has(tag)) ds.el.set(tag, e);
  }
  return pos;
}

function looksLikeSequence(r, start, len, end) {
  return len >= 8 && start + 8 <= end && r.tag(start) === ITEM;
}

function readSequence(r, pos, end, e, depth, undef) {
  e.items = [];
  while (pos + 8 <= end) {
    const tag = r.tag(pos), len = r.u32(pos + 4);
    if (tag === SEQ_END) return pos + 8;
    if (tag !== ITEM) { if (undef) throw new DicomError('corrupt', 'item'); break; }
    const item = new DataSet(r);
    const s = pos + 8;
    if (len === UNDEF) pos = readDataSet(r, s, end, item, depth + 1, true);
    else { readDataSet(r, s, Math.min(s + len, end), item, depth + 1, true); pos = s + len; }
    e.items.push(item);
  }
  return pos;
}

// Encapsulated pixel data: items with the basic offset table first, then the fragments
function readFragments(r, pos, end, e) {
  e.fragments = [];   // {offset, length, itemOffset (relative to the first fragment's item)}
  let first = true, base = 0;
  while (pos + 8 <= end) {
    const tag = r.tag(pos), len = r.u32(pos + 4);
    if (tag === SEQ_END) return pos + 8;
    if (tag !== ITEM) throw new DicomError('corrupt', 'fragment');
    const s = pos + 8, l = Math.min(len, end - s);
    if (first) {
      e.bot = [];
      for (let i = 0; i + 4 <= l; i += 4) e.bot.push(r.v.getUint32(s + i, true));
      first = false; base = s + len;
    } else e.fragments.push({ offset: s, length: l, itemOffset: pos - base });
    pos = s + len;
  }
  return pos;
}

/** Reads a DICOM file. bytes: Uint8Array or ArrayBuffer. Async because deflated files need DecompressionStream. */
export async function parse(input) {
  let bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 16) throw new DicomError('notDicom');
  let pos = 0, meta = null;
  const hasPreamble = bytes.length >= 132 && bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4d;
  if (hasPreamble || (bytes[0] === 0x44 && bytes[1] === 0x49 && bytes[2] === 0x43 && bytes[3] === 0x4d)) {
    pos = hasPreamble ? 132 : 4;
    const mr = new Reader(bytes, true, true);
    meta = new DataSet(mr);
    // group 0002 only: read element by element until another group starts
    let p = pos;
    while (p + 8 <= bytes.length && mr.u16(p) === 0x0002) {
      const end = elementEnd(mr, p);
      if (end > bytes.length) throw new DicomError('corrupt', 'meta');
      readDataSet(mr, p, end, meta, 0, false);
      p = end;
    }
    pos = p;
  }
  let tsUid = meta ? (meta.string(T.TransferSyntaxUID) || '').replace(/\0/g, '').trim() : '';
  if (!tsUid) tsUid = guessSyntax(bytes, pos);
  if (!tsUid) throw new DicomError('notDicom');
  const ts = TS[tsUid] || { name: tsUid, codec: 'unknown' };
  let explicit = ts.explicit ?? true, le = ts.le ?? true;
  let body = bytes, start = pos;
  if (ts.deflate) {
    if (typeof DecompressionStream !== 'function') throw new DicomError('oldBrowser', 'deflate');
    try {
      const stream = new Blob([bytes.subarray(pos)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      body = new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (e) { throw new DicomError('corrupt', 'deflate'); }
    start = 0;
  }
  const r = new Reader(body, le, explicit);
  const ds = new DataSet(r);
  try { readDataSet(r, start, body.length, ds, 0, false); }
  catch (e) { if (e instanceof DicomError) throw e; throw new DicomError('corrupt', String(e && e.message || e).slice(0, 80)); }
  if (!ds.el.size) throw new DicomError('notDicom');
  const cs = (ds.string(T.SpecificCharacterSet) || '').toUpperCase();
  const charset = /ISO_IR 192|ISO 2022 IR 192/.test(cs) ? 'utf-8' : 'latin1';
  setCharset(ds, charset);
  if (meta) meta.charset = 'latin1';
  return { meta, ds, tsUid, ts };
}
function setCharset(ds, charset) {
  ds.charset = charset;
  for (const e of ds.el.values()) if (e.items) for (const it of e.items) setCharset(it, charset);
}
// End of one meta element (explicit VR little endian)
function elementEnd(r, p) {
  const vr = String.fromCharCode(r.b[p + 4], r.b[p + 5]);
  return LONG_VR.has(vr) ? p + 12 + r.u32(p + 8) : p + 8 + r.u16(p + 6);
}
// Files without meta header: plain data set, usually implicit VR little endian (old ACR-NEMA style exports)
function guessSyntax(b, pos) {
  if (b.length < pos + 8) return '';
  const g = b[pos] | (b[pos + 1] << 8), gBE = (b[pos] << 8) | b[pos + 1];
  const vr = String.fromCharCode(b[pos + 4], b[pos + 5]);
  if (g === 0x0008 || g === 0x0010 || g === 0x0018 || g === 0x0020 || g === 0x0028) return VALID_VR.has(vr) ? '1.2.840.10008.1.2.1' : '1.2.840.10008.1.2';
  if (gBE === 0x0008 && VALID_VR.has(vr)) return '1.2.840.10008.1.2.2';
  return '';
}

/* ---------- Image description ---------- */
/** What the viewer needs to know about the pixel data of a parsed file (or null without pixel data). */
export function imageInfo(file) {
  const { ds, ts, tsUid } = file;
  const px = ds.get(PIXEL_DATA);
  if (!px) return null;
  const n = t => ds.number(t);
  const rows = n(T.Rows), cols = n(T.Columns);
  if (!rows || !cols) return null;
  const photometric = (ds.string(T.PhotometricInterpretation) || 'MONOCHROME2').toUpperCase().replace(/\s+/g, '');
  const spp = n(T.SamplesPerPixel) || (/^(RGB|YBR)/.test(photometric) ? 3 : 1);
  const bitsAllocated = n(T.BitsAllocated) || 16;
  const bitsStored = n(T.BitsStored) || bitsAllocated;
  const info = {
    rows, cols, spp, photometric, bitsAllocated, bitsStored,
    highBit: n(T.HighBit) ?? bitsStored - 1,
    signed: n(T.PixelRepresentation) === 1,
    planar: n(T.PlanarConfiguration) || 0,
    frames: Math.max(1, Math.round(n(T.NumberOfFrames) || 1)),
    slope: n(T.RescaleSlope) ?? 1, intercept: n(T.RescaleIntercept) ?? 0,
    rescaleType: ds.string(T.RescaleType) || '',
    voiFunction: (ds.string(T.VOILUTFunction) || 'LINEAR').toUpperCase(),
    windows: [],
    codec: ts.codec || 'native', tsUid, tsName: ts.name,
    encapsulated: !!px.fragments, modality: (ds.string(T.Modality) || '').toUpperCase(),
    frameTime: frameTime(ds), spacing: spacing(ds),
    color: spp > 1 || photometric === 'PALETTECOLOR',
  };
  if (!info.slope) info.slope = 1;
  const centers = ds.numbers(T.WindowCenter), widths = ds.numbers(T.WindowWidth);
  const names = (ds.string(T.WindowCenterWidthExplanation) || '').split('\\');
  for (let i = 0; i < Math.min(centers.length, widths.length); i++)
    if (Number.isFinite(centers[i]) && Number.isFinite(widths[i]) && widths[i] > 0) info.windows.push({ c: centers[i], w: widths[i], name: (names[i] || '').trim() });
  if (photometric === 'PALETTECOLOR') info.palette = palette(ds, info.signed);
  return info;
}

// Time between frames in ms (FrameTime, FrameTimeVector, CineRate, RecommendedDisplayFrameRate), or 0
function frameTime(ds) {
  const ft = ds.number(T.FrameTime);
  if (ft > 0) return ft;
  const v = ds.numbers(T.FrameTimeVector).filter(x => x > 0);
  if (v.length) return v.reduce((a, b) => a + b, 0) / v.length;
  const rate = ds.number(T.CineRate) || ds.number(T.RecommendedDisplayFrameRate);
  return rate > 0 ? 1000 / rate : 0;
}

/** Physical size of a pixel: {x, y} in mm (columns, rows) and where it comes from, or null */
export function spacing(ds) {
  const ps = ds.numbers(T.PixelSpacing);
  if (ps.length >= 2 && ps[0] > 0 && ps[1] > 0) return { x: ps[1], y: ps[0], src: 'pixel' };
  const ips = ds.numbers(T.ImagerPixelSpacing);
  if (ips.length >= 2 && ips[0] > 0 && ips[1] > 0) return { x: ips[1], y: ips[0], src: 'detector' };
  // Ultrasound: regions with physical units (3 = cm)
  for (const reg of ds.items(T.SequenceOfUltrasoundRegions)) {
    const dx = reg.number(T.PhysicalDeltaX), dy = reg.number(T.PhysicalDeltaY);
    if (reg.number(T.PhysicalUnitsXDirection) === 3 && reg.number(T.PhysicalUnitsYDirection) === 3 && dx > 0 && dy > 0)
      return { x: Math.abs(dx) * 10, y: Math.abs(dy) * 10, src: 'ultrasound',
        region: [reg.number(T.RegionLocationMinX0) ?? 0, reg.number(T.RegionLocationMinY0) ?? 0, reg.number(T.RegionLocationMaxX1) ?? 1e9, reg.number(T.RegionLocationMaxY1) ?? 1e9] };
  }
  return null;
}

// Palette colour lookup tables → three Uint8Arrays of 65536 entries indexed by the stored value (+ offset)
function palette(ds, signed) {
  const out = [];
  for (const [d, data] of [[T.RedPaletteColorLookupTableDescriptor, T.RedPaletteColorLookupTableData],
    [T.GreenPaletteColorLookupTableDescriptor, T.GreenPaletteColorLookupTableData],
    [T.BluePaletteColorLookupTableDescriptor, T.BluePaletteColorLookupTableData]]) {
    const desc = ds.numbers(d);
    const el = ds.get(data);
    if (desc.length < 3 || !el) return null;
    let count = desc[0] || 65536;
    let first = desc[1];
    if (first > 32767 && signed) first -= 65536;   // SS when the pixels are signed
    const bits = desc[2];
    const raw = ds.bytes(data);
    const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    const le = ds.r.le;
    const table = new Uint8Array(count);
    // 16 bit entries (the usual case): keep the high byte. Some writers put 8-bit values into 16-bit words.
    const wide = raw.length >= count * 2;
    let max = 0;
    if (wide) for (let i = 0; i < count; i++) max = Math.max(max, v.getUint16(i * 2, le));
    for (let i = 0; i < count; i++) {
      if (!wide) table[i] = raw[i] ?? 0;
      else { const x = v.getUint16(i * 2, le); table[i] = bits === 8 || max <= 255 ? x & 255 : x >> 8; }
    }
    out.push({ first, table });
  }
  return out;
}

/* ---------- Frames ---------- */
/** Bytes of frame i of encapsulated pixel data (one or more fragments joined) */
export function frameBytes(file, info, i) {
  const px = file.ds.get(PIXEL_DATA);
  const frags = px.fragments;
  if (!frags.length) throw new DicomError('corrupt', 'no fragments');
  let parts;
  const eot = file.ds.numbers(0x7fe00001);
  if (eot.length === info.frames) {
    // Extended Offset Table: offsets of the frames' first item, relative to the first fragment's item
    const next = i + 1 < eot.length ? eot[i + 1] : Infinity;
    parts = frags.filter(f => f.itemOffset >= eot[i] && f.itemOffset < next);
  } else if (px.bot && px.bot.length === info.frames && px.bot.length > 1) {
    const next = i + 1 < px.bot.length ? px.bot[i + 1] : Infinity;
    parts = frags.filter(f => f.itemOffset >= px.bot[i] && f.itemOffset < next);
  } else if (info.frames === 1) parts = frags;
  else if (frags.length === info.frames) parts = [frags[i]];
  else parts = groupByMarker(file, frags, info)[i] || [];
  if (!parts.length) throw new DicomError('corrupt', 'frame ' + i);
  const b = file.ds.r.b;
  if (parts.length === 1) return b.subarray(parts[0].offset, parts[0].offset + parts[0].length);
  const out = new Uint8Array(parts.reduce((n, f) => n + f.length, 0));
  let o = 0;
  for (const f of parts) { out.set(b.subarray(f.offset, f.offset + f.length), o); o += f.length; }
  return out;
}
// More fragments than frames and no offset table: a frame starts with a JPEG SOI (FFD8) or J2K SOC (FF4F) marker
function groupByMarker(file, frags, info) {
  if (file._groups) return file._groups;
  const b = file.ds.r.b, groups = [];
  for (const f of frags) {
    const start = b[f.offset] === 0xff && (b[f.offset + 1] === 0xd8 || b[f.offset + 1] === 0x4f);
    if (start || !groups.length) groups.push([f]); else groups[groups.length - 1].push(f);
  }
  if (groups.length !== info.frames && info.codec === 'rle') return (file._groups = frags.map(f => [f]));
  return (file._groups = groups);
}

/**
 * Pixels of frame i:
 *   {kind:'gray', data: typed array of stored values (sign and bits applied), min, max}
 *   {kind:'rgb', data: Uint8ClampedArray RGBA}
 * opts.decodeImage(bytes, mime) → Promise<{width, height, data: RGBA}> decodes JPEG baseline in the browser.
 */
export async function readFrame(file, info, i, opts = {}) {
  if (i < 0 || i >= info.frames) throw new DicomError('corrupt', 'frame index');
  const n = info.rows * info.cols;
  switch (info.codec) {
    case 'native': return native(file, info, i);
    case 'rle': return fromSamples(info, rle(frameBytes(file, info, i), info), 'planar');
    case 'jpeg-lossless': {
      const img = decodeLossless(frameBytes(file, info, i));
      if (img.width !== info.cols || img.height !== info.rows) throw new DicomError('corrupt', 'size');
      return fromSamples({ ...info, spp: img.components,
        bitsAllocated: img.precision > 8 ? 16 : 8, bitsStored: Math.min(info.bitsStored, img.precision) }, img.data, 'interleaved');
    }
    case 'jpeg': {
      if (!opts.decodeImage) throw new DicomError('codec', info.tsName);
      const bytes = frameBytes(file, info, i);
      if (info.bitsStored > 8 || jpegPrecision(bytes) > 8) throw new DicomError('codec', 'JPEG 12 bit');
      let img;
      try { img = await opts.decodeImage(bytes, 'image/jpeg'); }
      catch (e) { throw new DicomError('corrupt', 'jpeg'); }
      if (img.width !== info.cols || img.height !== info.rows) throw new DicomError('corrupt', 'size');
      if (info.spp === 1) {
        const g = new Uint8Array(n);
        for (let p = 0; p < n; p++) g[p] = img.data[p * 4];
        return gray(info, g);
      }
      // colour JPEG: the browser has already converted YCbCr to RGB
      return { kind: 'rgb', data: new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, n * 4) };
    }
    default: throw new DicomError('codec', info.tsName);
  }
}
function jpegPrecision(b) {
  for (let p = 2; p + 9 < b.length;) {
    if (b[p] !== 0xff) return 8;
    const m = b[p + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b[p + 4];
    p += 2 + ((b[p + 2] << 8) | b[p + 3]);
  }
  return 8;
}

function native(file, info, i) {
  const px = file.ds.get(PIXEL_DATA);
  const r = file.ds.r;
  const n = info.rows * info.cols;
  if (info.photometric === 'YBR_FULL_422') {
    const size = n * 2, off = px.offset + i * size;
    if (off + size > px.offset + px.length) throw new DicomError('corrupt', 'short');
    const src = r.b.subarray(off, off + size), out = new Uint8Array(n * 3);
    // two pixels share Cb and Cr: Y1 Y2 Cb Cr
    for (let p = 0, q = 0; p + 1 < n; p += 2, q += 4) {
      out.set([src[q], src[q + 2], src[q + 3], src[q + 1], src[q + 2], src[q + 3]], p * 3);
    }
    return fromSamples({ ...info, photometric: 'YBR_FULL' }, out, 'interleaved');
  }
  if (info.bitsAllocated === 1) {
    const size = Math.ceil(n / 8), bitOff = i * n;
    const out = new Uint8Array(n);
    for (let p = 0; p < n; p++) { const bit = bitOff + p; out[p] = (r.b[px.offset + (bit >> 3)] >> (bit & 7)) & 1; }
    if (px.offset + Math.ceil((bitOff + n) / 8) > px.offset + px.length + 1 && size) throw new DicomError('corrupt', 'short');
    return gray({ ...info, bitsStored: 1 }, out);
  }
  const bytesPer = info.bitsAllocated >> 3;
  if (![1, 2, 4].includes(bytesPer)) throw new DicomError('codec', info.bitsAllocated + ' bit');
  const size = n * info.spp * bytesPer, off = px.offset + i * size;
  if (off + size > px.offset + px.length) throw new DicomError('corrupt', 'short');
  let samples;
  if (bytesPer === 1 && !r.le && px.vr === 'OW') {
    // 8-bit samples in OW words of a big endian file: the bytes of each word are swapped
    samples = new Uint8Array(size);
    for (let k = 0; k < size; k++) samples[k] = r.b[px.offset + ((i * size + k) ^ 1)];
  } else if (bytesPer === 1) samples = r.b.subarray(off, off + size);
  else {
    const v = new DataView(r.b.buffer, r.b.byteOffset + off, size), cnt = n * info.spp;
    samples = bytesPer === 2 ? new Uint16Array(cnt) : new Uint32Array(cnt);
    if (bytesPer === 2) for (let k = 0; k < cnt; k++) samples[k] = v.getUint16(k * 2, r.le);
    else for (let k = 0; k < cnt; k++) samples[k] = v.getUint32(k * 4, r.le);
  }
  return fromSamples(info, samples, info.planar ? 'planar' : 'interleaved');
}

// Samples (unsigned containers) → gray values or RGBA
function fromSamples(info, samples, layout) {
  const n = info.rows * info.cols;
  if (info.spp === 1 && info.photometric !== 'PALETTECOLOR') return gray(info, samples);
  const rgba = new Uint8ClampedArray(n * 4);
  if (info.photometric === 'PALETTECOLOR') {
    const pal = info.palette;
    if (!pal) throw new DicomError('corrupt', 'palette');
    const vals = gray(info, samples).data;
    for (let p = 0; p < n; p++) {
      for (let c = 0; c < 3; c++) {
        const t = pal[c].table, k = vals[p] - pal[c].first;
        rgba[p * 4 + c] = t[k < 0 ? 0 : k >= t.length ? t.length - 1 : k];
      }
      rgba[p * 4 + 3] = 255;
    }
    return { kind: 'rgb', data: rgba };
  }
  const shift = info.bitsAllocated > 8 ? Math.max(0, info.bitsStored - 8) : 0;
  const at = layout === 'planar' ? (p, c) => samples[c * n + p] : (p, c) => samples[p * 3 + c];
  const ybr = /^YBR_(FULL|PARTIAL)/.test(info.photometric);
  for (let p = 0; p < n; p++) {
    let r = at(p, 0) >> shift, g = at(p, 1) >> shift, b = at(p, 2) >> shift;
    if (ybr) { const y = r, cb = g - 128, cr = b - 128; r = y + 1.402 * cr; g = y - 0.344136 * cb - 0.714136 * cr; b = y + 1.772 * cb; }
    rgba[p * 4] = r; rgba[p * 4 + 1] = g; rgba[p * 4 + 2] = b; rgba[p * 4 + 3] = 255;
  }
  return { kind: 'rgb', data: rgba };
}

// Unsigned containers → stored values: bits above BitsStored masked, sign extended for signed pixels
function gray(info, samples) {
  const n = info.rows * info.cols;
  const bits = info.bitsStored, shift = Math.max(0, info.highBit + 1 - bits);
  const mask = bits >= 32 ? 0xffffffff : (2 ** bits) - 1;
  const signed = info.signed;
  const out = signed ? (bits <= 8 ? new Int8Array(n) : bits <= 16 ? new Int16Array(n) : new Int32Array(n))
    : (bits <= 8 && info.bitsAllocated <= 8 ? new Uint8Array(n) : bits <= 16 ? new Uint16Array(n) : new Uint32Array(n));
  let min = Infinity, max = -Infinity;
  const half = 2 ** (bits - 1);
  for (let p = 0; p < n; p++) {
    let v = samples[p];
    if (shift) v = Math.floor(v / 2 ** shift);
    v = bits >= 32 ? v >>> 0 : v % (mask + 1);
    if (signed && v >= half) v -= half * 2;
    out[p] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { kind: 'gray', data: out, min, max };
}

/* ---------- RLE Lossless (PS3.5 Annex G) ---------- */
export function rle(bytes, info) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 64) throw new DicomError('corrupt', 'rle header');
  const segs = v.getUint32(0, true);
  const bytesPer = info.bitsAllocated >> 3 || 1;
  if (segs !== info.spp * bytesPer || segs > 15) throw new DicomError('corrupt', 'rle segments');
  const n = info.rows * info.cols;
  const offs = [];
  for (let s = 0; s < segs; s++) offs.push(v.getUint32(4 + s * 4, true));
  offs.push(bytes.length);
  // Samples plane by plane (sample 0 of all pixels, then sample 1 …), values in unsigned containers
  const out = bytesPer === 1 ? new Uint8Array(n * info.spp) : bytesPer === 2 ? new Uint16Array(n * info.spp) : new Uint32Array(n * info.spp);
  const seg = new Uint8Array(n);
  for (let s = 0; s < segs; s++) {
    unpackBits(bytes, offs[s], offs[s + 1], seg);
    const sample = Math.floor(s / bytesPer), byte = s % bytesPer;   // byte 0 = most significant
    const mul = 2 ** (8 * (bytesPer - 1 - byte)), base = sample * n;
    if (bytesPer === 1) out.set(seg, base);
    else for (let p = 0; p < n; p++) out[base + p] += seg[p] * mul;
  }
  return out;
}
function unpackBits(b, p, end, out) {
  let o = 0;
  out.fill(0);
  end = Math.min(end, b.length);
  while (p < end && o < out.length) {
    const h = b[p++];
    if (h < 128) { const c = Math.min(h + 1, out.length - o, end - p); out.set(b.subarray(p, p + c), o); o += c; p += h + 1; }
    else if (h > 128) { const c = Math.min(257 - h, out.length - o); out.fill(b[p++], o, o + c); o += c; }
  }
}

/* ---------- Display: modality values, VOI window ---------- */
/** Window for the start: the file's first window, else min/max of the frame's modality values */
export function defaultWindow(info, frame) {
  if (info.windows.length) return { c: info.windows[0].c, w: info.windows[0].w };
  return autoWindow(info, frame);
}
export function autoWindow(info, frame) {
  if (frame.kind !== 'gray') return { c: 127.5, w: 256 };
  // 0.5–99.5 % of the values: a few very bright or dark pixels (markers, padding) do not flatten the picture
  const lo = frame.min * info.slope + info.intercept, hi = frame.max * info.slope + info.intercept;
  const [a, b] = percentiles(frame, info);
  const min = Math.min(a, b), max = Math.max(a, b);
  if (max - min < 1e-9) return { c: (lo + hi) / 2, w: Math.max(1, Math.abs(hi - lo)) };
  return { c: (min + max) / 2, w: max - min };
}
function percentiles(frame, info) {
  const range = frame.max - frame.min;
  if (range <= 0) return [frame.min * info.slope + info.intercept, frame.max * info.slope + info.intercept];
  // integer values: one bin per value (exact); otherwise 1024 bins
  const exact = Number.isInteger(range) && range < 65536;
  const bins = exact ? range + 1 : 1024, hist = new Uint32Array(bins), d = frame.data, n = d.length;
  const k = exact ? 1 : (bins - 1) / range;
  for (let p = 0; p < n; p++) hist[Math.floor((d[p] - frame.min) * k)]++;
  let acc = 0, lo = 0, hi = bins - 1;
  const cut = n * 0.005;
  for (let i = 0; i < bins; i++) { acc += hist[i]; if (acc > cut) { lo = i; break; } }
  acc = 0;
  for (let i = bins - 1; i >= 0; i--) { acc += hist[i]; if (acc > cut) { hi = i; break; } }
  const toV = i => (frame.min + i / k) * info.slope + info.intercept;
  return [toV(lo), toV(exact ? hi : hi + 1)];
}

/** Display value 0…255 of a modality value x for window c/w (PS3.3 C.11.2.1.2) */
export function voi(x, c, w, fn = 'LINEAR') {
  if (fn === 'LINEAR_EXACT') { w = Math.max(w, 1e-9); return x <= c - w / 2 ? 0 : x > c + w / 2 ? 255 : ((x - c) / w + 0.5) * 255; }
  if (fn === 'SIGMOID') return 255 / (1 + Math.exp(-4 * (x - c) / Math.max(w, 1e-9)));
  w = Math.max(w, 1);
  if (x <= c - 0.5 - (w - 1) / 2) return 0;
  if (x > c - 0.5 + (w - 1) / 2) return 255;
  return ((x - (c - 0.5)) / (w - 1) + 0.5) * 255;
}

/** RGBA pixels of a frame for display: window (gray), MONOCHROME1, invert */
export function render(info, frame, win, invert, out) {
  const n = info.rows * info.cols;
  out = out || new Uint8ClampedArray(n * 4);
  if (frame.kind === 'rgb') {
    out.set(frame.data);
    if (invert) for (let p = 0; p < n * 4; p += 4) { out[p] = 255 - out[p]; out[p + 1] = 255 - out[p + 1]; out[p + 2] = 255 - out[p + 2]; }
    return out;
  }
  const flip = (info.photometric === 'MONOCHROME1') !== !!invert;
  const d = frame.data, min = frame.min, range = frame.max - frame.min;
  const fn = info.voiFunction;
  const map = x => { const y = Math.round(voi(x * info.slope + info.intercept, win.c, win.w, fn)); return flip ? 255 - y : y; };
  if (range <= 1 << 20) {
    const lut = new Uint8Array(range + 1);
    for (let k = 0; k <= range; k++) lut[k] = map(min + k);
    for (let p = 0, q = 0; p < n; p++, q += 4) { const y = lut[d[p] - min]; out[q] = out[q + 1] = out[q + 2] = y; out[q + 3] = 255; }
  } else for (let p = 0, q = 0; p < n; p++, q += 4) { const y = map(d[p]); out[q] = out[q + 1] = out[q + 2] = y; out[q + 3] = 255; }
  return out;
}

/** Modality value (e.g. Hounsfield units) at pixel x, y of a gray frame */
export const valueAt = (info, frame, x, y) => frame.kind === 'gray' ? frame.data[y * info.cols + x] * info.slope + info.intercept : null;

/* ---------- Series: order of the images of several files ---------- */
/** Sort key: series, then position along the slice normal (ImagePositionPatient), else instance number */
export function sortKey(file) {
  const ds = file.ds;
  const series = ds.number(T.SeriesNumber) ?? 0;
  const pos = ds.numbers(T.ImagePositionPatient), ori = ds.numbers(T.ImageOrientationPatient);
  let along = null;
  if (pos.length === 3 && ori.length === 6 && pos.concat(ori).every(Number.isFinite)) {
    const nx = ori[1] * ori[5] - ori[2] * ori[4], ny = ori[2] * ori[3] - ori[0] * ori[5], nz = ori[0] * ori[4] - ori[1] * ori[3];
    along = pos[0] * nx + pos[1] * ny + pos[2] * nz;
  }
  return { series, uid: ds.string(T.SeriesInstanceUID) || '', along, instance: ds.number(T.InstanceNumber) ?? null };
}
export function compareFiles(a, b) {
  const ka = sortKey(a), kb = sortKey(b);
  if (ka.uid !== kb.uid) return ka.series - kb.series || (ka.uid < kb.uid ? -1 : 1);
  if (ka.along != null && kb.along != null && ka.along !== kb.along) return ka.along - kb.along;
  if (ka.instance != null && kb.instance != null && ka.instance !== kb.instance) return ka.instance - kb.instance;
  return 0;
}

/* ---------- Tag list (for display) ---------- */
const BINARY = new Set(['OB', 'OD', 'OF', 'OL', 'OV', 'OW', 'UN']);
/** Flat list of all elements: {tag, name, vr, value, depth}; sequences with their items indented */
export function listTags(ds, depth = 0, out = [], max = 20000) {
  for (const e of ds.el.values()) {
    if (out.length >= max) break;
    const row = { tag: e.tag, hex: tagHex(e.tag), name: tagName(e.tag), vr: e.vr, depth, value: '' };
    if (e.items) {
      row.value = e.items.length + ' item' + (e.items.length === 1 ? '' : 's');
      out.push(row);
      e.items.forEach((it, k) => { out.push({ tag: ITEM, hex: '', name: '#' + (k + 1), vr: '', depth: depth + 1, value: '', item: true }); listTags(it, depth + 2, out, max); });
      continue;
    }
    if (e.fragments) row.value = e.fragments.length + ' fragment' + (e.fragments.length === 1 ? '' : 's') + ', ' + e.fragments.reduce((n, f) => n + f.length, 0) + ' bytes';
    else row.value = valueText(ds, e);
    out.push(row);
  }
  return out;
}
function valueText(ds, e) {
  if (e.tag === PIXEL_DATA) return e.length + ' bytes';
  if (e.vr === 'AT') return ds.numbers(e.tag).map(tagHex).join(', ');
  if (['US', 'SS', 'UL', 'SL', 'FL', 'FD', 'SV', 'UV'].includes(e.vr)) {
    const v = ds.numbers(e.tag);
    return v.slice(0, 32).map(x => Number.isInteger(x) ? String(x) : String(+x.toPrecision(8))).join('\\') + (v.length > 32 ? ' …' : '');
  }
  if (BINARY.has(e.vr)) {
    const b = ds.bytes(e.tag);
    // private or unknown text stored as UN/OB is shown when it is plain printable text
    if (b.length && b.length <= 256 && b.every((x, i) => (x >= 32 && x < 127) || (x === 0 && i === b.length - 1))) return decodeText(b, 'latin1', 'LO');
    return b.length + ' bytes';
  }
  const s = ds.string(e.tag) || '';
  return s.length > 400 ? s.slice(0, 400) + ' …' : s;
}

/* ---------- Names and dates for display ---------- */
export const personName = s => (s || '').split('=')[0].split('^').filter(Boolean).join(', ').trim();
/** DA (YYYYMMDD) → Date (UTC midnight) or null */
export function dateOf(s) {
  const m = /^(\d{4})\.?(\d{2})\.?(\d{2})/.exec(s || '');
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
