import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";

export default function SuperAdminLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin" }]}
        title="Admins and taluks"
      />
      <Skeleton className="h-72 w-full rounded-[4px]" />
    </div>
  );
}
