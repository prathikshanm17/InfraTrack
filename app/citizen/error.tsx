"use client";

import { RouteErrorView } from "@/components/shared/RouteErrorView";

export default function CitizenError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      title="Could not load citizen workspace"
      description="Check your connection and try again."
      reset={reset}
    />
  );
}
