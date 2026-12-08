"""Synthetic DICOM files for tests/dicom-viewer.spec.mjs (no real patient data).

    pip install pydicom numpy pillow pylibjpeg pylibjpeg-libjpeg
    python make.py            (in this folder)

Pixel values are simple and known, so the tests can check them independently:
  ct*.dcm        CT 64×48, int16, HU = stored − 1024: background −1000 HU, a 16×12 square of +1000 HU at
                 columns 8–23 / rows 6–17, window 40/400, pixel spacing 0.5 mm (rows) × 0.25 mm (columns);
                 the same image as explicit VR LE, implicit VR LE, explicit VR big endian, deflated and without
                 file meta header (raw implicit data set, old ACR-NEMA style)
  series/*.dcm   three MR slices (uint16, no window), file names in the wrong order: slice at z = 0 has the
                 value 100, z = 5 → 200, z = 10 → 300
  lossless*.dcm  JPEG Lossless (process 14) written by encode_lossless() below, checked against libjpeg:
                 12-bit gray with predictor 1 and restart markers every row; RGB 8 bit with predictor 7
  rle-mono1.dcm  RLE, MONOCHROME1, 8 bit, 3 frames 16×16 with the values 0, 100, 200, frame time 50 ms
  palette.dcm    PALETTE COLOR 8 bit 4×2 with 16-bit tables (value v → red v·257, green 0, blue 65535 − v·257)
  rgb-planar.dcm RGB with planar configuration 1, 2×2: red, green, blue, white
  ybr.dcm        YBR_FULL 2×1: (Y 76, Cb 85, Cr 255) ≈ red, (Y 150, Cb 44, Cr 21) ≈ green
  jpeg.dcm       JPEG baseline 8-bit gray 32×32: left half 50, right half 200
  j2k.dcm        JPEG 2000 transfer syntax (the app cannot decode it: shows the tags and a message)
  report.dcm     a structured report without pixel data
"""
import os, struct, zlib
import numpy as np
from io import BytesIO
from PIL import Image
import pydicom
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.encaps import encapsulate
from pydicom.uid import (ExplicitVRLittleEndian, ImplicitVRLittleEndian, ExplicitVRBigEndian,
                         DeflatedExplicitVRLittleEndian, RLELossless, JPEGBaseline8Bit, JPEGLosslessSV1,
                         JPEGLossless, JPEG2000Lossless, generate_uid)

OUT = os.path.dirname(os.path.abspath(__file__))
UID = '1.2.826.0.1.3680043.8.498.'


def base(modality, ts, sop='1.2.840.10008.5.1.4.1.1.7'):
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = sop
    meta.MediaStorageSOPInstanceUID = UID + '1'
    meta.TransferSyntaxUID = ts
    ds = Dataset()
    ds.file_meta = meta
    ds.SpecificCharacterSet = 'ISO_IR 100'
    ds.SOPClassUID = sop
    ds.SOPInstanceUID = UID + '1'
    ds.StudyDate = '20240315'
    ds.Modality = modality
    ds.PatientName = 'Testperson^Erika'
    ds.PatientID = 'T-001'
    ds.PatientBirthDate = '19800101'
    ds.PatientSex = 'F'
    ds.StudyInstanceUID = UID + '2'
    ds.SeriesInstanceUID = UID + '3'
    ds.SeriesNumber = 2
    ds.InstanceNumber = 1
    return ds




def gray(ds, arr, bits_alloc, bits_stored, signed=False, photometric='MONOCHROME2'):
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = photometric
    ds.Rows, ds.Columns = arr.shape[-2:]
    ds.BitsAllocated = bits_alloc
    ds.BitsStored = bits_stored
    ds.HighBit = bits_stored - 1
    ds.PixelRepresentation = 1 if signed else 0


def save(ds, name):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ds.save_as(path, enforce_file_format=True)
    return path


# ---------- CT ----------
hu = np.full((48, 64), -1000, np.int16)
hu[6:18, 8:24] = 1000
stored = (hu + 1024).astype(np.int16)


