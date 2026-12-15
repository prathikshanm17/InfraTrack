import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { WorkersManager } from "@/components/admin/WorkersManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { listWorkers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminWorkersPage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, allTaluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin/workers"),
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

  const workers = await listWorkers(scope);
  const scopedTaluks =
    profile.role === "super_admin"
      ? allTaluks
      : allTaluks.filter((t) => profile.adminTalukIds.includes(t.id));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Workers" },
        ]}
        title="Field Workers"
        count={workers.length}
        description="Provision worker accounts in your taluk and monitor active task assignments."
      />
      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter
          taluks={allTaluks}
          value={filterTalukId}
          includeUnset={false}
        />
      ) : null}
      <WorkersManager workers={workers} taluks={scopedTaluks} />
    </div>
  );
}
