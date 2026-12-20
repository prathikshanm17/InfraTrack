import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/RoleShell";
import { listUserNotifications } from "@/lib/data/notifications";
import { requireSuperAdmin } from "@/lib/data/profiles";

export const dynamic = "force-dynamic";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireSuperAdmin("/super-admin");
  if (profile.mustChangePassword) {
    redirect("/reset-password?required=1");
  }

  const notifications = await listUserNotifications(profile.id, 15);

  return (
    <RoleShell
      role="admin"
      userId={profile.id}
      userName={profile.fullName}
      roleLabelOverride="Super Admin"
      isSuperAdmin={true}
      notifications={notifications}
    >
      {children}
    </RoleShell>
  );
}
