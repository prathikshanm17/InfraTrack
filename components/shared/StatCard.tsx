import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  trend,
  trendTone = "neutral",
  className,
}: {
  label: string;
  value: string | number;
  trend?: string;
  trendTone?: "positive" | "alert" | "neutral";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[4px] border border-border bg-card p-4",
        className
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <p className="text-[28px] font-semibold leading-8 tracking-tight text-foreground">
          {value}
        </p>
        {trend ? (
          <span
            className={cn(
              "text-xs font-medium",
              trendTone === "positive" && "text-primary",
              trendTone === "alert" && "text-destructive",
              trendTone === "neutral" && "text-muted-foreground"
            )}
          >
            {trend}
          </span>
        ) : null}
      </div>
    </div>
  );
}
