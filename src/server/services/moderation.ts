/**
 * Everything the admin console does. Used by the admin API routes and by
 * features/admin/data/admin.service.ts. Callers must check the admin role first.
 */
import type { ReportCategory, ReportStatus } from "@/features/reports/types";
import { FlagModel } from "../models/flag";
import { ReportModel, type ReportDoc } from "../models/report";
import { toAdminReport } from "../serializers/admin";

async function openFlagCounts(codes: string[]) {
  const rows = await FlagModel.aggregate<{ _id: string; n: number }>([
    { $match: { status: "open", reportCode: { $in: codes } } },
    { $group: { _id: "$reportCode", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.n]));
}

async function withFlags(reports: ReportDoc[]) {
  const flags = await openFlagCounts(reports.map((r) => r.code));
  return reports.map((r) => toAdminReport(r, flags.get(r.code) ?? 0));
}

export async function listAdminReports(filter: { statuses?: ReportStatus[]; categories?: ReportCategory[] } = {}) {
  const reports = await ReportModel.find({
    ...(filter.statuses && { status: { $in: filter.statuses } }),
    ...(filter.categories && { category: { $in: filter.categories } }),
  })
    .sort({ submittedAt: -1 })
    .lean<ReportDoc[]>();
  return withFlags(reports);
}

export async function getAdminReport(code: string) {
  const report = await ReportModel.findOne({ code }).lean<ReportDoc>();
  return report ? (await withFlags([report]))[0] : null;
}

export async function getAdminOverview() {
  const [byStatus, openFlags, pendingEvidence] = await Promise.all([
    ReportModel.aggregate<{ _id: ReportStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    FlagModel.countDocuments({ status: "open" }),
    ReportModel.countDocuments({ status: "in_progress", "evidence.status": "pending" }),
  ]);
  const count = (status: ReportStatus) => byStatus.find((r) => r._id === status)?.n ?? 0;
  return {
    total: byStatus.reduce((sum, r) => sum + r.n, 0),
    pending: count("pending"),
    underReview: count("under_review"),
    approved: count("approved"),
    inProgress: count("in_progress"),
    resolved: count("resolved"),
    rejected: count("rejected"),
    awaitingReview: count("pending") + count("under_review"),
    openFlags,
    pendingEvidence,
  };
}
