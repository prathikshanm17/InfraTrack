import type { FeedbackStatus } from "@/types/database";

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { label: string; className: string }
> = {
  new: {
    label: "New",
    className: "bg-blue-50 text-brand-blue border-blue-200",
  },
  under_review: {
    label: "Under Review",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  in_progress: {
    label: "In Progress",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  resolved: {
    label: "Resolved",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
};

export const SUGGESTED_AREAS = [
  "Ward 1 – Central Market",
  "Ward 2 – North Extension",
  "Ward 3 – Station Road",
  "Ward 4 – Gandhi Nagar",
  "Ward 5 – Lakeview Colony",
  "Ward 6 – Industrial Estate",
  "Ward 7 – Old Town",
  "Ward 8 – Riverfront",
] as const;

export const MAX_COMMENT_LENGTH = 500;
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
