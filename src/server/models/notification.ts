import mongoose, { Schema, type Model, type Types } from "mongoose";
import { REPORT_STATUSES } from "@/features/reports/types";
import type { ReportStatus } from "@/types";
import { HISTORY_EVENTS, type HistoryEvent } from "../domain/history";

/**
 * What a notification is about. `report_status` (the default, and every notification created
 * before this field existed) is a status update for the reporter; the others go to staff.
 */
export const NOTIFICATION_TYPES = [
  "report_status",
  "new_report",
  "new_flag",
  "new_message",
  "evidence_submitted",
  "report_assigned",
  "evidence_rejected",
  "repair_confirmed",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** One notification for one user. Created by services/notifications. */
export interface NotificationDoc {
  _id: Types.ObjectId;
  /** The recipient's user id. */
  userId: string;
  type: NotificationType;
  /** Set when the notification is about a report. */
  reportCode?: string;
  /** The report's title, or for a message its subject: the second line of the item. */
  reportTitle?: string;
  event?: HistoryEvent;
  /** For `report_status`: the status the resident screens show (may be the derived `waiting_confirmation`). */
  status?: ReportStatus;
  /** The heading, in English: a key of lib/i18n/dictionary.ts. Resident items use their status instead. */
  text?: string;
  /** Where the item leads. */
  link?: string;
  /** When it happened. */
  at: Date;
  read: boolean;
}

const schema = new Schema<NotificationDoc>({
  userId: { type: String, required: true },
  type: { type: String, enum: NOTIFICATION_TYPES, required: true, default: "report_status" },
  reportCode: String,
  reportTitle: String,
  event: { type: String, enum: HISTORY_EVENTS },
  status: { type: String, enum: [...REPORT_STATUSES, "waiting_confirmation"] },
  text: String,
  link: String,
  at: { type: Date, required: true },
  read: { type: Boolean, required: true, default: false },
});
schema.index({ userId: 1, at: -1 });
// One notification per history entry: replays (seed, retries) can't duplicate it.
schema.index({ userId: 1, reportCode: 1, event: 1, at: 1 }, { unique: true });

export const NotificationModel =
  (mongoose.models.Notification as Model<NotificationDoc> | undefined) ??
  mongoose.model<NotificationDoc>("Notification", schema);
