"use client";

import { RouteErrorView } from "@/components/shared/RouteErrorView";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      title="Could not load admin operations console"
      description="Check your connection or permissions and try again."
      reset={reset}
    />
  );
}
