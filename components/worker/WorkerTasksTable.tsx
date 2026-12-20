"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Wrench } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { SlaIndicator } from "@/components/shared/SlaIndicator";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS } from "@/lib/status";
import type { ComplaintSummary } from "@/types/domain";

export function WorkerTasksTable({
  tasks,
  showTabs = false,
  emptyTitle = "No active tasks assigned",
  emptyDescription = "New assignments from municipal administrators will appear here.",
}: {
  tasks: ComplaintSummary[];
  showTabs?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<
    "todo" | "in_progress" | "review" | "done"
  >("todo");

  const counts = React.useMemo(
    () => ({
      todo: tasks.filter((t) => t.status === "assigned").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      review: tasks.filter((t) => t.status === "completed").length,
      done: tasks.filter((t) => t.status === "closed").length,
    }),
    [tasks]
  );

  const visibleTasks = React.useMemo(() => {
    if (!showTabs) return tasks;
    if (tab === "todo") return tasks.filter((t) => t.status === "assigned");
    if (tab === "in_progress")
      return tasks.filter((t) => t.status === "in_progress");
    if (tab === "review") return tasks.filter((t) => t.status === "completed");
    return tasks.filter((t) => t.status === "closed");
  }, [showTabs, tab, tasks]);

  const columns: DataTableColumn<ComplaintSummary>[] = [
    {
      key: "code",
      header: "ID",
      sortValue: (t) => t.code,
      render: (t) => <span className="font-mono text-xs">{t.code}</span>,
    },
    {
      key: "title",
      header: "Task",
      sortValue: (t) => t.title,
      render: (t) => (
        <div>
          <p className="font-medium text-foreground">{t.title}</p>
          <p className="text-xs text-muted-foreground">
            {t.talukName ? `${t.talukName} · ` : ""}
            {CATEGORY_LABELS[t.category]}: {t.area}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: "priority",
      header: "Priority",
      sortValue: (t) => t.priority,
      render: (t) => <PriorityBadge priority={t.priority} />,
    },
    {
      key: "sla",
      header: "SLA",
      render: (t) => <SlaIndicator dueAt={t.slaDueAt} status={t.status} />,
    },
  ];

  return (
    <div className="space-y-3">
      {showTabs ? (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "todo", label: "To do" },
              { key: "in_progress", label: "In progress" },
              { key: "review", label: "Sent for review" },
              { key: "done", label: "Done" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-[40px] rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary/60"
              }`}
            >
              {item.label} ({counts[item.key]})
            </button>
          ))}
        </div>
      ) : null}

      <DataTable
        data={visibleTasks}
      columns={columns}
      getRowId={(t) => t.id}
      searchPlaceholder="Search tasks by ID, title, or ward..."
      filterFn={(t, q) =>
        t.code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.area.toLowerCase().includes(q)
      }
      onRowClick={(t) => router.push(`/worker/tasks/${t.id}`)}
      rowActions={(t) => (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="min-h-[44px] sm:min-h-[32px]"
        >
          <Link href={`/worker/tasks/${t.id}`}>Open</Link>
        </Button>
      )}
      emptyState={
        <EmptyState
          icon={Wrench}
          title={emptyTitle}
          description={emptyDescription}
        />
      }
    />
    </div>
  );
}
