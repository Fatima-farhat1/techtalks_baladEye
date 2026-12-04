"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { APIProvider, useApiLoadingStatus } from "@vis.gl/react-google-maps";
import {
  DEFAULT_FILTERS,
  filterReports,
  getCities,
  hasActiveFilters,
  sortReports,
  type ReportFilters as Filters,
  type SortOrder,
} from "../lib/filters";
import { CATEGORY_META, STATUS_META } from "../constants";
import type { PublicReport } from "../types";
import { Icon } from "./Icon";
import { MapUnavailable, type MapUnavailableReason } from "./MapStates";
import { ReportCard } from "./ReportCard";
import { ReportFilters, type ViewMode } from "./ReportFilters";
import { ReportLinkContext } from "./ReportPreview";
import { ReportList } from "./ReportList";
import { ReportsMap, type MapSelection } from "./ReportsMap";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

type MapStatus = "loading" | "ready" | MapUnavailableReason;

/**
 * Public "Explore Reports" experience.
 * Owns the filter + selection state so the map and the list stay in sync.
 * `detailsBase` is where "View Details" links go (public: /explore,
 * admin console: /admin/reviews).
 */
export function ExploreReports({
  reports,
  initialSelectedId,
  detailsBase = "/explore",
}: {
  reports: PublicReport[];
  initialSelectedId?: string;
  detailsBase?: string;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const hrefFor = useMemo(
    () => (id: string) => `${detailsBase}/${encodeURIComponent(id)}`,
    [detailsBase],
  );

  const content = !apiKey ? (
    <ExploreReportsView
      reports={reports}
      initialSelectedId={initialSelectedId}
      mapStatus="missing-key"
    />
  ) : (
    <APIProvider apiKey={apiKey} language="en" region="LB">
      <WithMapStatus reports={reports} initialSelectedId={initialSelectedId} />
    </APIProvider>
  );

  return <ReportLinkContext.Provider value={hrefFor}>{content}</ReportLinkContext.Provider>;
}

/** Translates the Maps script status into our MapStatus. Must be under <APIProvider>. */
function WithMapStatus(props: {
  reports: PublicReport[];
  initialSelectedId?: string;
}) {
  const status = useApiLoadingStatus();
  const mapStatus: MapStatus =
    status === "LOADED"
      ? "ready"
      : status === "FAILED"
        ? "load-failed"
        : status === "AUTH_FAILURE"
          ? "auth-failed"
          : "loading";
  return <ExploreReportsView {...props} mapStatus={mapStatus} />;
}

const PAGE_SIZE = 9;

function ExploreReportsView({
  reports,
  initialSelectedId,
  mapStatus,
}: {
  reports: PublicReport[];
  initialSelectedId?: string;
  mapStatus: MapStatus;
}) {
  const { t } = useLanguage();
  const [filters, setFiltersState] = useState<Filters>(DEFAULT_FILTERS);
  const [view, setView] = useState<ViewMode>("map");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [page, setPage] = useState(1);
  const nonce = useRef(0);
  const [selection, setSelection] = useState<MapSelection | null>(() =>
    initialSelectedId && reports.some((r) => r.id === initialSelectedId)
      ? { id: initialSelectedId, source: "list", nonce: 0 }
      : null,
  );
  const mapWrapRef = useRef<HTMLDivElement>(null);

  const setFilters = useCallback((next: Filters) => {
    setFiltersState(next);
    setPage(1);
  }, []);

  const filtered = useMemo(
    () => sortReports(filterReports(reports, filters), sort),
    [reports, filters, sort],
  );
  const cities = useMemo(() => getCities(reports), [reports]);
  const isFiltered = hasActiveFilters(filters);

  // A report that is filtered out is simply not selected (derived, no effect).
  const selected = useMemo(
    () => (selection ? (filtered.find((r) => r.id === selection.id) ?? null) : null),
    [filtered, selection],
  );

  const select = useCallback((id: string | null, source: "map" | "list") => {
    setSelection(id ? { id, source, nonce: ++nonce.current } : null);
  }, []);

  const selectFromList = useCallback(
    (id: string) => {
      select(id, "list");
      // On phones/tablets the map is above the list: bring it into view.
      mapWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    [select],
  );

  const clearFilters = useCallback(() => setFilters(DEFAULT_FILTERS), [setFilters]);

  const mapUnavailable =
    mapStatus === "missing-key" ||
    mapStatus === "load-failed" ||
    mapStatus === "auth-failed";

  const cityLabel = filters.city !== "all" ? filters.city : null;

  // Active-filter chips (list view)
  const chips: { label: string; clear: () => void }[] = [];
  if (filters.q.trim())
    chips.push({ label: `${t("Search:")} ${filters.q.trim()}`, clear: () => setFilters({ ...filters, q: "" }) });
  if (filters.category !== "all")
    chips.push({ label: `${t("Category:")} ${t(CATEGORY_META[filters.category].label)}`, clear: () => setFilters({ ...filters, category: "all" }) });
  if (filters.status !== "all")
    chips.push({ label: `${t("Status:")} ${t(STATUS_META[filters.status].label)}`, clear: () => setFilters({ ...filters, status: "all" }) });
  if (filters.city !== "all")
    chips.push({ label: `${t("Location:")} ${t(filters.city)}`, clear: () => setFilters({ ...filters, city: "all" }) });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <>
      <h1 className="sr-only"><T>{"Explore Reports"}</T></h1>
      <ReportFilters
        filters={filters}
        onChange={setFilters}
        onClear={clearFilters}
        cities={cities}
        view={view}
        onViewChange={setView}
      />

      {view === "map" ? (
        <div className="grid bg-[color:var(--surface)] lg:h-[max(560px,calc(100vh-148px))] lg:grid-cols-[400px_minmax(0,1fr)]">
          <div
            ref={mapWrapRef}
            className="be-map relative order-1 h-[440px] scroll-mt-20 overflow-hidden bg-[color:var(--map-land)] lg:order-2 lg:h-auto"
          >
            {mapUnavailable ? (
              <MapUnavailable reason={mapStatus} />
            ) : (
              <ReportsMap
                reports={filtered}
                isFiltered={isFiltered}
                selection={selection}
                selected={selected}
                onSelect={select}
                onClearFilters={clearFilters}
                loading={mapStatus === "loading"}
              />
            )}
          </div>
          <div className="order-2 flex min-h-0 flex-col lg:order-1">
            <ReportList
              reports={filtered}
              totalCount={reports.length}
              selection={selection}
              mapAvailable={!mapUnavailable}
              onSelect={selectFromList}
              onClearFilters={clearFilters}
              isFiltered={isFiltered}
              cityLabel={cityLabel}
              sort={sort}
              onSortChange={setSort}
            />
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[1100px] px-4 pb-16 pt-6 sm:px-6">
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px] text-[color:var(--muted)]">
              <span><T>{"Active filters:"}</T></span>
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={c.clear}
                  aria-label={`${t("Remove filter")} ${c.label}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] bg-[color:var(--surface)] px-3 py-1 font-medium text-[color:var(--ink)] hover:border-[color:var(--ink)]"
                >
                  {c.label}
                  <Icon name="x" size={12} />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="ml-1 font-semibold text-[color:var(--info)] hover:underline"
              >
                <T>{"Clear Filters"}</T>
              </button>
            </div>
          )}

          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 aria-live="polite" className="text-[15px] font-bold">
              {filtered.length} report{filtered.length === 1 ? "" : "s"}
              {isFiltered ? " match" : ""}
            </h2>
            <label className="flex items-center gap-2 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-3 py-1.5 text-[14px] font-semibold">
              <span><T>{"Sort:"}</T></span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOrder)}
                className="cursor-pointer bg-transparent outline-0"
              >
                <option value="newest"><T>{"Newest first"}</T></option>
                <option value="oldest"><T>{"Oldest first"}</T></option>
              </select>
            </label>
          </div>

          {filtered.length === 0 ? (
            <div className="grid place-items-center rounded-[var(--r)] border border-dashed border-[color:var(--line)] bg-[color:var(--surface)] px-5 py-16 text-center text-[color:var(--muted)]">
              <div>
                <b className="mb-1.5 block text-[17px] text-[color:var(--ink)]">
                  {reports.length === 0 ? t("No public reports yet") : t("No reports match")}
                </b>
                {reports.length === 0
                  ? t("Reports appear here once they have been approved.")
                  : t("Try another category, status or location.")}
                {isFiltered && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-[var(--r-sm)] border border-[color:var(--line)] px-4 py-2 text-[14px] font-semibold text-[color:var(--ink)] hover:border-[color:var(--ink)]"
                    >
                      <T>{"Clear Filters"}</T>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <ul className="grid gap-5 min-[600px]:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((r) => (
                <ReportCard key={r.id} report={r} />
              ))}
            </ul>
          )}

          {totalPages > 1 && (
            <nav aria-label={t("Pagination")} className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                aria-label={t("Previous page")}
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                className="grid size-9 place-items-center rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] disabled:opacity-40"
              >
                <Icon name="back" size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-current={n === currentPage ? "page" : undefined}
                  onClick={() => setPage(n)}
                  className={`size-9 rounded-[var(--r-sm)] border text-[14px] font-semibold ${
                    n === currentPage
                      ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-white"
                      : "border-[color:var(--line)] bg-[color:var(--surface)] hover:border-[color:var(--ink)]"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                aria-label={t("Next page")}
                disabled={currentPage === totalPages}
                onClick={() => setPage(currentPage + 1)}
                className="grid size-9 place-items-center rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] disabled:opacity-40"
              >
                <Icon name="arrow" size={16} />
              </button>
            </nav>
          )}
        </div>
      )}
    </>
  );
}
