import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_COMMENT_LENGTH,
  MAX_PHOTO_SIZE_BYTES,
} from "@/lib/constants/feedback";

export const feedbackAnswerSchema = z.object({
  questionId: z.string().uuid("Invalid question identifier."),
  answer: z.boolean({
    required_error: "Please select YES or NO.",
    invalid_type_error: "Answer must be YES or NO.",
  }),
});

export const feedbackSubmissionSchema = z.object({
  categoryId: z.string().uuid("Please select an infrastructure category."),
  area: z
    .string()
    .trim()
    .min(2, "Please enter your area, ward, or locality (min 2 characters).")
    .max(120, "Area / locality must be 120 characters or fewer."),
  landmark: z
    .string()
    .trim()
    .max(150, "Street / landmark must be 150 characters or fewer.")
    .optional()
    .or(z.literal("")),
  comment: z
    .string()
    .trim()
    .max(
      MAX_COMMENT_LENGTH,
      `Comment cannot exceed ${MAX_COMMENT_LENGTH} characters.`
    )
    .optional()
    .or(z.literal("")),
  answers: z
    .array(feedbackAnswerSchema)
    .min(1, "Please answer all questions for the selected category."),
});

export type FeedbackSubmissionInput = z.infer<typeof feedbackSubmissionSchema>;

export function validatePhotoFile(file: {
  size: number;
  type: string;
}): string | null {
  if (file.size <= 0) {
    return "Uploaded image appears to be empty.";
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return "Photo must be 5 MB or smaller.";
  }
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return "Only JPEG, PNG, WebP, or GIF image files are allowed.";
  }
  return null;
}
