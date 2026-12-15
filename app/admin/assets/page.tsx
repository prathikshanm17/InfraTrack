import { AssetsManager } from "@/components/admin/AssetsManager";
import { SuperAdminTalukFilter } from "@/components/admin/SuperAdminTalukFilter";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAssets } from "@/lib/data/assets";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";

export default async function AdminAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ talukId?: string }>;
}) {
  const [profile, allAssets, taluks, params] = await Promise.all([
    requirePageRole(["admin", "super_admin"], "/admin/assets"),
    listAssets(),
    listActiveTaluks(),
    searchParams,
  ]);
  const filterTalukId = params.talukId ?? "all";

  const assets =
    profile.role === "super_admin"
      ? filterTalukId === "all"
        ? allAssets
        : filterTalukId === "unset"
          ? allAssets.filter((a) => !a.talukId)
          : allAssets.filter((a) => a.talukId === filterTalukId)
      : allAssets.filter(
          (a) => a.talukId && profile.adminTalukIds.includes(a.talukId)
        );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Assets" },
        ]}
        title="Infrastructure Assets"
        count={assets.length}
        description="Create, update, and geolocate roads, bridges, streetlights, parks, pipelines, and public buildings."
      />
      {profile.role === "super_admin" ? (
        <SuperAdminTalukFilter taluks={taluks} value={filterTalukId} />
      ) : null}
      <AssetsManager assets={assets} />
    </div>
  );
}
