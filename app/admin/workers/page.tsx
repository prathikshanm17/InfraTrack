import { WorkersManager } from "@/components/admin/WorkersManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { getEffectiveAdminTalukId, listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminWorkersPage() {
  const profile = await requirePageRole(["admin"], "/admin/workers");
  const talukId = await getEffectiveAdminTalukId(profile);
  const workers = await listWorkers(talukId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Workers" },
        ]}
        title="Field workers"
        count={workers.length}
        countLabel="workers"
        description="Provision worker accounts and monitor open field tasks in your taluk."
      />
      <WorkersManager workers={workers} talukName={profile.talukName} />
    </div>
  );
}
