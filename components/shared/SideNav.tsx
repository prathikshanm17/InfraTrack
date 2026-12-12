"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SideNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
}

export function SideNav({
  items,
  onNavigate,
  className,
}: {
  items: SideNavItem[];
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Sidebar navigation" className={cn("space-y-1", className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive =
          pathname === item.href ||
          (item.href !== "/" &&
            item.href.split("/").length > 2 &&
            pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center justify-between gap-2.5 rounded-[4px] px-3 py-2 text-sm font-medium transition-colors duration-[120ms]",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
            </span>
            {item.badge !== undefined ? (
              <span className="rounded-[4px] border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
