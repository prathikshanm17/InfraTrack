import { WorkersManager } from "@/components/admin/WorkersManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminWorkersPage() {
  await requirePageRole(["admin"], "/admin/workers");
  const workers = await listWorkers();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Workers" },
        ]}
        title="Field Workers"
        count={workers.length}
        description="Provision worker accounts and monitor active task assignments."
      />
      <WorkersManager workers={workers} />
    </div>
  );
}
