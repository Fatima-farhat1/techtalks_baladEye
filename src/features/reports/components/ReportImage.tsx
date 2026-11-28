import Image from "next/image";
import { CategoryIcon } from "./Icon";
import { reportTitle } from "../lib/format";
import type { PublicReport } from "../types";

/**
 * Report photo, or a neutral striped placeholder when the report has no photo.
 * The parent must be `relative` and sized.
 *
 * NOTE: remote photo URLs from the backend need `images.remotePatterns` in
 * next.config.ts (local /public images work as-is).
 */
export function ReportImage({
  report,
  sizes,
  iconSize = 44,
  priority = false,
}: {
  report: { imageUrl: string | null; category: PublicReport["category"]; title?: string };
  sizes: string;
  iconSize?: number;
  priority?: boolean;
}) {
  if (report.imageUrl) {
    return (
      <Image
        src={report.imageUrl}
        alt={reportTitle(report)}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={`${reportTitle(report)} (no photo available)`}
      className="grid size-full place-items-center bg-[color:var(--sage)] text-[color:var(--muted)]"
      style={{
        backgroundImage:
          "repeating-linear-gradient(135deg, transparent 0 14px, rgba(18,35,63,.04) 14px 15px)",
      }}
    >
      <CategoryIcon category={report.category} size={iconSize} className="opacity-70" />
    </div>
  );
}
