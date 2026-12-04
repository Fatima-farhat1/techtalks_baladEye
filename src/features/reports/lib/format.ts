import { CATEGORY_META } from "../constants";
import type { PublicReport } from "../types";

/** Title if the report has one, otherwise the category label. */
export function reportTitle(report: { title?: string; category: PublicReport["category"] }) {
  return report.title || CATEGORY_META[report.category].label;
}
