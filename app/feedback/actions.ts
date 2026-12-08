"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  feedbackSubmissionSchema,
  validatePhotoFile,
} from "@/lib/validations/feedback";

export interface SubmitFeedbackResult {
  success: boolean;
  message: string;
  feedbackId?: string;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function submitFeedbackAction(
  formData: FormData
): Promise<SubmitFeedbackResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        message: "Please sign in to submit feedback.",
      };
    }

    const rawPayload = formData.get("payload");
    if (typeof rawPayload !== "string") {
      return {
        success: false,
        message: "Invalid feedback submission payload.",
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawPayload);
    } catch {
      return {
        success: false,
        message: "Malformed feedback payload.",
      };
    }

    const parsed = feedbackSubmissionSchema.safeParse(parsedJson);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return {
        success: false,
        message: firstIssue?.message ?? "Please complete all required fields.",
      };
    }

    const { categoryId, area, landmark, comment, answers } = parsed.data;
    const normalizedArea = area.trim().toLowerCase();

    // Verify category exists
    const { data: category, error: categoryError } = await supabase
      .from("categories")
      .select("id, name")
      .eq("id", categoryId)
      .single();

    if (categoryError || !category) {
      return {
        success: false,
        message: "Selected category was not found.",
      };
    }

    // Fetch active questions for this category and ensure all are answered
    const { data: activeQuestions, error: questionsError } = await supabase
      .from("questions")
      .select("id")
      .eq("category_id", categoryId)
      .eq("is_active", true);

    if (questionsError || !activeQuestions || activeQuestions.length === 0) {
      return {
        success: false,
        message: "No active questions were found for this category.",
      };
    }

    const answerMap = new Map(
      answers.map((item) => [item.questionId, item.answer])
    );

    const missingQuestion = activeQuestions.some((q) => !answerMap.has(q.id));
    if (missingQuestion) {
      return {
        success: false,
        message: "Please answer every YES/NO question before submitting.",
      };
    }

    // Pre-check daily rate limit: max 1 feedback per category per area per UTC day
    const todayUtc = new Date().toISOString().slice(0, 10);
    const { data: existingToday } = await supabase
      .from("feedback")
      .select("id, area")
      .eq("user_id", user.id)
      .eq("category_id", categoryId)
      .eq("submitted_date", todayUtc);

    const alreadySubmittedToday = existingToday?.some(
      (row) => row.area.trim().toLowerCase() === normalizedArea
    );

    if (alreadySubmittedToday) {
      return {
        success: false,
        message:
          "Rate limit reached: you have already submitted feedback for this category and area today. Please try again tomorrow.",
      };
    }

    // Validate and upload optional photo
    let uploadedPhotoPath: string | null = null;
    const photoEntry = formData.get("photo");

    if (photoEntry instanceof File && photoEntry.size > 0) {
      const photoValidationError = validatePhotoFile(photoEntry);
      if (photoValidationError) {
        return {
          success: false,
          message: photoValidationError,
        };
      }

      const ext = MIME_TO_EXT[photoEntry.type] ?? "jpg";
      const filePath = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const fileBuffer = Buffer.from(await photoEntry.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from("feedback-photos")
        .upload(filePath, fileBuffer, {
          contentType: photoEntry.type,
          upsert: false,
        });

      if (uploadError) {
        return {
          success: false,
          message: `Photo upload failed: ${uploadError.message}`,
        };
      }

      uploadedPhotoPath = filePath;
    }

    // Insert feedback row
    const { data: insertedFeedback, error: insertFeedbackError } =
      await supabase
        .from("feedback")
        .insert({
          user_id: user.id,
          category_id: categoryId,
          area: area.trim(),
          landmark: landmark?.trim() ? landmark.trim() : null,
          comment: comment?.trim() ? comment.trim() : null,
          photo_url: uploadedPhotoPath,
        })
        .select("id")
        .single();

    if (insertFeedbackError || !insertedFeedback) {
      if (uploadedPhotoPath) {
        await supabase.storage
          .from("feedback-photos")
          .remove([uploadedPhotoPath]);
      }

      if (insertFeedbackError?.code === "23505") {
        return {
          success: false,
          message:
            "Rate limit reached: you have already submitted feedback for this category and area today.",
        };
      }

      return {
        success: false,
        message:
          insertFeedbackError?.message ??
          "Failed to save feedback. Please try again.",
      };
    }

    // Insert YES/NO answers for all active questions
    const answerRows = activeQuestions.map((q) => ({
      feedback_id: insertedFeedback.id,
      question_id: q.id,
      answer: Boolean(answerMap.get(q.id)),
    }));

    const { error: insertAnswersError } = await supabase
      .from("feedback_answers")
      .insert(answerRows);

    if (insertAnswersError) {
      await supabase.from("feedback").delete().eq("id", insertedFeedback.id);
      if (uploadedPhotoPath) {
        await supabase.storage
          .from("feedback-photos")
          .remove([uploadedPhotoPath]);
      }
      return {
        success: false,
        message:
          "Could not save your question answers. Please try submitting again.",
      };
    }

    revalidatePath("/my-feedback");
    revalidatePath("/admin");

    return {
      success: true,
      message: "Thank you! Your infrastructure feedback has been submitted.",
      feedbackId: insertedFeedback.id,
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Unexpected error while submitting feedback.",
    };
  }
}
