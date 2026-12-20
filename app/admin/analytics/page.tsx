import { AdminAnalyticsConsole } from "@/components/admin/AdminAnalyticsConsole";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  getEffectiveAdminTalukId,
  listAdminComplaints,
  listWorkers,
} from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listTaluks } from "@/lib/data/taluks";

export default async function AdminAnalyticsPage() {
  const profile = await requirePageRole(["admin"], "/admin/analytics");
  const talukId = await getEffectiveAdminTalukId(profile);
  const [complaints, workers, taluks] = await Promise.all([
    listAdminComplaints(talukId),
    listWorkers(talukId),
    listTaluks(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Analytics" },
        ]}
        title="Operations analytics"
        description="Analyze complaint volume by category, status, monthly trend, SLA compliance, and worker workload."
      />
      <AdminAnalyticsConsole
        complaints={complaints}
        workers={workers}
        taluks={taluks}
      />
    </div>
  );
}
