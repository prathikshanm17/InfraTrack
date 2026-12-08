"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import type { CurrentUserSummary } from "@/lib/supabase/auth";
import { cn } from "@/lib/utils";

interface NavbarProps {
  user: CurrentUserSummary | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    setMobileOpen(false);
    startTransition(async () => {
      await logoutAction();
    });
  };

  const navLinkClass = (href: string) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
      pathname === href
        ? "bg-white/15 text-white"
        : "text-white/90 hover:bg-white/10 hover:text-white"
    );

  return (
    <header className="sticky top-0 z-40 bg-brand-navy text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-md px-1"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blue text-sm font-extrabold text-white shadow-sm">
            IT
          </span>
          <span>InfraTrack</span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1.5 md:flex"
        >
          <Link href="/" className={navLinkClass("/")}>
            Home
          </Link>
          <Link href="/feedback" className={navLinkClass("/feedback")}>
            Give Feedback
          </Link>

          {user ? (
            <>
              <Link
                href="/my-feedback"
                className={navLinkClass("/my-feedback")}
              >
                My Feedback
              </Link>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className={cn(
                    navLinkClass("/admin"),
                    "inline-flex items-center gap-1.5 bg-brand-blue hover:bg-brand-blue-dark"
                  )}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Dashboard
                </Link>
              )}

              <div className="ml-2 flex items-center gap-3 border-l border-white/20 pl-3">
                <span className="max-w-[160px] truncate text-xs font-medium text-blue-100">
                  {user.fullName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {isPending ? "Signing out..." : "Logout"}
                </button>
              </div>
            </>
          ) : (
            <div className="ml-2 flex items-center gap-2">
              <Link href="/login" className={navLinkClass("/login")}>
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-brand-blue px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                Register
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md p-2 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 md:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-primary-nav"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Menu className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="border-t border-white/15 bg-brand-navy px-4 pb-4 pt-2 md:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass("/")}
            >
              Home
            </Link>
            <Link
              href="/feedback"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass("/feedback")}
            >
              Give Feedback
            </Link>

            {user ? (
              <>
                <Link
                  href="/my-feedback"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass("/my-feedback")}
                >
                  My Feedback
                </Link>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass("/admin")}
                  >
                    Admin Dashboard
                  </Link>
                )}
                <div className="mt-2 flex items-center justify-between border-t border-white/15 pt-3">
                  <span className="truncate text-xs text-blue-100">
                    Signed in as {user.fullName}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-md bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-blue-dark disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    {isPending ? "Signing out..." : "Logout"}
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-2 flex flex-col gap-2 border-t border-white/15 pt-3">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass("/login")}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md bg-brand-blue px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-blue-dark"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
