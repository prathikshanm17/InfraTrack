"use server";

import { revalidatePath } from "next/cache";
import { verifyAdminForAction } from "@/lib/supabase/admin";
import {
  createQuestionSchema,
  toggleQuestionSchema,
  updateFeedbackStatusSchema,
  updateQuestionSchema,
  type CreateQuestionInput,
  type UpdateFeedbackStatusInput,
  type UpdateQuestionInput,
} from "@/lib/validations/admin";

export interface AdminActionResult {
  success: boolean;
  message: string;
}

export async function updateFeedbackStatusAction(
  input: UpdateFeedbackStatusInput
): Promise<AdminActionResult> {
  const parsed = updateFeedbackStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid status update.",
    };
  }

  const auth = await verifyAdminForAction();
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const { feedbackId, status, adminNote } = parsed.data;
  const { error } = await auth.supabase
    .from("feedback")
    .update({
      status,
      admin_note: adminNote?.trim() ? adminNote.trim() : null,
    })
    .eq("id", feedbackId);

  if (error) {
    return {
      success: false,
      message: `Failed to update feedback: ${error.message}`,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/my-feedback");

  return {
    success: true,
    message: "Feedback status and admin note updated.",
  };
}

export async function createQuestionAction(
  input: CreateQuestionInput
): Promise<AdminActionResult> {
  const parsed = createQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid question details.",
    };
  }

  const auth = await verifyAdminForAction();
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const { categoryId, text, sortOrder } = parsed.data;
  const { error } = await auth.supabase.from("questions").insert({
    category_id: categoryId,
    text,
    sort_order: sortOrder,
    is_active: true,
  });

  if (error) {
    return {
      success: false,
      message: `Could not create question: ${error.message}`,
    };
  }

  revalidatePath("/admin/questions");
  revalidatePath("/feedback");

  return {
    success: true,
    message: "Question added successfully.",
  };
}

export async function updateQuestionAction(
  input: UpdateQuestionInput
): Promise<AdminActionResult> {
  const parsed = updateQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid question update.",
    };
  }

  const auth = await verifyAdminForAction();
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const { questionId, categoryId, text, sortOrder } = parsed.data;
  const { error } = await auth.supabase
    .from("questions")
    .update({
      category_id: categoryId,
      text,
      sort_order: sortOrder,
    })
    .eq("id", questionId);

  if (error) {
    return {
      success: false,
      message: `Could not update question: ${error.message}`,
    };
  }

  revalidatePath("/admin/questions");
  revalidatePath("/feedback");

  return {
    success: true,
    message: "Question updated successfully.",
  };
}

export async function toggleQuestionActiveAction(input: {
  questionId: string;
  isActive: boolean;
}): Promise<AdminActionResult> {
  const parsed = toggleQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Invalid question toggle request.",
    };
  }

  const auth = await verifyAdminForAction();
  if (!auth.ok) {
    return { success: false, message: auth.error };
  }

  const { questionId, isActive } = parsed.data;
  const { error } = await auth.supabase
    .from("questions")
    .update({ is_active: isActive })
    .eq("id", questionId);

  if (error) {
    return {
      success: false,
      message: `Could not update question status: ${error.message}`,
    };
  }

  revalidatePath("/admin/questions");
  revalidatePath("/feedback");

  return {
    success: true,
    message: isActive
      ? "Question activated."
      : "Question deactivated.",
  };
}
