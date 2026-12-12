import { describe, it, expect } from 'bun:test';
import {
  computeSha256Hex,
  decryptAes256Gcm,
  encryptAes256Gcm,
  generateAes256KeyBase64,
  base64ToBytes,
  bytesToBase64,
} from '../src/utils/cryptoEngine';
import {
  computePolygonAreaKm2,
  computePolylineDistanceKm,
  decimalToDms,
  formatCoordinate,
  haversineDistanceKm,
  kmToNauticalMiles,
  latLngToUtm,
} from '../src/utils/gisMath';
import { buildReproducibleDossierJson, formatDossierMarkdown } from '../src/utils/analyticalStandards';
import { buildGeoJsonFeatureCollection } from '../src/utils/geoJsonExport';
import {
  computeBoundedCanvasDimensions,
  computeElaPixelDiff,
  computeRgbLuminanceHistogram,
  detectMagicBytes,
  formatAspectRatio,
  MAX_ELA_CANVAS_EDGE,
  parseJpegExif,
} from '../src/utils/mediaForensics';

function buildSyntheticExifJpeg(): Uint8Array {
  // Build a valid little-endian TIFF block inside JPEG APP1 ("Exif\0\0")
  // Layout inside TIFF (offsets relative to tiffStart):
  // 0..7   : TIFF header ('II', 0x002A, IFD0 offset = 8)
  // 8..97  : IFD0 (7 entries * 12 = 84 bytes + 2 count + 4 nextIfd = 90 bytes -> ends at 98)
  // 98..115: Exif Sub-IFD (1 entry * 12 = 12 bytes + 2 count + 4 nextIfd = 18 bytes -> ends at 116)
  // 116..169: GPS Sub-IFD (4 entries * 12 = 48 bytes + 2 count + 4 nextIfd = 54 bytes -> ends at 170)
  // 170+   : Data heap (ASCII strings + 6 GPS rationals)
  const tiff = new Uint8Array(320);
  const view = new DataView(tiff.buffer);
  const le = true;

  // TIFF Header
  tiff[0] = 0x49; // 'I'
  tiff[1] = 0x49; // 'I'
  view.setUint16(2, 0x002a, le);
  view.setUint32(4, 8, le); // IFD0 offset

  let heapPtr = 170;
  const writeAsciiToHeap = (str: string): { offset: number; count: number } => {
    const start = heapPtr;
    for (let i = 0; i < str.length; i += 1) {
      tiff[heapPtr++] = str.charCodeAt(i);
    }
    tiff[heapPtr++] = 0; // null terminator
    return { offset: start, count: str.length + 1 };
  };

  const writeGpsDmsToHeap = (deg: number, min: number, secNum: number, secDen: number): number => {
    const start = heapPtr;
    view.setUint32(heapPtr, deg, le);
    view.setUint32(heapPtr + 4, 1, le);
    view.setUint32(heapPtr + 8, min, le);
    view.setUint32(heapPtr + 12, 1, le);
    view.setUint32(heapPtr + 16, secNum, le);
    view.setUint32(heapPtr + 20, secDen, le);
    heapPtr += 24;
    return start;
  };

  const makeLoc = writeAsciiToHeap('CanonTest');
  const modelLoc = writeAsciiToHeap('EOS-R5-Lab');
  const swLoc = writeAsciiToHeap('GIMP 2.10.36');
  const dtOrigLoc = writeAsciiToHeap('2025:05:14 10:30:00');
  const gpsLatOffset = writeGpsDmsToHeap(52, 31, 12, 1); // 52.520000° N
  const gpsLngOffset = writeGpsDmsToHeap(13, 24, 18, 1); // 13.405000° E

  const writeEntry = (base: number, idx: number, tag: number, type: number, count: number, valOrOff: number) => {
    const p = base + 2 + idx * 12;
    view.setUint16(p, tag, le);
    view.setUint16(p + 2, type, le);
    view.setUint32(p + 4, count, le);
    view.setUint32(p + 8, valOrOff, le);
  };

  // IFD0 at 8 (7 entries)
  const ifd0 = 8;
  view.setUint16(ifd0, 7, le);
  writeEntry(ifd0, 0, 0x010f, 2, makeLoc.count, makeLoc.offset); // Make
  writeEntry(ifd0, 1, 0x0110, 2, modelLoc.count, modelLoc.offset); // Model
  writeEntry(ifd0, 2, 0x0112, 3, 1, 1); // Orientation = 1
  writeEntry(ifd0, 3, 0x0131, 2, swLoc.count, swLoc.offset); // Software
  writeEntry(ifd0, 4, 0x8769, 4, 1, 98); // ExifIFD pointer -> 98
  writeEntry(ifd0, 5, 0x8825, 4, 1, 116); // GPSIFD pointer -> 116
  writeEntry(ifd0, 6, 0x0132, 2, dtOrigLoc.count, dtOrigLoc.offset); // DateTime
  view.setUint32(ifd0 + 2 + 7 * 12, 0, le);

  // Exif Sub-IFD at 98 (1 entry)
  const exifIfd = 98;
  view.setUint16(exifIfd, 1, le);
  writeEntry(exifIfd, 0, 0x9003, 2, dtOrigLoc.count, dtOrigLoc.offset); // DateTimeOriginal
  view.setUint32(exifIfd + 2 + 12, 0, le);

  // GPS Sub-IFD at 116 (4 entries)
  const gpsIfd = 116;
  view.setUint16(gpsIfd, 4, le);
  // GPSLatitudeRef = "N\0" inline (count 2 <= 4)
  writeEntry(gpsIfd, 0, 0x0001, 2, 2, 0x004e);
  writeEntry(gpsIfd, 1, 0x0002, 5, 3, gpsLatOffset);
  // GPSLongitudeRef = "E\0" inline
  writeEntry(gpsIfd, 2, 0x0003, 2, 2, 0x0045);
  writeEntry(gpsIfd, 3, 0x0004, 5, 3, gpsLngOffset);
  view.setUint32(gpsIfd + 2 + 4 * 12, 0, le);

  const usedTiff = tiff.slice(0, heapPtr);
  const exifHeader = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]); // "Exif\0\0"
  const app1Length = 2 + exifHeader.length + usedTiff.length;

  const jpeg = new Uint8Array(2 + 2 + app1Length + 2);
  let pos = 0;
  jpeg[pos++] = 0xff;
  jpeg[pos++] = 0xd8; // SOI
  jpeg[pos++] = 0xff;
  jpeg[pos++] = 0xe1; // APP1
  jpeg[pos++] = (app1Length >> 8) & 0xff;
  jpeg[pos++] = app1Length & 0xff;
  jpeg.set(exifHeader, pos);
  pos += exifHeader.length;
  jpeg.set(usedTiff, pos);
  pos += usedTiff.length;
  jpeg[pos++] = 0xff;
  jpeg[pos++] = 0xd9; // EOI

  return jpeg;
}

