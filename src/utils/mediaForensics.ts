export interface MagicBytesResult {
  format: 'JPEG' | 'PNG' | 'GIF' | 'WEBP' | 'BMP' | 'TIFF' | 'PDF' | 'UNKNOWN';
  expectedMime: string;
  signatureHex: string;
  mimeMatches: boolean;
}

export interface ExifMetadataResult {
  hasExif: boolean;
  endianness?: 'LITTLE_ENDIAN' | 'BIG_ENDIAN';
  make?: string;
  model?: string;
  software?: string;
  dateTime?: string;
  dateTimeOriginal?: string;
  orientation?: number;
  gpsLat?: number;
  gpsLng?: number;
  rawTagCount: number;
  warning: string;
}

export interface ElaComputationResult {
  diffRgba: Uint8ClampedArray;
  meanErrorEnergy: number; // Average absolute channel error (0..255 raw scale)
  maxErrorEnergy: number; // Maximum absolute channel error (0..255 raw scale)
  highVarianceRatioPct: number; // % of pixels with raw RGB error > 15
}

export interface HistogramResult {
  bins256: {
    r: number[];
    g: number[];
    b: number[];
    luma: number[];
  };
  bins32: {
    r: number[];
    g: number[];
    b: number[];
    luma: number[];
  };
  pixelCount: number;
  meanLuma: number;
  clippedShadowsPct: number;
  clippedHighlightsPct: number;
}

/**
 * Inspects file header magic bytes to determine the true binary format independent of file extension.
 */
export function detectMagicBytes(bytes: Uint8Array, declaredMime = ''): MagicBytesResult {
  const sigBytes = bytes.slice(0, 12);
  const signatureHex = Array.from(sigBytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  const normalizedMime = declaredMime.toLowerCase().trim();

  let format: MagicBytesResult['format'] = 'UNKNOWN';
  let expectedMime = 'application/octet-stream';

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    format = 'JPEG';
    expectedMime = 'image/jpeg';
  } else if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    format = 'PNG';
    expectedMime = 'image/png';
  } else if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    format = 'GIF';
    expectedMime = 'image/gif';
  } else if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    format = 'WEBP';
    expectedMime = 'image/webp';
  } else if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    format = 'BMP';
    expectedMime = 'image/bmp';
  } else if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
  ) {
    format = 'TIFF';
    expectedMime = 'image/tiff';
  } else if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    format = 'PDF';
    expectedMime = 'application/pdf';
  }

  const mimeMatches =
    !normalizedMime ||
    normalizedMime === expectedMime ||
    (format === 'JPEG' && normalizedMime === 'image/jpg');

  return { format, expectedMime, signatureHex, mimeMatches };
}

