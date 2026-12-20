"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { CompactStatusStepper } from "@/components/shared/StatusStepper";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, getWhoHasItText } from "@/lib/status";
import { cleanAddress } from "@/lib/utils";
import type { ComplaintSummary } from "@/types/domain";

export function CitizenComplaintsTable({
  complaints,
  showTabs = false,
}: {
  complaints: ComplaintSummary[];
  showTabs?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"active" | "resolved">("active");

  const activeItems = React.useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.status === "pending" ||
          c.status === "verified" ||
          c.status === "assigned" ||
          c.status === "in_progress" ||
          c.status === "completed"
      ),
    [complaints]
  );

  const resolvedItems = React.useMemo(
    () =>
      complaints.filter(
        (c) => c.status === "closed" || c.status === "rejected"
      ),
    [complaints]
  );

  const visibleComplaints = showTabs
    ? tab === "active"
      ? activeItems
      : resolvedItems
    : complaints;

  const columns: DataTableColumn<ComplaintSummary>[] = [
    {
      key: "code",
      header: "ID",
      sortValue: (r) => r.code,
      render: (r) => <span className="font-mono text-xs">{r.code}</span>,
    },
    {
      key: "title",
      header: "Issue",
      sortValue: (r) => r.title,
      render: (r) => (
        <div className="space-y-1">
          <p className="font-medium text-foreground">{r.title}</p>
          <p className="text-xs text-muted-foreground">
            {r.talukName ? `${r.talukName} · ` : ""}
            {CATEGORY_LABELS[r.category]}: {cleanAddress(r.area) || r.area}
          </p>
          <p className="text-xs text-foreground">
            {getWhoHasItText({ status: r.status, viewerRole: "citizen" })}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Progress",
      sortValue: (r) => r.status,
      render: (r) => <CompactStatusStepper status={r.status} />,
    },
    {
      key: "priority",
      header: "Priority",
      sortValue: (r) => r.priority,
      render: (r) => <PriorityBadge priority={r.priority} />,
    },
    {
      key: "createdAt",
      header: "Reported",
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(r.createdAt).toLocaleDateString("en-IN")}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {showTabs ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`min-h-[40px] rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "active"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary/60"
            }`}
          >
            Active ({activeItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("resolved")}
            className={`min-h-[40px] rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "resolved"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary/60"
            }`}
          >
            Resolved ({resolvedItems.length})
          </button>
        </div>
      ) : null}

      <DataTable
        data={visibleComplaints}
        columns={columns}
      getRowId={(r) => r.id}
      searchPlaceholder="Filter by ID, title, or area..."
      filterFn={(r, q) =>
        r.code.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q)
      }
      onRowClick={(r) => router.push(`/citizen/complaints/${r.id}`)}
      rowActions={(r) =>
        r.status === "closed" && r.hasRating === false ? (
          <Button
            asChild
            size="sm"
            className="min-h-[44px] sm:min-h-[32px]"
          >
            <Link href={`/citizen/complaints/${r.id}#rate-repair`}>
              Rate this repair
            </Link>
          </Button>
        ) : (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="min-h-[44px] sm:min-h-[32px]"
          >
            <Link href={`/citizen/complaints/${r.id}`}>View</Link>
          </Button>
        )
      }
      emptyState={
        <EmptyState
          icon={ClipboardList}
          title="No complaints submitted yet"
          description="Report a pothole, streetlight outage, or water leak to track municipal repairs."
          actionLabel="Report an issue"
          actionHref="/citizen/report"
        />
      }
    />
    </div>
  );
}
