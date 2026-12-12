import { NotificationsList } from "@/components/citizen/NotificationsList";
import { PageHeader } from "@/components/shared/PageHeader";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export default async function CitizenNotificationsPage() {
  const profile = await requirePageRole(["citizen"], "/citizen/notifications");
  const notifications = await listUserNotifications(profile.id, 50);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "Notifications" },
        ]}
        title="Notifications"
        count={notifications.filter((n) => !n.isRead).length}
        description="Updates on verification, crew assignment, and repair completion."
      />
      <NotificationsList notifications={notifications} />
    </div>
  );
}