function readAsciiString(view: DataView, offset: number, length: number): string {
  const maxEnd = Math.min(view.byteLength, offset + length);
  let out = '';
  for (let i = offset; i < maxEnd; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readGpsDms(view: DataView, tiffStart: number, valueOffset: number, littleEndian: boolean): number | null {
  const base = tiffStart + valueOffset;
  const deg = readRational(view, base, littleEndian);
  const min = readRational(view, base + 8, littleEndian);
  const sec = readRational(view, base + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  return Number((deg + min / 60 + sec / 3600).toFixed(6));
}

/**
 * Pure TypeScript binary parser for JPEG APP1 EXIF metadata (IFD0, ExifIFD, GPS IFD).
 * Supports both Intel (little-endian) and Motorola (big-endian) TIFF byte orders.
 */
export function parseJpegExif(bytes: Uint8Array): ExifMetadataResult {
  if (bytes.length < 14 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return {
      hasExif: false,
      rawTagCount: 0,
      warning: 'Kein JPEG-Container erkannt — EXIF-APP1-Auswertung gilt primär für JPEG-Dateien.',
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    offset += 2;

    // SOS (Start of Scan) or EOI -> stop metadata scan
    if (marker === 0xda || marker === 0xd9) break;
    // Standalone markers without length
    if (marker >= 0xd0 && marker <= 0xd8) continue;

    if (offset + 2 > view.byteLength) break;
    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2 || offset + segmentLength > view.byteLength) break;

    if (marker === 0xe1 && segmentLength >= 16) {
      // Check "Exif\0\0"
      const header = readAsciiString(view, offset + 2, 6);
      if (header === 'Exif') {
        const tiffStart = offset + 8;
        if (tiffStart + 8 > view.byteLength) break;

        const byteOrder = view.getUint16(tiffStart, false);
        const littleEndian = byteOrder === 0x4949;
        const bigEndian = byteOrder === 0x4d4d;
        if (!littleEndian && !bigEndian) break;

        const magic = view.getUint16(tiffStart + 2, littleEndian);
        if (magic !== 0x002a) break;

        const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
        const result: ExifMetadataResult = {
          hasExif: true,
          endianness: littleEndian ? 'LITTLE_ENDIAN' : 'BIG_ENDIAN',
          rawTagCount: 0,
          warning: '',
        };

        let exifSubIfdOffset: number | null = null;
        let gpsSubIfdOffset: number | null = null;

        const parseIfd = (
          relOffset: number,
          handler: (tag: number, type: number, count: number, valueOrOffsetPos: number) => void
        ) => {
          const dirStart = tiffStart + relOffset;
          if (dirStart < tiffStart || dirStart + 2 > view.byteLength) return;
          const entries = view.getUint16(dirStart, littleEndian);
          const safeEntries = Math.min(entries, 128);
          for (let i = 0; i < safeEntries; i += 1) {
            const entryOffset = dirStart + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOffset, littleEndian);
            const type = view.getUint16(entryOffset + 2, littleEndian);
            const count = view.getUint32(entryOffset + 4, littleEndian);
            result.rawTagCount += 1;
            handler(tag, type, count, entryOffset + 8);
          }
        };

        const extractAscii = (count: number, valueOrOffsetPos: number): string => {
          if (count <= 0 || count > 256) return '';
          if (count <= 4) {
            return readAsciiString(view, valueOrOffsetPos, count);
          }
          const relValOffset = view.getUint32(valueOrOffsetPos, littleEndian);
          const absPos = tiffStart + relValOffset;
          if (absPos < tiffStart || absPos >= view.byteLength) return '';
          return readAsciiString(view, absPos, count);
        };

        // IFD0
        parseIfd(ifd0Offset, (tag, _type, count, valPos) => {
          if (tag === 0x010f) result.make = extractAscii(count, valPos) || undefined;
          else if (tag === 0x0110) result.model = extractAscii(count, valPos) || undefined;
          else if (tag === 0x0131) result.software = extractAscii(count, valPos) || undefined;
          else if (tag === 0x0132) result.dateTime = extractAscii(count, valPos) || undefined;
          else if (tag === 0x0112) result.orientation = view.getUint16(valPos, littleEndian);
          else if (tag === 0x8769) exifSubIfdOffset = view.getUint32(valPos, littleEndian);
          else if (tag === 0x8825) gpsSubIfdOffset = view.getUint32(valPos, littleEndian);
        });

        // Exif Sub-IFD
        if (exifSubIfdOffset !== null) {
          parseIfd(exifSubIfdOffset, (tag, _type, count, valPos) => {
            if (tag === 0x9003) result.dateTimeOriginal = extractAscii(count, valPos) || undefined;
          });
        }

        // GPS Sub-IFD
        if (gpsSubIfdOffset !== null) {
          let latRef = 'N';
          let lngRef = 'E';
          let latVal: number | null = null;
          let lngVal: number | null = null;

          parseIfd(gpsSubIfdOffset, (tag, _type, count, valPos) => {
            if (tag === 0x0001) latRef = extractAscii(count, valPos) || 'N';
            else if (tag === 0x0003) lngRef = extractAscii(count, valPos) || 'E';
            else if (tag === 0x0002 && count === 3) {
              const rel = view.getUint32(valPos, littleEndian);
              latVal = readGpsDms(view, tiffStart, rel, littleEndian);
            } else if (tag === 0x0004 && count === 3) {
              const rel = view.getUint32(valPos, littleEndian);
              lngVal = readGpsDms(view, tiffStart, rel, littleEndian);
            }
          });

          if (latVal !== null && lngVal !== null) {
            result.gpsLat = latRef.toUpperCase() === 'S' ? -Math.abs(latVal) : Math.abs(latVal);
            result.gpsLng = lngRef.toUpperCase() === 'W' ? -Math.abs(lngVal) : Math.abs(lngVal);
          }
        }

        result.warning = result.software
          ? `Software-Tag "${result.software}" gefunden — Indikator für Nachbearbeitung oder Export-Pipeline (kein Beweis für Manipulation).`
          : 'EXIF-Header vorhanden. Metadaten können jedoch trivial verändert oder kopiert werden.';
        return result;
      }
    }

    offset += segmentLength;
  }

  return {
    hasExif: false,
    rawTagCount: 0,
    warning:
      'Keine EXIF-Metadaten gefunden. Typisch nach Upload über Messenger/Social Media (automatisches Stripping) oder nach Screenshot/Export — kein alleiniger Manipulationsbeweis.',
  };
}

/**
 * Computes scaled Error Level Analysis (ELA) pixel differences between original and JPEG-recompressed RGBA buffers.
 */
export function computeElaPixelDiff(
  originalRgba: Uint8ClampedArray,
  recompressedRgba: Uint8ClampedArray,
  scaleFactor = 15
): ElaComputationResult {
  const len = Math.min(originalRgba.length, recompressedRgba.length);
  const diffRgba = new Uint8ClampedArray(len);
  const safeScale = Math.max(1, Math.min(50, scaleFactor));

  let totalRawError = 0;
  let maxRawError = 0;
  let highVariancePixels = 0;
  const pixelCount = Math.floor(len / 4);

  for (let i = 0; i + 3 < len; i += 4) {
    const dr = Math.abs(originalRgba[i] - recompressedRgba[i]);
    const dg = Math.abs(originalRgba[i + 1] - recompressedRgba[i + 1]);
    const db = Math.abs(originalRgba[i + 2] - recompressedRgba[i + 2]);

    const avgPixelErr = (dr + dg + db) / 3;
    totalRawError += avgPixelErr;
    const peak = Math.max(dr, dg, db);
    if (peak > maxRawError) maxRawError = peak;
    if (avgPixelErr > 15) highVariancePixels += 1;

    diffRgba[i] = Math.min(255, Math.round(dr * safeScale));
    diffRgba[i + 1] = Math.min(255, Math.round(dg * safeScale));
    diffRgba[i + 2] = Math.min(255, Math.round(db * safeScale));
    diffRgba[i + 3] = 255;
  }

  return {
    diffRgba,
    meanErrorEnergy: pixelCount > 0 ? Number((totalRawError / pixelCount).toFixed(2)) : 0,
    maxErrorEnergy: maxRawError,
    highVarianceRatioPct: pixelCount > 0 ? Number(((highVariancePixels / pixelCount) * 100).toFixed(2)) : 0,
  };
}

/**
 * Computes 256-bin and downsampled 32-bin RGB & ITU-R BT.709 Luminance histograms from RGBA pixel data.
 */
export function computeRgbLuminanceHistogram(rgba: Uint8ClampedArray): HistogramResult {
  const r256 = new Array<number>(256).fill(0);
  const g256 = new Array<number>(256).fill(0);
  const b256 = new Array<number>(256).fill(0);
  const l256 = new Array<number>(256).fill(0);

  const pixelCount = Math.floor(rgba.length / 4);
  let lumaSum = 0;
  let shadows = 0;
  let highlights = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const luma = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));

    r256[r] += 1;
    g256[g] += 1;
    b256[b] += 1;
    l256[luma] += 1;

    lumaSum += luma;
    if (luma <= 4) shadows += 1;
    if (luma >= 251) highlights += 1;
  }

  const downsample = (arr: number[]): number[] => {
    const out = new Array<number>(32).fill(0);
    for (let i = 0; i < 256; i += 1) {
      out[Math.floor(i / 8)] += arr[i];
    }
    return out;
  };

  return {
    bins256: { r: r256, g: g256, b: b256, luma: l256 },
    bins32: {
      r: downsample(r256),
      g: downsample(g256),
      b: downsample(b256),
      luma: downsample(l256),
    },
    pixelCount,
    meanLuma: pixelCount > 0 ? Number((lumaSum / pixelCount).toFixed(1)) : 0,
    clippedShadowsPct: pixelCount > 0 ? Number(((shadows / pixelCount) * 100).toFixed(2)) : 0,
    clippedHighlightsPct: pixelCount > 0 ? Number(((highlights / pixelCount) * 100).toFixed(2)) : 0,
  };
}

export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(width), Math.round(height));
  return `${Math.round(width / divisor)}:${Math.round(height / divisor)} (${(width / height).toFixed(2)})`;
}

export const MAX_ELA_CANVAS_EDGE = 2048;

export interface CanvasDimensionBounds {
  width: number;
  height: number;
  scaled: boolean;
}

/**
 * Proportionally caps canvas dimensions to maxEdge (default 2048 px) for fast local ELA/histogram processing.
 * Original file bytes for SHA-256 and EXIF remain completely untouched.
 */
export function computeBoundedCanvasDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxEdge = MAX_ELA_CANVAS_EDGE
): CanvasDimensionBounds {
  const safeW = Math.max(1, Math.round(naturalWidth || 1));
  const safeH = Math.max(1, Math.round(naturalHeight || 1));
  const longestEdge = Math.max(safeW, safeH);
  if (longestEdge <= maxEdge) {
    return { width: safeW, height: safeH, scaled: false };
  }
  const ratio = maxEdge / longestEdge;
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
    scaled: true,
  };
}

