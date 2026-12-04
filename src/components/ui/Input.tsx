"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes } from "react";
import { AlertTriangle, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { Tx } from "@/lib/i18n/T";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: LucideIcon;
}

/** Works with React Hook Form: <Input {...register("email")} error={errors.email?.message} /> */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, icon: Icon, type = "text", className, id, disabled, ...props },
  ref,
) {
  const { t } = useLanguage();
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  const isPassword = type === "password";
  const [visible, setVisible] = useState(false);

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-ink">
          <Tx>{label}</Tx>
        </label>
      )}
      <div
        className={cn(
          "flex h-12 items-center gap-2.5 rounded-lg border bg-white px-3.5 transition-shadow",
          "focus-within:border-link focus-within:ring-4 focus-within:ring-link/15",
          error && "border-status-rejected ring-4 ring-status-rejected/10 focus-within:border-status-rejected focus-within:ring-status-rejected/10",
          !error && "border-line",
          disabled && "bg-line/50",
        )}
      >
        {Icon && <Icon className="size-[18px] shrink-0 text-muted" aria-hidden />}
        <input
          ref={ref}
          id={inputId}
          type={isPassword && visible ? "text" : type}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted/70 focus-visible:ring-0 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:text-muted"
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            className="flex items-center gap-1.5 rounded text-small text-muted hover:text-ink"
          >
            {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            {visible ? t("Hide") : t("Show")}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-small text-status-rejected">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <Tx>{error}</Tx>
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-small font-normal text-muted">
          <Tx>{hint}</Tx>
        </p>
      ) : null}
    </div>
  );
});
