import Link from "next/link";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { IssueMap } from "@/components/shared/IssueMap";
import { Button } from "@/components/ui/button";
import {
  getPublicLandingMetrics,
  listPublicMapPins,
} from "@/lib/data/complaints";
import { CATEGORY_LABELS } from "@/lib/status";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [metrics, pins] = await Promise.all([
    getPublicLandingMetrics(),
    listPublicMapPins(),
  ]);

  const hasLiveCounts =
    metrics.openCount > 0 || metrics.resolvedThisMonth > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6">
        {/* Left-aligned headline + Real issue map */}
        <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              Public infrastructure reporting
            </p>
            <h1 className="text-[28px] font-semibold leading-9 tracking-tight text-foreground">
              Report damaged roads, streetlights, pipelines and public buildings in your taluk.
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Take a photo, share your location, and follow the repair until it
              is closed.
            </p>
            <p className="text-xs leading-5 text-muted-foreground">
              Served taluks: Yelahanka, Doddaballapura, Devanahalli, Anekal,
              Hoskote, and Nelamangala.{" "}
              <Link
                href="/citizen/report"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Start a report
              </Link>
              .
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild>
                <Link href="/citizen/report">
                  Report an issue
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/track">
                  <Search className="h-4 w-4" strokeWidth={1.75} />
                  Track a complaint
                </Link>
              </Button>
            </div>

            {hasLiveCounts ? (
              <div className="grid grid-cols-3 gap-3 border-t border-border pt-5">
                <div>
                  <p className="font-mono text-2xl font-semibold text-foreground">
                    {metrics.openCount}
                  </p>
                  <p className="text-xs text-muted-foreground">Open issues</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-primary">
                    {metrics.resolvedThisMonth}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Resolved this month
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-foreground">
                    {metrics.avgFixHours}h
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Average fix time
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-2 lg:col-span-7">
            <IssueMap pins={pins} heightClass="h-[360px]" />
            {pins.length === 0 ? (
              <p className="rounded-[4px] border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                No reports yet. Be the first to report an issue in your area.
              </p>
            ) : (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Click any cluster or marker to inspect complaint status.
                </span>
                <Link
                  href="/issues"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <MapPin className="h-4 w-4" strokeWidth={1.75} />
                  Open full map
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Four-step explanation */}
        <section className="border-t border-border pt-8">
          <h2 className="text-base font-semibold text-foreground">
            How reporting and repair work
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-card p-4">
              <span className="font-mono text-xs font-semibold text-primary">
                01
              </span>
              <h3 className="mt-1 text-sm font-semibold text-foreground">
                Report
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Select your taluk and category, upload photos, and mark the
                issue location.
              </p>
            </div>

            <div className="rounded-[4px] border border-border bg-card p-4">
              <span className="font-mono text-xs font-semibold text-primary">
                02
              </span>
              <h3 className="mt-1 text-sm font-semibold text-foreground">
                Admin assigns a worker
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                The taluk admin reviews the report, sets priority and due date,
                and assigns a field worker.
              </p>
            </div>

            <div className="rounded-[4px] border border-border bg-card p-4">
              <span className="font-mono text-xs font-semibold text-primary">
                03
              </span>
              <h3 className="mt-1 text-sm font-semibold text-foreground">
                Worker repairs and uploads photos
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                The assigned worker starts the job, completes the repair, and
                uploads after photos with notes.
              </p>
            </div>

            <div className="rounded-[4px] border border-border bg-card p-4">
              <span className="font-mono text-xs font-semibold text-primary">
                04
              </span>
              <h3 className="mt-1 text-sm font-semibold text-foreground">
                Admin checks and closes
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                The admin compares before and after photos and closes the
                report, and you can rate the repair.
              </p>
            </div>
          </div>
        </section>

        {/* Six asset categories */}
        <section className="border-t border-border pt-8">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Monitored asset categories
            </h2>
            <Link
              href="/assets"
              className="text-xs font-medium text-primary hover:underline"
            >
              Browse public assets
            </Link>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ASSET_CATEGORIES.map((category) => (
              <li
                key={category}
                className="rounded-[4px] border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground"
              >
                {CATEGORY_LABELS[category]}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
