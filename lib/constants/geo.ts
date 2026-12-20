import { isWithinAnyServedTaluk } from "./taluks";

export const BENGALURU_CENTER = {
  lat: 12.9716,
  lng: 77.5946,
} as const;

// Covers the union of Yelahanka, Doddaballapura, Devanahalli, Anekal, Hoskote, and Nelamangala
export const BENGALURU_BOUNDS = {
  minLat: 12.6,
  maxLat: 13.45,
  minLng: 77.25,
  maxLng: 77.95,
} as const;

export const MAX_GPS_ACCURACY_METERS = 100;
export const MAX_CAPTURE_AGE_MS = 5 * 60 * 1000;
export const FUTURE_CLOCK_SKEW_MS = 30 * 1000;
export const EXIF_MISMATCH_METERS = 300;
export const MAX_PIN_ADJUST_METERS = 300;
export const DUPLICATE_BLOCK_METERS = 50;
export const MAX_REPORTS_PER_24H = 5;

export function isWithinServiceArea(lat: number, lng: number): boolean {
  return isWithinAnyServedTaluk(lat, lng);
}

export function geoDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Clamps (targetLat, targetLng) to stay within maxMeters of (anchorLat, anchorLng).
 */
export function clampPinToRadius(
  anchorLat: number,
  anchorLng: number,
  targetLat: number,
  targetLng: number,
  maxMeters = MAX_PIN_ADJUST_METERS
): { lat: number; lng: number; distanceMeters: number; clamped: boolean } {
  const dist = geoDistanceMeters(anchorLat, anchorLng, targetLat, targetLng);
  if (dist <= maxMeters || dist === 0) {
    return {
      lat: Number(targetLat.toFixed(6)),
      lng: Number(targetLng.toFixed(6)),
      distanceMeters: Math.round(dist),
      clamped: false,
    };
  }
  const ratio = maxMeters / dist;
  const clampedLat = anchorLat + (targetLat - anchorLat) * ratio;
  const clampedLng = anchorLng + (targetLng - anchorLng) * ratio;
  return {
    lat: Number(clampedLat.toFixed(6)),
    lng: Number(clampedLng.toFixed(6)),
    distanceMeters: maxMeters,
    clamped: true,
  };
}
