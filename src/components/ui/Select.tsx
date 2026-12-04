"use client";

import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { AlertTriangle, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tx } from "@/lib/i18n/T";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  icon?: LucideIcon;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, icon: Icon, className, id, children, ...props }, ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={className}>
      {label && <label htmlFor={selectId} className="mb-1.5 block text-sm font-semibold"><Tx>{label}</Tx></label>}
      <div
        className={cn(
          "relative flex h-12 items-center rounded-lg border bg-white focus-within:border-link focus-within:ring-4 focus-within:ring-link/15",
          error ? "border-status-rejected ring-4 ring-status-rejected/10" : "border-line",
        )}
      >
        {Icon && <Icon className="pointer-events-none absolute left-3.5 size-[18px] text-muted" aria-hidden />}
        <select
          ref={ref} id={selectId} aria-invalid={!!error} aria-describedby={error ? `${selectId}-error` : undefined}
          className={cn("h-full w-full appearance-none rounded-lg bg-transparent pr-10 text-body text-ink outline-none focus-visible:ring-0 focus-visible:ring-offset-0", Icon ? "pl-11" : "pl-3.5")}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 size-4 text-muted" aria-hidden />
      </div>
      {error && (
        <p id={`${selectId}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-small text-status-rejected">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> <Tx>{error}</Tx>
        </p>
      )}
    </div>
  );
});
