import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { listAdminComplaints } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, taluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin"),
    listActiveTaluks(),
    searchParams,
  ]);
  const filterTalukId = params.talukId ?? "all";
  const complaints = await listAdminComplaints({
    role: profile.role === "super_admin" ? "super_admin" : "admin",
    userId: profile.id,
    talukIds: profile.adminTalukIds,
    filterTalukId,
  });

  const pendingCount = complaints.filter((c) => c.status === "pending").length;
  const activeCount = complaints.filter(
    (c) => c.status === "assigned" || c.status === "in_progress"
  ).length;
  const overdueCount = complaints.filter(
    (c) =>
      c.slaDueAt &&
      new Date(c.slaDueAt).getTime() < Date.now() &&
      c.status !== "completed" &&
      c.status !== "closed" &&
      c.status !== "rejected"
  ).length;
  const completedCount = complaints.filter(
    (c) => c.status === "completed" || c.status === "closed"
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Admin" }, { label: "Operations Console" }]}
        title="Municipal Operations"
        description={`Signed in as ${profile.fullName}. Triage, verify, and assign citizen complaints.`}
        action={
          <Button asChild size="sm">
            <Link href="/admin/complaints">
              Open Complaints Queue
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </Button>
        }
      />

      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter taluks={taluks} value={filterTalukId} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pending Verification" value={pendingCount} />
        <StatCard label="Assigned & Active" value={activeCount} />
        <StatCard
          label="SLA Breaches"
          value={overdueCount}
          trendTone={overdueCount > 0 ? "alert" : "neutral"}
        />
        <StatCard
          label="Completed / Closed"
          value={completedCount}
          trendTone="positive"
        />
      </div>

      <section className="rounded-[4px] border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">
            Recent incoming complaints
          </h2>
          <Link
            href="/admin/complaints"
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-primary hover:underline"
          >
            Triage queue
          </Link>
        </div>
        <div className="divide-y divide-border">
          {complaints.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              No complaints recorded yet.
            </p>
          ) : (
            complaints.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {c.code}
                  </span>
                  <p className="font-medium text-foreground">{c.title}</p>
                  <p className="text-xs text-muted-foreground">{c.area}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