describe('AES-256-GCM Authenticated Cryptography & SHA-256', () => {
  it('completes AES-256-GCM encrypt/decrypt roundtrip with unique 96-bit IVs', async () => {
    const key = await generateAes256KeyBase64();
    const plaintext = 'AEGIS-INTEL Lageprotokoll: Koordinaten 52.5200° N, 13.4050° E (Übung)';

    const enc1 = await encryptAes256Gcm(plaintext, key);
    const enc2 = await encryptAes256Gcm(plaintext, key);

    expect(enc1.algorithm).toBe('AES-256-GCM');
    expect(base64ToBytes(enc1.ivBase64).byteLength).toBe(12);
    // Distinct random IVs produce distinct ciphertexts
    expect(enc1.ivBase64).not.toBe(enc2.ivBase64);
    expect(enc1.ciphertextBase64).not.toBe(enc2.ciphertextBase64);

    const decrypted = await decryptAes256Gcm(enc1, key);
    expect(decrypted).toBe(plaintext);
  });

  it('rejects tampered ciphertext and wrong keys due to GCM authentication tag failure', async () => {
    const key = await generateAes256KeyBase64();
    const wrongKey = await generateAes256KeyBase64();
    const encrypted = await encryptAes256Gcm('Vertraulicher Testtext', key);

    // Flip 1 bit in ciphertext
    const rawCipher = base64ToBytes(encrypted.ciphertextBase64);
    rawCipher[0] = rawCipher[0] ^ 0x01;
    const tampered = {
      ivBase64: encrypted.ivBase64,
      ciphertextBase64: bytesToBase64(rawCipher),
    };

    await expect(decryptAes256Gcm(tampered, key)).rejects.toThrow();
    await expect(decryptAes256Gcm(encrypted, wrongKey)).rejects.toThrow();
  });

  it('produces reproducible SHA-256 integrity hashes for JSON and Markdown dossier exports', async () => {
    const fixedTimestamp = '2026-12-12T04:00:00.000Z';
    const exportA = await buildReproducibleDossierJson({
      dossierType: 'SITREP',
      title: 'Test Berlin',
      provenance: 'LOKALE SIMULATION / DEMO',
      payload: { summary: 'Identischer Inhalt' },
      exportedAtUtc: fixedTimestamp,
    });
    const exportB = await buildReproducibleDossierJson({
      dossierType: 'SITREP',
      title: 'Test Berlin',
      provenance: 'LOKALE SIMULATION / DEMO',
      payload: { summary: 'Identischer Inhalt' },
      exportedAtUtc: fixedTimestamp,
    });

    expect(exportA.integritySha256).toMatch(/^[a-f0-9]{64}$/);
    expect(exportA.integritySha256).toBe(exportB.integritySha256);

    const directHash = await computeSha256Hex('abc');
    expect(directHash).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

    const md = formatDossierMarkdown(exportA);
    expect(md).toContain(exportA.integritySha256);
    expect(md).toContain('[LOKALE SIMULATION / DEMO]');
  });
});

