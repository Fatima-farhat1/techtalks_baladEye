"use client";

import Link from "next/link";
import { CATEGORY_META } from "../constants";
import { reportTitle } from "../lib/format";
import type { PublicReport } from "../types";
import { CategoryIcon } from "./Icon";
import { useReportHref } from "./ReportPreview";
import { ReportImage } from "./ReportImage";
import { StatusPill } from "./StatusPill";
import { TranslatedText } from "@/components/reports/TranslatedText";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";

/**
 * One row of the side list in map view: thumbnail, category + status badge,
 * bold title, "street · date". The selected row gets the orange left rule and
 * tint from the design. Selecting a row focuses its marker on the map; when
 * the map is unavailable the row is a plain link to the details page.
 */
export function ReportListItem({
  report,
  selected,
  asLink,
  onSelect,
  registerRef,
}: {
  report: PublicReport;
  selected: boolean;
  asLink: boolean;
  onSelect: (id: string) => void;
  registerRef: (id: string, el: HTMLLIElement | null) => void;
}) {
  const hrefFor = useReportHref();
  const { t } = useLanguage();
  const body = (
    <>
      <span className="relative block h-[54px] w-[74px] shrink-0 overflow-hidden rounded-[6px] bg-[color:var(--sage)]">
        <ReportImage report={report} sizes="74px" iconSize={22} />
      </span>
      <span className="block min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2 text-[12.5px] font-semibold">
          <span className="flex min-w-0 items-center gap-1.5">
            <CategoryIcon category={report.category} size={14} />
            <span className="truncate"><T>{CATEGORY_META[report.category].label}</T></span>
          </span>
          <StatusPill status={report.status} className="shrink-0 !px-2 !py-0.5 !text-[12px]" />
        </span>
        <span className="mt-1 block text-[14.5px] font-bold leading-snug">
          <TranslatedText reportId={report.id} field="title">{reportTitle(report)}</TranslatedText>
        </span>
        <span className="mt-0.5 block text-[12.5px] text-[color:var(--muted)]">
          <TranslatedText reportId={report.id} field="location">{report.locationName}</TranslatedText> · <LocalDate iso={report.submittedAt} />
        </span>
      </span>
    </>
  );

  const base =
    "flex w-full items-start gap-3 border-b border-l-[3px] border-b-[color:var(--line)] px-4 py-3.5 text-left transition-colors";
  const state = selected
    ? "border-l-[color:var(--terra)] bg-[#FDF3EE]"
    : "border-l-transparent bg-[color:var(--surface)] hover:bg-[color:var(--bg)]";

  return (
    <li ref={(el) => registerRef(report.id, el)}>
      {asLink ? (
        <Link href={hrefFor(report.id)} className={`${base} ${state}`}>
          {body}
        </Link>
      ) : (
        <button
          type="button"
          aria-pressed={selected}
          aria-label={`${t("Show on map:")} ${reportTitle(report)}`}
          onClick={() => onSelect(report.id)}
          className={`${base} ${state}`}
        >
          {body}
        </button>
      )}
    </li>
  );
}
