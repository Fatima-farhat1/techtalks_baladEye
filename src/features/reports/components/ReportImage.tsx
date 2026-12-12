import Image from "next/image";
import { CategoryIcon } from "./Icon";
import { sized } from "@/lib/photo";
import { reportTitle } from "../lib/format";
import type { PublicReport } from "../types";

/** Smallest stored copy that still looks sharp for the slot the image fills. */
function widthFor(sizes: string): 160 | 480 | 960 {
  if (sizes === "74px") return 160;
  return /^(\(min-width: 1024px\) 400px|300px)/.test(sizes) || sizes.endsWith("300px") ? 480 : 960;
}

/**
 * Report photo, or a neutral striped placeholder when the report has no photo.
 * The parent must be `relative` and sized.
 *
 * Uploaded photos come from /api and are served unoptimized: the image optimizer
 * sends no cookie (private photos would fail) and would cache unpublished ones.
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
        src={sized(report.imageUrl, widthFor(sizes))!}
        alt={reportTitle(report)}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={report.imageUrl.startsWith("/api/")}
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
