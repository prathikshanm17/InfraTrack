import { UsersTable } from "@/components/admin/UsersTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAllUsers } from "@/lib/data/admin";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminUsersPage() {
  await requirePageRole(["admin", "super_admin"], "/admin/users");
  const users = await listAllUsers();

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
