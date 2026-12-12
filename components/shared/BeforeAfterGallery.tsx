"use client";

import * as React from "react";
import { PhotoGallery } from "@/components/shared/PhotoGallery";
import { cn } from "@/lib/utils";
import type { PhotoItem } from "@/types/domain";

export function BeforeAfterGallery({
  photos,
  className,
}: {
  photos: PhotoItem[];
  className?: string;
}) {
  const [mobileTab, setMobileTab] = React.useState<"before" | "after">("before");

  const beforePhotos = React.useMemo(
    () =>
      photos.filter(
        (p) => p.kind === "before" || p.kind === "report" || !p.kind
      ),
    [photos]
  );
  const afterPhotos = React.useMemo(
    () => photos.filter((p) => p.kind === "after"),
    [photos]
  );

  if (photos.length === 0) {
    return (
      <p className="text-xs text-[var(--muted-text)]">
        No site photos attached yet.
      </p>
    );
  }

  if (afterPhotos.length === 0) {
    return (
      <div className={cn("space-y-2", className)}>
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
          Before (Citizen report)
        </p>
        <PhotoGallery photos={beforePhotos} />
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Mobile tap toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--background)] p-1 md:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("before")}
          className={cn(
            "min-h-[40px] rounded-[4px] px-3 text-xs font-medium transition-colors",
            mobileTab === "before"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--ink)]"
          )}
        >
          Before ({beforePhotos.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("after")}
          className={cn(
            "min-h-[40px] rounded-[4px] px-3 text-xs font-medium transition-colors",
            mobileTab === "after"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--ink)]"
          )}
        >
          After ({afterPhotos.length})
        </button>
      </div>

      {/* Desktop side-by-side; mobile filtered by tap toggle */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          className={cn(
            "space-y-2",
            mobileTab === "after" ? "hidden md:block" : "block"
          )}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
            Before ({beforePhotos.length})
          </p>
          <PhotoGallery photos={beforePhotos} />
        </div>

        <div
          className={cn(
            "space-y-2",
            mobileTab === "before" ? "hidden md:block" : "block"
          )}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
            After ({afterPhotos.length})
          </p>
          <PhotoGallery photos={afterPhotos} />
        </div>
      </div>
    </div>
  );
}
