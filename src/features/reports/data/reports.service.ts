import { dbConnect } from "@/server/db";
import type { ReportDoc } from "@/server/models/report";
import { findReport, listPublicReports } from "@/server/services/reports";
import {
  PUBLIC_REPORT_STATUSES,
  type PublicReport,
  type PublicReportStatus,
  type ReportRecord,
} from "../types";

/**
 * Public reports service. SERVER-SIDE ONLY (import from Server Components /
 * route handlers, never from a "use client" file).
 *
 * The visibility filter + the field allow-list below stay as defence in depth.
 */

/** "Bliss Street, Hamra, Beirut" -> "Bliss Street, Hamra" (the city is shown next to it). */
function withoutCity(address: string, city: string) {
  const suffix = `, ${city}`;
  return address.endsWith(suffix) ? address.slice(0, -suffix.length) : address;
}

function toRecord(report: ReportDoc): ReportRecord {
  return {
    id: report.code,
    category: report.category,
    title: report.title,
    description: report.description,
    imageUrl: report.photoFileId ? `/api/reports/${report.code}/photo` : null,
    latitude: report.latitude,
    longitude: report.longitude,
    locationName: withoutCity(report.address, report.city),
    city: report.city,
    status: report.status,
    submittedAt: report.submittedAt.toISOString(),
    reporter: { id: report.reporter.id, name: report.reporter.name },
  };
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
  await dbConnect();
  const records = (await listPublicReports()).map(toRecord);
  return records.filter(isPubliclyVisible).map(toPublicReport);
}

/** One public report, or null if missing OR not public (never leaks existence). */
export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  await dbConnect();
  const report = await findReport(id);
  if (!report) return null;
  const record = toRecord(report);
  return isPubliclyVisible(record) ? toPublicReport(record) : null;
}
