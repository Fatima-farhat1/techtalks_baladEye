/** Database report -> the `AdminReport` shape of the admin console. Admins only. */
import type { AdminReport, HistoryEntry, ReportFlag } from "@/features/admin/types";
import type { HistoryEvent } from "../domain/history";
import type { FlagDoc } from "../models/flag";
import type { ReportDoc } from "../models/report";

const TIMELINE: Record<HistoryEvent, Pick<HistoryEntry, "label" | "tone"> & { note?: string }> = {
  submitted: { label: "Pending", tone: "neutral" },
  approved: { label: "Approved", tone: "good", note: "Published on the public map" },
  rejected: { label: "Rejected", tone: "bad" },
  assigned: { label: "In progress", tone: "warn" },
  progress: { label: "Progress update", tone: "warn" },
  evidence_submitted: { label: "Evidence submitted", tone: "info" },
  evidence_rejected: { label: "Evidence rejected", tone: "bad" },
  resolved: { label: "Resolved", tone: "good", note: "Completion evidence approved" },
  unpublished: { label: "Under review", tone: "info" },
};

export function toAdminReport(report: ReportDoc, openFlags = 0): AdminReport {
  const { rejection, assignment, evidence } = report;
  return {
    id: report.code,
    category: report.category,
    title: report.title,
    description: report.description,
    imageUrl: report.photoFileId ? `/api/reports/${report.code}/photo` : null,
    latitude: report.latitude,
    longitude: report.longitude,
    locationName: report.address,
    city: report.city,
    status: report.status,
    submittedAt: report.submittedAt.toISOString(),
    reporter: { id: report.reporter.id, name: report.reporter.name, phone: report.reporter.phone },
    history: report.history.map((entry) => {
      const { label, tone, note } = TIMELINE[entry.event];
      return {
        label,
        tone,
        note: entry.note ?? (entry.event === "submitted" ? `Submitted by ${report.reporter.name}` : note),
        at: entry.at.toISOString(),
      };
    }),
    rejection: rejection && {
      reason: rejection.reason,
      message: rejection.message ?? "",
      at: rejection.at.toISOString(),
      by: rejection.by.name,
    },
    assignment: assignment && {
      municipalityId: assignment.municipalityId,
      at: assignment.at.toISOString(),
      by: assignment.by.name,
    },
    evidence: evidence && {
      status: evidence.status,
      submittedBy: evidence.submittedBy.name,
      submittedAt: evidence.submittedAt.toISOString(),
      comment: evidence.comment,
      afterPhotoUrl: `/api/reports/${report.code}/evidence-photo?v=${evidence.photoFileId}`,
      distanceFromPinM: evidence.distanceFromPinM,
      decision: evidence.decision && {
        reason: evidence.decision.reason,
        message: evidence.decision.message,
        at: evidence.decision.at.toISOString(),
        by: evidence.decision.by.name,
      },
    },
    openFlags,
  };
}

export function toReportFlag(flag: FlagDoc): ReportFlag {
  const { resolution } = flag;
  return {
    id: flag._id.toString(),
    reportId: flag.reportCode,
    reason: flag.reason,
    details: flag.details,
    count: flag.count,
    flaggedAt: flag.flaggedAt.toISOString(),
    status: flag.status,
    resolution: resolution && { note: resolution.note, at: resolution.at.toISOString(), by: resolution.by.name },
  };
}
