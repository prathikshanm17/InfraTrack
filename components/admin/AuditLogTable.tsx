"use client";

import { ShieldAlert } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import type { AuditLogEntry } from "@/types/domain";

export function AuditLogTable({ entries }: { entries: AuditLogEntry[] }) {
  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: "action",
      header: "Action",
      sortValue: (e) => e.action,
      render: (e) => (
        <span className="font-mono text-xs font-medium text-foreground">
          {e.action}
        </span>
      ),
    },
    {
      key: "entity",
      header: "Entity",
      render: (e) => (
        <span className="font-mono text-xs text-muted-foreground">
          {e.entityType}:{e.entityId}
        </span>
      ),
    },
    {
      key: "actor",
      header: "Admin",
      sortValue: (e) => e.actorName,
      render: (e) => <span className="text-xs">{e.actorName}</span>,
    },
    {
      key: "details",
      header: "Details",
      render: (e) => (
        <span className="font-mono text-xs text-muted-foreground">
          {e.details ?? "None"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Timestamp",
      sortValue: (e) => e.createdAt,
      render: (e) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(e.createdAt).toLocaleString("en-IN")}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={entries}
      columns={columns}
      getRowId={(e) => e.id}
      searchPlaceholder="Search by action, entity, or admin..."
      filterFn={(e, q) =>
        e.action.toLowerCase().includes(q) ||
        e.entityId.toLowerCase().includes(q) ||
        e.actorName.toLowerCase().includes(q)
      }
      emptyState={
        <EmptyState
          icon={ShieldAlert}
          title="No audit events recorded"
          description="Verification, rejection, worker assignment, and asset changes are logged here."
        />
      }
    />
  );
}
