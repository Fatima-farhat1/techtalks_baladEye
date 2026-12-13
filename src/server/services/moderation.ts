/**
 * Everything the admin console does. Used by the admin API routes and by
 * features/admin/data/admin.service.ts. Callers must check the admin role first.
 */
import type { FlagStatus } from "@/features/admin/types";
import { PUBLIC_REPORT_STATUSES, type ReportCategory, type ReportStatus } from "@/features/reports/types";
import { isValidObjectId, type ClientSession, type QueryFilter, type UpdateQuery } from "mongoose";
import { historyEntry } from "../domain/history";
import { findMunicipality } from "../domain/municipalities";
import { HttpError } from "../http";
import { FlagModel, type FlagDoc } from "../models/flag";
import { RatingModel } from "../models/rating";
import { NotificationModel } from "../models/notification";
import { ReportModel, type Actor, type ReportDoc, type ReportEvidence } from "../models/report";
import { toAdminReport, toReportFlag } from "../serializers/admin";
import { countOpenMessages } from "./messages";
import { notifyReporter, notifyStaff } from "./notifications";
import { deletePhoto } from "../storage/photos";
import type { EvidenceRejectionInput, RejectionInput } from "../validation/admin";

async function openFlagCounts(codes: string[]) {
  const rows = await FlagModel.aggregate<{ _id: string; n: number }>([
    { $match: { status: "open", reportCode: { $in: codes } } },
    { $group: { _id: "$reportCode", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.n]));
}

async function withFlags(reports: ReportDoc[]) {
  const flags = await openFlagCounts(reports.map((r) => r.code));
  return reports.map((r) => toAdminReport(r, flags.get(r.code) ?? 0));
}

export async function listAdminReports(filter: { statuses?: ReportStatus[]; categories?: ReportCategory[] } = {}) {
  const reports = await ReportModel.find({
    ...(filter.statuses && { status: { $in: filter.statuses } }),
    ...(filter.categories && { category: { $in: filter.categories } }),
  })
    .sort({ submittedAt: -1 })
    .lean<ReportDoc[]>();
  return withFlags(reports);
}

export async function getAdminReport(code: string) {
  const report = await ReportModel.findOne({ code }).lean<ReportDoc>();
  return report ? (await withFlags([report]))[0] : null;
}

export async function getAdminOverview() {
  const [byStatus, openFlags, pendingEvidence, openMessages] = await Promise.all([
    ReportModel.aggregate<{ _id: ReportStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    FlagModel.countDocuments({ status: "open" }),
    ReportModel.countDocuments({ status: "in_progress", "evidence.status": "pending" }),
    countOpenMessages(),
  ]);
  const count = (status: ReportStatus) => byStatus.find((r) => r._id === status)?.n ?? 0;
  return {
    total: byStatus.reduce((sum, r) => sum + r.n, 0),
    pending: count("pending"),
    underReview: count("under_review"),
    approved: count("approved"),
    inProgress: count("in_progress"),
    resolved: count("resolved"),
    rejected: count("rejected"),
    awaitingReview: count("pending") + count("under_review"),
    openFlags,
    pendingEvidence,
    openMessages,
  };
}

/* ---------- Repair evidence (TB-83) ---------- */

/** Evidence an admin can decide on right now. */
const VERIFIABLE = { status: "in_progress" as const, "evidence.status": "pending" as const };

/**
 * Reports with repair evidence, newest evidence first. Pending evidence only counts while
 * the report is in progress (an unpublished report is not waiting for verification).
 */
export async function listEvidenceRequests(status?: ReportEvidence["status"]) {
  const filter: QueryFilter<ReportDoc> =
    status === "pending"
      ? VERIFIABLE
      : status
        ? { "evidence.status": status }
        : { $or: [VERIFIABLE, { "evidence.status": { $in: ["approved", "rejected"] } }] };
  const reports = await ReportModel.find(filter).sort({ "evidence.submittedAt": -1 }).lean<ReportDoc[]>();
  return withFlags(reports);
}

export async function getEvidenceRequest(code: string) {
  const report = await getAdminReport(code);
  return report?.evidence ? report : null;
}

/* ---------- Decisions ---------- */

/** Who made the decision, as stored on the report and its history. */
const by = (admin: Actor) => ({ id: admin.id, name: admin.name });
const byAdmin = (admin: Actor) => ({ ...by(admin), role: "admin" });

/**
 * One atomic status change: it applies only while the report is still in the expected state,
 * so two admins (or two clicks) can't both win. A miss is 404 (gone) or 409 (already changed).
 */
async function transition(
  code: string, expected: object, update: UpdateQuery<ReportDoc>, conflict: string, session?: ClientSession,
) {
  const updated = await ReportModel.findOneAndUpdate({ code, ...expected }, update, {
    returnDocument: "after",
    ...(session && { session }),
  }).lean<ReportDoc>();
  if (updated) {
    // Every transition pushes exactly one history entry: tell the reporter (and the staff
    // who must act on it) about it.
    const entry = updated.history.at(-1);
    if (!session) await Promise.all([notifyReporter(updated, entry), notifyStaff(updated, entry)]);
    return updated;
  }
  const exists = ReportModel.exists({ code });
  if (!(await (session ? exists.session(session) : exists))) throw new HttpError(404, "This report no longer exists.");
  throw new HttpError(409, conflict);
}

/** An admin may report like a resident, but never validates (approves, rejects, verifies) their own report. */
async function assertNotOwnReport(code: string, admin: Actor) {
  const own = await ReportModel.exists({ code, "reporter.id": admin.id });
  if (own) throw new HttpError(403, "You can't review your own report. Another admin must do it.");
}

const AWAITING_REVIEW = { status: { $in: ["pending", "under_review"] } };
const ALREADY_REVIEWED = "This report was already reviewed by someone else. Refresh the page.";

/** TB-75 */
export async function approveReport(code: string, admin: Actor) {
  await assertNotOwnReport(code, admin);
  await transition(
    code,
    AWAITING_REVIEW,
    {
      $set: { status: "approved" },
      $unset: { rejection: 1 },
      $push: { history: historyEntry("approved", "approved", { note: "Published on the public map", by: byAdmin(admin) }) },
    },
    ALREADY_REVIEWED,
  );
  return { message: "Report approved and published on the public map." };
}

/** TB-75 */
export async function rejectReport(code: string, input: RejectionInput, admin: Actor) {
  await assertNotOwnReport(code, admin);
  await transition(
    code,
    AWAITING_REVIEW,
    {
      $set: { status: "rejected", rejection: { ...input, at: new Date(), by: by(admin) } },
      $push: { history: historyEntry("rejected", "rejected", { note: input.reason, by: byAdmin(admin) }) },
    },
    ALREADY_REVIEWED,
  );
  return { message: "Report rejected. The reporter will see the reason." };
}

/** TB-76. Assigning moves an approved report to "in progress". */
export async function assignMunicipality(code: string, municipalityId: string, admin: Actor) {
  const municipality = findMunicipality(municipalityId);
  if (!municipality) throw new HttpError(400, "Choose a municipality first.");
  // Evidence and ratings left from before the report was unpublished no longer apply.
  const stale = (await ReportModel.findOne({ code }, { evidence: 1 }).lean<ReportDoc>())?.evidence;
  await transition(
    code,
    { status: "approved" },
    {
      $set: { status: "in_progress", assignment: { municipalityId, at: new Date(), by: by(admin) } },
      $unset: { evidence: 1 },
      $push: {
        history: historyEntry("assigned", "in_progress", { note: `Assigned to ${municipality.name}`, by: byAdmin(admin) }),
      },
    },
    "Only approved reports can be assigned. Refresh the page.",
  );
  if (stale) await deletePhoto(stale.photoFileId).catch(() => {});
  await Promise.all([
    RatingModel.deleteMany({ reportCode: code }),
    ReportModel.collection.updateOne({ code }, { $unset: { rating: "" } }),
  ]);
  return { message: `Assigned to ${municipality.name}. The report is now In Progress.` };
}

/**
 * TB-84. Evidence can be decided only while it is pending AND the report is in progress,
 * so an unpublished report can't be republished by approving old evidence.
 */
async function decideEvidence(code: string, update: UpdateQuery<ReportDoc>) {
  if (!(await ReportModel.exists({ code, evidence: { $exists: true } }))) {
    throw new HttpError(404, "This evidence request no longer exists.");
  }
  await transition(
    code,
    VERIFIABLE,
    update,
    "This evidence was already verified, or the report is no longer in progress. Refresh the page.",
  );
}

export async function approveEvidence(code: string, admin: Actor) {
  await assertNotOwnReport(code, admin);
  await decideEvidence(code, {
    $set: {
      status: "resolved",
      "evidence.status": "approved",
      "evidence.decision": { at: new Date(), by: by(admin) },
    },
    $push: { history: historyEntry("resolved", "resolved", { note: "Completion evidence approved", by: byAdmin(admin) }) },
  });
  return { message: "Evidence approved. The report is now Resolved." };
}

/** The report stays in progress until new evidence is approved. */
export async function rejectEvidence(code: string, input: EvidenceRejectionInput, admin: Actor) {
  await assertNotOwnReport(code, admin);
  await decideEvidence(code, {
    $set: {
      "evidence.status": "rejected",
      "evidence.decision": { ...input, at: new Date(), by: by(admin) },
    },
    $push: { history: historyEntry("evidence_rejected", "in_progress", { note: input.reason, by: byAdmin(admin) }) },
  });
  return { message: "Evidence rejected. The municipality will be asked to resubmit." };
}

/* ---------- Resident flags (TB-38) ---------- */

export async function listFlags(status?: FlagStatus) {
  const flags = await FlagModel.find(status ? { status } : {}).sort({ flaggedAt: -1 }).lean<FlagDoc[]>();
  return flags.map(toReportFlag);
}

/** Closes an open flag, atomically: only one admin can handle it. */
async function closeFlag(
  id: string, status: "dismissed" | "actioned", note: string, admin: Actor, session?: ClientSession,
) {
  if (!isValidObjectId(id)) throw new HttpError(404, "This flag no longer exists.");
  const flag = await FlagModel.findOneAndUpdate(
    { _id: id, status: "open" },
    { status, resolution: { note, at: new Date(), by: by(admin) } },
    { returnDocument: "after", ...(session && { session }) },
  ).lean<FlagDoc>();
  if (flag) return flag;
  const exists = FlagModel.exists({ _id: id });
  if (!(await (session ? exists.session(session) : exists))) throw new HttpError(404, "This flag no longer exists.");
  throw new HttpError(409, "This flag was already handled. Refresh the page.");
}

export async function dismissFlag(id: string, note: string, admin: Actor) {
  await closeFlag(id, "dismissed", note, admin);
  return { message: "Flag dismissed. The report stays public." };
}

/** TB-80: flag decision and report withdrawal commit together or both abort. */
export async function unpublishFlaggedReport(id: string, note: string, admin: Actor) {
  if (!isValidObjectId(id)) throw new HttpError(404, "This flag no longer exists.");
  const updated = await ReportModel.db.transaction(async (session) => {
    const flag = await closeFlag(id, "actioned", note, admin, session);
    return transition(
      flag.reportCode,
      { status: { $in: PUBLIC_REPORT_STATUSES } },
      {
        $set: { status: "under_review" },
        $push: {
          history: historyEntry("unpublished", "under_review", {
            note: `Unpublished after flag: ${flag.reason}`,
            by: byAdmin(admin),
          }),
        },
      },
      "This report is no longer public. Refresh the page.",
      session,
    );
  }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  // Transaction callbacks may retry; notify only after the final commit.
  if (updated) await Promise.all([notifyReporter(updated, updated.history.at(-1)), notifyStaff(updated, updated.history.at(-1))]);
  return { message: "Report unpublished and moved back to Under review." };
}

/* ---------- Deleting a report ---------- */

/**
 * An admin removes a report for good, in any status. Its flags and notifications go with it,
 * and its photos are deleted from GridFS (best effort: the report is already gone).
 * Support messages that name the report are kept: they are the sender's, not the report's.
 */
export async function deleteReport(code: string, _admin: Actor) {
  const deleted = await ReportModel.findOneAndDelete({ code }).lean<ReportDoc>();
  if (!deleted) throw new HttpError(404, "This report no longer exists.");
  await Promise.all([
    FlagModel.deleteMany({ reportCode: code }),
    RatingModel.deleteMany({ reportCode: code }),
    NotificationModel.deleteMany({ reportCode: code }),
    ...[deleted.photoFileId, deleted.evidence?.photoFileId]
      .filter((id): id is string => Boolean(id))
      .map((id) => deletePhoto(id).catch(() => {})),
  ]);
  return { message: "Report deleted." };
}
