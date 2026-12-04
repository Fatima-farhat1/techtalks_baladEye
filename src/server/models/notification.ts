import mongoose, { Schema, type Model, type Types } from "mongoose";
import { REPORT_STATUSES } from "@/features/reports/types";
import type { ReportStatus } from "@/types";
import { HISTORY_EVENTS, type HistoryEvent } from "../domain/history";

/** One status update on a report, for one user (the reporter). Created by services/notifications. */
export interface NotificationDoc {
  _id: Types.ObjectId;
  /** The recipient's user id. */
  userId: string;
  reportCode: string;
  reportTitle: string;
  event: HistoryEvent;
  /** The status the resident screens show for this update (may be the derived `waiting_confirmation`). */
  status: ReportStatus;
  /** When the update happened (the history entry's time). */
  at: Date;
  read: boolean;
}

const schema = new Schema<NotificationDoc>({
  userId: { type: String, required: true },
  reportCode: { type: String, required: true },
  reportTitle: { type: String, required: true },
  event: { type: String, enum: HISTORY_EVENTS, required: true },
  status: { type: String, enum: [...REPORT_STATUSES, "waiting_confirmation"], required: true },
  at: { type: Date, required: true },
  read: { type: Boolean, required: true, default: false },
});
schema.index({ userId: 1, at: -1 });
// One notification per history entry: replays (seed, retries) can't duplicate it.
schema.index({ userId: 1, reportCode: 1, event: 1, at: 1 }, { unique: true });

export const NotificationModel =
  (mongoose.models.Notification as Model<NotificationDoc> | undefined) ??
  mongoose.model<NotificationDoc>("Notification", schema);
