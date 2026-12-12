import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function AuthShell({
  title,
  description,
  showRoles = false,
  children,
}: {
  title: string;
  description: string;
  showRoles?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <BrandLogo href="/" />
        <div className="flex items-center gap-3">
          <Link
            href="/issues"
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Issue map
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center p-4 sm:p-6">
        {showRoles ? (
          <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <aside className="hidden space-y-5 lg:col-span-5 lg:block">
              <div className="space-y-1.5">
                <p className="font-mono text-xs uppercase tracking-wider text-primary">
                  InfraTrack roles
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  One console for public works
                </h2>
                <p className="text-sm text-muted-foreground">
                  Every account is scoped to its role in the repair workflow.
                </p>
              </div>

              <dl className="space-y-3 border-t border-border pt-4 text-sm">
                <div className="rounded-[4px] border border-border bg-card p-3.5">
                  <dt className="font-semibold text-foreground">Citizen</dt>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    Report damaged roads, streetlights, pipelines, or buildings
                    with photos and map coordinates, and rate completed repairs.
                  </dd>
                </div>
                <div className="rounded-[4px] border border-border bg-card p-3.5">
                  <dt className="font-semibold text-foreground">Admin</dt>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    Verify incoming complaints, set priority and SLA due dates,
                    assign field workers, and manage municipal assets.
                  </dd>
                </div>
                <div className="rounded-[4px] border border-border bg-card p-3.5">
                  <dt className="font-semibold text-foreground">Worker</dt>
                  <dd className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    View assigned tasks, update work status, upload before and
                    after photos, and log completed maintenance.
                  </dd>
                </div>
              </dl>
            </aside>

            <div className="mx-auto w-full max-w-md rounded-[4px] border border-border bg-card p-6 lg:col-span-7">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  {title}
                </h1>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
              <div className="mt-5">{children}</div>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md rounded-[4px] border border-border bg-card p-6">
            <div className="space-y-1">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                {title}
              </h1>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            <div className="mt-5">{children}</div>
          </div>
        )}
      </main>
    </div>
  );
}