def ct(ts):
    ds = base('CT', ts, '1.2.840.10008.5.1.4.1.1.2')
    gray(ds, stored, 16, 16, signed=True)
    ds.RescaleIntercept = -1024
    ds.RescaleSlope = 1
    ds.RescaleType = 'HU'
    ds.WindowCenter = 40
    ds.WindowWidth = 400
    ds.PixelSpacing = [0.5, 0.25]
    ds.StudyDescription = 'Thorax'
    ds.SeriesDescription = 'Weichteil'
    ds.BodyPartExamined = 'CHEST'
    return ds


for ts, name in [(ExplicitVRLittleEndian, 'ct.dcm'), (ImplicitVRLittleEndian, 'ct-implicit.dcm'),
                 (DeflatedExplicitVRLittleEndian, 'ct-deflate.dcm')]:
    ds = ct(ts)
    ds.PixelData = stored.astype('<i2').tobytes()
    save(ds, name)

ds = ct(ExplicitVRBigEndian)
ds.PixelData = stored.astype('>i2').tobytes()
ds['PixelData'].VR = 'OW'
save(ds, 'ct-bigendian.dcm')

# raw data set without preamble and file meta (implicit VR little endian)
ds = ct(ImplicitVRLittleEndian)
ds.PixelData = stored.astype('<i2').tobytes()
del ds.file_meta
buf = BytesIO()
pydicom.filewriter.dcmwrite(buf, ds, little_endian=True, implicit_vr=True)
open(os.path.join(OUT, 'ct-nometa.dcm'), 'wb').write(buf.getvalue())

# ---------- Series (MR, file names in the wrong order) ----------
for fname, z, value, inst in [('a.dcm', 10, 300, 3), ('b.dcm', 0, 100, 1), ('c.dcm', 5, 200, 2)]:
    ds = base('MR', ExplicitVRLittleEndian, '1.2.840.10008.5.1.4.1.1.4')
    ds.SOPInstanceUID = UID + '10' + str(inst)
    ds.file_meta.MediaStorageSOPInstanceUID = ds.SOPInstanceUID
    arr = np.full((8, 8), value, np.uint16)
    arr[0, 0] = 0
    gray(ds, arr, 16, 12)
    ds.ImagePositionPatient = [0, 0, z]
    ds.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
    ds.InstanceNumber = 4 - inst  # misleading instance numbers: the position wins
    ds.SeriesDescription = 'T1 axial'
    ds.PixelData = arr.astype('<u2').tobytes()
    save(ds, 'series/' + fname)


# ---------- JPEG Lossless ----------
def predict(pl, y, x, w, sel, first_line, fresh, init):
    if fresh:
        return init
    if first_line:
        return int(pl[y - 1, x]) if x == 0 else int(pl[y, x - 1])
    if x == 0:
        return int(pl[y - 1, x])
    ra, rb, rc = int(pl[y, x - 1]), int(pl[y - 1, x]), int(pl[y - 1, x - 1])
    return {1: ra, 2: rb, 3: rc, 4: ra + rb - rc, 5: ra + ((rb - rc) >> 1), 6: rb + ((ra - rc) >> 1), 7: (ra + rb) >> 1}[sel]


