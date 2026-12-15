"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { NotificationPopover } from "@/components/shared/NotificationPopover";
import { SideNav, type SideNavItem } from "@/components/shared/SideNav";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getRoleHomePath } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import type { NotificationItem, UserRole } from "@/types/domain";

export function AppShell({
  roleLabel,
  userName,
  role,
  headerSubtitle,
  navItems,
  bottomNavItems,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  notificationsHref,
  footerSlot,
  children,
}: {
  roleLabel: string;
  userName: string;
  role?: UserRole;
  headerSubtitle?: string;
  navItems: SideNavItem[];
  bottomNavItems?: SideNavItem[];
  notifications?: NotificationItem[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  notificationsHref?: string;
  footerSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();
  const hasBottomNav = Boolean(bottomNavItems && bottomNavItems.length > 0);

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Desktop Left Rail (>=1024px) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <BrandLogo href={role ? getRoleHomePath(role) : "/"} />
          <span className="ml-auto rounded-[4px] border border-border bg-secondary px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {roleLabel}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <SideNav items={navItems} />
        </div>

        <div className="border-t border-border p-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2.5">
            <Avatar name={userName} />
            <p className="truncate font-medium text-foreground">{userName}</p>
          </div>
          {footerSlot}
        </div>
      </aside>

      {/* Mobile / Tablet Full-Height Drawer (<1024px) */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-border bg-card">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <BrandLogo href={role ? getRoleHomePath(role) : "/"} />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <SideNav
                items={navItems}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
            <div className="border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-xs text-muted-foreground">
              <div className="flex items-center gap-2.5">
                <Avatar name={userName} />
                <p className="truncate font-medium text-foreground">
                  {userName}
                </p>
              </div>
              {footerSlot}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </Button>
            <div className="lg:hidden">
              <BrandLogo href={role ? getRoleHomePath(role) : "/"} />
            </div>
            {headerSubtitle ? (
              <span className="hidden rounded-[4px] border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-foreground sm:inline-block">
                {headerSubtitle}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <NotificationPopover
              notifications={notifications}
              onMarkRead={onMarkNotificationRead}
              onMarkAllRead={onMarkAllNotificationsRead}
              viewAllHref={notificationsHref}
            />
            <ThemeToggle />
          </div>
        </header>

        <main
          className={cn(
            "flex-1 p-4 sm:p-6",
            hasBottomNav && "pb-24 lg:pb-6"
          )}
        >
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation for Citizen & Worker (<1024px) */}
      {hasBottomNav && bottomNavItems ? (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${bottomNavItems.length}, minmax(0, 1fr))`,
            }}
          >
            {bottomNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/citizen" &&
                  item.href !== "/worker" &&
                  item.href !== "/" &&
                  pathname.startsWith(`${item.href}/`));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors duration-[120ms]",
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
