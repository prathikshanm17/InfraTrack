import { getWhoHasItText } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ComplaintStatus, UserRole } from "@/types/domain";

export function WhoHasIt({
  status,
  viewerRole,
  workerName,
  closedAt,
  rejectionReason,
  className,
}: {
  status: ComplaintStatus;
  viewerRole?: UserRole;
  workerName?: string | null;
  closedAt?: string | null;
  rejectionReason?: string | null;
  className?: string;
}) {
  const text = getWhoHasItText({
    status,
    viewerRole,
    workerName,
    closedAt,
    rejectionReason,
  });

  return (
    <p
      className={cn(
        "rounded-[4px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs font-medium text-[var(--ink)]",
        className
      )}
    >
      {text}
    </p>
  );
}
