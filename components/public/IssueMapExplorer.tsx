"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { IssueMap } from "@/components/shared/IssueMap";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { ComplaintStatus, MapIssuePin } from "@/types/domain";

const ALL_STATUSES: ComplaintStatus[] = [
  "pending",
  "verified",
  "assigned",
  "in_progress",
  "completed",
  "closed",
  "rejected",
];

export function IssueMapExplorer({ pins }: { pins: MapIssuePin[] }) {
  const [taluk, setTaluk] = React.useState<string>("all");
  const [category, setCategory] = React.useState<string>("all");
  const [status, setStatus] = React.useState<string>("all");
  const [query, setQuery] = React.useState("");
  const [selectedPin, setSelectedPin] = React.useState<MapIssuePin | null>(
    pins[0] ?? null
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return pins.filter((pin) => {
      if (
        taluk !== "all" &&
        (pin.talukName ?? "").toLowerCase() !== taluk
      ) {
        return false;
      }
      if (category !== "all" && pin.category !== category) return false;
      if (status !== "all" && pin.status !== status) return false;
      if (
        q &&
        !pin.code.toLowerCase().includes(q) &&
        !pin.title.toLowerCase().includes(q) &&
        !pin.area.toLowerCase().includes(q) &&
        !(pin.talukName ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [pins, taluk, category, status, query]);

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-20 flex flex-col gap-3 rounded-[4px] border border-border bg-card p-3 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search taluk, ward, street, or ID"
          aria-label="Search issues"
          className="sm:max-w-xs"
        />
        <Select value={taluk} onValueChange={setTaluk}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by taluk">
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
          <SelectTrigger className="sm:w-44" aria-label="Filter by category">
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
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ALL_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "report" : "reports"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IssueMap
            pins={filtered}
            heightClass="h-[460px]"
            onSelectPin={(pin) => setSelectedPin(pin)}
          />
        </div>

        <div className="flex max-h-[460px] flex-col rounded-[4px] border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">
              {selectedPin ? "Selected issue" : "Reported issues"}
            </h2>
          </div>
          <div className="flex-1 divide-y divide-border overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="space-y-3 p-6 text-center">
                <p className="text-xs text-muted-foreground">
                  No reports yet. Be the first to report an issue in your area.
                </p>
                <Button asChild size="sm">
                  <Link href="/citizen/report">
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                    Report an issue
                  </Link>
                </Button>
              </div>
            ) : (
              filtered.map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setSelectedPin(pin)}
                  className={`block w-full space-y-1.5 px-4 py-3 text-left transition-colors duration-[120ms] hover:bg-secondary/50 ${
                    selectedPin?.id === pin.id ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {pin.code}
                    </span>
                    <StatusBadge status={pin.status} />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {pin.title}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {CATEGORY_LABELS[pin.category]}: {pin.area}
                    </span>
                    <PriorityBadge priority={pin.priority} />
                  </div>
                  <Link
                    href={`/track?code=${encodeURIComponent(pin.code)}`}
                    className="inline-block text-xs font-medium text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    View status timeline
                  </Link>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
