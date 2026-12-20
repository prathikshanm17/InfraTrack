import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import talukBoundaries from "./taluk-boundaries.json";

export const TALUK_SLUGS = [
  "yelahanka",
  "doddaballapura",
  "devanahalli",
  "anekal",
  "hoskote",
  "nelamangala",
] as const;

export type TalukSlug = (typeof TALUK_SLUGS)[number];

export const TALUK_NAMES: Record<TalukSlug, string> = {
  yelahanka: "Yelahanka",
  doddaballapura: "Doddaballapura",
  devanahalli: "Devanahalli",
  anekal: "Anekal",
  hoskote: "Hoskote",
  nelamangala: "Nelamangala",
};

export const SERVED_TALUKS_LIST_TEXT =
  "Yelahanka, Doddaballapura, Devanahalli, Anekal, Hoskote, and Nelamangala";

type TalukFeature = Feature<
  Polygon | MultiPolygon,
  { slug: TalukSlug; name: string }
>;

const FEATURES = talukBoundaries.features as unknown as TalukFeature[];

/**
 * Returns the served taluk containing (lat, lng), or null if outside all six taluk boundaries.
 */
export function detectTalukForCoordinates(
  lat: number,
  lng: number
): { slug: TalukSlug; name: string } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pt = point([lng, lat]);
  for (const feature of FEATURES) {
    if (booleanPointInPolygon(pt, feature)) {
      return {
        slug: feature.properties.slug,
        name: feature.properties.name,
      };
    }
  }
  return null;
}

export function isWithinAnyServedTaluk(lat: number, lng: number): boolean {
  return detectTalukForCoordinates(lat, lng) !== null;
}
