import type { Metadata } from "next";
import { CitizenAssetsTable } from "@/components/citizen/CitizenAssetsTable";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAssets } from "@/lib/data/assets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Public Assets",
};

export default async function PublicAssetsPage() {
  const assets = await listAssets();

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <PageHeader
          breadcrumbs={[
            { label: "InfraTrack", href: "/" },
            { label: "Public assets" },
          ]}
          title="Public infrastructure assets"
          count={assets.length}
          countLabel="assets"
          description="Read-only list of roads, bridges, streetlights, parks, pipelines, and public buildings across the six served taluks."
        />
        <CitizenAssetsTable assets={assets} />
      </main>
      <PublicFooter />
    </div>
  );
}
