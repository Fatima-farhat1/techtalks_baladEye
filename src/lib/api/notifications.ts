import type { ReportStatus } from "@/types";
import { apiFetch } from "./client";

/**
 * Served by this app (src/app/api/notifications), stored in MongoDB:
 *   GET  /notifications             -> { items: AppNotification[] (newest 20), unread }
 *   POST /notifications/read { ids? } -> { unread }   (no ids = mark all as read)
 */
export interface AppNotification {
  id: string;
  reportId: string;
  code: string;
  title: string;
  status: ReportStatus;
  date: string;
  read: boolean;
}

export function getNotifications(): Promise<{ items: AppNotification[]; unread: number }> {
  return apiFetch("/notifications");
}

export function markNotificationsRead(ids?: string[]): Promise<{ unread: number }> {
  return apiFetch("/notifications/read", { json: ids ? { ids } : {} });
}
