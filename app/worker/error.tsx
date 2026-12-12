"use client";

import { RouteErrorView } from "@/components/shared/RouteErrorView";

export default function WorkerError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      title="Could not load worker tasks"
      description="Check your connection and try again."
      reset={reset}
    />
  );
}
