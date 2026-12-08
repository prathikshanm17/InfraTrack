"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { submitFeedbackAction } from "@/app/feedback/actions";
import { CategoryIcon } from "@/components/CategoryIcon";
import {
  MAX_COMMENT_LENGTH,
  SUGGESTED_AREAS,
} from "@/lib/constants/feedback";
import {
  feedbackSubmissionSchema,
  validatePhotoFile,
} from "@/lib/validations/feedback";
import { cn } from "@/lib/utils";

export interface FeedbackCategoryOption {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
}

export interface FeedbackQuestionOption {
  id: string;
  category_id: string;
  text: string;
  sort_order: number;
}

interface FeedbackFormProps {
  categories: FeedbackCategoryOption[];
  questions: FeedbackQuestionOption[];
  initialCategorySlug?: string;
}

export function FeedbackForm({
  categories,
  questions,
  initialCategorySlug,
}: FeedbackFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultCategoryId = useMemo(() => {
    if (initialCategorySlug) {
      const matched = categories.find((c) => c.slug === initialCategorySlug);
      if (matched) return matched.id;
    }
    return categories[0]?.id ?? "";
  }, [categories, initialCategorySlug]);

  const [selectedCategoryId, setSelectedCategoryId] =
    useState<string>(defaultCategoryId);
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [comment, setComment] = useState("");
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categoryQuestions = useMemo(
    () =>
      questions
        .filter((q) => q.category_id === selectedCategoryId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [questions, selectedCategoryId]
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  const answeredCount = useMemo(
    () =>
      categoryQuestions.filter((q) => typeof answers[q.id] === "boolean")
        .length,
    [categoryQuestions, answers]
  );

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setAnswers({});
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.answers;
      delete next.categoryId;
      return next;
    });
    setServerError(null);
  };

  const handleAnswerChange = (questionId: string, value: boolean) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.answers;
      return next;
    });
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPhotoError(null);

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl(null);
    }

    if (!file) {
      setPhotoFile(null);
      return;
    }

    const error = validatePhotoFile(file);
    if (error) {
      setPhotoError(error);
      setPhotoFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      toast.error(error);
      return;
    }

    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setPhotoError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setFieldErrors({});

    if (categoryQuestions.length === 0) {
      const msg = "This category currently has no active questions.";
      setServerError(msg);
      toast.error(msg);
      return;
    }

    const answerList = categoryQuestions
      .filter((q) => typeof answers[q.id] === "boolean")
      .map((q) => ({
        questionId: q.id,
        answer: answers[q.id],
      }));

    if (answerList.length !== categoryQuestions.length) {
      setFieldErrors({
        answers: `Please answer all ${categoryQuestions.length} questions (${answeredCount}/${categoryQuestions.length} answered).`,
      });
      toast.error("Please answer all YES/NO questions before submitting.");
      return;
    }

    const payload = {
      categoryId: selectedCategoryId,
      area,
      landmark,
      comment,
      answers: answerList,
    };

    const parsed = feedbackSubmissionSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      toast.error(parsed.error.issues[0]?.message ?? "Check your form inputs.");
      return;
    }

    if (photoFile) {
      const fileError = validatePhotoFile(photoFile);
      if (fileError) {
        setPhotoError(fileError);
        toast.error(fileError);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("payload", JSON.stringify(parsed.data));
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const result = await submitFeedbackAction(formData);
      if (!result.success) {
        setServerError(result.message);
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.push("/my-feedback");
      router.refresh();
    } catch {
      const msg = "Network error while submitting feedback. Please try again.";
      setServerError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (categories.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <p className="text-base font-semibold text-brand-navy">
          No infrastructure categories available yet.
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Please ask an administrator to seed categories and questions in
          Supabase.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to submit feedback</p>
            <p className="mt-0.5">{serverError}</p>
          </div>
        </div>
      )}

      {/* Step 1: Select Category */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-brand-navy">
            1. Select Infrastructure Category
          </h2>
          <p className="text-sm text-slate-600">
            Choose the public facility or service you want to report on.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Infrastructure category"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {categories.map((category) => {
            const isSelected = category.id === selectedCategoryId;
            return (
              <button
                key={category.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleCategorySelect(category.id)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                  isSelected
                    ? "border-brand-blue bg-brand-tint/45 ring-2 ring-brand-blue/30"
                    : "border-slate-200 bg-white hover:border-brand-blue/50 hover:bg-slate-50"
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                    isSelected
                      ? "bg-brand-blue text-white"
                      : "bg-brand-tint text-brand-blue"
                  )}
                >
                  <CategoryIcon name={category.icon} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-brand-navy text-sm">
                    {category.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                    {category.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Area & Landmark */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <MapPin className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-brand-navy">
              2. Location Details
            </h2>
            <p className="text-sm text-slate-600">
              Specify the ward, area, or locality where you observed this
              condition.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="feedback-area"
              className="mb-1.5 block text-sm font-semibold text-brand-ink"
            >
              Area / Ward / Locality <span className="text-red-600">*</span>
            </label>
            <input
              id="feedback-area"
              type="text"
              list="suggested-areas"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  delete next.area;
                  return next;
                });
              }}
              placeholder="e.g. Ward 3 – Station Road"
              aria-invalid={Boolean(fieldErrors.area)}
              aria-describedby={
                fieldErrors.area ? "feedback-area-error" : undefined
              }
              className={cn(
                "w-full rounded-lg border px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
                fieldErrors.area
                  ? "border-red-500 focus:ring-red-200"
                  : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
              )}
              required
            />
            <datalist id="suggested-areas">
              {SUGGESTED_AREAS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            {fieldErrors.area && (
              <p
                id="feedback-area-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {fieldErrors.area}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="feedback-landmark"
              className="mb-1.5 block text-sm font-semibold text-brand-ink"
            >
              Street / Landmark (optional)
            </label>
            <input
              id="feedback-landmark"
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="e.g. Near Central Bus Stop"
              maxLength={150}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>
        </div>
      </section>

      {/* Step 3: YES / NO Questions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">
              3. Quick Condition Check
              {selectedCategory ? ` — ${selectedCategory.name}` : ""}
            </h2>
            <p className="text-sm text-slate-600">
              Answer YES if the condition is satisfactory, or NO if there is a
              problem.
            </p>
          </div>
          <span className="rounded-full bg-brand-tint px-3 py-1 text-xs font-bold text-brand-navy">
            {answeredCount} of {categoryQuestions.length} answered
          </span>
        </div>

        {fieldErrors.answers && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            {fieldErrors.answers}
          </div>
        )}

        {categoryQuestions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No active questions are configured for this category right now.
          </div>
        ) : (
          <div className="space-y-3">
            {categoryQuestions.map((question, index) => {
              const currentAnswer = answers[question.id];
              return (
                <fieldset
                  key={question.id}
                  className="rounded-xl border border-slate-200 bg-brand-surface/60 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <legend className="text-sm font-semibold text-brand-ink">
                      <span className="mr-2 text-brand-blue">
                        {index + 1}.
                      </span>
                      {question.text}
                    </legend>

                    <div
                      role="radiogroup"
                      aria-label={question.text}
                      className="flex shrink-0 items-center gap-2"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={currentAnswer === true}
                        onClick={() => handleAnswerChange(question.id, true)}
                        className={cn(
                          "inline-flex min-w-[82px] items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                          currentAnswer === true
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                            : "border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                        )}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        YES
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={currentAnswer === false}
                        onClick={() => handleAnswerChange(question.id, false)}
                        className={cn(
                          "inline-flex min-w-[82px] items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                          currentAnswer === false
                            ? "border-red-600 bg-red-600 text-white shadow-sm"
                            : "border-slate-300 bg-white text-slate-700 hover:border-red-400 hover:bg-red-50"
                        )}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        NO
                      </button>
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 4: Optional Comment & Photo */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-lg font-bold text-brand-navy">
          4. Additional Details (Optional)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Add brief context or attach a photo (max 5 MB, JPEG/PNG/WebP/GIF).
        </p>

        <div className="mt-4 space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="feedback-comment"
                className="text-sm font-semibold text-brand-ink"
              >
                Comments
              </label>
              <span
                className={cn(
                  "text-xs font-medium",
                  comment.length >= MAX_COMMENT_LENGTH
                    ? "text-red-600"
                    : "text-slate-500"
                )}
              >
                {comment.length} / {MAX_COMMENT_LENGTH}
              </span>
            </div>
            <textarea
              id="feedback-comment"
              rows={3}
              maxLength={MAX_COMMENT_LENGTH}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Describe specific locations, hazards, or how long the issue has persisted..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>

          <div>
            <label
              htmlFor="feedback-photo"
              className="mb-1.5 block text-sm font-semibold text-brand-ink"
            >
              Upload Photo (optional)
            </label>

            {!photoPreviewUrl ? (
              <label
                htmlFor="feedback-photo"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-brand-surface/50 px-4 py-6 text-center transition-colors hover:border-brand-blue hover:bg-brand-tint/30"
              >
                <ImagePlus
                  className="h-8 w-8 text-brand-blue"
                  aria-hidden="true"
                />
                <span className="mt-2 text-sm font-semibold text-brand-navy">
                  Click to choose an image
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  JPEG, PNG, WebP, or GIF up to 5 MB
                </span>
                <input
                  ref={fileInputRef}
                  id="feedback-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreviewUrl}
                    alt="Selected infrastructure photo preview"
                    className="h-20 w-20 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-brand-navy">
                      {photoFile?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {photoFile
                        ? `${(photoFile.size / (1024 * 1024)).toFixed(2)} MB`
                        : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 sm:self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove Photo
                </button>
              </div>
            )}

            {photoError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                {photoError}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Limit: one report per category, per area, per day.
        </p>
        <button
          type="submit"
          disabled={isSubmitting || categoryQuestions.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-blue px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Submitting Feedback...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Submit Feedback
            </>
          )}
        </button>
      </div>
    </form>
  );
}
