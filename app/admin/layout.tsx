import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/RoleShell";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requirePageRole(["admin"], "/admin");
  if (profile.isSuperAdmin) {
    redirect("/super-admin");
  }
  if (profile.mustChangePassword) {
    redirect("/reset-password?required=1");
  }

  const notifications = await listUserNotifications(profile.id, 15);
  const roleLabelOverride = profile.talukName
    ? `${profile.talukName} admin`
    : "Admin";

  return (
    <RoleShell
      role="admin"
      userId={profile.id}
      userName={profile.fullName}
      roleLabelOverride={roleLabelOverride}
      isSuperAdmin={false}
      notifications={notifications}
    >
      {children}
    </RoleShell>
  );
}
