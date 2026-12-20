import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import type { StatusHistoryEntry } from "@/types/domain";

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function StatusTimeline({
  entries,
}: {
  entries: StatusHistoryEntry[];
}) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No status updates recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-border pl-4">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 border border-border bg-card"
          />
          <div className="flex flex-wrap items-center gap-2">
            {entry.eventType === "transferred" ? (
              <Badge variant="default">Transferred</Badge>
            ) : (
              <StatusBadge status={entry.toStatus} />
            )}
            <span className="text-xs text-muted-foreground">
              by <span className="font-medium text-foreground">{entry.changedByName}</span>{" "}
              ({entry.changedByRole})
            </span>
          </div>
          <time
            dateTime={entry.createdAt}
            className="mt-0.5 block font-mono text-xs text-muted-foreground"
          >
            {formatTimestamp(entry.createdAt)}
          </time>
          {entry.note ? (
            <p className="mt-1 rounded-sm border border-border bg-secondary/50 px-2.5 py-1.5 text-xs text-foreground">
              {entry.note}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
