"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Camera, MapPin, Search } from "lucide-react";
import { Button, buttonStyles, Card, CategoryIcon, EmptyState, ErrorMessage, Input, LoadingState, StatusBadge } from "@/components/ui";
import { CATEGORY_META, STATUS_META } from "@/lib/constants";
import { } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report, ReportStatus } from "@/types";
import { ReportThumb } from "./ReportThumb";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans, LocalDate } from "@/lib/i18n/T";
import { TranslatedText } from "./TranslatedText";

const STATUSES = Object.keys(STATUS_META) as ReportStatus[];
const PAGE_SIZE = 6;

interface Props { reports: Report[] | null; loading: boolean; error: string | null; onRetry: () => void }

export function MyReportsPanel({ reports, loading, error, onRetry }: Props) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<ReportStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: reports?.length ?? 0 };
    STATUSES.forEach((s) => (c[s] = reports?.filter((r) => r.status === s).length ?? 0));
    return c;
  }, [reports]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (reports ?? [])
      .filter((r) => tab === "all" || r.status === tab)
      .filter((r) => !q || [r.title, r.code, r.address].some((s) => s.toLowerCase().includes(q)))
      .sort((a, b) => (sort === "newest" ? 1 : -1) * (+new Date(b.submittedAt) - +new Date(a.submittedAt)));
  }, [reports, tab, query, sort]);

  return (
    <Card padding="none">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-0 sm:p-6 sm:pb-0">
        <h2 className="text-h2"><T>{"My Reports"}</T></h2>
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:max-w-md sm:flex-1">
          <Input icon={Search} placeholder={t("Search my reports")} aria-label={t("Search my reports")} className="min-w-0 flex-1" value={query} onChange={(e) => { setQuery(e.target.value); setVisible(PAGE_SIZE); }} />
          <select aria-label={t("Sort reports")} value={sort} onChange={(e) => setSort(e.target.value as "newest" | "oldest")} className="h-12 shrink-0 rounded-lg border border-line bg-white px-3 text-sm font-semibold">
            <option value="newest"><T>{"Newest first"}</T></option>
            <option value="oldest"><T>{"Oldest first"}</T></option>
          </select>
        </div>
      </div>

      <div role="tablist" aria-label={t("Filter by status")} className="mt-4 flex gap-1 overflow-x-auto border-b border-line px-5 sm:px-6">
        {(["all", ...STATUSES] as const).map((s) => (
          <button
            key={s} role="tab" type="button" aria-selected={tab === s}
            onClick={() => { setTab(s); setVisible(PAGE_SIZE); }}
            className={cn("flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold", tab === s ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {s === "all" ? t("All") : t(STATUS_META[s].label)}
            <span className="rounded-full bg-line/70 px-2 py-0.5 text-xs">{counts[s]}</span>
          </button>
        ))}
      </div>

      <div className="px-5 sm:px-6">
        {loading ? (
          <div className="py-5"><LoadingState label={t("Loading reports…")} /></div>
        ) : error ? (
          <div className="py-6"><ErrorMessage title={t("We couldn't load your reports.")} message={error} onRetry={onRetry} /></div>
        ) : (reports?.length ?? 0) === 0 ? (
          <EmptyState title={t("You haven't reported anything yet")} description={t("Spotted a pothole, a dead streetlight or a leak? It takes about a minute to report it.")}>
            <Link href="/report/new" className={buttonStyles({ variant: "primary" })}><Camera className="size-4" aria-hidden /> <T>{"Report an Issue"}</T></Link>
            <Link href="/explore" className={buttonStyles({ variant: "outline" })}><T>{"Explore Reports"}</T></Link>
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title={t("No reports match your filters")} description={t("Try a different search or remove some filters.")}>
            <Button variant="secondary" onClick={() => { setQuery(""); setTab("all"); }}><T>{"Clear Filters"}</T></Button>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.slice(0, visible).map((r) => (
              <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex flex-1 gap-4">
                  <ReportThumb report={r} className="h-[76px] w-[100px]" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 text-small text-muted">
                      <CategoryIcon category={r.category} size="sm" className="bg-transparent" />
                      <span className="font-semibold text-ink">{t(CATEGORY_META[r.category].label)}</span> <span className="whitespace-nowrap">#{r.code}</span>
                    </p>
                    <p className="mt-0.5 font-semibold"><TranslatedText reportId={r.id} field="title">{r.title}</TranslatedText></p>
                    <p className="mt-0.5 flex items-center gap-1 text-small font-normal text-muted">
                      <MapPin className="size-3.5 shrink-0" aria-hidden /> <TranslatedText reportId={r.id} field="address">{r.address}</TranslatedText> · <Trans text="Submitted {date}" parts={{ date: <LocalDate iso={r.submittedAt} /> }} />
                    </p>
                    {r.status === "rejected" && r.rejectionReason ? (
                      <p className="mt-1 flex items-center gap-1 text-small font-normal text-status-rejected"><AlertCircle className="size-3.5" aria-hidden /> {t("Rejected:")} {r.rejection ? <>{t(r.rejection.reason)}{r.rejection.message && <>. <TranslatedText reportId={r.id} field="rejection">{r.rejection.message}</TranslatedText></>}</> : r.rejectionReason}</p>
                    ) : r.statusNote ? (
                      <p className="mt-1 text-small font-normal text-muted">{t(r.statusNote)}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <StatusBadge status={r.status} />
                  <Link href={`/report/${r.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}><T>{"View Report"}</T></Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!loading && !error && filtered.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-5 py-4 text-sm font-normal text-muted sm:px-6">
          <span><Trans text="Showing {shown} of {total}" parts={{ shown: Math.min(visible, filtered.length), total: filtered.length }} /></span>
          {visible < filtered.length && <Button variant="ghost" size="sm" onClick={() => setVisible((v) => v + PAGE_SIZE)}><T>{"Load more"}</T></Button>}
        </div>
      )}
    </Card>
  );
}
