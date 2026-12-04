"use client";

import { TranslatedText } from "@/components/reports/TranslatedText";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Eye, Plus, Shield, Upload } from "lucide-react";
import { ReportThumb } from "@/components/reports/ReportThumb";
import { buttonStyles, Card, CategoryIcon, ErrorMessage, LoadingState, StatusBadge } from "@/components/ui";
import { getReport } from "@/lib/api/reports";
import { CATEGORY_META } from "@/lib/constants";
import { } from "@/lib/format";
import { useAsync } from "@/lib/hooks/useAsync";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

const STEPS = [{ label: "Pending", icon: Upload }, { label: "Under Review", icon: Shield }, { label: "Approved", icon: Eye }, { label: "Resolved", icon: Check }];

export default function SubmittedPage() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const { data: report, loading, error, reload } = useAsync(() => getReport(id), [id]);

  if (loading) return <div className="container-page py-10"><LoadingState rows={1} /></div>;
  if (error || !report) return <div className="container-page py-10"><ErrorMessage title={t("We couldn't load your report.")} message={error ?? undefined} onRetry={reload} /></div>;

  return (
    <div className="container-page py-10">
      <Card className="mx-auto max-w-3xl text-center sm:p-10">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-status-resolved/10 text-status-resolved"><Check className="size-9" aria-hidden /></span>
        <h1 className="mt-6 text-h1"><T>{"Report submitted, thank you"}</T></h1>
        <p className="mx-auto mt-3 max-w-xl text-body font-normal text-muted">
          <Trans
            text="Your report {code} is now {status}. A BaladEye moderator will review it, usually within 48 hours, before it appears on the public map. We'll notify you when the status changes."
            parts={{ code: <strong className="text-ink">#{report.code}</strong>, status: <strong className="text-ink">{t("Pending")}</strong> }}
          />
        </p>

        <div className="mt-6 flex items-center gap-4 rounded-xl border border-line bg-paper p-4 text-left">
          <ReportThumb report={report} className="h-16 w-20" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-small font-semibold"><CategoryIcon category={report.category} size="sm" className="bg-transparent" />{t(CATEGORY_META[report.category].label)}</p>
            <p className="font-semibold">{report.title}</p>
            <p className="text-small font-normal text-muted"><TranslatedText reportId={report.id} field="address">{report.address}</TranslatedText> · <LocalDate iso={report.submittedAt} /></p>
          </div>
          <StatusBadge status={report.status} className="hidden sm:inline-flex" />
        </div>

        <ol className="mt-6 flex items-start justify-between gap-2" aria-label={t("What happens next")}>
          {STEPS.map(({ label, icon: Icon }, i) => (
            <li key={label} className="flex flex-1 flex-col items-center gap-2 text-xs">
              <span className={cn("flex size-9 items-center justify-center rounded-full", i === 0 ? "bg-ink text-white" : "bg-line text-muted")}><Icon className="size-4" aria-hidden /></span>
              <span className={cn("font-semibold", i === 0 ? "text-ink" : "text-muted")}>{t(label)}</span>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={`/report/${report.id}`} className={buttonStyles({ variant: "secondary" })}><T>{"View My Report"}</T></Link>
          <Link href="/dashboard" className={buttonStyles({ variant: "outline" })}><T>{"Back to Dashboard"}</T></Link>
          <Link href="/report/new" className={buttonStyles({ variant: "ghost" })}><Plus className="size-4" aria-hidden /> <T>{"Report Another Issue"}</T></Link>
        </div>
      </Card>
    </div>
  );
}
