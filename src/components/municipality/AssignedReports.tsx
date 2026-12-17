"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardList, FileText, MapPin } from "lucide-react";
import { Button, buttonStyles, Card, CategoryIcon, EmptyState, ErrorMessage, LoadingState, StatusBadge } from "@/components/ui";
import { ReportThumb } from "@/components/reports/ReportThumb";
import { TranslatedText } from "@/components/reports/TranslatedText";
import { USE_SAMPLE_DATA } from "@/lib/api/municipality";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";
import { CATEGORY_META, STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Report, ReportStatus } from "@/types";

// Statuses a municipality works with. Pending, under review and rejected reports are never assigned.
const FILTERS: ReportStatus[] = ["approved", "in_progress", "waiting_confirmation", "resolved"];

interface Props { reports: Report[] | null; loading: boolean; error: string | null; onRetry: () => void }

function StatCard({ label, count, dot, active, dark, onClick }: { label: string; count: string | number; dot?: string; active: boolean; dark?: boolean; onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button
      type="button" aria-pressed={active} onClick={onClick}
      className={cn(
        "flex flex-col rounded-xl border p-4 text-center transition-shadow hover:shadow-sm",
        dark ? "border-ink bg-ink text-white" : "border-line bg-white",
        active && "ring-2 ring-ink ring-offset-2",
      )}
    >
      <p className={cn("flex min-h-11 items-center justify-center gap-2 text-small", dark ? "text-white" : "text-muted")}>
        {dark ? <FileText className="size-4" aria-hidden /> : <span className={cn("size-2 shrink-0 rounded-full", dot)} aria-hidden />}
        {t(label)}
      </p>
      <p className="mt-auto w-full whitespace-nowrap pt-2 text-center text-3xl font-bold tabular-nums">{count}</p>
    </button>
  );
}

export function AssignedReports({ reports, loading, error, onRetry }: Props) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState<ReportStatus | "all">("all");
  const shown = useMemo(() => (reports ?? []).filter((r) => filter === "all" || r.status === filter), [reports, filter]);
  const count = (s: ReportStatus | "all") => (s === "all" ? reports?.length : reports?.filter((r) => r.status === s).length) ?? 0;

  return (
    <div>
      <div role="group" aria-label={t("Filter by status")} className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard dark label={t("Assigned reports")} count={loading ? "–" : count("all")} active={filter === "all"} onClick={() => setFilter("all")} />
        {FILTERS.map((s) => (
          <StatCard key={s} label={STATUS_META[s].label} dot={STATUS_META[s].dot} count={loading ? "–" : count(s)} active={filter === s} onClick={() => setFilter(s)} />
        ))}
      </div>

      <div className="mt-6">
        {loading ? (
          <Card><LoadingState label="Loading assigned reports…" /></Card>
        ) : error ? (
          <ErrorMessage title="We couldn't load the assigned reports." message={error} onRetry={onRetry} />
        ) : shown.length === 0 ? (
          <Card padding="none">
            <EmptyState icon={ClipboardList} title="No reports here" description={filter === "all" ? "No reports have been assigned yet." : "No assigned reports have this status."}>
              {filter !== "all" && <Button variant="secondary" onClick={() => setFilter("all")}><T>{"Show all"}</T></Button>}
            </EmptyState>
          </Card>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {shown.map((r) => (
              <li key={r.id}>
                <Card padding="none" className="flex h-full flex-col overflow-hidden">
                  <div className="relative">
                    <ReportThumb report={r} className="h-40 w-full rounded-none" />
                    <StatusBadge status={r.status} className="absolute left-3 top-3 bg-white" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex items-center gap-2 text-small text-muted">
                      <CategoryIcon category={r.category} size="sm" className="bg-transparent" />
                      <span className="font-semibold text-ink">{t(CATEGORY_META[r.category].label)}</span> #{r.code}
                    </p>
                    <h2 className="mt-1 text-h3"><TranslatedText reportId={r.id} field="title" sample={USE_SAMPLE_DATA}>{r.title}</TranslatedText></h2>
                    <p className="mt-1 line-clamp-2 text-sm font-normal text-muted"><TranslatedText reportId={r.id} field="description" sample={USE_SAMPLE_DATA}>{r.description}</TranslatedText></p>
                    <p className="mt-2 flex items-center gap-1 text-small font-normal text-muted"><MapPin className="size-3.5" aria-hidden /> <TranslatedText reportId={r.id} field="address" sample={USE_SAMPLE_DATA}>{r.address}</TranslatedText></p>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span className="text-small font-normal text-muted"><LocalDate iso={r.submittedAt} /></span>
                      <Link href={`/municipality/reports/${r.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}><T>{"Open report"}</T></Link>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
