import Link from "next/link";
import { Plus } from "lucide-react";
import { CitizenComplaintsTable } from "@/components/citizen/CitizenComplaintsTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import { listCitizenComplaints } from "@/lib/data/complaints";
import { listUserNotifications } from "@/lib/data/notifications";
import { requirePageRole } from "@/lib/data/profiles";

export default async function CitizenDashboardPage() {
  const profile = await requirePageRole(["citizen"], "/citizen");
  const [complaints, notifications] = await Promise.all([
    listCitizenComplaints(profile.id),
    listUserNotifications(profile.id, 20),
  ]);

  const openCount = complaints.filter(
    (c) =>
      c.status === "pending" ||
      c.status === "verified" ||
      c.status === "assigned" ||
      c.status === "in_progress"
  ).length;
  const resolvedCount = complaints.filter(
    (c) => c.status === "completed" || c.status === "closed"
  ).length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Citizen" }, { label: "Dashboard" }]}
        title={`Welcome, ${profile.fullName}`}
        description="Track your reported infrastructure issues and browse Bengaluru municipal assets."
        action={
          <Button asChild size="sm">
            <Link href="/citizen/report">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Report an issue
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Open Reports" value={openCount} />
        <StatCard
          label="Resolved"
          value={resolvedCount}
          trendTone="positive"
        />
        <StatCard
          label="Unread Notifications"
          value={unreadCount}
          trendTone={unreadCount > 0 ? "alert" : "neutral"}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Recent complaints
          </h2>
          <Link
            href="/citizen/complaints"
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>
        <CitizenComplaintsTable complaints={complaints} showTabs />
      </section>
    </div>
  );
}
