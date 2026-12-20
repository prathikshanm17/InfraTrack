import { describe, expect, it } from "vitest";
import { clampPinToRadius, isWithinServiceArea } from "@/lib/constants/geo";
import { detectTalukForCoordinates } from "@/lib/constants/taluks";
import { extractJpegExifGps } from "@/lib/location/exif";
import { submitComplaintSchema } from "@/lib/validations/complaints";

/**
 * Builds a minimal big-endian JPEG APP1 EXIF buffer containing GPS coordinates.
 */
function buildSyntheticExifJpeg(latDeg: number, lngDeg: number): Uint8Array {
  const bytes: number[] = [];
  const pushU16 = (v: number) => {
    bytes.push((v >> 8) & 0xff, v & 0xff);
  };
  const pushU32 = (v: number) => {
    bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  };

  // SOI
  bytes.push(0xff, 0xd8);
  // APP1 marker
  bytes.push(0xff, 0xe1);

  // Build TIFF payload separately so we know exact lengths & offsets
  const tiff: number[] = [];
  const tiffU16 = (v: number) => {
    tiff.push((v >> 8) & 0xff, v & 0xff);
  };
  const tiffU32 = (v: number) => {
    tiff.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  };
  const writeEntry = (tag: number, type: number, count: number, valueOrOffset: number) => {
    tiffU16(tag);
    tiffU16(type);
    tiffU32(count);
    tiffU32(valueOrOffset);
  };

  // TIFF Header: "MM" + 42 + IFD0 offset (8)
  tiff.push(0x4d, 0x4d);
  tiffU16(42);
  tiffU32(8);

  // IFD0 at offset 8: 1 entry (GPS IFD Pointer 0x8825) -> 2 + 12 + 4 = 18 bytes -> ends at 26
  const gpsIfdOffset = 26;
  tiffU16(1);
  writeEntry(0x8825, 4, 1, gpsIfdOffset);
  tiffU32(0); // next IFD

  // GPS IFD at offset 26: 4 entries -> 2 + 4*12 + 4 = 54 bytes -> ends at 80
  const latDataOffset = 80;
  const lngDataOffset = 80 + 24;
  tiffU16(4);
  // Tag 1: GPSLatitudeRef = "N\0\0\0" (ASCII, count 2)
  writeEntry(0x0001, 2, 2, 0x4e000000);
  // Tag 2: GPSLatitude (RATIONAL, count 3)
  writeEntry(0x0002, 5, 3, latDataOffset);
  // Tag 3: GPSLongitudeRef = "E\0\0\0" (ASCII, count 2)
  writeEntry(0x0003, 2, 2, 0x45000000);
  // Tag 4: GPSLongitude (RATIONAL, count 3)
  writeEntry(0x0004, 5, 3, lngDataOffset);
  tiffU32(0); // next IFD

  const writeCoordRationals = (degFloat: number) => {
    const abs = Math.abs(degFloat);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const secScaled = Math.round((minFloat - min) * 60 * 100);
    // deg / 1, min / 1, secScaled / 100
    tiffU32(deg);
    tiffU32(1);
    tiffU32(min);
    tiffU32(1);
    tiffU32(secScaled);
    tiffU32(100);
  };

  writeCoordRationals(latDeg);
  writeCoordRationals(lngDeg);

  const exifHeader = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"
  const app1Length = 2 + exifHeader.length + tiff.length;
  pushU16(app1Length);
  bytes.push(...exifHeader, ...tiff);
  // EOI
  bytes.push(0xff, 0xd9);

  return new Uint8Array(bytes);
}

