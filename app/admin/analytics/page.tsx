import { AdminAnalyticsConsole } from "@/components/admin/AdminAnalyticsConsole";
import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAdminComplaints, listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, taluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin/analytics"),
    listActiveTaluks(),
    searchParams,
  ]);
  const filterTalukId = params.talukId ?? "all";
  const scope = {
    role: (profile.role === "super_admin" ? "super_admin" : "admin") as
      | "admin"
      | "super_admin",
    userId: profile.id,
    talukIds: profile.adminTalukIds,
    filterTalukId,
  };

  const [complaints, workers] = await Promise.all([
    listAdminComplaints(scope),
    listWorkers(scope),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Analytics" },
        ]}
        title="Operations analytics"
        description="Analyze complaint volume by category, status, monthly trend, SLA compliance, worker workload, and ratings."
      />
      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter taluks={taluks} value={filterTalukId} />
      ) : null}
      <AdminAnalyticsConsole complaints={complaints} workers={workers} />
    </div>
  );
}
