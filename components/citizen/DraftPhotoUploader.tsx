"use client";

import * as React from "react";
import { Camera, ImagePlus, RotateCw, X } from "lucide-react";
import {
  createDraftPhotoUploadUrlAction,
  deleteDraftPhotoAction,
} from "@/app/citizen/actions";
import { Button } from "@/components/ui/button";
import { cn, generateUuid } from "@/lib/utils";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export interface DraftPhotoItem {
  localId: string;
  file: File;
  previewUrl: string;
  progress: number;
  status: "compressing" | "uploading" | "uploaded" | "error";
  storagePath: string | null;
  error: string | null;
}

function uploadWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading photo."));
    };

    xhr.send(file);
  });
}

export function DraftPhotoUploader({
  draftId,
  items,
  onChange,
  maxFiles = 4,
  className,
}: {
  draftId: string;
  items: DraftPhotoItem[];
  onChange: React.Dispatch<React.SetStateAction<DraftPhotoItem[]>>;
  maxFiles?: number;
  className?: string;
}) {
  const cameraInputId = React.useId();
  const galleryInputId = React.useId();
  const [selectionError, setSelectionError] = React.useState<string | null>(null);

  const updateItem = React.useCallback(
    (localId: string, patch: Partial<DraftPhotoItem>) => {
      onChange((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item
        )
      );
    },
    [onChange]
  );

  const processAndUpload = React.useCallback(
    async (localId: string, rawFile: File) => {
      try {
        updateItem(localId, {
          status: "compressing",
          progress: 5,
          error: null,
        });

        const { compressImageFile } = await import("@/lib/media/compress");
        const compressed = await compressImageFile(rawFile);

        updateItem(localId, {
          file: compressed,
          status: "uploading",
          progress: 15,
        });

        const signedRes = await createDraftPhotoUploadUrlAction({
          draftId,
          mimeType: compressed.type || "image/jpeg",
        });

        if (!signedRes.ok) {
          updateItem(localId, {
            status: "error",
            progress: 0,
            error: signedRes.error,
          });
          return;
        }

        await uploadWithProgress(signedRes.data.signedUrl, compressed, (pct) => {
          updateItem(localId, { progress: Math.max(15, pct) });
        });

        updateItem(localId, {
          status: "uploaded",
          progress: 100,
          storagePath: signedRes.data.path,
          error: null,
        });
      } catch (err) {
        updateItem(localId, {
          status: "error",
          progress: 0,
          error:
            err instanceof Error
              ? err.message
              : "Upload failed. Tap retry to try again.",
        });
      }
    },
    [draftId, updateItem]
  );

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    setSelectionError(null);
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (items.length + selected.length > maxFiles) {
      setSelectionError(`You can upload at most ${maxFiles} photos.`);
      return;
    }

    const validEntries: Array<{ localId: string; file: File }> = [];
    for (const file of selected) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setSelectionError(
          `Unsupported file type: ${file.name}. Use JPG, PNG, WebP, or GIF.`
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setSelectionError(`${file.name} exceeds the 5 MB limit.`);
        return;
      }
      validEntries.push({
        localId: generateUuid(),
        file,
      });
    }

    const newItems: DraftPhotoItem[] = validEntries.map(({ localId, file }) => ({
      localId,
      file,
      previewUrl: URL.createObjectURL(file),
      progress: 0,
      status: "compressing",
      storagePath: null,
      error: null,
    }));

    onChange((prev) => [...prev, ...newItems]);

    for (const entry of validEntries) {
      void processAndUpload(entry.localId, entry.file);
    }
  }

  async function handleRemove(item: DraftPhotoItem) {
    URL.revokeObjectURL(item.previewUrl);
    onChange((prev) => prev.filter((p) => p.localId !== item.localId));
    if (item.storagePath) {
      await deleteDraftPhotoAction(item.storagePath);
    }
  }

  const remaining = maxFiles - items.length;

  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <p className="text-sm font-medium text-[var(--ink)]">
          Site photos (at least 1 required, max {maxFiles})
        </p>
        <p className="mt-0.5 text-xs text-[var(--muted-text)]">
          Photos are compressed under 1 MB and uploaded directly to secure storage.
        </p>
      </div>

      <input
        id={cameraInputId}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        disabled={remaining <= 0}
        onChange={handleFileSelect}
        className="sr-only"
      />
      <input
        id={galleryInputId}
        type="file"
        accept="image/*"
        multiple
        disabled={remaining <= 0}
        onChange={handleFileSelect}
        className="sr-only"
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          htmlFor={remaining > 0 ? cameraInputId : undefined}
          className={cn(
            "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] border border-[var(--primary)] bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white transition-colors",
            remaining <= 0
              ? "cursor-not-allowed opacity-50"
              : "cursor-pointer hover:bg-[var(--primary-hover)]"
          )}
        >
          <Camera className="h-4 w-4" strokeWidth={1.75} />
          Take photo
        </label>

        <label
          htmlFor={remaining > 0 ? galleryInputId : undefined}
          className={cn(
            "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors",
            remaining <= 0
              ? "cursor-not-allowed opacity-50"
              : "cursor-pointer hover:bg-[var(--background)]"
          )}
        >
          <ImagePlus className="h-4 w-4 text-[var(--primary)]" strokeWidth={1.75} />
          Choose from gallery ({items.length}/{maxFiles})
        </label>
      </div>

      {selectionError && (
        <p
          role="alert"
          className="rounded-[4px] border border-[var(--status-rejected-border)] bg-[var(--status-rejected-bg)] px-3 py-2 text-xs text-[var(--status-rejected-fg)]"
        >
          {selectionError}
        </p>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item, idx) => (
            <div
              key={item.localId}
              className="rounded-[4px] border border-[var(--border)] bg-[var(--background)] p-2"
            >
              <div className="relative h-36 w-full overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--surface)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt={`Uploaded site photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => void handleRemove(item)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute right-1.5 top-1.5 inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--background)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-[var(--ink)]">
                    {item.file.name}
                  </span>
                  <span className="font-mono text-[var(--muted-text)]">
                    {item.status === "compressing"
                      ? "Compressing..."
                      : item.status === "uploading"
                        ? `${item.progress}%`
                        : item.status === "uploaded"
                          ? "Uploaded"
                          : "Failed"}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-[4px] bg-[var(--border)]">
                  <div
                    className={cn(
                      "h-full transition-all",
                      item.status === "error"
                        ? "bg-[var(--status-rejected-fg)]"
                        : "bg-[var(--primary)]"
                    )}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>

                {item.status === "error" && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-[var(--status-rejected-fg)]">
                      {item.error ?? "Upload failed."}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[36px] shrink-0"
                      onClick={() => void processAndUpload(item.localId, item.file)}
                    >
                      <RotateCw className="mr-1.5 h-3.5 w-3.5" strokeWidth={1.75} />
                      Retry
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
