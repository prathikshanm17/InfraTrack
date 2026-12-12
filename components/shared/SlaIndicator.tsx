import { Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ComplaintStatus } from "@/types/domain";

export function SlaIndicator({
  dueAt,
  status,
  className,
}: {
  dueAt: string | null | undefined;
  status: ComplaintStatus;
  className?: string;
}) {
  if (!dueAt) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        No SLA set
      </span>
    );
  }

  if (status === "completed" || status === "closed" || status === "rejected") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs text-muted-foreground",
          className
        )}
      >
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>SLA closed</span>
      </span>
    );
  }

  const nowMs = Date.now();
  const dueMs = new Date(dueAt).getTime();
  const diffHours = Math.round((dueMs - nowMs) / (1000 * 60 * 60));

  if (diffHours < 0) {
    const overdueHours = Math.abs(diffHours);
    const label =
      overdueHours >= 24
        ? `${Math.floor(overdueHours / 24)}d overdue`
        : `${overdueHours}h overdue`;
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs font-medium text-destructive",
          className
        )}
      >
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>{label}</span>
      </span>
    );
  }

  const isUrgent = diffHours <= 12;
  const remainingLabel =
    diffHours >= 24
      ? `${Math.floor(diffHours / 24)}d left`
      : `${Math.max(1, diffHours)}h left`;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        isUrgent ? "font-medium text-destructive" : "text-muted-foreground",
        className
      )}
    >
      <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
      <span>{remainingLabel}</span>
    </span>
  );
}
