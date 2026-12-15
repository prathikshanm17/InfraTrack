import { z } from "zod";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";

export const COMPLAINT_PRIORITIES = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

export const verifyComplaintSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  priority: z.enum(COMPLAINT_PRIORITIES),
  slaDueAt: z.string().min(1, "Select an SLA due date."),
  internalNote: z
    .string()
    .trim()
    .max(500, "Internal note must be 500 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const rejectComplaintSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  reason: z
    .string()
    .trim()
    .min(8, "Provide a rejection reason (min 8 characters).")
    .max(400, "Rejection reason must be 400 characters or fewer."),
});

export const assignWorkerSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  workerId: z.string().uuid("Select a valid worker."),
  priority: z.enum(COMPLAINT_PRIORITIES),
  slaDueAt: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : null)),
  internalNote: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const sendBackComplaintSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  reason: z
    .string()
    .trim()
    .min(8, "Provide a reason for sending this task back (min 8 characters).")
    .max(400, "Reason must be 400 characters or fewer."),
});

export const updateInternalNoteSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  internalNote: z
    .string()
    .trim()
    .max(500, "Internal note must be 500 characters or fewer."),
});

export const assetUpsertSchema = z.object({
  id: z
    .string()
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  code: z
    .string()
    .trim()
    .min(3, "Asset code must be at least 3 characters.")
    .max(32, "Asset code must be 32 characters or fewer.")
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(3, "Asset name must be at least 3 characters.")
    .max(120, "Asset name must be 120 characters or fewer."),
  category: z.enum(ASSET_CATEGORIES),
  ward: z
    .string()
    .trim()
    .min(2, "Enter a Bengaluru ward or locality.")
    .max(100),
  talukId: z.string().uuid("Select a taluk.").optional().nullable(),
  conditionScore: z.coerce.number().int().min(0).max(100),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const createWorkerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^[0-9+\-\s]{7,15}$/.test(v),
      "Enter a valid phone number."
    ),
  talukId: z.string().uuid("Select a taluk.").optional().nullable(),
  assignedCategories: z.array(z.enum(ASSET_CATEGORIES)).default([]),
  assignedArea: z
    .string()
    .trim()
    .max(120, "Assigned area must be 120 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const transferTalukSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  talukId: z.string().uuid("Select the destination taluk."),
  reason: z
    .string()
    .trim()
    .min(8, "Provide a reason for transferring this report (min 8 characters).")
    .max(400, "Reason must be 400 characters or fewer."),
});

export const assignComplaintTalukSchema = z.object({
  complaintId: z.string().uuid("Invalid complaint ID."),
  talukId: z.string().uuid("Select a taluk."),
});

export const createTalukAdminSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^[0-9+\-\s]{7,15}$/.test(v),
      "Enter a valid phone number."
    ),
  talukIds: z
    .array(z.string().uuid("Invalid taluk ID."))
    .min(1, "Select at least one taluk."),
});

export const updateAdminTaluksSchema = z.object({
  adminId: z.string().uuid("Invalid admin ID."),
  talukIds: z
    .array(z.string().uuid("Invalid taluk ID."))
    .min(1, "Select at least one taluk."),
});

export type VerifyComplaintInput = z.infer<typeof verifyComplaintSchema>;
export type RejectComplaintInput = z.infer<typeof rejectComplaintSchema>;
export type AssignWorkerInput = z.infer<typeof assignWorkerSchema>;
export type SendBackComplaintInput = z.infer<typeof sendBackComplaintSchema>;
export type TransferTalukInput = z.infer<typeof transferTalukSchema>;
export type AssignComplaintTalukInput = z.infer<typeof assignComplaintTalukSchema>;
export type CreateTalukAdminInput = z.infer<typeof createTalukAdminSchema>;
export type UpdateAdminTaluksInput = z.infer<typeof updateAdminTaluksSchema>;
export type AssetUpsertInput = z.infer<typeof assetUpsertSchema>;
export type CreateWorkerInput = z.infer<typeof createWorkerSchema>;
