import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { IssueMapExplorer } from "@/components/public/IssueMapExplorer";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { listPublicMapPins } from "@/lib/data/complaints";
import { listActiveTaluks } from "@/lib/data/taluks";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Issue Map",
};

export default async function PublicIssuesMapPage() {
  const [pins, taluks] = await Promise.all([
    listPublicMapPins(),
    listActiveTaluks(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <PageHeader
          breadcrumbs={[{ label: "InfraTrack", href: "/" }, { label: "Issue map" }]}
          title="Issue map"
          count={pins.length}
          description="Browse active and resolved public infrastructure reports by category and status."
          action={
            <Button asChild size="sm">
              <Link href="/citizen/report">
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Report an issue
              </Link>
            </Button>
          }
        />
        <IssueMapExplorer pins={pins} taluks={taluks} />
      </main>
      <PublicFooter />
    </div>
  );
}
