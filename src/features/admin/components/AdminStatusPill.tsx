import type { ReportStatus } from "@/features/reports/types";

const META: Record<ReportStatus, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-(--neutral-soft) text-(--neutral-ink)" },
  under_review: { label: "Under Review", cls: "bg-[#E4EDFB] text-(--info)" },
  approved: { label: "Approved", cls: "bg-(--teal-soft) text-(--teal)" },
  in_progress: { label: "In Progress", cls: "bg-(--amber-soft) text-(--amber-ink)" },
  resolved: { label: "Resolved", cls: "bg-(--green-soft) text-(--green-ink)" },
  rejected: { label: "Rejected", cls: "bg-(--red-soft) text-(--red)" },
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
      {m.label}
    </span>
  );
}
