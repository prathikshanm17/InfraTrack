import { describe, expect, it } from "vitest";
import {
  isReviewStep,
  nextReportStep,
  prevReportStep,
  REPORT_STEPS,
  REVIEW_STEP_INDEX,
} from "@/lib/report-steps";

describe("report issue step navigation", () => {
  it("keeps the required 5-step order ending at Review", () => {
    expect(REPORT_STEPS).toEqual([
      "Category",
      "Photos",
      "Location",
      "Details",
      "Review",
    ]);
    expect(REVIEW_STEP_INDEX).toBe(4);
  });

  it("only marks the final Review step as submittable", () => {
    expect(isReviewStep(0)).toBe(false);
    expect(isReviewStep(1)).toBe(false);
    expect(isReviewStep(2)).toBe(false);
    expect(isReviewStep(3)).toBe(false);
    expect(isReviewStep(4)).toBe(true);
  });

  it("blocks advancing when validation fails and clamps bounds cleanly", () => {
    expect(nextReportStep(1, false)).toBe(1);
    expect(nextReportStep(1, true)).toBe(2);
    expect(nextReportStep(4, true)).toBe(4);
    expect(prevReportStep(0)).toBe(0);
    expect(prevReportStep(3)).toBe(2);
  });
});
