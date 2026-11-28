"use client";

import { useCallback, useEffect, useRef } from "react";
import type { SortOrder } from "../lib/filters";
import type { PublicReport } from "../types";
import type { MapSelection } from "./ReportsMap";
import { Icon } from "./Icon";
import { ReportListItem } from "./ReportListItem";

/**
 * Side panel of the map view (design: count + sort, privacy note, rows).
 * When a marker is clicked, the matching row is scrolled into view INSIDE this
 * container only (never scrolls the whole page).
 */
export function ReportList({
  reports,
  totalCount,
  selection,
  mapAvailable,
  onSelect,
  onClearFilters,
  isFiltered,
  cityLabel,
  sort,
  onSortChange,
}: {
  reports: PublicReport[];
  totalCount: number;
  selection: MapSelection | null;
  mapAvailable: boolean;
  onSelect: (id: string) => void;
  onClearFilters: () => void;
  isFiltered: boolean;
  cityLabel: string | null;
  sort: SortOrder;
  onSortChange: (s: SortOrder) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());

  const registerRef = useCallback((id: string, el: HTMLLIElement | null) => {
    if (el) rows.current.set(id, el);
    else rows.current.delete(id);
  }, []);

  useEffect(() => {
    if (!selection || selection.source !== "map") return;
    const container = containerRef.current;
    const row = rows.current.get(selection.id);
    if (!container || !row) return;
    container.scrollTo({
      top: row.offsetTop - (container.clientHeight - row.clientHeight) / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [selection]);

  return (
    <section
      aria-label="Reports"
      className="flex min-h-0 flex-col border-[color:var(--line)] bg-[color:var(--surface)] lg:border-r"
    >
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div>
          <h2 aria-live="polite" className="text-[16px] font-bold">
            {reports.length} report{reports.length === 1 ? "" : "s"}
            {cityLabel ? ` in ${cityLabel}` : ""}
          </h2>
          <p className="text-[12.5px] text-[color:var(--muted)]">
            Sorted by {sort === "newest" ? "most recent" : "oldest first"}
          </p>
        </div>
        <label className="relative flex items-center">
          <span className="sr-only">Sort</span>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOrder)}
            className="cursor-pointer appearance-none bg-transparent py-1 pr-6 text-[14px] font-semibold outline-0"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
          <Icon name="chevron" size={15} className="pointer-events-none absolute right-0" />
        </label>
      </div>

      <div className="mx-4 mb-3 flex items-start gap-2.5 rounded-[var(--r-sm)] bg-[color:var(--sage)] px-3 py-2.5 text-[13px] text-[color:var(--neutral-ink)]">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
        <p>
          Only reports approved by moderators are shown. Pending and rejected
          reports are never public.
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="grid flex-1 place-items-center border-t border-[color:var(--line)] px-5 py-14 text-center text-[color:var(--muted)]">
          <div>
            <b className="mb-1.5 block text-[17px] text-[color:var(--ink)]">
              {totalCount === 0 ? "No public reports yet" : "No reports match"}
            </b>
            {totalCount === 0
              ? "Reports appear here once they have been approved."
              : "Try another category, status or location."}
            {isFiltered && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-4 py-2 text-[14px] font-semibold text-[color:var(--ink)] hover:border-[color:var(--ink)]"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="relative min-h-0 flex-1 overflow-y-auto border-t border-[color:var(--line)] max-lg:max-h-[520px]"
        >
          <ul>
            {reports.map((r) => (
              <ReportListItem
                key={r.id}
                report={r}
                selected={selection?.id === r.id}
                asLink={!mapAvailable}
                onSelect={onSelect}
                registerRef={registerRef}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
