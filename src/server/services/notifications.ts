/**
 * Notifications, stored in MongoDB.
 * - Residents: every status change of their report that `transition()` in moderation.ts
 *   applies (teammate D's municipality updates go through the same call).
 * - Admins (each admin account): a new report, a new flag, a new message, repair evidence.
 * - Municipality accounts (by `municipalityId`): a report assigned to them, evidence rejected.
 * Everyone reads their own with GET /api/notifications.
 */
import type { ReportStatus } from "@/types";
import type { HistoryEvent, HistoryItem } from "../domain/history";
import { NotificationModel, type NotificationDoc, type NotificationType } from "../models/notification";
import type { ReportDoc } from "../models/report";
import { UserModel } from "../models/user";

/** Events the reporter hears about, as the status the notifications menu shows. */
const NOTIFIED: Partial<Record<HistoryEvent, ReportStatus>> = {
  approved: "approved",
  rejected: "rejected",
  assigned: "in_progress",
  progress: "in_progress",
  evidence_submitted: "waiting_confirmation",
  resolved: "resolved",
  unpublished: "under_review",
};

const LIST_LIMIT = 20;

export interface ClientNotification {
  id: string;
  type: NotificationType;
  /** The report's public id (same as `code`); empty when the item is not about a report. */
  reportId: string;
  code: string;
  /** The report's title (or a message's subject). */
  title: string;
  /** Resident items: the status the menu names. */
  status?: ReportStatus;
  /** Staff items: the heading, an English dictionary key. */
  text?: string;
  /** Where the item leads. */
  link: string;
  date: string;
  read: boolean;
}

function build(report: ReportDoc, entry: HistoryItem) {
  const status = NOTIFIED[entry.event];
  if (!status) return null;
  return {
    userId: report.reporter.id,
    type: "report_status" as const,
    reportCode: report.code,
    reportTitle: report.title,
    event: entry.event,
    status,
    at: entry.at,
    read: false,
  };
}

const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

/** Saves many notifications; ones that already exist are skipped. */
async function insertAll(docs: Omit<NotificationDoc, "_id">[]) {
  if (!docs.length) return;
  await NotificationModel.insertMany(docs, { ordered: false }).catch((error) => {
    const errors = (error as { writeErrors?: unknown[] }).writeErrors;
    if (!(errors?.length ? errors.every(isDuplicate) : isDuplicate(error))) throw error;
  });
}

/** One staff notification, minus who receives it. */
type StaffNotice = Pick<NotificationDoc, "type" | "text" | "link"> &
  Partial<Pick<NotificationDoc, "reportCode" | "reportTitle" | "event" | "at">>;

/** Best effort, like notifyReporter: the action already happened, so a failure is only logged. */
async function notifyUsers(filter: object, notice: StaffNotice) {
  try {
    const users = await UserModel.find(filter, { _id: 1 }).lean<{ _id: { toString(): string } }[]>();
    const at = notice.at ?? new Date();
    await insertAll(users.map((u) => ({ ...notice, userId: u._id.toString(), at, read: false })));
  } catch (error) {
    console.error("Could not save the notifications", error);
  }
}

/** Tells every admin account. */
export const notifyAdmins = (notice: StaffNotice) => notifyUsers({ role: "admin" }, notice);

/** Tells every account of one municipality. */
export const notifyMunicipality = (municipalityId: string, notice: StaffNotice) =>
  notifyUsers({ role: "municipality", municipalityId }, notice);

const about = (report: ReportDoc, entry?: HistoryItem) => ({
  reportCode: report.code,
  reportTitle: report.title,
  ...(entry && { event: entry.event, at: entry.at }),
});

/** A resident sent a report: admins have something to review. */
export const notifyNewReport = (report: ReportDoc) =>
  notifyAdmins({
    type: "new_report",
    text: "New report to review",
    link: `/admin/reviews/${report.code}`,
    ...about(report, report.history[0]),
  });

/** Staff hear about the history entries that are theirs to act on. Best effort. */
export async function notifyStaff(report: ReportDoc, entry: HistoryItem | undefined) {
  if (!entry) return;
  const municipalityId = report.assignment?.municipalityId;
  const forMunicipality = { link: `/municipality/reports/${report.code}`, ...about(report, entry) };
  if (entry.event === "evidence_submitted") {
    await notifyAdmins({
      type: "evidence_submitted",
      text: "Repair evidence to verify",
      link: `/admin/evidence/${report.code}`,
      ...about(report, entry),
    });
  } else if (entry.event === "assigned" && municipalityId) {
    await notifyMunicipality(municipalityId, { type: "report_assigned", text: "New report assigned to you", ...forMunicipality });
  } else if (entry.event === "evidence_rejected" && municipalityId) {
    await notifyMunicipality(municipalityId, { type: "evidence_rejected", text: "Repair evidence rejected", ...forMunicipality });
  } else if (entry.event === "resolved" && municipalityId) {
    await notifyMunicipality(municipalityId, { type: "repair_confirmed", text: "Repair confirmed and marked as repaired", ...forMunicipality });
  }
}

/**
 * Notifies the reporter of one history entry. Best effort: the status change has already
 * been saved, so a failure here is logged and never undoes or fails the action.
 */
export async function notifyReporter(report: ReportDoc, entry: HistoryItem | undefined) {
  const doc = entry && build(report, entry);
  if (!doc) return;
  try {
    await NotificationModel.create(doc);
  } catch (error) {
    if (!isDuplicate(error)) console.error("Could not save the notification", error);
  }
}

/** Notifications for a report's whole history (demo seed). Existing ones are skipped. */
export async function backfillNotifications(report: ReportDoc) {
  await insertAll(report.history.map((entry) => build(report, entry)).filter((d) => d !== null));
}

const toClient = (n: NotificationDoc): ClientNotification => ({
  id: n._id.toString(),
  type: n.type ?? "report_status",
  reportId: n.reportCode ?? "",
  code: n.reportCode ?? "",
  title: n.reportTitle ?? "",
  ...(n.status && { status: n.status }),
  ...(n.text && { text: n.text }),
  link: n.link ?? (n.reportCode ? `/report/${n.reportCode}` : "/"),
  date: n.at.toISOString(),
  read: n.read,
});

/** The newest notifications of one user, and how many of ALL their notifications are unread. */
export async function listNotifications(userId: string) {
  const [items, unread] = await Promise.all([
    NotificationModel.find({ userId }).sort({ at: -1, _id: -1 }).limit(LIST_LIMIT).lean<NotificationDoc[]>(),
    NotificationModel.countDocuments({ userId, read: false }),
  ]);
  return { items: items.map(toClient), unread };
}

/** Marks the given notifications (or all of them) as read. Only the user's own are touched. */
export async function markNotificationsRead(userId: string, ids?: string[]) {
  await NotificationModel.updateMany({ userId, read: false, ...(ids ? { _id: { $in: ids } } : {}) }, { read: true });
  return { unread: await NotificationModel.countDocuments({ userId, read: false }) };
}
