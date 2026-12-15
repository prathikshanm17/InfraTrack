import { AuditLogTable } from "@/components/admin/AuditLogTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAuditLog } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminAuditLogPage() {
  const profile = await requirePageRole(["admin", "super_admin"], "/admin/audit-log");
  const entries = await listAuditLog(100, {
    role: profile.role === "super_admin" ? "super_admin" : "admin",
    userId: profile.id,
    talukIds: profile.adminTalukIds,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Audit Log" },
        ]}
        title="Admin Audit Log"
        count={entries.length}
        description="Immutable record of verification, dispatch, taluk transfers, worker creation, and asset changes."
      />
      <AuditLogTable entries={entries} />
    </div>
  );
}
