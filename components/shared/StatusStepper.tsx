import { Check, XCircle } from "lucide-react";
import { STATUS_META, STEPPER_STEPS } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ComplaintStatus, StatusHistoryEntry } from "@/types/domain";

function formatStepDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getStepperStatus(status: ComplaintStatus): ComplaintStatus {
  return status === "verified" ? "pending" : status;
}

export function StatusStepper({
  status,
  history = [],
  rejectionReason,
  className,
}: {
  status: ComplaintStatus;
  history?: StatusHistoryEntry[];
  rejectionReason?: string | null;
  className?: string;
}) {
  if (status === "rejected") {
    return (
      <div
        className={cn(
          "rounded-[4px] border border-[var(--status-rejected-border)] bg-[var(--status-rejected-bg)] p-3",
          className
        )}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--status-rejected-fg)]">
          <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>Status: Rejected</span>
        </div>
        {rejectionReason ? (
          <p className="mt-1 text-xs text-[var(--status-rejected-fg)]">
            Reason: {rejectionReason}
          </p>
        ) : null}
      </div>
    );
  }

  const normalizedStatus = getStepperStatus(status);
  const currentIdx = STEPPER_STEPS.findIndex(
    (s) => s.status === normalizedStatus
  );
  const dateByStatus = new Map<ComplaintStatus, string>();
  for (const entry of history) {
    dateByStatus.set(entry.toStatus, entry.createdAt);
  }

  return (
    <ol
      aria-label="Complaint progress"
      className={cn(
        "flex flex-col gap-2 sm:grid sm:grid-cols-5 sm:gap-2",
        className
      )}
    >
      {STEPPER_STEPS.map((step, idx) => {
        const isDone =
          idx < currentIdx || (status === "closed" && idx === currentIdx);
        const isCurrent = idx === currentIdx && status !== "closed";
        const stepDate = dateByStatus.get(step.status);

        return (
          <li
            key={step.status}
            className={cn(
              "flex items-center justify-between gap-2 rounded-[4px] border px-2.5 py-2 sm:flex-col sm:items-start sm:justify-start",
              isCurrent
                ? "border-[var(--primary)] bg-[var(--status-verified-bg)]"
                : isDone
                  ? "border-[var(--border)] bg-[var(--surface)]"
                  : "border-[var(--border)] bg-[var(--background)] opacity-70"
            )}
          >
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-semibold",
                  isDone
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                    : isCurrent
                      ? "border-[var(--primary)] bg-[var(--surface)] text-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-text)]"
                )}
              >
                {isDone ? (
                  <Check className="h-3 w-3" strokeWidth={2} />
                ) : (
                  idx + 1
                )}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  isCurrent
                    ? "text-[var(--primary)]"
                    : isDone
                      ? "text-[var(--ink)]"
                      : "text-[var(--muted-text)]"
                )}
              >
                {step.label}
              </span>
            </div>

            <div className="text-[11px]">
              {isCurrent ? (
                <span className="font-semibold text-[var(--primary)]">
                  Current
                </span>
              ) : isDone && stepDate ? (
                <span className="font-mono text-[var(--muted-text)]">
                  {formatStepDate(stepDate)}
                </span>
              ) : (
                <span className="text-[var(--muted-text)]">Pending</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function CompactStatusStepper({
  status,
  className,
}: {
  status: ComplaintStatus;
  className?: string;
}) {
  if (status === "rejected") {
    return (
      <div className={cn("flex items-center gap-2 text-xs", className)}>
        <span className="inline-block h-2.5 w-3.5 rounded-[4px] bg-[var(--status-rejected-fg)]" />
        <span className="font-medium text-[var(--status-rejected-fg)]">
          Rejected
        </span>
      </div>
    );
  }

  const normalizedStatus = getStepperStatus(status);
  const currentIdx = STEPPER_STEPS.findIndex(
    (s) => s.status === normalizedStatus
  );

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex items-center gap-1" aria-hidden="true">
        {STEPPER_STEPS.map((step, idx) => (
          <span
            key={step.status}
            className={cn(
              "inline-block h-2.5 w-3 rounded-[4px]",
              idx < currentIdx || status === "closed"
                ? "bg-[var(--primary)]"
                : idx === currentIdx
                  ? "border border-[var(--primary)] bg-[var(--status-verified-bg)]"
                  : "bg-[var(--border)]"
            )}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-[var(--ink)]">
        {STATUS_META[status].label}
      </span>
    </div>
  );
}