describe("location trust helpers", () => {
  it("detects each of the six served taluks and rejects points outside all six", () => {
    expect(detectTalukForCoordinates(13.1007, 77.5963)?.slug).toBe("yelahanka");
    expect(detectTalukForCoordinates(13.2927, 77.5435)?.slug).toBe("doddaballapura");
    expect(detectTalukForCoordinates(13.247, 77.7118)?.slug).toBe("devanahalli");
    expect(detectTalukForCoordinates(12.7107, 77.6954)?.slug).toBe("anekal");
    expect(detectTalukForCoordinates(13.0707, 77.7981)?.slug).toBe("hoskote");
    expect(detectTalukForCoordinates(13.0998, 77.3937)?.slug).toBe("nelamangala");
    expect(detectTalukForCoordinates(19.076, 72.8777)).toBeNull();

    expect(isWithinServiceArea(13.1007, 77.5963)).toBe(true);
    expect(isWithinServiceArea(13.247, 77.7118)).toBe(true);
    expect(isWithinServiceArea(19.076, 72.8777)).toBe(false); // Mumbai
    expect(isWithinServiceArea(0, 0)).toBe(false);
  });

  it("extracts GPS coordinates from a JPEG EXIF APP1 header", () => {
    const jpeg = buildSyntheticExifJpeg(12.9716, 77.5946);
    const gps = extractJpegExifGps(jpeg);
    expect(gps).not.toBeNull();
    expect(gps?.lat).toBeCloseTo(12.9716, 3);
    expect(gps?.lng).toBeCloseTo(77.5946, 3);
  });

  it("returns null for non-JPEG or empty buffers", () => {
    expect(extractJpegExifGps(new Uint8Array([]))).toBeNull();
    expect(extractJpegExifGps(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  });

  it("validates GPS and manual complaint submissions with Zod", () => {
    const gpsResult = submitComplaintSchema.safeParse({
      talukSlug: "yelahanka",
      category: "road",
      title: "Deep pothole near bus stop",
      description: "Large pothole on the left lane causing traffic slowdown.",
      locationSource: "gps",
      lat: 13.1007,
      lng: 77.5963,
      accuracyMeters: 18,
      capturedAt: new Date().toISOString(),
      area: "Yelahanka New Town",
      landmark: "Near Bus Stand",
      draftId: "11111111-1111-4111-8111-111111111111",
      draftPhotoPaths: ["user-1/drafts/11111111-1111-4111-8111-111111111111/a.jpg"],
    });
    expect(gpsResult.success).toBe(true);

    const manualResult = submitComplaintSchema.safeParse({
      talukSlug: "devanahalli",
      category: "streetlight",
      title: "Broken street light pole",
      description: "Street light near the corner junction has been dark for two nights.",
      locationSource: "manual",
      lat: null,
      lng: null,
      accuracyMeters: null,
      capturedAt: null,
      area: "Devanahalli Main Road",
    });
    expect(manualResult.success).toBe(true);

    const invalidTaluk = submitComplaintSchema.safeParse({
      talukSlug: "mysuru",
      category: "road",
      title: "Deep pothole near bus stop",
      description: "Large pothole on the left lane causing traffic slowdown.",
      locationSource: "manual",
      lat: null,
      lng: null,
      area: "Main Road",
    });
    expect(invalidTaluk.success).toBe(false);
  });

  it("rejects GPS submissions with out-of-range latitude", () => {
    const badGps = submitComplaintSchema.safeParse({
      talukSlug: "yelahanka",
      category: "road",
      title: "Deep pothole near bus stop",
      description: "Large pothole on the left lane causing traffic slowdown.",
      locationSource: "gps",
      lat: 999,
      lng: 77.5946,
      accuracyMeters: 20,
      capturedAt: new Date().toISOString(),
      area: "MG Road, Bengaluru",
      landmark: "Near Metro Pillar 42",
      draftId: "11111111-1111-4111-8111-111111111111",
      draftPhotoPaths: ["user-1/drafts/11111111-1111-4111-8111-111111111111/a.jpg"],
    });
    expect(badGps.success).toBe(false);
  });

  it("clamps map_pin distance to within 300 m of GPS anchor", () => {
    const inside = clampPinToRadius(12.9716, 77.5946, 12.972, 77.595, 300);
    expect(inside.clamped).toBe(false);
    expect(inside.distanceMeters).toBeLessThan(300);

    const far = clampPinToRadius(12.9716, 77.5946, 12.985, 77.61, 300);
    expect(far.clamped).toBe(true);
    expect(far.distanceMeters).toBe(300);
  });
});
