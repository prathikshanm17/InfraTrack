import { z } from "zod";

export const feedbackStatusEnum = z.enum([
  "new",
  "under_review",
  "in_progress",
  "resolved",
]);

export const updateFeedbackStatusSchema = z.object({
  feedbackId: z.string().uuid("Invalid feedback identifier."),
  status: feedbackStatusEnum,
  adminNote: z
    .string()
    .trim()
    .max(1000, "Admin note must be 1000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const createQuestionSchema = z.object({
  categoryId: z.string().uuid("Please select a category."),
  text: z
    .string()
    .trim()
    .min(5, "Question must be at least 5 characters.")
    .max(250, "Question must be 250 characters or fewer."),
  sortOrder: z.coerce
    .number()
    .int("Sort order must be a whole number.")
    .min(0, "Sort order cannot be negative.")
    .max(999, "Sort order must be 999 or less."),
});

export const updateQuestionSchema = createQuestionSchema.extend({
  questionId: z.string().uuid("Invalid question identifier."),
});

export const toggleQuestionSchema = z.object({
  questionId: z.string().uuid("Invalid question identifier."),
  isActive: z.boolean(),
});

export type UpdateFeedbackStatusInput = z.infer<
  typeof updateFeedbackStatusSchema
>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