def encode_lossless(planes, precision, sel, restart=0):
    """planes: list of 2-D uint16 arrays (one per component), interleaved scan. Huffman table: every
    category 0–16 gets a 5-bit code (17 of 32 codes – simple, valid, not optimal)."""
    h, w = planes[0].shape
    nc = len(planes)
    out = bytearray(b'\xff\xd8')
    sof = struct.pack('>BHHB', precision, h, w, nc) + b''.join(bytes([i + 1, 0x11, 0]) for i in range(nc))
    out += b'\xff\xc3' + struct.pack('>H', len(sof) + 2) + sof
    counts = [0] * 16
    counts[4] = 17
    dht = bytes([0x00]) + bytes(counts) + bytes(range(17))
    out += b'\xff\xc4' + struct.pack('>H', len(dht) + 2) + dht
    if restart:
        out += b'\xff\xdd' + struct.pack('>HH', 4, restart)
    sos = bytes([nc]) + b''.join(bytes([i + 1, 0x00]) for i in range(nc)) + bytes([sel, 0, 0])
    out += b'\xff\xda' + struct.pack('>H', len(sos) + 2) + sos
    bits = []

    def flush():
        while len(bits) % 8:
            bits.append(1)
        for i in range(0, len(bits), 8):
            byte = int(''.join(map(str, bits[i:i + 8])), 2)
            out.append(byte)
            if byte == 0xff:
                out.append(0)
        bits.clear()

    init = 1 << (precision - 1)
    first_line, fresh, mcus, rst = True, True, 0, 0
    for y in range(h):
        for x in range(w):
            if restart and mcus and mcus % restart == 0:
                flush()
                out += bytes([0xff, 0xd0 + rst % 8])
                rst += 1
                first_line, fresh = True, True
            mcus += 1
            for pl in planes:
                p = predict(pl, y, x, w, sel, first_line, fresh, init)
                d = (int(pl[y, x]) - p) & 0xffff
                if d >= 0x8000:
                    d -= 0x10000
                s = 16 if d == -0x8000 else abs(d).bit_length()
                bits.extend(int(c) for c in format(s, '05b'))
                if 0 < s < 16:
                    v = d if d > 0 else (d - 1) & ((1 << s) - 1)
                    bits.extend(int(c) for c in format(v, '0%db' % s))
            fresh = False
            if x == w - 1:
                first_line = False
    flush()
    out += b'\xff\xd9'
    return bytes(out)


def check_libjpeg(data, planes):
    try:
        from libjpeg import decode
    except ImportError:
        print('! pylibjpeg-libjpeg missing – JPEG Lossless fixtures not checked')
        return
    a = decode(data)
    ref = planes[0] if len(planes) == 1 else np.stack(planes, -1)
    assert np.array_equal(a.astype(np.int64), ref.astype(np.int64)), 'libjpeg decodes something else'


rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:24, 0:32]
g12 = ((xx * 120 + yy * 40 + rng.integers(0, 50, (24, 32))) % 4096).astype(np.uint16)
g12[0, 0], g12[23, 31] = 4095, 0
data = encode_lossless([g12], 12, 1, restart=32)
check_libjpeg(data, [g12])
ds = base('MR', JPEGLosslessSV1, '1.2.840.10008.5.1.4.1.1.4')
gray(ds, g12, 16, 12)
ds.PixelData = encapsulate([data])
ds['PixelData'].VR = 'OB'
save(ds, 'lossless.dcm')
g12.astype('<u2').tofile(os.path.join(OUT, 'lossless.raw'))

rgb = [((xx * 8 + c * 60 + yy * 3) % 256).astype(np.uint16) for c in range(3)]
data = encode_lossless(rgb, 8, 7)
check_libjpeg(data, rgb)
ds = base('OT', JPEGLossless)
ds.SamplesPerPixel = 3
ds.PhotometricInterpretation = 'RGB'
ds.PlanarConfiguration = 0
ds.Rows, ds.Columns = 24, 32
ds.BitsAllocated = ds.BitsStored = 8
ds.HighBit = 7
ds.PixelRepresentation = 0
ds.PixelData = encapsulate([data])
ds['PixelData'].VR = 'OB'
save(ds, 'lossless-rgb.dcm')

# ---------- RLE, MONOCHROME1, 3 frames ----------
ds = base('XA', RLELossless, '1.2.840.10008.5.1.4.1.1.12.1')
frames = np.stack([np.full((16, 16), v, np.uint8) for v in (0, 100, 200)])
gray(ds, frames[0], 8, 8, photometric='MONOCHROME1')
ds.NumberOfFrames = 3
ds.FrameTime = 50
ds.FrameIncrementPointer = 0x00181063


