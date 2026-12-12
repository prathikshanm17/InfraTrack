"use client";

import Link from "next/link";
import { RouteErrorView } from "@/components/shared/RouteErrorView";
import { Button } from "@/components/ui/button";

export default function RootErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-xl space-y-3">
        <RouteErrorView
          title="Something went wrong"
          description="An unexpected error occurred while loading this page. Try again or return home."
          reset={reset}
        />
        <div className="flex justify-end">
          <Button asChild size="sm" variant="ghost">
            <Link href="/">Return home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
