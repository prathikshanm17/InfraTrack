export const FIXED_TALUK_NAMES = [
  "Yelahanka",
  "Doddaballapura",
  "Devanahalli",
  "Anekal",
  "Hoskote",
  "Nelamangala",
] as const;

export type FixedTalukName = (typeof FIXED_TALUK_NAMES)[number];
