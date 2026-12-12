"use client";

import { Users } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import type { AdminUserRecord } from "@/types/domain";

export function UsersTable({ users }: { users: AdminUserRecord[] }) {
  const columns: DataTableColumn<AdminUserRecord>[] = [
    {
      key: "fullName",
      header: "Name",
      sortValue: (u) => u.fullName,
      render: (u) => (
        <span className="font-medium text-foreground">{u.fullName}</span>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortValue: (u) => u.role,
      render: (u) => (
        <span className="rounded-[4px] border border-border bg-secondary px-2 py-0.5 font-mono text-xs capitalize">
          {u.role}
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (u) => (
        <span className="font-mono text-xs text-muted-foreground">
          {u.phone ?? "Not provided"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Joined",
      sortValue: (u) => u.createdAt,
      render: (u) => (
        <span className="font-mono text-xs text-muted-foreground">
          {new Date(u.createdAt).toLocaleDateString("en-IN")}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={users}
      columns={columns}
      getRowId={(u) => u.id}
      searchPlaceholder="Search users by name or role..."
      filterFn={(u, q) =>
        u.fullName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      }
      emptyState={
        <EmptyState
          icon={Users}
          title="No users found"
          description="Registered citizens, workers, and administrators will appear here."
        />
      }
    />
  );
}
