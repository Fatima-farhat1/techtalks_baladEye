"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tx } from "@/lib/i18n/T";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  error?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, error, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="flex cursor-pointer items-center gap-2.5 text-sm font-normal text-ink">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn("size-[18px] shrink-0 cursor-pointer rounded accent-ink", error && "outline outline-2 outline-status-rejected")}
          {...props}
        />
        <span><Tx>{label}</Tx></span>
      </label>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-small text-status-rejected">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <Tx>{error}</Tx>
        </p>
      )}
    </div>
  );
});
