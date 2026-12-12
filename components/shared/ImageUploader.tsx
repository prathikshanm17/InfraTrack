"use client";

import * as React from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TARGET_BYTES = 1024 * 1024;
const MAX_DIMENSION = 1600;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

async function compressImageFile(file: File): Promise<File> {
  if (file.type === "image/gif" || file.size <= TARGET_BYTES) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const nextName = file.name.replace(/\.[^.]+$/, ".jpg");
          resolve(new File([blob], nextName, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.82
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export function ImageUploader({
  files,
  onChange,
  maxFiles = 4,
  label = "Attach photos",
  helperText = "Up to 4 images (compressed under 1 MB, max 5 MB each).",
  className,
}: {
  files: File[];
  onChange: (nextFiles: File[]) => void;
  maxFiles?: number;
  label?: string;
  helperText?: string;
  className?: string;
}) {
  const galleryInputId = React.useId();
  const cameraInputId = React.useId();
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState<string | null>(null);
  const [previews, setPreviews] = React.useState<string[]>([]);

  React.useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (files.length + selected.length > maxFiles) {
      setError(`You can upload at most ${maxFiles} photos.`);
      return;
    }

    const processed: File[] = [];
    for (let i = 0; i < selected.length; i++) {
      const file = selected[i];
      if (!ALLOWED_TYPES.has(file.type)) {
        setProcessing(null);
        setError(
          `Unsupported file type: ${file.name}. Use JPG, PNG, WebP, or GIF.`
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setProcessing(null);
        setError(`${file.name} exceeds the 5 MB size limit.`);
        return;
      }
      setProcessing(`Preparing photo ${i + 1} of ${selected.length}...`);
      const compressed = await compressImageFile(file);
      processed.push(compressed);
    }

    setProcessing(null);
    onChange([...files, ...processed]);
  }

  function removeAt(index: number) {
    setError(null);
    onChange(files.filter((_, idx) => idx !== index));
  }

  const atLimit = files.length >= maxFiles;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <span className="font-mono text-xs text-muted-foreground">
          {files.length}/{maxFiles}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          asChild
          className={cn(atLimit && "pointer-events-none opacity-50")}
        >
          <label htmlFor={cameraInputId} className="cursor-pointer">
            <Camera className="h-4 w-4" strokeWidth={1.75} />
            <span>Take photo</span>
          </label>
        </Button>

        <Button
          type="button"
          variant="outline"
          asChild
          className={cn(atLimit && "pointer-events-none opacity-50")}
        >
          <label htmlFor={galleryInputId} className="cursor-pointer">
            <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
            <span>Choose from gallery</span>
          </label>
        </Button>
      </div>

      <input
        id={cameraInputId}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        disabled={atLimit}
        onChange={handleFileChange}
        className="sr-only"
      />
      <input
        id={galleryInputId}
        type="file"
        accept="image/*"
        multiple
        disabled={atLimit}
        onChange={handleFileChange}
        className="sr-only"
      />

      <p className="text-xs text-muted-foreground">{helperText}</p>

      {processing ? (
        <p role="status" className="text-xs font-medium text-primary">
          {processing}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {previews.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {previews.map((url, idx) => (
            <div
              key={`${files[idx]?.name ?? idx}-${idx}`}
              className="relative aspect-square overflow-hidden rounded-[4px] border border-border bg-secondary"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Selected photo ${idx + 1}: ${files[idx]?.name ?? "upload"}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-1 left-1 rounded-[4px] bg-foreground/80 px-1.5 py-0.5 font-mono text-[10px] text-background">
                {Math.max(1, Math.round((files[idx]?.size ?? 0) / 1024))} KB
              </span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${files[idx]?.name ?? "photo"}`}
                className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-[4px] border border-border bg-card/95 text-foreground hover:bg-card"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
