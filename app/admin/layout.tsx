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
  const profile = await requirePageRole(["admin", "super_admin"], "/admin");
  if (profile.mustChangePassword) {
    redirect("/reset-password?required=1");
  }
  const notifications = await listUserNotifications(profile.id, 15);

  const headerSubtitle =
    profile.role === "super_admin"
      ? "Scope: All 6 Taluks"
      : profile.adminTalukNames.length > 0
        ? `Taluk: ${profile.adminTalukNames.join(", ")}`
        : "Taluk: None assigned";

  return (
    <RoleShell
      role={profile.role}
      userId={profile.id}
      userName={profile.fullName}
      headerSubtitle={headerSubtitle}
      notifications={notifications}
    >
      {children}
    </RoleShell>
  );
}
