import type { ReportRecord, ReportStatus } from "@/features/reports/types";

/** Why a new report can be rejected (shown in the Reject dialog). */
export const REPORT_REJECTION_REASONS = [
  "Duplicate report",
  "Not an infrastructure issue",
  "Photo missing or unclear",
  "Location does not match the photo",
  "Inappropriate content",
  "Other",
] as const;

/** Why repair evidence can be rejected. */
export const EVIDENCE_REJECTION_REASONS = [
  "Photo does not show the repair",
  "Repair looks incomplete",
  "Photo does not match the location",
  "Photo was not taken after the request",
  "Other",
] as const;

export interface Municipality {
  id: string;
  name: string;
  /** Cities this body normally covers (used to suggest a default). */
  cities: string[];
}

export interface HistoryEntry {
  /** Short label, e.g. "Approved". */
  label: string;
  /** Tone of the dot in the timeline. */
  tone: "neutral" | "info" | "good" | "warn" | "bad";
  note?: string;
  /** ISO 8601 */
  at: string;
}

export interface Rejection {
  reason: string;
  message: string;
  at: string;
  by: string;
}

export interface Assignment {
  municipalityId: string;
  at: string;
  by: string;
}

export type EvidenceStatus = "pending" | "approved" | "rejected";

/** Repair evidence submitted by the assigned municipality. */
export interface RepairEvidence {
  status: EvidenceStatus;
  submittedBy: string;
  submittedAt: string;
  comment: string;
  afterPhotoUrl: string;
  /** Distance between the after-photo and the report pin, in metres. Absent when unknown. */
  distanceFromPinM?: number;
  /** Filled after the admin decides. */
  decision?: { reason?: string; message?: string; at: string; by: string };
}

/** Admin view of a report: the record plus moderation metadata. */
export interface AdminReport extends ReportRecord {
  history: HistoryEntry[];
  rejection?: Rejection;
  assignment?: Assignment;
  evidence?: RepairEvidence;
  /** Number of OPEN flags from residents. */
  openFlags: number;
}

export type FlagStatus = "open" | "dismissed" | "actioned";

export interface ReportFlag {
  id: string;
  reportId: string;
  reason: string;
  details: string;
  /** How many residents flagged it for this reason. */
  count: number;
  flaggedAt: string;
  status: FlagStatus;
  resolution?: { note: string; at: string; by: string };
}

export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export type { ReportStatus };
