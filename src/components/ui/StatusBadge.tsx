import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ReportStatus } from "@/types";
import { T } from "@/lib/i18n/T";

/** Dot + label so status never relies on colour alone. */
export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", meta.bg, meta.text, className)}>
      <span className={cn("size-1.5 rounded-full", meta.dot)} aria-hidden />
      <T>{meta.label}</T>
    </span>
  );
}
