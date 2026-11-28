import {
  PUBLIC_REPORT_STATUSES,
  type PublicReport,
  type PublicReportStatus,
  type ReportRecord,
} from "../types";
import { getRecordStore } from "./store";

/**
 * Public reports service. SERVER-SIDE ONLY (import from Server Components /
 * route handlers, never from a "use client" file).
 *
 * To connect the real backend, change ONLY `loadReportRecords()`, e.g.
 *
 *   await dbConnect();
 *   return ReportModel.find({ status: { $in: PUBLIC_REPORT_STATUSES } }).lean();
 *
 * The visibility filter + the field allow-list below stay as defence in depth.
 */
async function loadReportRecords(): Promise<ReportRecord[]> {
  return getRecordStore();
}

export function isPubliclyVisible(
  record: ReportRecord,
): record is ReportRecord & { status: PublicReportStatus } {
  return (PUBLIC_REPORT_STATUSES as readonly string[]).includes(record.status);
}

/** Explicit allow-list (no spread) so private fields can never leak by accident. */
function toPublicReport(
  record: ReportRecord & { status: PublicReportStatus },
): PublicReport {
  return {
    id: record.id,
    category: record.category,
    title: record.title?.trim() || "",
    description: record.description,
    imageUrl: record.imageUrl,
    latitude: record.latitude,
    longitude: record.longitude,
    locationName: record.locationName,
    city: record.city,
    status: record.status,
    submittedAt: record.submittedAt,
  };
}

/** All publicly visible reports, newest first. */
export async function getPublicReports(): Promise<PublicReport[]> {
  const records = await loadReportRecords();
  return records
    .filter(isPubliclyVisible)
    .map(toPublicReport)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/** One public report, or null if missing OR not public (never leaks existence). */
export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  const reports = await getPublicReports();
  return reports.find((r) => r.id === id) ?? null;
}
