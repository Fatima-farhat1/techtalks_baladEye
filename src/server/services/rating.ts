/**
 * Repair ratings: any resident or admin may rate a repair on a public report once it is
 * resolved with approved evidence. One rating per account, which that account can change.
 * Who wrote a rating never leaves the server.
 */
import type { SessionUser } from "../auth/session";
import { isPublicReport, isReporter } from "../domain/access";
import { checkRatingEligibility } from "../domain/rating-eligibility";
import { HttpError } from "../http";
import { RatingModel, type RatingDoc } from "../models/rating";
import { ReportModel } from "../models/report";
import type { RatingInput } from "../validation/rating";
import { findReport } from "./reports";

const RECENT = 5;

// The unique index is what stops double ratings: make sure it exists before the first write.
let indexed: Promise<unknown> | undefined;
const ensureIndexes = () =>
  (indexed ??= RatingModel.createIndexes().catch((error) => {
    indexed = undefined;
    throw error;
  }));

/** The report, with an old single rating still stored on it moved across first. */
async function findRatedReport(code: string) {
  const report = await findReport(code);
  if (report && "rating" in report) await migrateLegacyRatings(report.code);
  return report;
}

/** A report the account may ask about: public, or its own (so the reporter gets a reason, not a 404). */
async function rateableReport(code: string, userId: string) {
  const report = await findRatedReport(code);
  if (!report || !(isPublicReport(report) || isReporter(report, { id: userId } as SessionUser))) {
    throw new HttpError(404, "We couldn't find this report.");
  }
  return report;
}

const toClientRating = (rating: Pick<RatingDoc, "stars" | "comment" | "updatedAt">) => ({
  stars: rating.stars,
  comment: rating.comment,
  ratedAt: rating.updatedAt.toISOString(),
});

const toSummaryRating = (rating: Pick<RatingDoc, "stars" | "comment" | "updatedAt">) => ({
  stars: rating.stars,
  comment: rating.comment,
  at: rating.updatedAt.toISOString(),
});

/** TB-86 */
export async function getRatingStatus(code: string, userId: string) {
  const report = await rateableReport(code, userId);
  const mine = await RatingModel.findOne({ reportCode: report.code, userId }).lean<RatingDoc>();
  return { ...checkRatingEligibility(report), rating: mine ? toClientRating(mine) : null };
}

/** TB-85: add or change the account's rating. One upsert, so parallel requests can't add two. */
export async function rateRepair(code: string, userId: string, input: RatingInput, retry = true): Promise<{
  rating: ReturnType<typeof toClientRating>;
  created: boolean;
}> {
  const report = await rateableReport(code, userId);
  const eligibility = checkRatingEligibility(report);
  if (!eligibility.eligible) throw new HttpError(409, eligibility.reason);
  await ensureIndexes();
  // Saving the same rating again changes nothing, so it can't bump itself up the recent list.
  const current = await RatingModel.findOne({ reportCode: report.code, userId }).lean<RatingDoc>();
  if (current && current.stars === input.stars && (current.comment ?? undefined) === input.comment) {
    return { rating: toClientRating(current), created: false };
  }
  try {
    const result = await RatingModel.findOneAndUpdate(
      { reportCode: report.code, userId },
      input.comment
        ? { $set: { stars: input.stars, comment: input.comment } }
        : { $set: { stars: input.stars }, $unset: { comment: "" } },
      { upsert: true, returnDocument: "after", includeResultMetadata: true },
    );
    return { rating: toClientRating(result.value!), created: !result.lastErrorObject?.updatedExisting };
  } catch (error) {
    // Two first ratings from one account can race to insert.
    if (retry && (error as { code?: number }).code === 11000) return rateRepair(code, userId, input, false);
    throw error;
  }
}

/** The public summary shown on a resolved report. */
export async function getRatingSummary(code: string, viewer: SessionUser | null) {
  const report = await findRatedReport(code);
  if (!report || !isPublicReport(report)) throw new HttpError(404, "We couldn't find this report.");
  const reportCode = report.code;
  const [totals, mine, recent] = await Promise.all([
    RatingModel.aggregate<{ average: number; count: number }>([
      { $match: { reportCode } },
      { $group: { _id: null, average: { $avg: "$stars" }, count: { $sum: 1 } } },
    ]),
    viewer ? RatingModel.findOne({ reportCode, userId: viewer.id }).lean<RatingDoc>() : null,
    RatingModel.find({ reportCode, comment: { $exists: true } })
      .sort({ updatedAt: -1 })
      .limit(RECENT)
      .lean<RatingDoc[]>(),
  ]);
  return {
    average: totals[0] ? Math.round(totals[0].average * 10) / 10 : 0,
    count: totals[0]?.count ?? 0,
    mine: mine ? toSummaryRating(mine) : null,
    recent: recent.map(toSummaryRating),
  };
}

/**
 * Moves the old single rating stored on a report into the ratings collection, for every report
 * (npm run seed) or for one (the first time it is read). Safe to run again.
 */
export async function migrateLegacyRatings(code?: string): Promise<number> {
  type Legacy = { code: string; rating: { stars: number; comment?: string; by: string; at: Date } };
  const legacy = await ReportModel.collection.find<Legacy>({ ...(code && { code }), rating: { $exists: true } }).toArray();
  let moved = 0;
  for (const { code, rating } of legacy) {
    const { upsertedCount } = await RatingModel.updateOne(
      { reportCode: code, userId: rating.by },
      {
        $setOnInsert: {
          stars: rating.stars,
          ...(rating.comment && { comment: rating.comment }),
          createdAt: rating.at,
          updatedAt: rating.at,
        },
      },
      { upsert: true, timestamps: false },
    );
    moved += upsertedCount;
    await ReportModel.collection.updateOne({ code }, { $unset: { rating: "" } });
  }
  return moved;
}
