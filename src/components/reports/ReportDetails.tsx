"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { Card, CardTitle, ErrorMessage, StatusBadge } from "@/components/ui";
import { CATEGORY_META } from "@/lib/constants";
import { formatCoords, } from "@/lib/format";
import type { Report } from "@/types";
import { RatingPanel } from "./RatingPanel";
import { ReportThumb } from "./ReportThumb";
import { StatusTimeline } from "./StatusTimeline";
import { TranslatedText } from "./TranslatedText";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";

interface Props {
  report: Report;
  backHref: string;
  backLabel: string;
  sample?: boolean;
  children?: ReactNode; // extra panels (e.g. municipality actions)
}

export function ReportDetails({ report, backHref, backLabel, sample = false, children }: Props) {
  const category = CATEGORY_META[report.category];
  const { t } = useLanguage();
  return (
    <div className="container-page py-8">
      <nav aria-label={t("Breadcrumb")} className="flex items-center gap-2 text-sm font-normal text-muted">
        <Link href={backHref} className="hover:text-ink">{t(backLabel)}</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-ink">{report.code}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-muted"><category.icon className="size-4" aria-hidden /> {t(category.label)} · #{report.code}</p>
          <h1 className="mt-1 text-h1"><TranslatedText reportId={report.id} field="title" sample={sample}>{report.title}</TranslatedText></h1>
        </div>
        <StatusBadge status={report.status} className="text-sm" />
      </div>

      {report.status === "rejected" && report.rejectionReason && (
        <ErrorMessage className="mt-5" title="This report was rejected" message={report.rejection ? <>{t(report.rejection.reason)}{report.rejection.message && <>. <TranslatedText reportId={report.id} field="rejection">{report.rejection.message}</TranslatedText></>}</> : report.rejectionReason} />
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card padding="none" className="overflow-hidden">
            <ReportThumb report={report} className="h-64 w-full rounded-none sm:h-80" />
            <div className="space-y-5 p-6">
              <div>
                <h2 className="text-small text-muted"><T>{"Description"}</T></h2>
                <p className="mt-1 text-body"><TranslatedText reportId={report.id} field="description" sample={sample}>{report.description}</TranslatedText></p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h2 className="text-small text-muted"><T>{"Location"}</T></h2>
                  <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold"><MapPin className="mt-0.5 size-4 shrink-0 text-cone" aria-hidden /> <TranslatedText reportId={report.id} field="address" sample={sample}>{report.address}</TranslatedText></p>
                  <p className="mt-0.5 pl-5.5 font-mono text-small font-normal text-muted">{formatCoords(report.latitude, report.longitude)}</p>
                </div>
                <div>
                  <h2 className="text-small text-muted"><T>{"Submitted"}</T></h2>
                  <p className="mt-1 text-sm font-semibold"><LocalDate iso={report.submittedAt} /></p>
                </div>
              </div>
            </div>
          </Card>
          {children}
          {report.status === "resolved" && <RatingPanel reportId={report.id} />}
        </div>

        <Card className="h-fit">
          <CardTitle className="mb-5"><T>{"Status history"}</T></CardTitle>
          <StatusTimeline history={report.history} status={report.status} />
        </Card>
      </div>
    </div>
  );
}