describe('GIS Geodetic Math (Haversine, Polygon Area, DMS, UTM)', () => {
  it('computes accurate Haversine distance (Berlin -> Paris ~ 878 km) and nautical miles', () => {
    const zero = haversineDistanceKm(52.52, 13.405, 52.52, 13.405);
    expect(zero).toBe(0);

    const berlinToParisKm = haversineDistanceKm(52.52, 13.405, 48.8566, 2.3522);
    expect(berlinToParisKm).toBeGreaterThan(874);
    expect(berlinToParisKm).toBeLessThan(882);

    const nm = kmToNauticalMiles(18.52);
    expect(Math.abs(nm - 10)).toBeLessThan(0.001);

    const polyline = computePolylineDistanceKm([
      { lat: 52.52, lng: 13.405 },
      { lat: 50.1109, lng: 8.6821 },
      { lat: 48.8566, lng: 2.3522 },
    ]);
    expect(polyline).toBeGreaterThan(berlinToParisKm);
  });

  it('computes spherical polygon area for a 1° x 1° equatorial cell (~12,308 km²)', () => {
    const area = computePolygonAreaKm2([
      { lat: 0, lng: 0 },
      { lat: 0, lng: 1 },
      { lat: 1, lng: 1 },
      { lat: 1, lng: 0 },
    ]);
    expect(area).toBeGreaterThan(12_200);
    expect(area).toBeLessThan(12_450);
  });

  it('converts WGS84 coordinates accurately to DMS and UTM across hemispheres', () => {
    expect(formatCoordinate(-33.8688, 'N', 'S')).toBe('33.8688° S');
    expect(formatCoordinate(-74.006, 'E', 'W')).toBe('74.0060° W');

    expect(decimalToDms(52.52, true)).toBe(`52° 31' 12.00" N`);
    expect(decimalToDms(-74.006, false)).toBe(`74° 00' 21.60" W`);

    // Berlin -> UTM Zone 33N (~391780E, ~5820070N)
    const berlinUtm = latLngToUtm(52.52, 13.405);
    expect(berlinUtm).not.toBeNull();
    expect(berlinUtm?.zoneNumber).toBe(33);
    expect(berlinUtm?.hemisphere).toBe('N');
    expect(berlinUtm!.easting).toBeGreaterThan(390_000);
    expect(berlinUtm!.easting).toBeLessThan(394_000);

    // Sydney -> UTM Zone 56S
    const sydneyUtm = latLngToUtm(-33.8688, 151.2093);
    expect(sydneyUtm?.zoneNumber).toBe(56);
    expect(sydneyUtm?.hemisphere).toBe('S');

    // Out-of-range polar latitude returns null
    expect(latLngToUtm(88.5, 0)).toBeNull();
  });
});

