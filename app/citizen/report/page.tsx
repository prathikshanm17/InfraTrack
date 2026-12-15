import { ReportIssueForm } from "@/components/citizen/ReportIssueForm";
import { PageHeader } from "@/components/shared/PageHeader";
import { listAssets } from "@/lib/data/assets";
import { requirePageRole } from "@/lib/data/profiles";
import { listActiveTaluks } from "@/lib/data/taluks";
import { ASSET_CATEGORIES } from "@/lib/validations/complaints";
import type { AssetCategory } from "@/types/domain";

export default async function CitizenReportPage({
  searchParams,
}: {
  searchParams: Promise<{ assetId?: string; category?: string }>;
}) {
  await requirePageRole(["citizen"], "/citizen/report");
  const [assets, taluks, params] = await Promise.all([
    listAssets(),
    listActiveTaluks(),
    searchParams,
  ]);

  const initialCategory = ASSET_CATEGORIES.includes(
    params.category as AssetCategory
  )
    ? (params.category as AssetCategory)
    : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "Report Issue" },
        ]}
        title="Report an Infrastructure Issue"
        description="Complete the 5 steps below. Capture site photos and your live GPS location."
      />
      <ReportIssueForm
        assets={assets}
        taluks={taluks}
        initialAssetId={params.assetId}
        initialCategory={initialCategory}
      />
    </div>
  );
}
