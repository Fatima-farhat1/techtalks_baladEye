import { CATEGORY_META } from "../constants";
import type { PublicReport } from "../types";

/** Fixed locale + time zone so server and client render the same text. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Beirut",
  });
}

/** Title if the report has one, otherwise the category label. */
export function reportTitle(report: { title?: string; category: PublicReport["category"] }) {
  return report.title || CATEGORY_META[report.category].label;
}
