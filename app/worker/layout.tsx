import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/RoleShell";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export const dynamic = "force-dynamic";

export default async function WorkerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requirePageRole(["worker"], "/worker");
  if (profile.mustChangePassword) {
    redirect("/reset-password?required=1");
  }
  const notifications = await listUserNotifications(profile.id, 15);

  return (
    <RoleShell
      role="worker"
      userId={profile.id}
      userName={profile.fullName}
      notifications={notifications}
    >
      {children}
    </RoleShell>
  );
}