describe('RFC-7946 GeoJSON Export (Modul D)', () => {
  it('exports USGS, EONET, and Polyline features in [lng, lat] order with deterministic SHA-256', async () => {
    const fixedTime = '2026-12-12T05:00:00.000Z';
    const params = {
      exportedAtUtc: fixedTime,
      measureMode: 'distance' as const,
      usgsEvents: [
        {
          id: 'us1000test',
          title: 'M 5.1 - Test Region',
          place: 'Test Region',
          magnitude: 5.1,
          depthKm: 12.5,
          lat: 35.6762,
          lng: 139.6503,
          timeIso: fixedTime,
          url: 'https://earthquake.usgs.gov/',
          tsunami: false,
          provenance: 'LIVE-WISSENSCHAFTS-API' as const,
        },
      ],
      eonetEvents: [
        {
          id: 'EONET_1',
          title: 'Test Wildfire',
          category: 'Wildfires',
          categoryId: 'wildfires',
          lat: 38.5,
          lng: -120.2,
          dateIso: fixedTime,
          link: 'https://eonet.gsfc.nasa.gov/',
          provenance: 'LIVE-WISSENSCHAFTS-API' as const,
        },
      ],
      measurePoints: [
        { lat: 52.52, lng: 13.405 },
        { lat: 48.8566, lng: 2.3522 },
      ],
    };

    const fc1 = await buildGeoJsonFeatureCollection(params);
    const fc2 = await buildGeoJsonFeatureCollection(params);

    expect(fc1.type).toBe('FeatureCollection');
    expect(fc1.metadata.standard).toBe('RFC-7946');
    expect(fc1.metadata.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(fc1.metadata.sha256).toBe(fc2.metadata.sha256);
    expect(fc1.metadata.featureCount).toBe(fc1.features.length);
    // 1 USGS + 1 EONET + 2 vertex points + 1 LineString = 5 features
    expect(fc1.features.length).toBe(5);

    const usgsFeat = fc1.features.find((f) => f.id === 'usgs:us1000test');
    expect(usgsFeat?.geometry.type).toBe('Point');
    expect(usgsFeat?.geometry.coordinates).toEqual([139.6503, 35.6762, -12500]);

    const eonetFeat = fc1.features.find((f) => f.id === 'eonet:EONET_1');
    expect(eonetFeat?.geometry.coordinates).toEqual([-120.2, 38.5]);

    const lineFeat = fc1.features.find((f) => f.id === 'measure-polyline');
    expect(lineFeat?.geometry.type).toBe('LineString');
    expect(lineFeat?.geometry.coordinates).toEqual([
      [13.405, 52.52],
      [2.3522, 48.8566],
    ]);
    expect(Number(lineFeat?.properties.distanceKm)).toBeGreaterThan(874);
  });

  it('closes Polygon linear rings properly in area mode per RFC-7946', async () => {
    const fc = await buildGeoJsonFeatureCollection({
      exportedAtUtc: '2026-12-12T05:00:00.000Z',
      measureMode: 'area',
      measurePoints: [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 1 },
        { lat: 1, lng: 1 },
        { lat: 1, lng: 0 },
      ],
    });

    const polyFeat = fc.features.find((f) => f.id === 'measure-polygon');
    expect(polyFeat?.geometry.type).toBe('Polygon');
    if (polyFeat?.geometry.type === 'Polygon') {
      const ring = polyFeat.geometry.coordinates[0];
      expect(ring.length).toBe(5);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      expect(ring[1]).toEqual([1, 0]); // [lng, lat]
    }
    expect(Number(polyFeat?.properties.areaKm2)).toBeGreaterThan(12_200);
  });
});

