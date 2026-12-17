"use client";

import { TranslatedText } from "@/components/reports/TranslatedText";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Filter, List, Map as MapIcon, MapPin, Search, Shield, X } from "lucide-react";
import { ReportsMap } from "@/components/maps/ReportsMap";
import { ReportThumb } from "@/components/reports/ReportThumb";
import { Button, buttonStyles, Card, CategoryIcon, EmptyState, ErrorMessage, Input, LoadingState, Select, StatusBadge } from "@/components/ui";
import { getPublicReports } from "@/lib/api/reports";
import { CATEGORY_META, CATEGORY_OPTIONS, PUBLIC_STATUSES, STATUS_META } from "@/lib/constants";
import { } from "@/lib/format";
import { useAsync } from "@/lib/hooks/useAsync";
import { cn } from "@/lib/utils";
import type { IssueCategory, ReportStatus } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";

const PAGE = 9;

export function ExploreView() {
  const { t } = useLanguage();
  const { data, loading, error, reload } = useAsync(getPublicReports);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [status, setStatus] = useState<ReportStatus | "all">("all");
  const [view, setView] = useState<"map" | "list">("map");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((r) =>
      (category === "all" || r.category === category) &&
      (status === "all" || r.status === status) &&
      (!q || [r.title, r.code, r.address].some((s) => s.toLowerCase().includes(q))));
  }, [data, query, category, status]);

  const hasFilters = !!query || category !== "all" || status !== "all";
  const activeId = filtered.some((r) => r.id === selectedId) ? selectedId : null;
  const clear = () => { setQuery(""); setCategory("all"); setStatus("all"); setVisible(PAGE); };

  return (
    <div>
      <div className="border-b border-line bg-white">
        <div className="container-page flex flex-wrap items-end gap-3 py-4">
          <Input icon={Search} placeholder={t("Search by street, area or report ID")} aria-label={t("Search reports")} className="min-w-[220px] flex-1" value={query} onChange={(e) => { setQuery(e.target.value); setVisible(PAGE); }} />
          <Select icon={Filter} aria-label={t("Category")} className="w-full sm:w-56" value={category} onChange={(e) => { setCategory(e.target.value as IssueCategory | "all"); setVisible(PAGE); }}>
            <option value="all"><T>{"All categories"}</T></option>
            {CATEGORY_OPTIONS.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}
          </Select>
          <Select aria-label={t("Status")} className="w-full sm:w-52" value={status} onChange={(e) => { setStatus(e.target.value as ReportStatus | "all"); setVisible(PAGE); }}>
            <option value="all"><T>{"All public statuses"}</T></option>
            {PUBLIC_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </Select>
          {hasFilters && <Button variant="ghost" leftIcon={<X className="size-4" />} onClick={clear}><T>{"Clear Filters"}</T></Button>}
          <div role="group" aria-label={t("View")} className="ml-auto flex rounded-lg bg-line/60 p-1">
            {([["map", "Map", MapIcon], ["list", "List", List]] as const).map(([v, label, Icon]) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={cn("flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-semibold", view === v ? "bg-white shadow-sm" : "text-muted")}>
                <Icon className="size-4" aria-hidden /> {t(label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="container-page py-8"><LoadingState label={t("Loading reports…")} /></div>
      ) : error ? (
        <div className="container-page py-8"><ErrorMessage title={t("We couldn't load the reports.")} message={error} onRetry={reload} /></div>
      ) : (data?.length ?? 0) === 0 ? (
        <EmptyState icon={MapPin} title={t("No public reports yet")} description={t("Approved reports will appear here and on the map.")} className="py-20">
          <Link href="/report/new" className={buttonStyles({ variant: "primary" })}><T>{"Report an Issue"}</T></Link>
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title={t("No reports match your filters")} description={t("Try a different street name or remove some filters.")} className="py-20">
          <Button variant="secondary" onClick={clear}><T>{"Clear Filters"}</T></Button>
        </EmptyState>
      ) : view === "map" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr]">
          <aside className="hidden h-[72vh] min-h-[480px] overflow-y-auto border-r border-line bg-white lg:block">
            <div className="p-4">
              <p className="font-bold">{filtered.length} {filtered.length === 1 ? "report" : "reports"}</p>
              <p className="mt-2 flex gap-2 rounded-lg bg-paper p-3 text-small font-normal text-muted"><Shield className="mt-0.5 size-4 shrink-0" aria-hidden /><T>{"Only reports approved by moderators are shown. Pending and rejected reports are never public."}</T></p>
            </div>
            <ul>
              {filtered.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)}
                    className={cn("flex w-full gap-3 border-l-4 px-4 py-3 text-left hover:bg-paper", r.id === activeId ? "border-cone bg-cone/5" : "border-transparent")}>
                    <ReportThumb report={r} className="size-16" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="truncate text-small font-semibold">{t(CATEGORY_META[r.category].label)}</span><StatusBadge status={r.status} /></span>
                      <span className="mt-1 line-clamp-2 block text-sm font-bold">{r.title}</span>
                      <span className="mt-0.5 block truncate text-small font-normal text-muted"><TranslatedText reportId={r.id} field="address">{r.address}</TranslatedText> · <LocalDate iso={r.submittedAt} /></span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <ReportsMap reports={filtered} selectedId={activeId} onSelect={setSelectedId} className="h-[72vh] min-h-[480px] rounded-none" />
        </div>
      ) : (
        <div className="container-page py-8">
          <p className="mb-4 font-bold">{filtered.length} {filtered.length === 1 ? t("report matches") : t("reports match")}</p>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visible).map((r) => (
              <li key={r.id}>
                <Card padding="none" className="flex h-full flex-col overflow-hidden">
                  <div className="relative">
                    <ReportThumb report={r} className="h-44 w-full rounded-none" />
                    <StatusBadge status={r.status} className="absolute left-3 top-3 bg-white" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex items-center justify-between text-small text-muted">
                      <span className="flex items-center gap-2"><CategoryIcon category={r.category} size="sm" className="bg-transparent" /><span className="font-semibold text-ink">{t(CATEGORY_META[r.category].label)}</span></span>#{r.code}
                    </p>
                    <h2 className="mt-1 text-h3">{r.title}</h2>
                    <p className="mt-1 flex items-center gap-1 text-small font-normal text-muted"><MapPin className="size-3.5 shrink-0" aria-hidden /><TranslatedText reportId={r.id} field="address">{r.address}</TranslatedText></p>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span className="text-small font-normal text-muted"><LocalDate iso={r.submittedAt} /></span>
                      <Link href={`/explore/${r.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}><T>{"View Details"}</T></Link>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          {visible < filtered.length && <div className="mt-6 text-center"><Button variant="outline" onClick={() => setVisible((v) => v + PAGE)}><T>{"Load more"}</T></Button></div>}
        </div>
      )}
    </div>
  );
}
