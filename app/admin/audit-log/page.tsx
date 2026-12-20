import { AuditLogTable } from "@/components/admin/AuditLogTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { getEffectiveAdminTalukId, listAuditLog } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminAuditLogPage() {
  const profile = await requirePageRole(["admin"], "/admin/audit-log");
  const talukId = await getEffectiveAdminTalukId(profile);
  const entries = await listAuditLog(talukId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Audit Log" },
        ]}
        title="Admin Audit Log"
        count={entries.length}
        description="Immutable record of verification, rejection, dispatch, worker creation, and asset changes."
      />
      <AuditLogTable entries={entries} />
    </div>
  );
}
