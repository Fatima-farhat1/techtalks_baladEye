/**
 * TB-86: when a repair can be rated. Whether the viewer is the reporter is checked
 * separately (services/rating.ts); this is about the state of the report.
 */
import type { ReportDoc } from "../models/report";

export type Eligibility = { eligible: true } | { eligible: false; reason: string };

export function checkRatingEligibility(report: Pick<ReportDoc, "status" | "evidence" | "rating">): Eligibility {
  const no = (reason: string): Eligibility => ({ eligible: false, reason });
  if (report.rating) return no("You already rated this repair.");
  if (report.status !== "resolved") return no("You can rate a repair once the report is resolved.");
  if (report.evidence?.status !== "approved") return no("This report has no approved repair evidence.");
  return { eligible: true };
}
