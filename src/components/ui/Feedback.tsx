import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, Inbox, Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { T } from "@/lib/i18n/T";

/* ---------- Loading ---------- */

export function Spinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 className={cn("size-4 animate-spin text-muted", className)} aria-hidden />
      <span className="sr-only"><T>{label}</T></span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-line/70", className)} aria-hidden />;
}

/** Skeleton list matching the report-row layout, e.g. while My Reports loads. */
export function LoadingState({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite">
      <div className="mb-4 flex items-center gap-2 text-small font-normal text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        <T>{label}</T>
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-4">
            <Skeleton className="h-16 w-24 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="hidden h-7 w-24 rounded-full sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Empty ---------- */

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children?: ReactNode; // action buttons
  className?: string;
}

export function EmptyState({ title, description, icon: Icon = Inbox, children, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <span className="flex size-20 items-center justify-center rounded-full bg-line/60 text-muted">
        <Icon className="size-8" aria-hidden />
      </span>
      <h3 className="mt-5 text-h2 text-ink"><T>{title}</T></h3>
      {description && <p className="mt-2 max-w-sm text-sm font-normal text-muted"><T>{description}</T></p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

/* ---------- Error ---------- */

interface ErrorMessageProps {
  title: string;
  message?: ReactNode;
  onRetry?: () => void;
  className?: string;
}

/** Inline banner for form-level and page-level errors. */
export function ErrorMessage({ title, message, onRetry, className }: ErrorMessageProps) {
  return (
    <div role="alert" className={cn("flex gap-3 rounded-xl bg-status-rejected/10 p-4 text-status-rejected-text", className)}>
      <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex-1 text-sm">
        <p className="font-semibold"><T>{title}</T></p>
        {message && <div className="mt-0.5 font-normal">{typeof message === "string" ? <T>{message}</T> : message}</div>}
        {onRetry && (
          <Button variant="dangerOutline" size="xs" className="mt-3" onClick={onRetry}>
            <T>{"Try again"}</T>
          </Button>
        )}
      </div>
    </div>
  );
}

/* ---------- Notice (success / info) ---------- */

export function Notice({ variant = "success", title, message, className }: { variant?: "success" | "info"; title: string; message?: ReactNode; className?: string }) {
  const Icon = variant === "success" ? CheckCircle2 : Info;
  return (
    <div
      role="status"
      className={cn(
        "flex gap-3 rounded-xl p-4 text-sm",
        variant === "success" ? "bg-status-resolved/10 text-status-resolved-text" : "bg-status-review/10 text-status-review-text",
        className,
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold"><T>{title}</T></p>
        {message && <p className="mt-0.5 font-normal">{typeof message === "string" ? <T>{message}</T> : message}</p>}
      </div>
    </div>
  );
}
