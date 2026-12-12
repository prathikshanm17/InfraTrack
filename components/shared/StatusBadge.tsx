import { STATUS_META } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ComplaintStatus } from "@/types/domain";

const STATUS_STYLE_MAP: Record<ComplaintStatus, string> = {
  pending:
    "bg-[hsl(var(--status-pending-bg))] text-[hsl(var(--status-pending-fg))] border-[hsl(var(--status-pending-border))]",
  verified:
    "bg-[hsl(var(--status-verified-bg))] text-[hsl(var(--status-verified-fg))] border-[hsl(var(--status-verified-border))]",
  assigned:
    "bg-[hsl(var(--status-assigned-bg))] text-[hsl(var(--status-assigned-fg))] border-[hsl(var(--status-assigned-border))]",
  in_progress:
    "bg-[hsl(var(--status-in-progress-bg))] text-[hsl(var(--status-in-progress-fg))] border-[hsl(var(--status-in-progress-border))]",
  completed:
    "bg-[hsl(var(--status-completed-bg))] text-[hsl(var(--status-completed-fg))] border-[hsl(var(--status-completed-border))]",
  closed:
    "bg-[hsl(var(--status-closed-bg))] text-[hsl(var(--status-closed-fg))] border-[hsl(var(--status-closed-border))]",
  rejected:
    "bg-[hsl(var(--status-rejected-bg))] text-[hsl(var(--status-rejected-fg))] border-[hsl(var(--status-rejected-border))]",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ComplaintStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs font-medium leading-4",
        STATUS_STYLE_MAP[status],
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 bg-current"
      />
      <span>{meta.label}</span>
    </span>
  );
}
