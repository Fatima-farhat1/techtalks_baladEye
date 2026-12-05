"use client";

import { createContext, useContext } from "react";
import Link from "next/link";
import { CATEGORY_META } from "../constants";
import { reportTitle } from "../lib/format";
import type { PublicReport } from "../types";
import { CategoryIcon, Icon } from "./Icon";
import { ReportImage } from "./ReportImage";
import { StatusPill } from "./StatusPill";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";
import { TranslatedText } from "@/components/reports/TranslatedText";

/** Public report details route. Default link used by cards, rows and the popup. */
export const reportHref = (id: string) => `/explore/${encodeURIComponent(id)}`;

/** Lets other areas (admin, municipality) point "View Details" at their own pages. */
export const ReportLinkContext = createContext<(id: string) => string>(reportHref);
export const useReportHref = () => useContext(ReportLinkContext);

/** Popup shown when a marker is selected (design: photo, category, status, View Details + Directions). */
export function ReportPreview({
  report,
  onClose,
}: {
  report: PublicReport;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const hrefFor = useReportHref();
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${report.latitude},${report.longitude}`;
  return (
    <article className="w-[min(300px,calc(100vw-96px))] overflow-hidden rounded-[var(--r)] bg-[color:var(--surface)] text-[color:var(--ink)]">
      <div className="relative aspect-[16/9] overflow-hidden bg-[color:var(--sage)]">
        <ReportImage report={report} sizes="300px" iconSize={40} />
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close preview")}
          className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-white text-[color:var(--ink)] shadow-[0_1px_3px_rgba(0,0,0,.25)] hover:bg-[color:var(--bg)]"
        >
          <Icon name="x" size={14} />
        </button>
      </div>
      <div className="flex flex-col gap-1.5 p-4">
        <p className="flex items-center justify-between gap-2 text-[13px] font-semibold">
          <span className="flex items-center gap-1.5">
            <CategoryIcon category={report.category} size={15} />
            {t(CATEGORY_META[report.category].label)}
          </span>
          <StatusPill status={report.status} />
        </p>
        <h3 className="text-[16.5px] font-bold leading-snug">
          <TranslatedText reportId={report.id} field="title">{reportTitle(report)}</TranslatedText>
        </h3>
        <p className="flex items-start gap-1.5 text-[13px] text-[color:var(--muted)]">
          <Icon name="pin" size={14} className="mt-0.5 shrink-0" />
          <span>
            <TranslatedText reportId={report.id} field="location">{report.locationName}</TranslatedText>, {t(report.city)} · <LocalDate iso={report.submittedAt} />
          </span>
        </p>
        <p className="line-clamp-2 text-[13.5px] leading-snug text-[color:var(--muted)]">
          <TranslatedText reportId={report.id} field="description">{report.description}</TranslatedText>
        </p>
        <div className="mt-2 flex gap-2">
          <Link
            href={hrefFor(report.id)}
            className="flex-1 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-3 py-2.5 text-center text-[14px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358]"
          >
            <T>{"View Details"}</T>
          </Link>
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-3 py-2.5 text-[14px] font-semibold hover:border-[color:var(--ink)]"
          >
            <Icon name="map" size={15} />
            <T>{"Directions"}</T>
          </a>
        </div>
      </div>
    </article>
  );
}
