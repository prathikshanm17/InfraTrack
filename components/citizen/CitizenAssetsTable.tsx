"use client";

import * as React from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_LABELS } from "@/lib/status";
import type { AssetRecord, TalukRecord } from "@/types/domain";

export function CitizenAssetsTable({
  assets,
  taluks = [],
}: {
  assets: AssetRecord[];
  taluks?: TalukRecord[];
}) {
  const [talukId, setTalukId] = React.useState("all");
  const filteredAssets = React.useMemo(
    () =>
      talukId === "all"
        ? assets
        : assets.filter((a) => a.talukId === talukId),
    [assets, talukId]
  );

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
          <p className="text-xs text-muted-foreground">
            {a.ward}
            {a.talukName ? ` (${a.talukName})` : ""}
          </p>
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
    <div className="space-y-3">
      {taluks.length > 0 ? (
        <div className="flex items-center gap-2">
          <Select value={talukId} onValueChange={setTalukId}>
            <SelectTrigger className="sm:w-52" aria-label="Filter assets by taluk">
              <SelectValue placeholder="All taluks" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All taluks</SelectItem>
              {taluks.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    <DataTable
      data={filteredAssets}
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
    </div>
  );
}
