/**
 * TB-86: when a repair can be rated. Who may rate is checked separately
 * (the route and services/rating.ts); this is about the state of the report.
 */
import type { ReportDoc } from "../models/report";

export type Eligibility = { eligible: true } | { eligible: false; reason: string };

export function checkRatingEligibility(report: Pick<ReportDoc, "status" | "evidence">): Eligibility {
  const no = (reason: string): Eligibility => ({ eligible: false, reason });
  if (report.status !== "resolved") return no("You can rate a repair once the report is resolved.");
  if (report.evidence?.status !== "approved") return no("This report has no approved repair evidence.");
  return { eligible: true };
}
