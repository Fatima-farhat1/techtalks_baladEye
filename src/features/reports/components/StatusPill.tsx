import { STATUS_META } from "../constants";
import type { PublicReportStatus } from "../types";
import { T } from "@/lib/i18n/T";

/** Design-system status badge: rounded, soft background, coloured dot + label. */
export function StatusPill({
  status,
  className = "",
}: {
  status: PublicReportStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${meta.pill} ${className}`}
    >
      <span aria-hidden="true" className="size-[7px] rounded-full bg-current" />
      <T>{meta.label}</T>
    </span>
  );
}
