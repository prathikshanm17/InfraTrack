import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackComplaintByCode } from "@/lib/data/complaints";
import { CATEGORY_LABELS } from "@/lib/status";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Complaint",
};

export default async function TrackComplaintPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const trimmedCode = code?.trim() ?? "";
  const complaint = trimmedCode
    ? await trackComplaintByCode(trimmedCode)
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <PageHeader
          breadcrumbs={[{ label: "InfraTrack", href: "/" }, { label: "Track" }]}
          title="Track a complaint"
          description="Enter a complaint reference ID to view its current status and timeline."
        />

        <form action="/track" method="get" className="space-y-1.5">
          <Label htmlFor="track-code">Complaint reference ID</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="track-code"
              name="code"
              defaultValue={trimmedCode}
              placeholder="INF-2026-0142"
              className="font-mono sm:max-w-sm"
            />
            <Button type="submit">
              <Search className="h-4 w-4" strokeWidth={1.75} />
              Check status
            </Button>
          </div>
        </form>

        {trimmedCode && !complaint ? (
          <div className="rounded-[4px] border border-border bg-card p-6 text-sm text-muted-foreground">
            No complaint found for{" "}
            <span className="font-mono font-medium text-foreground">
              {trimmedCode.toUpperCase()}
            </span>
            . Verify the reference ID or{" "}
            <Link
              href="/issues"
              className="font-medium text-primary hover:underline"
            >
              browse the issue map
            </Link>
            .
          </div>
        ) : null}

        {complaint ? (
          <div className="space-y-6 rounded-[4px] border border-border bg-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="font-mono text-xs text-muted-foreground">
                  {complaint.code}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">
                  {complaint.title}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {CATEGORY_LABELS[complaint.category]}: {complaint.area}
                  {complaint.talukName ? ` (${complaint.talukName} taluk)` : ""},{" "}
                  <span className="font-mono">
                    {complaint.lat.toFixed(4)}, {complaint.lng.toFixed(4)}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
              </div>
            </div>

            <p className="text-sm text-foreground">{complaint.description}</p>

            <div className="space-y-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-foreground">
                Status timeline
              </h3>
              <StatusTimeline entries={complaint.history} />
            </div>
          </div>
        ) : null}
      </main>
      <PublicFooter />
    </div>
  );
}
