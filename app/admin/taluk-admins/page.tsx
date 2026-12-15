import { TalukAdminsManager } from "@/components/admin/TalukAdminsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { listTalukAdmins } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function SuperAdminTalukAdminsPage() {
  await requirePageRole(["super_admin"], "/admin/taluk-admins");
  const [admins, taluks] = await Promise.all([
    listTalukAdmins(),
    listActiveTaluks(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Taluk admins" },
        ]}
        title="Taluk Admins"
        count={admins.length}
        description="Provision taluk administrators, assign them to one or more taluks, reset passwords, and manage access."
      />
      <TalukAdminsManager admins={admins} taluks={taluks} />
    </div>
  );
}
