import type { ComplaintStatus, UserRole } from "@/types/domain";

export interface TransferEligibilityInput {
  callerRole: UserRole;
  isSuperAdmin: boolean;
  callerTalukId: string | null;
  complaintTalukId: string | null;
  complaintTalukName?: string | null;
  status: ComplaintStatus;
  transferCount: number;
}

export interface TransferCheckResult {
  allowed: boolean;
  reason?: string;
}

export function canInitiateTransfer(
  input: TransferEligibilityInput
): TransferCheckResult {
  if (input.callerRole !== "admin" || input.isSuperAdmin) {
    return {
      allowed: false,
      reason: "Only taluk administrators can transfer complaints.",
    };
  }

  if (!input.callerTalukId || input.complaintTalukId !== input.callerTalukId) {
    return {
      allowed: false,
      reason: "Access denied: you can only transfer complaints from your own taluk.",
    };
  }

  if (input.status === "in_progress") {
    return {
      allowed: false,
      reason:
        "In-progress complaints cannot be transferred directly. Send it back to assigned first.",
    };
  }

  if (input.status !== "pending" && input.status !== "assigned") {
    return {
      allowed: false,
      reason: `Complaints in ${input.status} status cannot be transferred.`,
    };
  }

  if (input.transferCount >= 2) {
    const talukLabel = input.complaintTalukName ?? "this taluk";
    return {
      allowed: false,
      reason: `This report cannot be transferred again. Handle it in ${talukLabel}.`,
    };
  }

  return { allowed: true };
}

export function validateTransferInput(
  input: TransferEligibilityInput & {
    toTalukId: string;
    reason: string;
  }
): TransferCheckResult {
  const base = canInitiateTransfer(input);
  if (!base.allowed) return base;

  if (!input.toTalukId) {
    return { allowed: false, reason: "Select a destination taluk." };
  }

  if (input.toTalukId === input.complaintTalukId) {
    return {
      allowed: false,
      reason: "Destination taluk must be different from the current taluk.",
    };
  }

  const trimmed = input.reason.trim();
  if (trimmed.length < 10) {
    return {
      allowed: false,
      reason: "Transfer reason must be at least 10 characters.",
    };
  }
  if (trimmed.length > 500) {
    return {
      allowed: false,
      reason: "Transfer reason must be 500 characters or fewer.",
    };
  }

  return { allowed: true };
}
