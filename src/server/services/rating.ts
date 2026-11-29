import { checkRatingEligibility } from "../domain/rating-eligibility";
import { HttpError } from "../http";
import type { ReportRating } from "../models/report";
import { findReport } from "./reports";

/** Only the resident who filed the report may rate it, or ask about rating it. */
async function ownReport(code: string, userId: string) {
  const report = await findReport(code);
  if (!report) throw new HttpError(404, "We couldn't find this report.");
  if (report.reporter.id !== userId) {
    throw new HttpError(403, "Only the resident who filed this report can rate its repair.");
  }
  return report;
}

const toClientRating = (rating: ReportRating) => ({
  stars: rating.stars,
  comment: rating.comment,
  ratedAt: rating.at.toISOString(),
});

/** TB-86 */
export async function getRatingStatus(code: string, userId: string) {
  const report = await ownReport(code, userId);
  return {
    ...checkRatingEligibility(report),
    rating: report.rating ? toClientRating(report.rating) : null,
  };
}
