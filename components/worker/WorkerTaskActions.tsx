"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, RotateCw, X } from "lucide-react";
import { toast } from "sonner";
import {
  completeWorkerTaskAction,
  createWorkerAfterPhotoUploadUrlAction,
  deleteWorkerAfterPhotoAction,
  startWorkerTaskAction,
} from "@/app/worker/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getAllowedTransitions } from "@/lib/status";
import { cn, generateUuid } from "@/lib/utils";
import type { ComplaintStatus } from "@/types/domain";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

interface AfterDraftItem {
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
    xhr.onerror = () => reject(new Error("Network error while uploading photo."));
    xhr.send(file);
  });
}

export function WorkerTaskActions({
  complaintId,
  status,
  initialWorkNotes,
  existingAfterCount = 0,
}: {
  complaintId: string;
  status: ComplaintStatus;
  initialWorkNotes: string | null;
  existingAfterCount?: number;
}) {
  const router = useRouter();
  const allowed = getAllowedTransitions(status, "worker");
  const canStart = allowed.some((r) => r.to === "in_progress");
  const canComplete = allowed.some((r) => r.to === "completed");

  const [showCompleteForm, setShowCompleteForm] = React.useState(false);
  const [workNotes, setWorkNotes] = React.useState(initialWorkNotes ?? "");
  const [materialsUsed, setMaterialsUsed] = React.useState("");
  const [timeSpent, setTimeSpent] = React.useState("");
  const [afterItems, setAfterItems] = React.useState<AfterDraftItem[]>([]);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  const cameraId = React.useId();
  const galleryId = React.useId();

  const updateItem = React.useCallback(
    (localId: string, patch: Partial<AfterDraftItem>) => {
      setAfterItems((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item
        )
      );
    },
    []
  );

  const processAndUpload = React.useCallback(
    async (localId: string, rawFile: File) => {
      try {
        updateItem(localId, { status: "compressing", progress: 5, error: null });
        const { compressImageFile } = await import("@/lib/media/compress");
        const compressed = await compressImageFile(rawFile);

        updateItem(localId, {
          file: compressed,
          status: "uploading",
          progress: 15,
        });

        const signedRes = await createWorkerAfterPhotoUploadUrlAction({
          complaintId,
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
          error: err instanceof Error ? err.message : "Upload failed.",
        });
      }
    },
    [complaintId, updateItem]
  );

  async function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (afterItems.length + selected.length > 4) {
      setUploadError("You can upload at most 4 after photos.");
      return;
    }

    const entries: Array<{ localId: string; file: File }> = [];
    for (const file of selected) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setUploadError(`Unsupported file type: ${file.name}`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`${file.name} exceeds the 5 MB limit.`);
        return;
      }
      entries.push({ localId: generateUuid(), file });
    }

    setAfterItems((prev) => [
      ...prev,
      ...entries.map(({ localId, file }) => ({
        localId,
        file,
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: "compressing" as const,
        storagePath: null,
        error: null,
      })),
    ]);

    for (const entry of entries) {
      void processAndUpload(entry.localId, entry.file);
    }
  }

  async function handleRemove(item: AfterDraftItem) {
    URL.revokeObjectURL(item.previewUrl);
    setAfterItems((prev) => prev.filter((p) => p.localId !== item.localId));
    if (item.storagePath) {
      await deleteWorkerAfterPhotoAction(item.storagePath);
    }
  }

  async function handleStart() {
    setPending(true);
    const res = await startWorkerTaskAction({
      complaintId,
      workNotes,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    const stillUploading = afterItems.some(
      (i) => i.status === "compressing" || i.status === "uploading"
    );
    if (stillUploading) {
      toast.error("Wait for after photo uploads to finish.");
      return;
    }

    const afterPhotoPaths = afterItems
      .filter((i) => i.status === "uploaded" && i.storagePath)
      .map((i) => i.storagePath as string);

    if (existingAfterCount + afterPhotoPaths.length < 1) {
      toast.error("Upload at least 1 after photo before marking as fixed.");
      return;
    }

    const parsedMinutes = timeSpent.trim() ? Number(timeSpent.trim()) : null;

    setPending(true);
    const res = await completeWorkerTaskAction({
      complaintId,
      workNotes,
      materialsUsed,
      timeSpentMinutes:
        parsedMinutes && Number.isFinite(parsedMinutes) ? parsedMinutes : null,
      afterPhotoPaths,
    });
    setPending(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(res.data.message);
    setShowCompleteForm(false);
    setAfterItems([]);
    router.refresh();
  }

  if (!canStart && !canComplete) {
    return null;
  }

  const remaining = 4 - afterItems.length;

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      {canComplete && showCompleteForm ? (
        <form
          onSubmit={handleComplete}
          className="space-y-4 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Mark as fixed and submit for review
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCompleteForm(false)}
            >
              Cancel
            </Button>
          </div>

          <div className="space-y-2">
            <Label>After photos (min 1, max 4)</Label>
            <input
              id={cameraId}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              disabled={remaining <= 0}
              onChange={handleSelectFiles}
              className="sr-only"
            />
            <input
              id={galleryId}
              type="file"
              accept="image/*"
              multiple
              disabled={remaining <= 0}
              onChange={handleSelectFiles}
              className="sr-only"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label
                htmlFor={remaining > 0 ? cameraId : undefined}
                className={cn(
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-[var(--primary)] bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white",
                  remaining <= 0 ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                )}
              >
                <Camera className="h-4 w-4" strokeWidth={1.75} />
                Take after photo
              </label>
              <label
                htmlFor={remaining > 0 ? galleryId : undefined}
                className={cn(
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)]",
                  remaining <= 0 ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                )}
              >
                <ImagePlus className="h-4 w-4 text-[var(--primary)]" strokeWidth={1.75} />
                Choose from gallery ({afterItems.length}/4)
              </label>
            </div>
            {uploadError ? (
              <p className="text-xs text-[var(--status-rejected-fg)]">
                {uploadError}
              </p>
            ) : null}

            {afterItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {afterItems.map((item, idx) => (
                  <div
                    key={item.localId}
                    className="rounded-[4px] border border-[var(--border)] bg-[var(--background)] p-2"
                  >
                    <div className="relative h-32 w-full overflow-hidden rounded-[4px] border border-[var(--border)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={`After photo ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRemove(item)}
                        aria-label={`Remove after photo ${idx + 1}`}
                        className="absolute right-1.5 top-1.5 inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="truncate">{item.file.name}</span>
                      <span className="font-mono text-[var(--muted-text)]">
                        {item.status === "uploading"
                          ? `${item.progress}%`
                          : item.status === "uploaded"
                            ? "Uploaded"
                            : item.status === "compressing"
                              ? "Compressing..."
                              : "Failed"}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[4px] bg-[var(--border)]">
                      <div
                        className="h-full bg-[var(--primary)] transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    {item.status === "error" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-1.5 min-h-[36px]"
                        onClick={() => void processAndUpload(item.localId, item.file)}
                      >
                        <RotateCw className="mr-1.5 h-3.5 w-3.5" strokeWidth={1.75} />
                        Retry
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="worker-notes">
              Work note (required, min 8 characters)
            </Label>
            <Textarea
              id="worker-notes"
              value={workNotes}
              onChange={(e) => setWorkNotes(e.target.value)}
              rows={3}
              placeholder="Describe the repair completed on site..."
              className="text-base"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="materials-used">
                Materials used (optional)
              </Label>
              <Input
                id="materials-used"
                value={materialsUsed}
                onChange={(e) => setMaterialsUsed(e.target.value)}
                placeholder="e.g. 2 bags cold-mix asphalt"
                className="min-h-[44px] text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="time-spent">
                Time spent in minutes (optional)
              </Label>
              <Input
                id="time-spent"
                type="number"
                min={1}
                inputMode="numeric"
                value={timeSpent}
                onChange={(e) => setTimeSpent(e.target.value)}
                placeholder="e.g. 45"
                className="min-h-[44px] text-base"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="min-h-[44px] w-full"
          >
            {pending ? "Submitting repair..." : "Submit repair for admin review"}
          </Button>
        </form>
      ) : null}

      {/* Sticky mobile bottom action bar */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:static sm:rounded-[4px] sm:border sm:p-4">
        {canStart ? (
          <Button
            type="button"
            onClick={handleStart}
            disabled={pending}
            className="min-h-[44px] w-full"
          >
            {pending ? "Starting..." : "Start work"}
          </Button>
        ) : null}
        {canComplete && !showCompleteForm ? (
          <Button
            type="button"
            onClick={() => setShowCompleteForm(true)}
            className="min-h-[44px] w-full"
          >
            Mark as fixed
          </Button>
        ) : null}
      </div>
    </div>
  );
}