def rle_frame(raw):
    """RLE Lossless frame (PS3.5 Annex G) with one segment (8-bit gray): runs of equal bytes as replicate runs,
    the rest as literal runs"""
    seg, i = bytearray(), 0
    while i < len(raw):
        j = i
        while j < len(raw) and j - i < 128 and raw[j] == raw[i]:
            j += 1
        if j - i >= 2:
            seg += bytes([257 - (j - i), raw[i]])
        else:
            seg += bytes([0, raw[i]])
            j = i + 1
        i = j
    if len(seg) % 2:
        seg.append(0)
    return struct.pack('<16I', 1, 64, *([0] * 14)) + bytes(seg)


ds.PixelData = encapsulate([rle_frame(f.tobytes()) for f in frames], has_bot=True)
ds['PixelData'].VR = 'OB'
save(ds, 'rle-mono1.dcm')

# ---------- Palette, RGB planar, YBR ----------
ds = base('US', ExplicitVRLittleEndian)
pal = np.array([[0, 50, 100, 150], [200, 250, 255, 1]], np.uint8)
gray(ds, pal, 8, 8, photometric='PALETTE COLOR')
for c in ('Red', 'Green', 'Blue'):
    setattr(ds, c + 'PaletteColorLookupTableDescriptor', [256, 0, 16])
v = np.arange(256, dtype=np.uint32)
ds.RedPaletteColorLookupTableData = (v * 257).astype('<u2').tobytes()
ds.GreenPaletteColorLookupTableData = np.zeros(256, '<u2').tobytes()
ds.BluePaletteColorLookupTableData = (65535 - v * 257).astype('<u2').tobytes()
ds.PixelData = pal.tobytes()
save(ds, 'palette.dcm')

ds = base('OT', ExplicitVRLittleEndian)
ds.SamplesPerPixel = 3
ds.PhotometricInterpretation = 'RGB'
ds.PlanarConfiguration = 1
ds.Rows, ds.Columns = 2, 2
ds.BitsAllocated = ds.BitsStored = 8
ds.HighBit = 7
ds.PixelRepresentation = 0
px = np.array([[[255, 0, 0], [0, 255, 0]], [[0, 0, 255], [255, 255, 255]]], np.uint8)
ds.PixelData = np.moveaxis(px, -1, 0).tobytes()
save(ds, 'rgb-planar.dcm')

ds = base('OT', ExplicitVRLittleEndian)
ds.SamplesPerPixel = 3
ds.PhotometricInterpretation = 'YBR_FULL'
ds.PlanarConfiguration = 0
ds.Rows, ds.Columns = 1, 2
ds.BitsAllocated = ds.BitsStored = 8
ds.HighBit = 7
ds.PixelRepresentation = 0
ds.PixelData = bytes([76, 85, 255, 150, 44, 21])
save(ds, 'ybr.dcm')

# ---------- JPEG baseline ----------
j = np.full((32, 32), 50, np.uint8)
j[:, 16:] = 200
b = BytesIO()
Image.fromarray(j, 'L').save(b, 'JPEG', quality=95)
ds = base('OT', JPEGBaseline8Bit)
gray(ds, j, 8, 8)
ds.PixelData = encapsulate([b.getvalue()])
ds['PixelData'].VR = 'OB'
save(ds, 'jpeg.dcm')

# ---------- JPEG 2000 (not decodable by the app) ----------
ds = base('CR', JPEG2000Lossless, '1.2.840.10008.5.1.4.1.1.1')
gray(ds, np.zeros((4, 4)), 16, 12)
ds.PixelData = encapsulate([b'\xff\x4f\xff\x51' + bytes(60)])
ds['PixelData'].VR = 'OB'
ds.StudyDescription = 'Hand links'
save(ds, 'j2k.dcm')

# ---------- Structured report (no image) ----------
ds = base('SR', ExplicitVRLittleEndian, '1.2.840.10008.5.1.4.1.1.88.11')
ds.StudyDescription = 'Befund'
ds.ContentSequence = [Dataset()]
ds.ContentSequence[0].ValueType = 'TEXT'
ds.ContentSequence[0].TextValue = 'Kein Befund'
save(ds, 'report.dcm')

open(os.path.join(OUT, 'not-dicom.dcm'), 'w').write('Das ist keine DICOM-Datei.\n')
print('done')
