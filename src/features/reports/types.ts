/**
 * Report domain types.
 *
 * `ReportRecord` is the INTERNAL shape (what the database will hold, including
 * private reporter data). `PublicReport` is the ONLY shape that is ever sent to
 * the browser on the public pages. Never add reporter fields to `PublicReport`.
 */

export const REPORT_CATEGORIES = [
  "pothole",
  "streetlight",
  "road",
  "garbage",
  "water",
  "other",
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_STATUSES = [
  "pending",
  "under_review",
  "approved",
  "in_progress",
  "resolved",
  "rejected",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Only these statuses may appear on the public map. */
export const PUBLIC_REPORT_STATUSES = [
  "approved",
  "in_progress",
  "resolved",
] as const satisfies readonly ReportStatus[];
export type PublicReportStatus = (typeof PUBLIC_REPORT_STATUSES)[number];

/** Internal record. Replace the mock source with MongoDB documents of this shape. */
export interface ReportRecord {
  id: string;
  category: ReportCategory;
  title?: string;
  description: string;
  imageUrl: string | null;
  latitude: number;
  longitude: number;
  /** Street / landmark, e.g. "Bliss Street, Hamra" */
  locationName: string;
  /** City / district used by the location filter, e.g. "Beirut" */
  city: string;
  status: ReportStatus;
  /** ISO 8601 */
  submittedAt: string;
  /** PRIVATE: never exposed publicly. */
  reporter: { id: string; name: string; phone?: string };
}

/** Safe, public-facing report. Serializable (server -> client). */
export interface PublicReport {
  id: string;
  category: ReportCategory;
  title: string;
  description: string;
  imageUrl: string | null;
  latitude: number;
  longitude: number;
  locationName: string;
  city: string;
  status: PublicReportStatus;
  submittedAt: string;
}
