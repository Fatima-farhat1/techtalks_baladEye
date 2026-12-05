/** Flags on public reports: from the "Report this" button and from misuse reports. */
import { FLAG_REASONS } from "@/lib/validation/support";
import { isPublicReport } from "../domain/access";
import { HttpError } from "../http";
import { FlagModel, type FlagDoc } from "../models/flag";
import { notifyAdmins } from "./notifications";
import { findReport } from "./reports";

/** Misuse-form types that are about one report, as flag reasons. */
const MISUSE_TO_FLAG: Record<string, string> = {
  "A report is a duplicate or spam": "Duplicate or spam",
  "A report has a fake or wrong location": "Wrong or fake location",
  "A photo shows faces, licence plates or private information": "Photo shows faces, licence plates or private information",
  "Abusive or offensive content": "Abusive or offensive content",
};
export const flagReasonForMisuse = (type: string) => MISUSE_TO_FLAG[type] ?? "Other";

/** "1001", "be-1001", " BE-1001 " -> "BE-1001"; anything else -> null. */
export function normalizeReportCode(value: string | undefined): string | null {
  const match = value?.trim().toUpperCase().match(/^(?:BE-?)?(\d{1,9})$/);
  return match ? `BE-${match[1]}` : null;
}

/**
 * Adds a flag to an open flag with the same report and reason, or opens a new one.
 * `userId` (signed-in users) may flag a report once; anonymous misuse reports just count.
 * Returns null when the report is not public (nothing to flag).
 */
export async function flagReport(code: string, reason: string, details: string, userId?: string): Promise<FlagDoc | null> {
  if (!FLAG_REASONS.includes(reason)) throw new HttpError(400, "Choose a reason.");
  const report = await findReport(code);
  if (!report || !isPublicReport(report)) return null;
  if (userId && (await FlagModel.exists({ reportCode: code, flaggedBy: userId }))) {
    throw new HttpError(409, "You already reported this. A moderator will look at it.");
  }
  const by = userId ? { $push: { flaggedBy: userId } } : {};
  const existing = await FlagModel.findOneAndUpdate(
    { reportCode: code, reason, status: "open" },
    { $inc: { count: 1 }, ...by, ...(details ? { $set: { details } } : {}) },
    { returnDocument: "after" },
  ).lean<FlagDoc>();
  if (existing) return existing;
  const created = await FlagModel.create({
    reportCode: code,
    reason,
    details,
    count: 1,
    flaggedBy: userId ? [userId] : [],
    flaggedAt: new Date(),
    status: "open",
  });
  // Only a new flag rings the bell; more of the same are added to its count.
  await notifyAdmins({
    type: "new_flag",
    text: "A report was flagged",
    link: "/admin/flagged",
    reportCode: code,
    reportTitle: report.title,
    at: created.flaggedAt,
  });
  return created.toObject();
}
