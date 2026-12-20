import { MaintenanceTable } from "@/components/admin/MaintenanceTable";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  getEffectiveAdminTalukId,
  listMaintenanceRecords,
} from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminMaintenancePage() {
  const profile = await requirePageRole(["admin"], "/admin/maintenance");
  const talukId = await getEffectiveAdminTalukId(profile);
  const records = await listMaintenanceRecords(talukId);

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
      <MaintenanceTable records={records} />
    </div>
  );
}
