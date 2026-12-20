import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getRoleHomePath } from "@/lib/auth/guards";
import { getCurrentUserProfile } from "@/lib/data/profiles";

export async function PublicHeader() {
  const profile = await getCurrentUserProfile();
  const dashboardHref = profile
    ? getRoleHomePath(profile.role, profile.isSuperAdmin)
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <BrandLogo href={dashboardHref ?? "/"} />
          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-4 text-sm sm:flex"
          >
            <Link
              href="/issues"
              className="text-muted-foreground transition-colors duration-[120ms] hover:text-foreground"
            >
              Issue map
            </Link>
            <Link
              href="/assets"
              className="text-muted-foreground transition-colors duration-[120ms] hover:text-foreground"
            >
              Public assets
            </Link>
            <Link
              href="/track"
              className="text-muted-foreground transition-colors duration-[120ms] hover:text-foreground"
            >
              Track complaint
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {dashboardHref ? (
            <>
              <Button asChild size="sm">
                <Link href={dashboardHref}>Go to dashboard</Link>
              </Button>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href="/register">Register</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/citizen/report">Report an issue</Link>
              </Button>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
