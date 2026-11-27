import Link from "next/link";
import { CATEGORY_META } from "../constants";
import { formatDate, reportTitle } from "../lib/format";
import type { PublicReport } from "../types";
import { CategoryIcon, Icon } from "./Icon";
import { ReportImage } from "./ReportImage";
import { reportHref } from "./ReportPreview";
import { StatusPill } from "./StatusPill";

/**
 * Report card (design system "Report card"): photo with the status badge on
 * it, category + #ID row, bold title, location, then date + outlined
 * "View Details" button. The whole card links to the details page.
 */
export function ReportCard({ report }: { report: PublicReport }) {
  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col overflow-hidden rounded-(--r) border border-(--line) bg-(--surface) transition-shadow duration-150 hover:shadow-(--shadow)">
        <Link
          href={reportHref(report.id)}
          aria-label={reportTitle(report)}
          className="relative block aspect-[16/9] w-full overflow-hidden bg-(--sage)"
        >
          <ReportImage
            report={report}
            sizes="(min-width: 1024px) 400px, (min-width: 600px) 50vw, 100vw"
          />
          <StatusPill
            status={report.status}
            className="absolute left-3 top-3 shadow-[0_1px_3px_rgba(0,0,0,.12)]"
          />
        </Link>
        <div className="flex flex-1 flex-col gap-1.5 px-4 pb-4 pt-3.5">
          <p className="flex items-center justify-between gap-2 text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <CategoryIcon category={report.category} size={15} />
              {CATEGORY_META[report.category].label}
            </span>
            <span className="font-mono text-[12.5px] font-normal text-(--muted)">
              #{report.id.toUpperCase()}
            </span>
          </p>
          <h3 className="text-[16.5px] font-bold leading-snug">{reportTitle(report)}</h3>
          <p className="flex items-start gap-1.5 text-[13.5px] text-(--muted)">
            <Icon name="pin" size={15} className="mt-[3px] shrink-0" />
            <span className="min-w-0">
              {report.locationName}, {report.city}
            </span>
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[13px] text-(--muted)">
            <span>{formatDate(report.submittedAt)}</span>
            <Link
              href={reportHref(report.id)}
              className="rounded-(--r-sm) border border-(--line) bg-(--surface) px-3.5 py-1.5 text-[13.5px] font-semibold text-(--ink) hover:border-(--ink)"
            >
              View Details
            </Link>
          </div>
        </div>
      </article>
    </li>
  );
}
