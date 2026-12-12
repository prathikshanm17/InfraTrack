import { z } from "zod";
import { MAX_COMPLAINT_PHOTOS } from "@/lib/validations/complaints";

export const workerStartTaskSchema = z.object({
  complaintId: z.string().uuid("Invalid task ID."),
  workNotes: z
    .string()
    .trim()
    .max(600, "Work notes must be 600 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const workerCompleteTaskSchema = z.object({
  complaintId: z.string().uuid("Invalid task ID."),
  workNotes: z
    .string()
    .trim()
    .min(8, "Enter a brief completion summary (min 8 characters).")
    .max(600, "Work notes must be 600 characters or fewer."),
  materialsUsed: z
    .string()
    .trim()
    .max(300, "Materials used must be 300 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  timeSpentMinutes: z
    .union([z.number().int().min(1).max(10000), z.null(), z.undefined()])
    .optional()
    .transform((v) => (typeof v === "number" ? v : null)),
  afterPhotoPaths: z
    .array(z.string().min(1))
    .max(MAX_COMPLAINT_PHOTOS, `At most ${MAX_COMPLAINT_PHOTOS} photos are allowed.`)
    .optional(),
});

export const workerPhotoUploadSchema = z.object({
  complaintId: z.string().uuid("Invalid task ID."),
  kind: z.enum(["before", "after"]),
});

export type WorkerStartTaskInput = z.infer<typeof workerStartTaskSchema>;
export type WorkerCompleteTaskInput = z.infer<typeof workerCompleteTaskSchema>;
export type WorkerPhotoUploadInput = z.infer<typeof workerPhotoUploadSchema>;
