"use client";

import { CATEGORY_META, STATUS_META } from "../constants";
import { hasActiveFilters, type ReportFilters as Filters } from "../lib/filters";
import {
  PUBLIC_REPORT_STATUSES,
  REPORT_CATEGORIES,
  type PublicReportStatus,
  type ReportCategory,
} from "../types";
import { Icon, type IconName } from "./Icon";
import { T } from "@/lib/i18n/T";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export type ViewMode = "map" | "list";

const field =
  "h-11 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] text-[14.5px] focus-within:border-[color:var(--info)] focus-within:shadow-[0_0_0_3px_rgba(29,95,209,.15)]";

function SelectField({
  id,
  label,
  icon,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  icon: IconName;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className={`${field} relative flex items-center gap-2 pl-3 pr-9`} htmlFor={id}>
      <span className="sr-only">{label}</span>
      <Icon name={icon} size={16} className="shrink-0 text-[color:var(--muted)]" />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-1 outline-0"
      >
        {children}
      </select>
      <Icon
        name="chevron"
        size={16}
        className="pointer-events-none absolute right-3 text-[color:var(--muted)]"
      />
    </label>
  );
}

/**
 * Filter bar from the Explore designs: search, category, status, location,
 * Clear Filters, and the Map / List switch on the right.
 */
export function ReportFilters({
  filters,
  onChange,
  onClear,
  cities,
  view,
  onViewChange,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  onClear: () => void;
  cities: string[];
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
}) {
  const { t } = useLanguage();
  const active = hasActiveFilters(filters);
  const seg = (on: boolean) =>
    `inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-1.5 text-[14px] font-semibold ${
      on ? "bg-[color:var(--surface)] text-[color:var(--ink)] shadow-[0_1px_3px_rgba(18,35,63,.15)]" : "text-[color:var(--muted)]"
    }`;

  return (
    <div className="border-b border-[color:var(--line)] bg-[color:var(--surface)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <label className={`${field} flex min-w-[220px] flex-1 items-center gap-2 px-3 lg:max-w-[340px]`}>
          <Icon name="search" size={17} className="shrink-0 text-[color:var(--muted)]" />
          <span className="sr-only"><T>{"Search reports"}</T></span>
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            placeholder={t("Search by street, area or report ID")}
            className="h-full min-w-0 flex-1 border-0 bg-transparent outline-0 placeholder:text-[color:var(--muted)]"
          />
        </label>

        <div className="min-w-[180px]">
          <SelectField
            id="filter-category"
            label={t("Category")}
            icon="filter"
            value={filters.category}
            onChange={(v) => onChange({ ...filters, category: v as ReportCategory | "all" })}
          >
            <option value="all"><T>{"All categories"}</T></option>
            {REPORT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(CATEGORY_META[c].label)}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="min-w-[190px]">
          <SelectField
            id="filter-status"
            label={t("Status")}
            icon="shield"
            value={filters.status}
            onChange={(v) => onChange({ ...filters, status: v as PublicReportStatus | "all" })}
          >
            <option value="all"><T>{"All public statuses"}</T></option>
            {PUBLIC_REPORT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(STATUS_META[s].label)}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="min-w-[160px]">
          <SelectField
            id="filter-city"
            label={t("Location")}
            icon="pin"
            value={filters.city}
            onChange={(v) => onChange({ ...filters, city: v })}
          >
            <option value="all"><T>{"All locations"}</T></option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </SelectField>
        </div>

        {active && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 px-2 text-[14px] font-semibold hover:text-[color:var(--terra-ink)]"
          >
            <Icon name="x" size={14} />
            <T>{"Clear Filters"}</T>
          </button>
        )}

        <div
          role="group"
          aria-label={t("View")}
          className="ml-auto flex rounded-[var(--r-sm)] bg-[color:var(--sage)] p-1"
        >
          <button type="button" aria-pressed={view === "map"} onClick={() => onViewChange("map")} className={seg(view === "map")}>
            <Icon name="map" size={15} />
            <T>{"Map"}</T>
          </button>
          <button type="button" aria-pressed={view === "list"} onClick={() => onViewChange("list")} className={seg(view === "list")}>
            <Icon name="list" size={15} />
            <T>{"List"}</T>
          </button>
        </div>
      </div>
    </div>
  );
}
