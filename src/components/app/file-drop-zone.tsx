"use client";

import { useEffect, useRef, useState } from "react";
import { UploadCloud, X, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileDropZoneProps {
  accept: string;
  maxSizeMb: number;
  hint: string;
  file: File | null;
  onFile: (file: File | null) => void;
  onInvalid: (message: string) => void;
  /** Render an actual image thumbnail instead of just the filename (for screenshot/image sources). */
  imagePreview?: boolean;
}

export function FileDropZone({
  accept,
  maxSizeMb,
  hint,
  file,
  onFile,
  onInvalid,
  imagePreview = false,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    // Syncs React state with the browser's object-URL store; the URL must be revoked
    // on cleanup, which only an effect can guarantee.
    if (!imagePreview || !file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, imagePreview]);

  function validateAndSet(candidate: File | null) {
    if (!candidate) {
      onFile(null);
      return;
    }
    const extensions = accept.split(",").map((e) => e.trim().toLowerCase());
    const name = candidate.name.toLowerCase();
    const matchesType = extensions.some((ext) => name.endsWith(ext));
    if (!matchesType) {
      onInvalid(`Unsupported file type. Accepted: ${accept}`);
      return;
    }
    if (candidate.size > maxSizeMb * 1024 * 1024) {
      onInvalid(`File is too large. Maximum size is ${maxSizeMb}MB.`);
      return;
    }
    onFile(candidate);
  }

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
        {imagePreview && previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimizable remote asset
          <img
            src={previewUrl}
            alt={`Preview of ${file.name}`}
            className="h-10 w-10 shrink-0 rounded-md border border-border object-cover"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
          <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Replace file"
          title="Replace file"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => validateAndSet(null)}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Remove file"
        >
          <X className="h-4 w-4" />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => validateAndSet(e.target.files?.[0] ?? null)}
        />
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        validateAndSet(e.dataTransfer.files?.[0] ?? null);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed px-4 py-8 text-center transition-colors",
        dragging ? "border-primary bg-accent/50" : "border-border bg-background hover:border-primary/40"
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <UploadCloud className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <p className="text-sm text-foreground">
        Drag a file here, or <span className="font-medium text-primary">browse</span>
      </p>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => validateAndSet(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
