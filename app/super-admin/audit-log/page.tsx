import { AuditLogTable } from "@/components/admin/AuditLogTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { requireSuperAdmin } from "@/lib/data/profiles";
import { listSuperAdminAuditLogs } from "@/lib/data/super-admin";

export default async function SuperAdminAuditLogPage() {
  await requireSuperAdmin("/super-admin/audit-log");
  const entries = await listSuperAdminAuditLogs();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Audit log" },
        ]}
        title="Admin management audit log"
        count={entries.length}
        countLabel="entries"
        description="Record of taluk administrator creation, taluk changes, account status updates, and password resets."
      />
      <AuditLogTable entries={entries} />
    </div>
  );
}
