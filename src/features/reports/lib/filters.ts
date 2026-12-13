import { CATEGORY_META } from "../constants";
import type {
  PublicReport,
  PublicReportStatus,
  ReportCategory,
} from "../types";

export interface ReportFilters {
  q: string;
  category: ReportCategory | "all";
  status: PublicReportStatus | "all";
  city: string | "all";
}

export const DEFAULT_FILTERS: ReportFilters = {
  q: "",
  category: "all",
  status: "all",
  city: "all",
};

export function hasActiveFilters(f: ReportFilters): boolean {
  return (
    f.q.trim() !== "" ||
    f.category !== "all" ||
    f.status !== "all" ||
    f.city !== "all"
  );
}

/**
 * Free-text search. Report IDs also match however they were copied: "#BE-1001", "BE1001",
 * "be 1001" or just "1001", with Latin or Arabic-Indic digits.
 */
export function matchesQuery(report: PublicReport, query: string): boolean {
  const q = query
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/^#/, "");
  if (!q) return true;
  const haystack = [
    report.id,
    report.title,
    report.description,
    report.locationName,
    report.city,
    CATEGORY_META[report.category].label,
  ]
    .join(" ")
    .toLowerCase();
  const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  // Only letters, digits, spaces and dashes can be an ID; anything else (Arabic words) is text.
  const asId = /^[a-z0-9\s-]+$/.test(q) ? compact(q) : "";
  return haystack.includes(q) || (asId !== "" && compact(report.id).includes(asId));
}

export function filterReports(
  reports: PublicReport[],
  f: ReportFilters,
): PublicReport[] {
  return reports.filter((r) => {
    if (f.category !== "all" && r.category !== f.category) return false;
    if (f.status !== "all" && r.status !== f.status) return false;
    if (f.city !== "all" && r.city !== f.city) return false;
    return matchesQuery(r, f.q);
  });
}

/** Cities that exist in the data, so the filter always matches real reports. */
export function getCities(reports: PublicReport[]): string[] {
  return [...new Set(reports.map((r) => r.city))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export type SortOrder = "newest" | "oldest";

/** Returns a sorted copy (reports are ISO dates, so string comparison works). */
export function sortReports(
  reports: PublicReport[],
  order: SortOrder,
): PublicReport[] {
  const dir = order === "newest" ? -1 : 1;
  return [...reports].sort(
    (a, b) => dir * a.submittedAt.localeCompare(b.submittedAt),
  );
}
