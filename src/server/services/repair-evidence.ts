/** TB-81: submit evidence using the existing photo storage primitives. */
import type { SessionUser } from "../auth/session";
import { canViewReport } from "../domain/access";
import {
  planEvidenceSubmission, requireEvidenceReport, requireEvidenceUser, type EvidenceSubmissionPlan,
} from "../domain/repair-evidence";
import { HttpError } from "../http";
import { ReportModel, type ReportDoc } from "../models/report";
import { deletePhoto, savePhoto, type PhotoType } from "../storage/photos";
import type { RepairEvidenceInput } from "../validation/evidence";
import { notifyReporter, notifyStaff } from "./notifications";

export interface RepairEvidenceStore {
  findAssigned(code: string, municipalityId: string): Promise<ReportDoc | null>;
  applySubmission(plan: EvidenceSubmissionPlan): Promise<ReportDoc | null>;
  hasEvidencePhoto(photoFileId: string): Promise<boolean>;
}

export interface EvidencePhotoStore {
  save(data: Buffer, contentType: PhotoType): Promise<string>;
  remove(photoFileId: string): Promise<void>;
}

const reportStore: RepairEvidenceStore = {
  findAssigned: (code, municipalityId) =>
    ReportModel.findOne({ code, "assignment.municipalityId": municipalityId }).lean<ReportDoc>(),
  applySubmission: ({ filter, update }) =>
    ReportModel.findOneAndUpdate(filter, update, { returnDocument: "after", runValidators: true }).lean<ReportDoc>(),
  hasEvidencePhoto: async (photoFileId) => !!(await ReportModel.exists({ "evidence.photoFileId": photoFileId })),
};

const photoStore: EvidencePhotoStore = { save: savePhoto, remove: deletePhoto };

/** Never delete a photo which a possibly committed report update still references. */
async function removeUnreferencedPhoto(id: string, store: RepairEvidenceStore, photos: EvidencePhotoStore) {
  try {
    if (!(await store.hasEvidencePhoto(id))) await photos.remove(id);
  } catch (error) {
    // Retain the file if reference lookup is uncertain; do not corrupt submitted evidence.
    console.error("Repair evidence photo cleanup needs a retry.", error);
  }
}

export async function submitRepairEvidence(
  code: string,
  input: RepairEvidenceInput,
  photo: { data: Buffer; type: PhotoType },
  user: SessionUser | null,
  store: RepairEvidenceStore = reportStore,
  photos: EvidencePhotoStore = photoStore,
): Promise<ReportDoc> {
  requireEvidenceUser(user);
  const report = await store.findAssigned(code, user.municipalityId);
  requireEvidenceReport(report, user);
  const photoFileId = await photos.save(photo.data, photo.type);
  let updated: ReportDoc;
  try {
    const result = await store.applySubmission(planEvidenceSubmission(report, user, input, photoFileId));
    if (!result) {
      const latest = await store.findAssigned(code, user.municipalityId);
      if (!latest || !canViewReport(latest, user)) throw new HttpError(404, "We couldn't find this report.");
      throw new HttpError(409, "This report changed before evidence could be submitted. Refresh the page.");
    }
    updated = result;
  } catch (error) {
    await removeUnreferencedPhoto(photoFileId, store, photos);
    throw error;
  }

  // A rejected submission has been replaced. Cleanup must not undo the new submission.
  if (report.evidence && report.evidence.photoFileId !== photoFileId) {
    await removeUnreferencedPhoto(report.evidence.photoFileId, store, photos);
  }
  await Promise.all([notifyReporter(updated, updated.history.at(-1)), notifyStaff(updated, updated.history.at(-1))]);
  return updated;
}
