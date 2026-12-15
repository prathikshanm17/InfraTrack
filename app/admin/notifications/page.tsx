import { NotificationsList } from "@/components/citizen/NotificationsList";
import { PageHeader } from "@/components/shared/PageHeader";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminNotificationsPage() {
  const profile = await requirePageRole(["admin", "super_admin"], "/admin/notifications");
  const notifications = await listUserNotifications(profile.id, 50);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Notifications" },
        ]}
        title="Notifications"
        count={notifications.filter((n) => !n.isRead).length}
        description="System and complaint workflow updates."
      />
      <NotificationsList notifications={notifications} />
    </div>
  );
}
