import type { SessionUser } from "../auth/session";
import { nextReportCode } from "../domain/codes";
import { cityFromCoordinates } from "../domain/geo";
import { historyEntry } from "../domain/history";
import { ReportModel, type ReportDoc } from "../models/report";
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
    return report.toObject();
  } catch (error) {
    await deletePhoto(photoFileId).catch(() => {}); // never keep a photo without a report
    throw error;
  }
}

export const findReport = (code: string) => ReportModel.findOne({ code }).lean<ReportDoc>();

export const listReportsOf = (userId: string) =>
  ReportModel.find({ "reporter.id": userId }).sort({ submittedAt: -1 }).lean<ReportDoc[]>();
