import { PageHeader } from "@/components/shared/PageHeader";
import { SuperAdminTaluksTable } from "@/components/super-admin/SuperAdminTaluksTable";
import { requireSuperAdmin } from "@/lib/data/profiles";
import { listSuperAdminTalukAdmins } from "@/lib/data/super-admin";
import { listTaluks } from "@/lib/data/taluks";

export default async function SuperAdminPage() {
  await requireSuperAdmin("/super-admin");
  const [taluks, admins] = await Promise.all([
    listTaluks(),
    listSuperAdminTalukAdmins(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin" },
          { label: "Admins and taluks" },
        ]}
        title="Admins and taluks"
        count={taluks.length}
        countLabel="taluks"
        description="Assign one active administrator to each taluk, move admins between taluks, deactivate accounts, or reset temporary passwords."
      />
      <SuperAdminTaluksTable taluks={taluks} admins={admins} />
    </div>
  );
}
