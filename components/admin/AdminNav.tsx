"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, HelpCircle, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_TABS = [
  { href: "/admin", label: "Overview & Feedback", icon: BarChart3 },
  { href: "/admin/questions", label: "Questions", icon: HelpCircle },
  { href: "/admin/users", label: "Citizens", icon: Users },
] as const;

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6">
        {ADMIN_TABS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/admin"
              ? pathname === "/admin"
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                isActive
                  ? "bg-brand-navy text-white shadow-sm"
                  : "text-slate-600 hover:bg-brand-tint/50 hover:text-brand-navy"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
