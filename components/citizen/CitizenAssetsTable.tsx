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
import { TALUK_NAMES, TALUK_SLUGS } from "@/lib/constants/taluks";
import { CATEGORY_LABELS } from "@/lib/status";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";
import type { AssetRecord } from "@/types/domain";

export function CitizenAssetsTable({ assets }: { assets: AssetRecord[] }) {
  const [taluk, setTaluk] = React.useState<string>("all");
  const [category, setCategory] = React.useState<string>("all");

  const visibleAssets = React.useMemo(() => {
    return assets.filter((a) => {
      if (taluk !== "all" && (a.talukName ?? "").toLowerCase() !== taluk) {
        return false;
      }
      if (category !== "all" && a.category !== category) {
        return false;
      }
      return true;
    });
  }, [assets, taluk, category]);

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
            {a.talukName ? `${a.talukName} · ` : ""}
            {a.ward}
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <Select value={taluk} onValueChange={setTaluk}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter assets by taluk">
            <SelectValue placeholder="All taluks" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All taluks</SelectItem>
            {TALUK_SLUGS.map((slug) => (
              <SelectItem key={slug} value={slug}>
                {TALUK_NAMES[slug]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter assets by category">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {ASSET_CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DataTable
        data={visibleAssets}
        columns={columns}
      getRowId={(a) => a.id}
      searchPlaceholder="Search by code, asset name, or locality..."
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
