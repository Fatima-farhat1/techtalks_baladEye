import type { ReportStatus } from "@/features/reports/types";

/**
 * Every history entry is created here (seam for TB-70, report status history).
 * Serializers turn an event into the admin timeline and the resident timeline.
 */
export const HISTORY_EVENTS = [
  "submitted",
  "approved",
  "rejected",
  "assigned",
  "progress",
  "evidence_submitted",
  "evidence_rejected",
  "resolved",
  "unpublished",
] as const;
export type HistoryEvent = (typeof HISTORY_EVENTS)[number];

export interface HistoryItem {
  event: HistoryEvent;
  /** The report's stored status after this event. */
  status: ReportStatus;
  note?: string;
  at: Date;
  by?: { id: string; name: string; role?: string };
}

export function historyEntry(
  event: HistoryEvent,
  status: ReportStatus,
  extra: Partial<Pick<HistoryItem, "note" | "at" | "by">> = {},
): HistoryItem {
  return { event, status, at: new Date(), ...extra };
}
