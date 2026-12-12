import { RoleShell } from "@/components/shared/RoleShell";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export const dynamic = "force-dynamic";

export default async function CitizenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requirePageRole(["citizen"], "/citizen");
  const notifications = await listUserNotifications(profile.id, 15);

  return (
    <RoleShell
      role="citizen"
      userId={profile.id}
      userName={profile.fullName}
      notifications={notifications}
    >
      {children}
    </RoleShell>
  );
}
