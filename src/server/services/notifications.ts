/**
 * Report status notifications, stored in MongoDB. The reporter is notified of every
 * status change that `transition()` in moderation.ts applies (and, later, teammate D's
 * municipality updates, which go through the same call).
 */
import type { ReportStatus } from "@/types";
import type { HistoryEvent, HistoryItem } from "../domain/history";
import { NotificationModel, type NotificationDoc } from "../models/notification";
import type { ReportDoc } from "../models/report";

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
  /** The report's public id (same as `code`), for /report/[id]. */
  reportId: string;
  code: string;
  title: string;
  status: ReportStatus;
  date: string;
  read: boolean;
}

function build(report: ReportDoc, entry: HistoryItem) {
  const status = NOTIFIED[entry.event];
  if (!status) return null;
  return {
    userId: report.reporter.id,
    reportCode: report.code,
    reportTitle: report.title,
    event: entry.event,
    status,
    at: entry.at,
    read: false,
  };
}

const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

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
  const docs = report.history.map((entry) => build(report, entry)).filter((d) => d !== null);
  if (!docs.length) return;
  await NotificationModel.insertMany(docs, { ordered: false }).catch((error) => {
    const errors = (error as { writeErrors?: unknown[] }).writeErrors;
    if (!(errors?.length ? errors.every(isDuplicate) : isDuplicate(error))) throw error;
  });
}

const toClient = (n: NotificationDoc): ClientNotification => ({
  id: n._id.toString(),
  reportId: n.reportCode,
  code: n.reportCode,
  title: n.reportTitle,
  status: n.status,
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
