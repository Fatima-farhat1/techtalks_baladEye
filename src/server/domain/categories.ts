import { REPORT_CATEGORIES, type ReportCategory } from "@/features/reports/types";
import type { IssueCategory } from "@/types";

/** The database stores ReportCategory; the resident screens use IssueCategory. */
export const ISSUE_CATEGORY: Record<ReportCategory, IssueCategory> = {
  pothole: "potholes",
  road: "damaged_roads",
  streetlight: "broken_streetlights",
  garbage: "overflowing_garbage",
  water: "water_leaks",
  other: "other",
};

/** Accepts either spelling. Returns null for anything unknown. */
export function parseCategory(value: string): ReportCategory | null {
  return REPORT_CATEGORIES.find((c) => c === value || ISSUE_CATEGORY[c] === value) ?? null;
}
