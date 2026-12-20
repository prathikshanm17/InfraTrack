"use client";

import { RouteErrorView } from "@/components/shared/RouteErrorView";

export default function SuperAdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      title="Could not load super admin page"
      description="Check your connection or permissions and try again."
      reset={reset}
    />
  );
}
