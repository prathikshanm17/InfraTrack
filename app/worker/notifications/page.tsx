import { NotificationsList } from "@/components/citizen/NotificationsList";
import { PageHeader } from "@/components/shared/PageHeader";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export default async function WorkerNotificationsPage() {
  const profile = await requirePageRole(["worker"], "/worker/notifications");
  const notifications = await listUserNotifications(profile.id, 50);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Worker", href: "/worker" },
          { label: "Notifications" },
        ]}
        title="Notifications"
        count={notifications.filter((n) => !n.isRead).length}
        description="Task assignments and status updates."
      />
      <NotificationsList notifications={notifications} />
    </div>
  );
}
