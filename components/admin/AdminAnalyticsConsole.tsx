"use client";

import * as React from "react";
import { BarChart3, Download } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_LABELS, STATUS_META } from "@/lib/status";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";
import type {
  AssetCategory,
  ComplaintDetail,
  ComplaintStatus,
  TalukRecord,
  WorkerOption,
} from "@/types/domain";

const RANGE_DAYS: Record<string, number | null> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  all: null,
};

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function AdminAnalyticsConsole({
  complaints,
  workers,
  taluks = [],
}: {
  complaints: ComplaintDetail[];
  workers: WorkerOption[];
  taluks?: TalukRecord[];
}) {
  const [range, setRange] = React.useState<string>("30d");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");

  const filtered = React.useMemo(() => {
    const days = RANGE_DAYS[range];
    const cutoff = days ? Date.now() - days * 86400 * 1000 : null;
    return complaints.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) {
        return false;
      }
      if (cutoff && new Date(c.createdAt).getTime() < cutoff) {
        return false;
      }
      return true;
    });
  }, [complaints, range, categoryFilter]);

  const metrics = React.useMemo(() => {
    let overdue = 0;
    let resolvedCount = 0;
    let totalHours = 0;
    let timedCount = 0;

    for (const c of filtered) {
      if (
        c.slaDueAt &&
        new Date(c.slaDueAt).getTime() < Date.now() &&
        c.status !== "completed" &&
        c.status !== "closed" &&
        c.status !== "rejected"
      ) {
        overdue += 1;
      }
      if (c.status === "completed" || c.status === "closed") {
        resolvedCount += 1;
        const diff =
          (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()) /
          3600000;
        if (diff > 0) {
          totalHours += diff;
          timedCount += 1;
        }
      }
    }

    return {
      total: filtered.length,
      overdue,
      avgResolutionHours:
        timedCount > 0 ? Math.round(totalHours / timedCount) : 0,
      completionRate:
        filtered.length > 0
          ? Math.round((resolvedCount / filtered.length) * 100)
          : 0,
    };
  }, [filtered]);

  const byCategory = React.useMemo(() => {
    const counts = new Map<AssetCategory, number>();
    for (const cat of ASSET_CATEGORIES) counts.set(cat, 0);
    for (const c of filtered) {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
    }
    return ASSET_CATEGORIES.map((cat) => ({
      name: CATEGORY_LABELS[cat],
      count: counts.get(cat) ?? 0,
    }));
  }, [filtered]);

  const byStatus = React.useMemo(() => {
    const statuses: ComplaintStatus[] = [
      "pending",
      "verified",
      "assigned",
      "in_progress",
      "completed",
      "closed",
      "rejected",
    ];
    const counts = new Map<ComplaintStatus, number>();
    for (const s of statuses) counts.set(s, 0);
    for (const c of filtered) {
      counts.set(c.status, (counts.get(c.status) ?? 0) + 1);
    }
    return statuses.map((s) => ({
      name: STATUS_META[s].label,
      count: counts.get(s) ?? 0,
    }));
  }, [filtered]);

  const monthlyTrend = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const c of filtered) {
      const dt = new Date(c.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
  }, [filtered]);

  const workerWorkload = React.useMemo(() => {
    return workers.map((w) => {
      const assigned = filtered.filter((c) => c.assignedWorkerId === w.id);
      const active = assigned.filter(
        (c) => c.status === "assigned" || c.status === "in_progress"
      ).length;
      const completed = assigned.filter(
        (c) => c.status === "completed" || c.status === "closed"
      ).length;
      const rated = assigned.filter((c) => c.rating !== null);
      const avgRating =
        rated.length > 0
          ? Number(
              (
                rated.reduce((sum, c) => sum + (c.rating?.score ?? 0), 0) /
                rated.length
              ).toFixed(1)
            )
          : null;
      return {
        id: w.id,
        name: w.fullName,
        active,
        completed,
        total: assigned.length,
        avgRating,
        ratingCount: rated.length,
      };
    });
  }, [workers, filtered]);

  const categoryRatings = React.useMemo(() => {
    return ASSET_CATEGORIES.map((cat) => {
      const rated = filtered.filter(
        (c) => c.category === cat && c.rating !== null
      );
      const avg =
        rated.length > 0
          ? Number(
              (
                rated.reduce((sum, c) => sum + (c.rating?.score ?? 0), 0) /
                rated.length
              ).toFixed(1)
            )
          : null;
      return {
        category: cat,
        label: CATEGORY_LABELS[cat],
        count: rated.length,
        avg,
      };
    });
  }, [filtered]);

  const hasAnyRating = React.useMemo(
    () => filtered.some((c) => c.rating !== null),
    [filtered]
  );

  const ratingSummary = React.useMemo(() => {
    const closedItems = filtered.filter((c) => c.status === "closed");
    const ratedClosed = closedItems.filter((c) => c.rating !== null).length;
    const unratedClosed = closedItems.length - ratedClosed;
    const distribution = [5, 4, 3, 2, 1].map((score) => ({
      score,
      label:
        score === 5
          ? "5 Excellent"
          : score === 4
            ? "4 Very good"
            : score === 3
              ? "3 Good"
              : score === 2
                ? "2 Fair"
                : "1 Poor",
      count: filtered.filter((c) => c.rating?.score === score).length,
    }));
    return { ratedClosed, unratedClosed, distribution };
  }, [filtered]);

  const byTaluk = React.useMemo(() => {
    return taluks.map((t) => {
      const items = filtered.filter((c) => c.talukId === t.id);
      const open = items.filter(
        (c) => c.status !== "closed" && c.status !== "rejected"
      ).length;
      const closed = items.filter((c) => c.status === "closed").length;
      return {
        id: t.id,
        name: t.name,
        total: items.length,
        open,
        closed,
      };
    });
  }, [taluks, filtered]);

  function handleExportCsv() {
    const header = [
      "Code",
      "Title",
      "Category",
      "Status",
      "Priority",
      "Area",
      "Assigned Worker",
      "Created At",
    ].join(",");

    const lines = filtered.map((c) =>
      [
        escapeCsvCell(c.code),
        escapeCsvCell(c.title),
        escapeCsvCell(CATEGORY_LABELS[c.category]),
        escapeCsvCell(STATUS_META[c.status].label),
        escapeCsvCell(c.priority),
        escapeCsvCell(c.area),
        escapeCsvCell(c.assignedWorkerName ?? "Unassigned"),
        escapeCsvCell(c.createdAt),
      ].join(",")
    );

    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `infratrack-analytics-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Sticky Filter Bar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-40" aria-label="Date range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-44" aria-label="Category filter">
              <SelectValue />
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

        <Button
          size="sm"
          variant="outline"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
        >
          <Download className="h-4 w-4" strokeWidth={1.75} />
          Export CSV
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Complaints in range" value={metrics.total} />
        <StatCard
          label="Average resolution time"
          value={`${metrics.avgResolutionHours}h`}
        />
        <StatCard
          label="Overdue SLA"
          value={metrics.overdue}
          trendTone={metrics.overdue > 0 ? "alert" : "neutral"}
        />
        <StatCard
          label="Completion rate"
          value={`${metrics.completionRate}%`}
          trendTone="positive"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data for this filter"
          description="Try widening the date range or selecting all categories."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">
                Complaints by category
              </h2>
              <div className="hidden h-64 w-full min-[480px]:block">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--brand-teal))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="w-full border-collapse text-xs min-[480px]:hidden">
                <tbody className="divide-y divide-border">
                  {byCategory.map((item) => (
                    <tr key={item.name}>
                      <td className="py-2 text-foreground">{item.name}</td>
                      <td className="py-2 text-right font-mono font-medium">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">
                Complaints by status
              </h2>
              <div className="hidden h-64 w-full min-[480px]:block">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--alert-orange))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="w-full border-collapse text-xs min-[480px]:hidden">
                <tbody className="divide-y divide-border">
                  {byStatus.map((item) => (
                    <tr key={item.name}>
                      <td className="py-2 text-foreground">{item.name}</td>
                      <td className="py-2 text-right font-mono font-medium">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <section className="space-y-3 rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Monthly complaint trend
            </h2>
            <div className="hidden h-64 w-full min-[480px]:block">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--brand-teal))"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full border-collapse text-xs min-[480px]:hidden">
              <tbody className="divide-y divide-border">
                {monthlyTrend.map((item) => (
                  <tr key={item.month}>
                    <td className="py-2 font-mono text-foreground">{item.month}</td>
                    <td className="py-2 text-right font-mono font-medium">{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="overflow-x-auto rounded-[4px] border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Worker workload
              </h2>
            </div>
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Worker</th>
                  <th className="px-4 py-2.5">Active</th>
                  <th className="px-4 py-2.5">Completed</th>
                  <th className="px-4 py-2.5">Total in range</th>
                  <th className="px-4 py-2.5">Avg rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {workerWorkload.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-xs text-muted-foreground"
                    >
                      No field workers found.
                    </td>
                  </tr>
                ) : (
                  workerWorkload.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.name}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.active}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.completed}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.total}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.avgRating !== null
                          ? `${row.avgRating} of 5 (${row.ratingCount})`
                          : "No ratings yet"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="overflow-x-auto rounded-[4px] border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Rating distribution and closed issue coverage
              </h2>
              <div className="flex flex-wrap gap-4 font-mono text-xs text-muted-foreground">
                <span>Rated closed: {ratingSummary.ratedClosed}</span>
                <span>Unrated closed: {ratingSummary.unratedClosed}</span>
              </div>
            </div>
            {!hasAnyRating ? (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                No ratings yet
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ratingSummary.distribution.map((row) => (
                    <tr key={row.score}>
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.label}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="overflow-x-auto rounded-[4px] border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Average rating by category
              </h2>
            </div>
            {!hasAnyRating ? (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                No ratings yet
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Rated issues</th>
                    <th className="px-4 py-2.5">Average rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {categoryRatings.map((row) => (
                    <tr key={row.category}>
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.label}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.count}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.avg !== null
                          ? `${row.avg} of 5`
                          : "No ratings yet"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {taluks.length > 0 ? (
            <section className="overflow-x-auto rounded-[4px] border border-border bg-card">
              <div className="border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Per-taluk breakdown
                </h2>
              </div>
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                  No data yet
                </p>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Taluk</th>
                      <th className="px-4 py-2.5">Total</th>
                      <th className="px-4 py-2.5">Open</th>
                      <th className="px-4 py-2.5">Closed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {byTaluk.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-2.5 font-medium text-foreground">
                          {row.name}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.total}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.open}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.closed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
