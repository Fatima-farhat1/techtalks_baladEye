import type { ReportStatus } from "@/types";
import { apiFetch } from "./client";

/**
 * Served by this app (src/app/api/notifications), stored in MongoDB:
 *   GET  /notifications             -> { items: AppNotification[] (newest 20), unread }
 *   POST /notifications/read { ids? } -> { unread }   (no ids = mark all as read)
 */
export interface AppNotification {
  id: string;
  /** report_status (residents), or new_report, new_flag, new_message, evidence_submitted (admins),
   *  report_assigned, evidence_rejected (municipalities). */
  type: string;
  /** The report's public id; empty when the item is not about a report. */
  reportId: string;
  code: string;
  /** The report's title, or a message's subject. */
  title: string;
  /** Resident items: the status the menu names. */
  status?: ReportStatus;
  /** Staff items: the heading (English; translated with t()). */
  text?: string;
  /** Where the item leads. */
  link: string;
  date: string;
  read: boolean;
}

export function getNotifications(): Promise<{ items: AppNotification[]; unread: number }> {
  return apiFetch("/notifications");
}

export function markNotificationsRead(ids?: string[]): Promise<{ unread: number }> {
  return apiFetch("/notifications/read", { json: ids ? { ids } : {} });
}
