"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { ACCEPTED_PHOTO_TYPES, MAX_PHOTO_SIZE_MB } from "@/lib/constants";
import { formatFileSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans, Tx } from "@/lib/i18n/T";

interface Props {
  value: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  label?: string;
}

export function validatePhoto(file: File): string | null {
  if (file.size === 0) return "The photo file is empty.";
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) return "Use a JPG or PNG photo.";
  if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) return `Photo is larger than ${MAX_PHOTO_SIZE_MB} MB. Try a smaller one.`;
  return null;
}

export function PhotoUpload({ value, onChange, error, label = "Photo" }: Props) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const preview = useMemo(() => (value ? URL.createObjectURL(value) : null), [value]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function handle(file?: File) {
    if (!file) return;
    const problem = validatePhoto(file);
    setLocalError(problem);
    onChange(problem ? null : file);
    if (inputRef.current) inputRef.current.value = "";
  }

  const message = localError ?? error;

  return (
    <div>
      <input ref={inputRef} type="file" accept={ACCEPTED_PHOTO_TYPES.join(",")} className="sr-only" aria-label={`${label} file`} tabIndex={-1} onChange={(e) => handle(e.target.files?.[0])} />
      {value && preview ? (
        <div className="flex flex-col gap-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={t("Selected photo preview")} className="h-44 w-full rounded-xl object-cover sm:w-56" />
          <div className="flex flex-col justify-center gap-3">
            <div>
              <p className="font-bold">{value.name}</p>
              <p className="text-small font-normal text-muted">{formatFileSize(value.size)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" leftIcon={<Upload className="size-4" />} onClick={() => inputRef.current?.click()}><T>{"Replace Photo"}</T></Button>
              <Button variant="dangerOutline" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={() => { onChange(null); setLocalError(null); }}><T>{"Remove Photo"}</T></Button>
            </div>
            <p className="text-small font-normal text-muted"><Trans text="JPG or PNG, up to {size} MB." parts={{ size: MAX_PHOTO_SIZE_MB }} /></p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files?.[0]); }}
          className={cn(
            "flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-10 text-center",
            message ? "border-status-rejected/60 bg-status-rejected/5" : dragging ? "border-link bg-link/5" : "border-line bg-paper/50",
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white shadow-sm"><Camera className="size-5" aria-hidden /></span>
          <p className="mt-3 text-sm font-bold"><T>{"Drag a photo here, or"}</T></p>
          <Button variant="outline" size="sm" className="mt-2" leftIcon={<Upload className="size-4" />} onClick={() => inputRef.current?.click()}><T>{"Upload Photo"}</T></Button>
          <p className="mt-3 text-small font-normal text-muted"><Trans text="JPG or PNG, up to {size} MB." parts={{ size: MAX_PHOTO_SIZE_MB }} /></p>
        </div>
      )}
      {message && <p role="alert" className="mt-2 flex items-center gap-1.5 text-small text-status-rejected"><AlertTriangle className="size-3.5" aria-hidden /> <Tx>{message}</Tx></p>}
    </div>
  );
}
