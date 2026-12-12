"use client";

import { History } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import type { MaintenanceRecord } from "@/types/domain";

export function MaintenanceTable({
  records,
}: {
  records: MaintenanceRecord[];
}) {
  const columns: DataTableColumn<MaintenanceRecord>[] = [
    {
      key: "asset",
      header: "Asset",
      sortValue: (r) => r.assetCode,
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-muted-foreground">
            {r.assetCode}
          </p>
          <p className="font-medium text-foreground">{r.assetName}</p>
        </div>
      ),
    },
    {
      key: "complaint",
      header: "Complaint",
      render: (r) => (
        <span className="font-mono text-xs">{r.complaintCode ?? "None"}</span>
      ),
    },
    {
      key: "worker",
      header: "Worker",
      render: (r) => <span className="text-xs">{r.workerName ?? "Unassigned"}</span>,
    },
    {
      key: "summary",
      header: "Work Summary",
      render: (r) => <span className="text-xs text-foreground">{r.summary}</span>,
    },
    {
      key: "completedAt",
      header: "Completed",
      sortValue: (r) => r.completedAt,
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(r.completedAt).toLocaleDateString("en-IN")}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={records}
      columns={columns}
      getRowId={(r) => r.id}
      searchPlaceholder="Filter by asset, complaint ID, or summary..."
      filterFn={(r, q) =>
        r.assetCode.toLowerCase().includes(q) ||
        r.assetName.toLowerCase().includes(q) ||
        (r.complaintCode ?? "").toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
      }
      emptyState={
        <EmptyState
          icon={History}
          title="No maintenance records yet"
          description="Maintenance records are automatically created when workers complete asset-linked repairs."
        />
      }
    />
  );
}
