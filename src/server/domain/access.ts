/** Who may see what. */
import { PUBLIC_REPORT_STATUSES } from "@/features/reports/types";
import type { SessionUser } from "../auth/session";
import type { ReportDoc } from "../models/report";

export const isPublicReport = (report: ReportDoc) =>
  (PUBLIC_REPORT_STATUSES as readonly string[]).includes(report.status);

export const isReporter = (report: ReportDoc, user: SessionUser | null) => !!user && report.reporter.id === user.id;

/** Full report details: the reporter, admins, and the assigned municipality while public. */
export const canViewReport = (report: ReportDoc, user: SessionUser | null) =>
  user?.role === "municipality"
    ? !!user.municipalityId && report.assignment?.municipalityId === user.municipalityId && isPublicReport(report)
    : isReporter(report, user) || user?.role === "admin";

export const canViewReportPhoto = (report: ReportDoc, user: SessionUser | null) =>
  isPublicReport(report) || canViewReport(report, user);

/** After-repair photos become public only once approved on a public report. */
export const isPublicEvidence = (report: ReportDoc) =>
  report.evidence?.status === "approved" && isPublicReport(report);

export const canViewEvidencePhoto = (report: ReportDoc, user: SessionUser | null) =>
  isPublicEvidence(report) || canViewReport(report, user);
