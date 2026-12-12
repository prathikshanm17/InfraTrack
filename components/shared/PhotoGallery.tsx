"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PhotoItem } from "@/types/domain";

export function PhotoGallery({
  photos,
  className,
}: {
  photos: PhotoItem[];
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);
  const [zoomed, setZoomed] = React.useState(false);
  const touchStartX = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (activeIndex === null) {
      setZoomed(false);
      return;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length
        );
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, photos.length]);

  if (photos.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No photos attached.</p>
    );
  }

  const activePhoto = activeIndex !== null ? photos[activeIndex] : null;

  return (
    <>
      <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4", className)}>
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setActiveIndex(index)}
            className="group relative aspect-square overflow-hidden rounded-[4px] border border-border bg-secondary text-left focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Open photo: ${photo.alt}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={photo.alt}
              className="h-full w-full object-cover transition-opacity duration-[120ms] group-hover:opacity-90"
            />
            {photo.kind ? (
              <span className="absolute bottom-1.5 left-1.5 rounded-[4px] bg-foreground/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-background">
                {photo.kind}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {activePhoto && activeIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo lightbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/80 p-3 sm:p-4"
          onClick={() => setActiveIndex(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || photos.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              setActiveIndex((prev) => {
                if (prev === null) return null;
                return delta < 0
                  ? (prev + 1) % photos.length
                  : (prev - 1 + photos.length) % photos.length;
              });
            }
          }}
        >
          <div
            className="relative max-h-[92dvh] w-full max-w-4xl overflow-hidden rounded-[4px] border border-border bg-card p-2 shadow-popover"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
                className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-border bg-card text-foreground hover:bg-secondary"
              >
                {zoomed ? (
                  <ZoomOut className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <ZoomIn className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close lightbox"
                className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-border bg-card text-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.url}
                alt={activePhoto.alt}
                className={cn(
                  "mx-auto rounded-[4px] object-contain transition-transform duration-[120ms]",
                  zoomed ? "max-h-none w-[150%]" : "max-h-[74dvh] w-auto"
                )}
              />
            </div>

            <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground">
              <span className="truncate">{activePhoto.alt}</span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono">
                  {activeIndex + 1} / {photos.length}
                </span>
                {photos.length > 1 ? (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setActiveIndex(
                          (activeIndex - 1 + photos.length) % photos.length
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-border hover:bg-secondary"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() =>
                        setActiveIndex((activeIndex + 1) % photos.length)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-border hover:bg-secondary"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
