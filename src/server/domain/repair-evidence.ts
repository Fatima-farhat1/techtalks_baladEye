/** TB-81: repair evidence stays pending until the existing admin verification flow. */
import type { SessionUser } from "../auth/session";
import { HttpError } from "../http";
import type { ReportDoc, ReportEvidence } from "../models/report";
import type { RepairEvidenceInput } from "../validation/evidence";
import { canViewReport } from "./access";
import { historyEntry } from "./history";

type MunicipalityUser = SessionUser & { role: "municipality"; municipalityId: string };

export function requireEvidenceUser(user: SessionUser | null): asserts user is MunicipalityUser {
  if (!user) throw new HttpError(401, "Please log in to continue.");
  if (user.role !== "municipality") throw new HttpError(403, "Only municipality staff can submit repair evidence.");
  if (!user.municipalityId) throw new HttpError(403, "Your account is not linked to a municipality.");
}

export function requireEvidenceReport(report: ReportDoc | null, user: SessionUser): asserts report is ReportDoc {
  if (!report || !canViewReport(report, user)) throw new HttpError(404, "We couldn't find this report.");
  if (report.status !== "in_progress" || (report.evidence && report.evidence.status !== "rejected")) {
    throw new HttpError(409, "Evidence cannot be submitted in this report's current state. Refresh the page.");
  }
}

/** Capture ownership, status, and the evidence version in one atomic report write. */
export function planEvidenceSubmission(
  report: ReportDoc | null,
  user: SessionUser | null,
  input: RepairEvidenceInput,
  photoFileId: string,
  at = new Date(),
) {
  requireEvidenceUser(user);
  requireEvidenceReport(report, user);
  const evidence: ReportEvidence = {
    status: "pending", photoFileId, comment: input.comment,
    submittedAt: at, submittedBy: { id: user.id, name: user.fullName },
  };
  return {
    filter: {
      code: report.code,
      "assignment.municipalityId": user.municipalityId,
      status: "in_progress" as const,
      ...(report.evidence ? {
        "evidence.status": "rejected" as const,
        "evidence.photoFileId": report.evidence.photoFileId,
        "evidence.submittedAt": report.evidence.submittedAt,
      } : { evidence: { $exists: false } }),
    },
    update: {
      $set: { evidence },
      $push: {
        history: historyEntry("evidence_submitted", "in_progress", {
          at, note: input.comment || undefined,
          by: { id: user.id, name: user.fullName, role: "municipality" },
        }),
      },
    },
  };
}

export type EvidenceSubmissionPlan = ReturnType<typeof planEvidenceSubmission>;
