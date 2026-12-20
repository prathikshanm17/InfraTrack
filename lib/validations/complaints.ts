import { z } from "zod";
import { TALUK_SLUGS } from "@/lib/constants/taluks";

export const ASSET_CATEGORIES = [
  "road",
  "bridge",
  "streetlight",
  "park",
  "pipeline",
  "public_building",
] as const;

export const MAX_COMPLAINT_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const submitComplaintSchema = z.object({
  talukSlug: z.enum(TALUK_SLUGS, {
    errorMap: () => ({
      message:
        "Select one of the six served taluks (Yelahanka, Doddaballapura, Devanahalli, Anekal, Hoskote, or Nelamangala).",
    }),
  }),
  category: z.enum(ASSET_CATEGORIES),
  assetId: z
    .string()
    .uuid("Invalid asset selection.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  title: z
    .string()
    .trim()
    .min(6, "Title must be at least 6 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(15, "Please describe the issue in at least 15 characters.")
    .max(1000, "Description must be 1000 characters or fewer."),
  area: z
    .string()
    .trim()
    .min(2, "Enter the ward or locality name.")
    .max(200, "Area name must be 200 characters or fewer."),
  locationSource: z.enum(["gps", "map_pin", "manual"]).default("gps"),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  gpsLat: z.number().min(-90).max(90).optional().nullable(),
  gpsLng: z.number().min(-180).max(180).optional().nullable(),
  pinDistanceMeters: z.number().int().min(0).max(1000000).optional().nullable(),
  accuracyMeters: z.number().min(0).max(10000000).optional().nullable(),
  capturedAt: z.string().optional().nullable(),
  landmark: z
    .string()
    .trim()
    .max(200, "Landmark must be 200 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  draftId: z.string().uuid("Invalid draft ID.").optional(),
  draftPhotoPaths: z
    .array(z.string().min(1))
    .max(MAX_COMPLAINT_PHOTOS, `At most ${MAX_COMPLAINT_PHOTOS} photos are allowed.`)
    .optional(),
});

export const rateComplaintSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  score: z.number().int().min(1, "Select a rating from 1 to 5.").max(5),
  comment: z
    .string()
    .trim()
    .max(500, "Feedback must be 500 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const reopenComplaintSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  reason: z
    .string()
    .trim()
    .min(8, "Explain why this issue needs to be reopened (min 8 characters).")
    .max(400, "Reason must be 400 characters or fewer."),
});

export function validatePhotoFile(file: File): string | null {
  if (
    !ALLOWED_PHOTO_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number]
    )
  ) {
    return `Unsupported file type (${file.name}). Use JPG, PNG, WebP, or GIF.`;
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return `${file.name} exceeds the 5 MB limit.`;
  }
  return null;
}

export type SubmitComplaintInput = z.infer<typeof submitComplaintSchema>;
export type RateComplaintInput = z.infer<typeof rateComplaintSchema>;
export type ReopenComplaintInput = z.infer<typeof reopenComplaintSchema>;
