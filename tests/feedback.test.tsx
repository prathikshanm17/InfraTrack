import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  feedbackSubmissionSchema,
  validatePhotoFile,
} from "@/lib/validations/feedback";
import { MAX_PHOTO_SIZE_BYTES } from "@/lib/constants/feedback";
import {
  FeedbackForm,
  type FeedbackCategoryOption,
  type FeedbackQuestionOption,
} from "@/components/feedback/FeedbackForm";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockSubmitFeedbackAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/feedback/actions", () => ({
  submitFeedbackAction: (...args: unknown[]) =>
    mockSubmitFeedbackAction(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const QUESTION_1_ID = "22222222-2222-4222-8222-222222222222";
const QUESTION_2_ID = "33333333-3333-4333-8333-333333333333";

const SAMPLE_CATEGORIES: FeedbackCategoryOption[] = [
  {
    id: CATEGORY_ID,
    name: "Roads",
    slug: "roads",
    icon: "Route",
    description: "Report potholes and road damage.",
  },
];

const SAMPLE_QUESTIONS: FeedbackQuestionOption[] = [
  {
    id: QUESTION_1_ID,
    category_id: CATEGORY_ID,
    text: "Are roads free of potholes?",
    sort_order: 1,
  },
  {
    id: QUESTION_2_ID,
    category_id: CATEGORY_ID,
    text: "Are road markings/signs visible?",
    sort_order: 2,
  },
];

describe("feedback validation", () => {
  it("validates a complete YES/NO submission", () => {
    const result = feedbackSubmissionSchema.safeParse({
      categoryId: CATEGORY_ID,
      area: "Ward 3 – Station Road",
      landmark: "Near Central Bus Stop",
      comment: "Large pothole near the intersection.",
      answers: [
        { questionId: QUESTION_1_ID, answer: false },
        { questionId: QUESTION_2_ID, answer: true },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects comments exceeding 500 characters", () => {
    const result = feedbackSubmissionSchema.safeParse({
      categoryId: CATEGORY_ID,
      area: "Ward 3",
      comment: "a".repeat(501),
      answers: [{ questionId: QUESTION_1_ID, answer: false }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects files over 5 MB and non-image MIME types", () => {
    expect(
      validatePhotoFile({
        size: MAX_PHOTO_SIZE_BYTES + 1,
        type: "image/jpeg",
      })
    ).toBe("Photo must be 5 MB or smaller.");

    expect(
      validatePhotoFile({
        size: 1024,
        type: "application/pdf",
      })
    ).toBe("Only JPEG, PNG, WebP, or GIF image files are allowed.");

    expect(
      validatePhotoFile({
        size: 1024 * 500,
        type: "image/png",
      })
    ).toBeNull();
  });
});

describe("FeedbackForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires all category questions to be answered before submitting", async () => {
    const user = userEvent.setup();
    render(
      <FeedbackForm
        categories={SAMPLE_CATEGORIES}
        questions={SAMPLE_QUESTIONS}
      />
    );

    await user.type(
      screen.getByLabelText(/area \/ ward \/ locality/i),
      "Ward 3 – Station Road"
    );

    // Answer only the first question
    const yesButtons = screen.getAllByRole("radio", { name: /^yes$/i });
    await user.click(yesButtons[0]);

    await user.click(screen.getByRole("button", { name: /submit feedback/i }));

    expect(
      await screen.findByText(/please answer all 2 questions/i)
    ).toBeInTheDocument();
    expect(mockSubmitFeedbackAction).not.toHaveBeenCalled();
  });

  it("submits FormData payload and redirects to /my-feedback on success", async () => {
    const user = userEvent.setup();
    mockSubmitFeedbackAction.mockResolvedValueOnce({
      success: true,
      message: "Thank you! Your infrastructure feedback has been submitted.",
      feedbackId: "fb-123",
    });

    render(
      <FeedbackForm
        categories={SAMPLE_CATEGORIES}
        questions={SAMPLE_QUESTIONS}
      />
    );

    await user.type(
      screen.getByLabelText(/area \/ ward \/ locality/i),
      "Ward 3 – Station Road"
    );
    await user.type(
      screen.getByLabelText(/street \/ landmark/i),
      "Opposite Post Office"
    );

    const yesButtons = screen.getAllByRole("radio", { name: /^yes$/i });
    const noButtons = screen.getAllByRole("radio", { name: /^no$/i });
    await user.click(noButtons[0]);
    await user.click(yesButtons[1]);

    await user.type(
      screen.getByLabelText(/comments/i),
      "Needs urgent patching."
    );
    await user.click(screen.getByRole("button", { name: /submit feedback/i }));

    await waitFor(() => {
      expect(mockSubmitFeedbackAction).toHaveBeenCalledTimes(1);
    });

    const submittedFormData = mockSubmitFeedbackAction.mock
      .calls[0][0] as FormData;
    const parsedPayload = JSON.parse(
      submittedFormData.get("payload") as string
    );
    expect(parsedPayload).toEqual({
      categoryId: CATEGORY_ID,
      area: "Ward 3 – Station Road",
      landmark: "Opposite Post Office",
      comment: "Needs urgent patching.",
      answers: [
        { questionId: QUESTION_1_ID, answer: false },
        { questionId: QUESTION_2_ID, answer: true },
      ],
    });
    expect(mockPush).toHaveBeenCalledWith("/my-feedback");
  });
});
