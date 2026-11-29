/** `?status=a,b&category=c` filters for report lists (TB-71). */
import { REPORT_CATEGORIES, type ReportCategory } from "@/features/reports/types";
import { parseCategory } from "../domain/categories";
import { HttpError } from "../http";

/** Comma-separated and/or repeated values: `status=a,b` or `status=a&status=b`. */
const values = (params: URLSearchParams, name: string) =>
  params
    .getAll(name)
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);

/** Undefined when the filter is absent. Unknown values are an error, never silently ignored. */
export function parseStatusFilter<T extends string>(params: URLSearchParams, allowed: readonly T[]): T[] | undefined {
  const given = values(params, "status");
  if (!given.length) return undefined;
  return given.map((value) => {
    const status = allowed.find((a) => a === value);
    if (!status) throw new HttpError(400, `Unknown status. Use: ${allowed.join(", ")}.`);
    return status;
  });
}

/** Accepts both category spellings (e.g. "pothole" and "potholes"). */
export function parseCategoryFilter(params: URLSearchParams): ReportCategory[] | undefined {
  const given = values(params, "category");
  if (!given.length) return undefined;
  return given.map((value) => {
    const category = parseCategory(value);
    if (!category) throw new HttpError(400, `Unknown category. Use: ${REPORT_CATEGORIES.join(", ")}.`);
    return category;
  });
}
