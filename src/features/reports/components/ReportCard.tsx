"use client";

import Link from "next/link";
import { CATEGORY_META } from "../constants";
import { reportTitle } from "../lib/format";
import type { PublicReport } from "../types";
import { CategoryIcon, Icon } from "./Icon";
import { ReportImage } from "./ReportImage";
import { useReportHref } from "./ReportPreview";
import { StatusPill } from "./StatusPill";
import { T, LocalDate } from "@/lib/i18n/T";
import { TranslatedText } from "@/components/reports/TranslatedText";

/**
 * Report card (design system "Report card"): photo with the status badge on
 * it, category + #ID row, bold title, location, then date + outlined
 * "View Details" button. The whole card links to the details page.
 */
export function ReportCard({ report }: { report: PublicReport }) {
  const hrefFor = useReportHref();
  return (
    <li className="min-w-0 [contain-intrinsic-size:auto_330px] [content-visibility:auto]">
      <article className="flex h-full flex-col overflow-hidden rounded-[var(--r)] border border-[color:var(--line)] bg-[color:var(--surface)] transition-shadow duration-150 hover:[box-shadow:var(--shadow)]">
        <Link
          href={hrefFor(report.id)}
          aria-label={reportTitle(report)}
          className="relative block aspect-[16/9] w-full overflow-hidden bg-[color:var(--sage)]"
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
              <T>{CATEGORY_META[report.category].label}</T>
            </span>
            <span className="font-mono text-[12.5px] font-normal text-[color:var(--muted)]">
              #{report.id.toUpperCase()}
            </span>
          </p>
          <h3 className="text-[16.5px] font-bold leading-snug">
            <TranslatedText reportId={report.id} field="title">{reportTitle(report)}</TranslatedText>
          </h3>
          <p className="flex items-start gap-1.5 text-[13.5px] text-[color:var(--muted)]">
            <Icon name="pin" size={15} className="mt-[3px] shrink-0" />
            <span className="min-w-0">
              <TranslatedText reportId={report.id} field="location">{report.locationName}</TranslatedText>, <T>{report.city}</T>
            </span>
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[13px] text-[color:var(--muted)]">
            <span><LocalDate iso={report.submittedAt} /></span>
            <Link
              href={hrefFor(report.id)}
              className="rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-3.5 py-1.5 text-[13.5px] font-semibold text-[color:var(--ink)] hover:border-[color:var(--ink)]"
            >
              <T>{"View Details"}</T>
            </Link>
          </div>
        </div>
      </article>
    </li>
  );
}
