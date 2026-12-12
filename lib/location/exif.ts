/**
 * Lightweight, zero-dependency JPEG EXIF GPS extractor.
 * Reads APP1 (0xFFE1) -> TIFF header -> IFD0 -> GPSInfoIFD (tag 0x8825) -> Lat/Lng.
 * Returns null if no JPEG EXIF GPS data is present or if malformed.
 */
export function extractJpegExifGps(
  buffer: Uint8Array
): { lat: number; lng: number } | null {
  try {
    if (buffer.length < 12 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return null;
    }

    const view = new DataView(
      buffer.buffer,
      buffer.byteOffset,
      buffer.byteLength
    );
    let offset = 2;

    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      if (marker === 0xda || marker === 0xd9) break; // SOS or EOI

      const segmentLength = view.getUint16(offset + 2, false);
      if (segmentLength < 2) break;

      if (marker === 0xe1 && offset + 10 < buffer.length) {
        // Check "Exif\0\0"
        if (
          buffer[offset + 4] === 0x45 &&
          buffer[offset + 5] === 0x78 &&
          buffer[offset + 6] === 0x69 &&
          buffer[offset + 7] === 0x66 &&
          buffer[offset + 8] === 0x00 &&
          buffer[offset + 9] === 0x00
        ) {
          return parseTiffGps(
            view,
            offset + 10,
            offset + 2 + segmentLength
          );
        }
      }

      offset += 2 + segmentLength;
    }
  } catch {
    return null;
  }

  return null;
}

function parseTiffGps(
  view: DataView,
  tiffStart: number,
  segmentEnd: number
): { lat: number; lng: number } | null {
  if (tiffStart + 8 > segmentEnd) return null;

  const endian = view.getUint16(tiffStart, false);
  const littleEndian = endian === 0x4949;
  if (!littleEndian && endian !== 0x4d4d) return null;

  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return null;

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 > segmentEnd) return null;

  const entryCount = view.getUint16(ifd0Start, littleEndian);
  let gpsIfdOffset: number | null = null;

  for (let i = 0; i < entryCount; i++) {
    const entryPos = ifd0Start + 2 + i * 12;
    if (entryPos + 12 > segmentEnd) break;
    const tag = view.getUint16(entryPos, littleEndian);
    if (tag === 0x8825) {
      gpsIfdOffset = view.getUint32(entryPos + 8, littleEndian);
      break;
    }
  }

  if (gpsIfdOffset === null) return null;

  const gpsStart = tiffStart + gpsIfdOffset;
  if (gpsStart + 2 > segmentEnd) return null;

  const gpsCount = view.getUint16(gpsStart, littleEndian);
  let latRef = "N";
  let lngRef = "E";
  let latVal: number | null = null;
  let lngVal: number | null = null;

  for (let i = 0; i < gpsCount; i++) {
    const entryPos = gpsStart + 2 + i * 12;
    if (entryPos + 12 > segmentEnd) break;
    const tag = view.getUint16(entryPos, littleEndian);
    const type = view.getUint16(entryPos + 2, littleEndian);
    const count = view.getUint32(entryPos + 4, littleEndian);

    if (tag === 1 && type === 2) {
      const ch = String.fromCharCode(view.getUint8(entryPos + 8));
      if (ch === "S" || ch === "N") latRef = ch;
    } else if (tag === 3 && type === 2) {
      const ch = String.fromCharCode(view.getUint8(entryPos + 8));
      if (ch === "W" || ch === "E") lngRef = ch;
    } else if ((tag === 2 || tag === 4) && type === 5 && count === 3) {
      const valOffset = tiffStart + view.getUint32(entryPos + 8, littleEndian);
      if (valOffset + 24 <= segmentEnd) {
        const deg = readRational(view, valOffset, littleEndian);
        const min = readRational(view, valOffset + 8, littleEndian);
        const sec = readRational(view, valOffset + 16, littleEndian);
        if (deg !== null && min !== null && sec !== null) {
          const decimal = deg + min / 60 + sec / 3600;
          if (tag === 2) latVal = decimal;
          if (tag === 4) lngVal = decimal;
        }
      }
    }
  }

  if (latVal === null || lngVal === null) return null;
  if (latRef === "S") latVal = -latVal;
  if (lngRef === "W") lngVal = -lngVal;

  if (
    !Number.isFinite(latVal) ||
    !Number.isFinite(lngVal) ||
    latVal < -90 ||
    latVal > 90 ||
    lngVal < -180 ||
    lngVal > 180
  ) {
    return null;
  }

  return {
    lat: Number(latVal.toFixed(6)),
    lng: Number(lngVal.toFixed(6)),
  };
}

function readRational(
  view: DataView,
  offset: number,
  littleEndian: boolean
): number | null {
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}
