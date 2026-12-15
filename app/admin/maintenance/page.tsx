import { MaintenanceTable } from "@/components/admin/MaintenanceTable";
import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { PageHeader } from "@/components/shared/PageHeader";
import { listMaintenanceRecords } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminMaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, taluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin/maintenance"),
    listActiveTaluks(),
    searchParams,
  ]);
  const filterTalukId = params.talukId ?? "all";
  const records = await listMaintenanceRecords({
    role: profile.role === "super_admin" ? "super_admin" : "admin",
    userId: profile.id,
    talukIds: profile.adminTalukIds,
    filterTalukId,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Maintenance" },
        ]}
        title="Maintenance History"
        count={records.length}
        description="Repair logs automatically generated upon complaint completion."
      />
      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter taluks={taluks} value={filterTalukId} />
      ) : null}
      <MaintenanceTable records={records} />
    </div>
  );
}
