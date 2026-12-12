import { MaintenanceTable } from "@/components/admin/MaintenanceTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { listMaintenanceRecords } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminMaintenancePage() {
  await requirePageRole(["admin"], "/admin/maintenance");
  const records = await listMaintenanceRecords();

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
