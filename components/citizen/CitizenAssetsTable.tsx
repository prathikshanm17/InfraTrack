"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS } from "@/lib/status";
import type { AssetRecord } from "@/types/domain";

export function CitizenAssetsTable({ assets }: { assets: AssetRecord[] }) {
  const columns: DataTableColumn<AssetRecord>[] = [
    {
      key: "code",
      header: "Asset Code",
      sortValue: (a) => a.code,
      render: (a) => <span className="font-mono text-xs">{a.code}</span>,
    },
    {
      key: "name",
      header: "Asset",
      sortValue: (a) => a.name,
      render: (a) => (
        <div>
          <p className="font-medium text-foreground">{a.name}</p>
          <p className="text-xs text-muted-foreground">{a.ward}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortValue: (a) => a.category,
      render: (a) => (
        <span className="text-xs">{CATEGORY_LABELS[a.category]}</span>
      ),
    },
    {
      key: "condition",
      header: "Condition",
      sortValue: (a) => a.conditionScore,
      render: (a) => (
        <span className="font-mono text-xs font-medium">
          {a.conditionScore}/100
        </span>
      ),
    },
    {
      key: "coords",
      header: "Coordinates",
      render: (a) => (
        <span className="font-mono text-xs text-muted-foreground">
          {a.lat.toFixed(4)}, {a.lng.toFixed(4)}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={assets}
      columns={columns}
      getRowId={(a) => a.id}
      searchPlaceholder="Search by code, asset name, or Bengaluru ward..."
      filterFn={(a, q) =>
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.ward.toLowerCase().includes(q)
      }
      rowActions={(a) => (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="min-h-[44px] sm:min-h-[32px]"
        >
          <Link
            href={`/citizen/report?assetId=${encodeURIComponent(a.id)}&category=${encodeURIComponent(a.category)}`}
          >
            Report an issue
          </Link>
        </Button>
      )}
      emptyState={
        <EmptyState
          icon={Building2}
          title="No municipal assets listed"
          description="Public infrastructure assets will appear here once registered by municipal administrators."
        />
      }
    />
  );
}
