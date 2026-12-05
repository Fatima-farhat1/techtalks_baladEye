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

export function filterReports(
  reports: PublicReport[],
  f: ReportFilters,
): PublicReport[] {
  const q = f.q.trim().toLowerCase();
  return reports.filter((r) => {
    if (f.category !== "all" && r.category !== f.category) return false;
    if (f.status !== "all" && r.status !== f.status) return false;
    if (f.city !== "all" && r.city !== f.city) return false;
    if (q) {
      const haystack = [
        r.id,
        r.title,
        r.description,
        r.locationName,
        r.city,
        CATEGORY_META[r.category].label,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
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
