export const REPORT_STEPS = [
  "Category",
  "Photos",
  "Location",
  "Details",
  "Review",
] as const;

export const REVIEW_STEP_INDEX = REPORT_STEPS.length - 1;

export function isReviewStep(step: number): boolean {
  return step === REVIEW_STEP_INDEX;
}

export function nextReportStep(currentStep: number, canAdvance: boolean): number {
  if (!canAdvance) return currentStep;
  return Math.min(REVIEW_STEP_INDEX, currentStep + 1);
}

export function prevReportStep(currentStep: number): number {
  return Math.max(0, currentStep - 1);
}
