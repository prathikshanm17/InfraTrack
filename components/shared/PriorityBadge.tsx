import { PRIORITY_META } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ComplaintPriority } from "@/types/domain";

const PRIORITY_STYLE_MAP: Record<ComplaintPriority, string> = {
  low: "bg-[hsl(var(--priority-low-bg))] text-[hsl(var(--priority-low-fg))]",
  medium:
    "bg-[hsl(var(--priority-medium-bg))] text-[hsl(var(--priority-medium-fg))]",
  high: "bg-[hsl(var(--priority-high-bg))] text-[hsl(var(--priority-high-fg))]",
  critical:
    "bg-[hsl(var(--priority-critical-bg))] text-[hsl(var(--priority-critical-fg))]",
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: ComplaintPriority;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border border-border px-2 py-0.5 text-xs font-medium leading-4",
        PRIORITY_STYLE_MAP[priority],
        className
      )}
    >
      {meta.label}
    </span>
  );
}
