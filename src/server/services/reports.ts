import { PUBLIC_REPORT_STATUSES, type ReportCategory } from "@/features/reports/types";
import type { ReportStatus as ResidentStatus } from "@/types";
import type { SessionUser } from "../auth/session";
import { nextReportCode } from "../domain/codes";
import { cityFromCoordinates } from "../domain/geo";
import { historyEntry } from "../domain/history";
import { ReportModel, type ReportDoc } from "../models/report";
import { notifyNewReport } from "./notifications";
import { deletePhoto, savePhoto, type PhotoType } from "../storage/photos";
import type { ReportFields } from "../validation/report";

/** First sentence of the description, as the report form has always titled reports. */
const titleFrom = (description: string) =>
  description.split(/[.\n]/)[0].slice(0, 70).trim() || description.slice(0, 70).trim();

export async function createReport(
  user: SessionUser,
  fields: ReportFields,
  photo: { data: Buffer; type: PhotoType },
): Promise<ReportDoc> {
  const photoFileId = await savePhoto(photo.data, photo.type);
  try {
    const submittedAt = new Date();
    const report = await ReportModel.create({
      ...fields,
      code: await nextReportCode(),
      reporter: { id: user.id, name: user.fullName },
      title: titleFrom(fields.description),
      city: cityFromCoordinates(fields.latitude, fields.longitude),
      photoFileId,
      status: "pending",
      submittedAt,
      history: [
        historyEntry("submitted", "pending", {
          at: submittedAt,
          by: { id: user.id, name: user.fullName, role: user.role },
        }),
      ],
    });
    const saved = report.toObject();
    await notifyNewReport(saved);
    return saved;
  } catch (error) {
    // A failed acknowledgement may follow a committed report write.
    try {
      if (!(await ReportModel.exists({ photoFileId }))) await deletePhoto(photoFileId);
    } catch (cleanupError) {
      console.error("Report photo cleanup needs a retry.", cleanupError);
    }
    throw error;
  }
}

export const findReport = (code: string) => ReportModel.findOne({ code }).lean<ReportDoc>();
export const findReports = (codes: string[]) => ReportModel.find({ code: { $in: codes } }).lean<ReportDoc[]>();

export interface ReportFilter {
  /** Resident-facing statuses: `waiting_confirmation` is "in progress with evidence pending". */
  statuses?: ResidentStatus[];
  categories?: ReportCategory[];
}

function statusClause(status: ResidentStatus) {
  if (status === "waiting_confirmation") return { status: "in_progress" as const, "evidence.status": "pending" as const };
  if (status === "in_progress") return { status, "evidence.status": { $ne: "pending" as const } };
  return { status };
}

function listReports(base: object, { statuses, categories }: ReportFilter, projection?: Record<string, 0>) {
  return ReportModel.find({
    $and: [
      base,
      categories ? { category: { $in: categories } } : {},
      statuses ? { $or: statuses.map(statusClause) } : {},
    ],
  }, projection)
    .sort({ submittedAt: -1 })
    .lean<ReportDoc[]>();
}

export const listReportsOf = (userId: string, filter: ReportFilter = {}) =>
  listReports({ "reporter.id": userId }, filter);

/** Public reports assigned to this municipality, newest first. */
export const listAssignedReports = (municipalityId: string) =>
  listReports({ "assignment.municipalityId": municipalityId, status: { $in: PUBLIC_REPORT_STATUSES } }, {});

/** Pending, under review and rejected reports can never be returned, whatever the filter says. */
export const listPublicReports = (filter: ReportFilter = {}) =>
  listReports({ status: { $in: PUBLIC_REPORT_STATUSES } }, filter);

/** The Explore page only needs the report itself: skip history, evidence and assignment. */
export const listPublicReportsLean = () =>
  listReports({ status: { $in: PUBLIC_REPORT_STATUSES } }, {}, { history: 0, evidence: 0, assignment: 0 });
