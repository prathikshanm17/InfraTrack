import { CitizenAssetsTable } from "@/components/citizen/CitizenAssetsTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAssets } from "@/lib/data/assets";
import { requirePageRole } from "@/lib/data/profiles";

export default async function CitizenAssetsPage() {
  await requirePageRole(["citizen"], "/citizen/assets");
  const assets = await listAssets();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "Public Assets" },
        ]}
        title="Public Infrastructure Assets"
        count={assets.length}
        description="Read-only registry of Bengaluru roads, bridges, streetlights, parks, pipelines, and public buildings."
      />
      <CitizenAssetsTable assets={assets} />
    </div>
  );
}