describe('OSINT Media Forensics Utilities (Modul E)', () => {
  it('detects binary Magic-Bytes signatures and flags MIME mismatches', () => {
    const jpegSig = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pngSig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webpSig = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    const gifSig = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    const unknownSig = new Uint8Array([0x01, 0x02, 0x03, 0x04]);

    expect(detectMagicBytes(jpegSig, 'image/jpeg')).toMatchObject({
      format: 'JPEG',
      expectedMime: 'image/jpeg',
      mimeMatches: true,
    });
    expect(detectMagicBytes(pngSig, 'image/jpeg')).toMatchObject({
      format: 'PNG',
      expectedMime: 'image/png',
      mimeMatches: false,
    });
    expect(detectMagicBytes(webpSig, 'image/webp').format).toBe('WEBP');
    expect(detectMagicBytes(gifSig, 'image/gif').format).toBe('GIF');
    expect(detectMagicBytes(unknownSig, 'image/jpeg')).toMatchObject({
      format: 'UNKNOWN',
      mimeMatches: false,
    });
  });

  it('parses synthetic JPEG APP1/EXIF binary buffers including IFD0, ExifIFD, and GPS DMS', () => {
    const syntheticJpeg = buildSyntheticExifJpeg();
    const exif = parseJpegExif(syntheticJpeg);

    expect(exif.hasExif).toBe(true);
    expect(exif.endianness).toBe('LITTLE_ENDIAN');
    expect(exif.make).toBe('CanonTest');
    expect(exif.model).toBe('EOS-R5-Lab');
    expect(exif.software).toBe('GIMP 2.10.36');
    expect(exif.orientation).toBe(1);
    expect(exif.dateTimeOriginal).toBe('2025:05:14 10:30:00');
    expect(exif.gpsLat).toBeCloseTo(52.52, 5);
    expect(exif.gpsLng).toBeCloseTo(13.405, 5);
    expect(exif.rawTagCount).toBe(12); // 7 IFD0 + 1 ExifIFD + 4 GPSIFD
    expect(exif.warning).toContain('GIMP 2.10.36');

    // Stripped JPEG (SOI + EOI only)
    const stripped = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9, 0x00, 0x00, 0x00, 0x00]);
    const strippedExif = parseJpegExif(stripped);
    expect(strippedExif.hasExif).toBe(false);
    expect(strippedExif.warning).toContain('Keine EXIF-Metadaten');

    // Non-JPEG (PNG)
    const pngExif = parseJpegExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0]));
    expect(pngExif.hasExif).toBe(false);
    expect(pngExif.warning).toContain('Kein JPEG-Container');
  });

  it('computes accurate ELA pixel differences and RGB/BT.709 Luminance histograms', () => {
    const orig = new Uint8ClampedArray([
      100, 100, 100, 255,
      200, 150, 50, 255,
    ]);
    const identical = computeElaPixelDiff(orig, orig, 15);
    expect(identical.meanErrorEnergy).toBe(0);
    expect(identical.maxErrorEnergy).toBe(0);
    expect(identical.highVarianceRatioPct).toBe(0);
    expect(identical.diffRgba[3]).toBe(255);

    const recomp = new Uint8ClampedArray([
      100, 100, 100, 255, // diff = 0
      170, 120, 20, 255, // diff = 30 per channel (>15 high variance)
    ]);
    const diff = computeElaPixelDiff(orig, recomp, 10);
    expect(diff.meanErrorEnergy).toBe(15);
    expect(diff.maxErrorEnergy).toBe(30);
    expect(diff.highVarianceRatioPct).toBe(50);
    // Pixel 2 diff 30 * 10 = 300 -> clamped to 255
    expect(diff.diffRgba[4]).toBe(255);
    expect(diff.diffRgba[5]).toBe(255);
    expect(diff.diffRgba[6]).toBe(255);
    expect(diff.diffRgba[7]).toBe(255);

    // 4-pixel histogram test: Black, White, Pure Red, Pure Green
    const pixels = new Uint8ClampedArray([
      0, 0, 0, 255, // luma 0 (shadow)
      255, 255, 255, 255, // luma 255 (highlight)
      255, 0, 0, 255, // luma round(0.2126*255) = 54
      0, 255, 0, 255, // luma round(0.7152*255) = 182
    ]);
    const hist = computeRgbLuminanceHistogram(pixels);
    expect(hist.pixelCount).toBe(4);
    expect(hist.clippedShadowsPct).toBe(25);
    expect(hist.clippedHighlightsPct).toBe(25);
    expect(hist.meanLuma).toBeCloseTo((0 + 255 + 54 + 182) / 4, 1);
    expect(hist.bins256.luma.reduce((a, b) => a + b, 0)).toBe(4);
    expect(hist.bins32.luma.reduce((a, b) => a + b, 0)).toBe(4);

    expect(formatAspectRatio(1920, 1080)).toBe('16:9 (1.78)');

    // Proportional ELA canvas dimension cap (max 2048 px)
    expect(MAX_ELA_CANVAS_EDGE).toBe(2048);
    expect(computeBoundedCanvasDimensions(1920, 1080)).toEqual({
      width: 1920,
      height: 1080,
      scaled: false,
    });
    expect(computeBoundedCanvasDimensions(4096, 2048)).toEqual({
      width: 2048,
      height: 1024,
      scaled: true,
    });
    expect(computeBoundedCanvasDimensions(1500, 3000)).toEqual({
      width: 1024,
      height: 2048,
      scaled: true,
    });
  });
});

