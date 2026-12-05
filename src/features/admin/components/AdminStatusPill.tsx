import type { ReportStatus } from "@/features/reports/types";
import { T } from "@/lib/i18n/T";

const META: Record<ReportStatus, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-[color:var(--neutral-soft)] text-[color:var(--neutral-ink)]" },
  under_review: { label: "Under Review", cls: "bg-[#E4EDFB] text-[color:var(--info)]" },
  approved: { label: "Approved", cls: "bg-[color:var(--teal-soft)] text-[color:var(--teal)]" },
  in_progress: { label: "In Progress", cls: "bg-[color:var(--amber-soft)] text-[color:var(--amber-ink)]" },
  resolved: { label: "Resolved", cls: "bg-[color:var(--green-soft)] text-[color:var(--green-ink)]" },
  rejected: { label: "Rejected", cls: "bg-[color:var(--red-soft)] text-[color:var(--red)]" },
};

export const statusLabel = (s: ReportStatus) => META[s].label;

/** Status badge for ALL statuses (the public one only knows the public three). */
export function AdminStatusPill({
  status,
  className = "",
}: {
  status: ReportStatus;
  className?: string;
}) {
  const m = META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${m.cls} ${className}`}
    >
      <span aria-hidden="true" className="size-[7px] rounded-full bg-current" />
      <T>{m.label}</T>
    </span>
  );
}
