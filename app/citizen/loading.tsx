import { Skeleton } from "@/components/ui/skeleton";

export default function CitizenLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
