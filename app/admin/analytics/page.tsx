import { AdminAnalyticsConsole } from "@/components/admin/AdminAnalyticsConsole";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAdminComplaints, listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminAnalyticsPage() {
  await requirePageRole(["admin"], "/admin/analytics");
  const [complaints, workers] = await Promise.all([
    listAdminComplaints(),
    listWorkers(),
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
      <AdminAnalyticsConsole complaints={complaints} workers={workers} />
    </div>
  );
}
