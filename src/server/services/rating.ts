import type { SessionUser } from "../auth/session";
import { isPublicReport } from "../domain/access";
import { checkRatingEligibility } from "../domain/rating-eligibility";
import { HttpError } from "../http";
import { ReportModel, type ReportRating } from "../models/report";
import type { RatingInput } from "../validation/rating";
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

/** TB-85: one rating per report, final. Atomic, so a double click can't rate twice. */
export async function rateRepair(code: string, userId: string, input: RatingInput) {
  await ownReport(code, userId);
  const rating: ReportRating = { ...input, by: userId, at: new Date() };
  const { matchedCount } = await ReportModel.updateOne(
    // Same conditions as checkRatingEligibility, enforced at the moment of writing.
    { code, "reporter.id": userId, status: "resolved", "evidence.status": "approved", rating: { $exists: false } },
    { $set: { rating } },
  );
  if (!matchedCount) {
    const eligibility = checkRatingEligibility(await ownReport(code, userId));
    throw new HttpError(409, eligibility.eligible ? "Please try again." : eligibility.reason);
  }
  return { rating: toClientRating(rating) };
}

/**
 * The public summary main's RatingPanel shows on a resolved report. Only the reporter can
 * rate, so there is at most one rating; it is shown without who wrote it.
 */
export async function getRatingSummary(code: string, viewer: SessionUser | null) {
  const report = await findReport(code);
  if (!report || !isPublicReport(report)) throw new HttpError(404, "We couldn't find this report.");
  const rating = report.rating;
  const shown = rating && { stars: rating.stars, comment: rating.comment, at: rating.at.toISOString() };
  return {
    average: rating?.stars ?? 0,
    count: rating ? 1 : 0,
    mine: shown && viewer?.id === report.reporter.id ? shown : null,
    recent: shown?.comment ? [shown] : [],
  };
}
