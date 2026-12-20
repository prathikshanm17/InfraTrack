import type {
  AssetCategory,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from "@/types/domain";

export interface StatusTransitionRule {
  from: ComplaintStatus;
  to: ComplaintStatus;
  allowedRole: UserRole;
  label: string;
}

/**
 * Single source of truth for legal complaint status transitions.
 * Enforced in Server Actions and reused in UI to render only valid actions.
 */
export const STATUS_TRANSITIONS: readonly StatusTransitionRule[] = [
  { from: "pending", to: "assigned", allowedRole: "admin", label: "Assign worker" },
  { from: "pending", to: "rejected", allowedRole: "admin", label: "Reject issue" },
  { from: "verified", to: "assigned", allowedRole: "admin", label: "Assign worker" },
  { from: "verified", to: "rejected", allowedRole: "admin", label: "Reject issue" },
  { from: "assigned", to: "assigned", allowedRole: "admin", label: "Reassign worker" },
  { from: "assigned", to: "in_progress", allowedRole: "worker", label: "Start work" },
  { from: "in_progress", to: "completed", allowedRole: "worker", label: "Mark as fixed" },
  { from: "completed", to: "closed", allowedRole: "admin", label: "Close issue" },
  { from: "completed", to: "in_progress", allowedRole: "admin", label: "Send back to worker" },
  { from: "closed", to: "pending", allowedRole: "citizen", label: "Reopen issue" },
  { from: "closed", to: "pending", allowedRole: "admin", label: "Reopen issue" },
] as const;

export function canTransitionStatus(
  from: ComplaintStatus,
  to: ComplaintStatus,
  role: UserRole
): boolean {
  return STATUS_TRANSITIONS.some(
    (rule) => rule.from === from && rule.to === to && rule.allowedRole === role
  );
}

export function getAllowedTransitions(
  from: ComplaintStatus,
  role: UserRole
): StatusTransitionRule[] {
  return STATUS_TRANSITIONS.filter(
    (rule) => rule.from === from && rule.allowedRole === role
  );
}

export const STATUS_META: Record<
  ComplaintStatus,
  { label: string; tokenVar: string }
> = {
  pending: { label: "Pending", tokenVar: "pending" },
  verified: { label: "Verified", tokenVar: "verified" },
  assigned: { label: "Assigned", tokenVar: "assigned" },
  in_progress: { label: "In Progress", tokenVar: "in_progress" },
  completed: { label: "Fixed", tokenVar: "completed" },
  closed: { label: "Closed", tokenVar: "closed" },
  rejected: { label: "Rejected", tokenVar: "rejected" },
};

export const STEPPER_STEPS: ReadonlyArray<{
  status: "pending" | "assigned" | "in_progress" | "completed" | "closed";
  label: string;
}> = [
  { status: "pending", label: "Reported" },
  { status: "assigned", label: "Assigned" },
  { status: "in_progress", label: "In progress" },
  { status: "completed", label: "Fixed" },
  { status: "closed", label: "Closed" },
];

type WhoHasItBuilder = (ctx: {
  workerName?: string | null;
  closedDate?: string | null;
  rejectionReason?: string | null;
}) => string;

const WHO_HAS_IT_TABLE: Record<ComplaintStatus, WhoHasItBuilder> = {
  pending: () => "With: Admin. Next: review and assign a worker.",
  verified: () => "With: Admin. Next: review and assign a worker.",
  assigned: ({ workerName }) =>
    `With: Worker (${workerName ?? "Assigned"}). Next: start the repair.`,
  in_progress: ({ workerName }) =>
    `With: Worker (${workerName ?? "Assigned"}). Next: repair and upload after photos.`,
  completed: () => "With: Admin. Next: check the repair and close the issue.",
  closed: ({ closedDate }) =>
    closedDate ? `Closed on ${closedDate}.` : "Closed.",
  rejected: ({ rejectionReason }) =>
    rejectionReason
      ? `Rejected. Reason: ${rejectionReason}`
      : "Rejected.",
};

export function getWhoHasItText({
  status,
  workerName,
  closedAt,
  rejectionReason,
}: {
  status: ComplaintStatus;
  viewerRole?: UserRole;
  workerName?: string | null;
  closedAt?: string | null;
  rejectionReason?: string | null;
}): string {
  const closedDate = closedAt
    ? new Date(closedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  return WHO_HAS_IT_TABLE[status]({ workerName, closedDate, rejectionReason });
}

export const PRIORITY_META: Record<
  ComplaintPriority,
  { label: string; rank: number }
> = {
  low: { label: "Low", rank: 1 },
  medium: { label: "Medium", rank: 2 },
  high: { label: "High", rank: 3 },
  critical: { label: "Critical", rank: 4 },
};

export const CATEGORY_LABELS: Record<AssetCategory, string> = {
  road: "Road",
  bridge: "Bridge",
  streetlight: "Streetlight",
  park: "Park",
  pipeline: "Pipeline",
  public_building: "Public Building",
};
