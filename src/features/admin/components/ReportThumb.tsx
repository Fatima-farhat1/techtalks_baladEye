import { ReportImage } from "@/features/reports/components/ReportImage";
import type { AdminReport } from "../types";

/** Small square photo used in tables and lists. */
export function ReportThumb({ report, size = 64 }: { report: AdminReport; size?: number }) {
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-[8px] bg-[color:var(--sage)]"
      style={{ width: size, height: size * 0.82 }}
    >
      <ReportImage report={report} sizes={`${size}px`} iconSize={Math.round(size * 0.35)} />
    </span>
  );
}
