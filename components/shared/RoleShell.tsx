"use client";

import * as React from "react";
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FileClock,
  History,
  LayoutDashboard,
  MapPin,
  PlusCircle,
  ShieldAlert,
  User,
  Users,
  Wrench,
} from "lucide-react";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/app/citizen/actions";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { AppShell } from "@/components/shared/AppShell";
import type { SideNavItem } from "@/components/shared/SideNav";
import { createClient } from "@/lib/supabase/client";
import type { NotificationItem, UserRole } from "@/types/domain";

const NAV_BY_ROLE: Record<UserRole, SideNavItem[]> = {
  citizen: [
    { label: "Dashboard", href: "/citizen", icon: LayoutDashboard },
    { label: "Report an issue", href: "/citizen/report", icon: PlusCircle },
    { label: "My complaints", href: "/citizen/complaints", icon: ClipboardList },
    { label: "Public assets", href: "/citizen/assets", icon: Building2 },
    { label: "Notifications", href: "/citizen/notifications", icon: Bell },
    { label: "Profile", href: "/citizen/profile", icon: User },
  ],
  admin: [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Complaints queue", href: "/admin/complaints", icon: ClipboardList },
    { label: "Assets", href: "/admin/assets", icon: Building2 },
    { label: "Workers", href: "/admin/workers", icon: Wrench },
    { label: "Maintenance", href: "/admin/maintenance", icon: History },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    { label: "Audit log", href: "/admin/audit-log", icon: ShieldAlert },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Notifications", href: "/admin/notifications", icon: Bell },
    { label: "Profile", href: "/admin/profile", icon: User },
  ],
  super_admin: [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Complaints queue", href: "/admin/complaints", icon: ClipboardList },
    { label: "Taluk admins", href: "/admin/taluk-admins", icon: ShieldAlert },
    { label: "Assets", href: "/admin/assets", icon: Building2 },
    { label: "Workers", href: "/admin/workers", icon: Wrench },
    { label: "Maintenance", href: "/admin/maintenance", icon: History },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    { label: "Audit log", href: "/admin/audit-log", icon: ShieldAlert },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Notifications", href: "/admin/notifications", icon: Bell },
    { label: "Profile", href: "/admin/profile", icon: User },
  ],
  worker: [
    { label: "My tasks", href: "/worker", icon: MapPin },
    { label: "Completed work", href: "/worker/history", icon: FileClock },
    { label: "Notifications", href: "/worker/notifications", icon: Bell },
    { label: "Profile", href: "/worker/profile", icon: User },
  ],
};

const BOTTOM_NAV_BY_ROLE: Partial<Record<UserRole, SideNavItem[]>> = {
  citizen: [
    { label: "Dashboard", href: "/citizen", icon: LayoutDashboard },
    { label: "Report", href: "/citizen/report", icon: PlusCircle },
    { label: "Complaints", href: "/citizen/complaints", icon: ClipboardList },
    { label: "Alerts", href: "/citizen/notifications", icon: Bell },
    { label: "Profile", href: "/citizen/profile", icon: User },
  ],
  worker: [
    { label: "Tasks", href: "/worker", icon: Wrench },
    { label: "Map", href: "/issues", icon: MapPin },
    { label: "Alerts", href: "/worker/notifications", icon: Bell },
    { label: "Profile", href: "/worker/profile", icon: User },
  ],
};

const ROLE_LABEL: Record<UserRole, string> = {
  citizen: "Citizen",
  admin: "Admin",
  super_admin: "Super Admin",
  worker: "Worker",
};

const NOTIFICATIONS_HREF: Record<UserRole, string> = {
  citizen: "/citizen/notifications",
  admin: "/admin/notifications",
  super_admin: "/admin/notifications",
  worker: "/worker/notifications",
};

export function RoleShell({
  role,
  userId,
  userName,
  headerSubtitle,
  notifications = [],
  children,
}: {
  role: UserRole;
  userId?: string;
  userName: string;
  headerSubtitle?: string;
  notifications?: NotificationItem[];
  children: React.ReactNode;
}) {
  const [items, setItems] = React.useState<NotificationItem[]>(notifications);

  React.useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  React.useEffect(() => {
    if (!userId) return;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;

    try {
      const supabase = createClient();
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            const next: NotificationItem = {
              id: String(row.id),
              title: String(row.title ?? ""),
              body: String(row.body ?? ""),
              href: typeof row.href === "string" ? row.href : undefined,
              isRead: Boolean(row.is_read),
              createdAt: String(row.created_at ?? new Date().toISOString()),
            };
            setItems((prev) => [next, ...prev.filter((p) => p.id !== next.id)]);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            setItems((prev) =>
              prev.map((item) =>
                item.id === String(row.id)
                  ? { ...item, isRead: Boolean(row.is_read) }
                  : item
              )
            );
          }
        )
        .subscribe();

      return () => {
        if (channel) {
          supabase.removeChannel(channel);
        }
      };
    } catch {
      return undefined;
    }
  }, [userId]);

  async function handleMarkRead(id: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    await markNotificationReadAction(id);
  }

  async function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await markAllNotificationsReadAction();
  }

  return (
    <AppShell
      role={role}
      roleLabel={ROLE_LABEL[role]}
      userName={userName}
      headerSubtitle={headerSubtitle}
      navItems={NAV_BY_ROLE[role]}
      bottomNavItems={BOTTOM_NAV_BY_ROLE[role]}
      notifications={items}
      onMarkNotificationRead={handleMarkRead}
      onMarkAllNotificationsRead={handleMarkAllRead}
      notificationsHref={NOTIFICATIONS_HREF[role]}
      footerSlot={<LogoutButton />}
    >
      {children}
    </AppShell>
  );
}
