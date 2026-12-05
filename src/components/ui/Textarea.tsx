"use client";

import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tx } from "@/lib/i18n/T";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  counter?: { current: number; max: number };
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, counter, className, id, rows = 5, ...props }, ref,
) {
  const autoId = useId();
  const textId = id ?? autoId;
  return (
    <div className={className}>
      {label && <label htmlFor={textId} className="mb-1.5 block text-sm font-semibold"><Tx>{label}</Tx></label>}
      <textarea
        ref={ref} id={textId} rows={rows} aria-invalid={!!error}
        aria-describedby={error ? `${textId}-error` : undefined}
        className={cn(
          "w-full resize-y rounded-lg border bg-white p-3.5 text-body text-ink placeholder:text-muted/70",
          "focus:border-link focus:outline-none focus:ring-4 focus:ring-link/15",
          error ? "border-status-rejected ring-4 ring-status-rejected/10 focus:border-status-rejected" : "border-line",
        )}
        {...props}
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-small font-normal text-muted">
        {error ? (
          <p id={`${textId}-error`} role="alert" className="flex items-center gap-1.5 text-status-rejected">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> <Tx>{error}</Tx>
          </p>
        ) : <p><Tx>{hint}</Tx></p>}
        {counter && <p className="shrink-0">{counter.current} / {counter.max}</p>}
      </div>
    </div>
  );
});
