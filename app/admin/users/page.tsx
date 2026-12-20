import { UsersTable } from "@/components/admin/UsersTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { getEffectiveAdminTalukId, listAllUsers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminUsersPage() {
  const profile = await requirePageRole(["admin"], "/admin/users");
  const talukId = await getEffectiveAdminTalukId(profile);
  const users = await listAllUsers(talukId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Users" },
        ]}
        title="Registered Users"
        count={users.length}
        description="Directory of citizens, field workers, and administrators."
      />
      <UsersTable users={users} />
    </div>
  );
}
