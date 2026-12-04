/** Database report -> the `Report` shape of the resident screens (src/types). */
import type { Report, ReportStatus } from "@/types";
import { ISSUE_CATEGORY } from "../domain/categories";
import type { HistoryEvent } from "../domain/history";
import type { ReportDoc } from "../models/report";

/** "Waiting confirmation" is not stored: it means repair evidence is waiting for an admin. */
export function residentStatus(report: ReportDoc): ReportStatus {
  return report.status === "in_progress" && report.evidence?.status === "pending"
    ? "waiting_confirmation"
    : report.status;
}

const TIMELINE: Record<HistoryEvent, { status?: ReportStatus; comment: string }> = {
  submitted: { comment: "Submitted" },
  approved: { comment: "Published" },
  rejected: { comment: "Rejected" },
  assigned: { comment: "Assigned to the municipality" },
  progress: { comment: "Progress update" },
  evidence_submitted: { status: "waiting_confirmation", comment: "Repair evidence submitted" },
  evidence_rejected: { comment: "Repair evidence rejected" },
  resolved: { comment: "Repair confirmed" },
  unpublished: { comment: "Back under review" },
};

export function toResidentReport(report: ReportDoc): Report {
  const status = residentStatus(report);
  const history = report.history.map((entry) => ({
    status: TIMELINE[entry.event].status ?? entry.status,
    date: entry.at.toISOString(),
    comment: entry.note || TIMELINE[entry.event].comment,
  }));
  const { evidence, rejection } = report;

  return {
    id: report.code,
    code: report.code,
    category: ISSUE_CATEGORY[report.category],
    title: report.title,
    description: report.description,
    address: report.address,
    latitude: report.latitude,
    longitude: report.longitude,
    photoUrl: report.photoFileId ? `/api/reports/${report.code}/photo` : undefined,
    status,
    submittedAt: report.submittedAt.toISOString(),
    history,
    statusNote:
      status === "pending"
        ? "Waiting for moderator review"
        : status === "waiting_confirmation"
          ? "Evidence sent, waiting for admin confirmation"
          : history.at(-1)?.comment,
    rejectionReason:
      status === "rejected" && rejection
        ? [rejection.reason, rejection.message].filter(Boolean).join(". ")
        : undefined,
    rejection:
      status === "rejected" && rejection
        ? { reason: rejection.reason, ...(rejection.message && { message: rejection.message }) }
        : undefined,
    assignedToMunicipality: !!report.assignment,
    repairEvidence: evidence && {
      status: evidence.status,
      photoUrl: `/api/reports/${report.code}/evidence-photo?v=${evidence.photoFileId}`,
      comment: evidence.comment || undefined,
      submittedAt: evidence.submittedAt.toISOString(),
      feedback:
        evidence.status === "rejected" ? evidence.decision?.message || evidence.decision?.reason : undefined,
    },
  };
}
