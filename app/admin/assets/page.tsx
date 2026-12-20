import { AssetsManager } from "@/components/admin/AssetsManager";
import { PageHeader } from "@/components/shared/PageHeader";
import { getEffectiveAdminTalukId } from "@/lib/data/admin";
import { listAssets } from "@/lib/data/assets";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminAssetsPage() {
  const profile = await requirePageRole(["admin"], "/admin/assets");
  const talukId = await getEffectiveAdminTalukId(profile);
  const assets = await listAssets(talukId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Assets" },
        ]}
        title="Infrastructure Assets"
        count={assets.length}
        description="Create, update, and geolocate Bengaluru roads, bridges, streetlights, parks, pipelines, and buildings."
      />
      <AssetsManager assets={assets} />
    </div>
  );
}
