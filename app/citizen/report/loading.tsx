import { Skeleton } from "@/components/ui/skeleton";

export default function CitizenReportLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-2 border-b border-[var(--border)] pb-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="space-y-4 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </div>
  );
}
