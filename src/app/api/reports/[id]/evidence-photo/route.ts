import { getSessionUser } from "@/server/auth/session";
import { canViewEvidencePhoto, isPublicEvidence } from "@/server/domain/access";
import { HttpError, route } from "@/server/http";
import { findReport } from "@/server/services/reports";
import { photoResponse, photoWidth } from "@/server/storage/respond";

export const GET = route<{ id: string }>(async (request, { id }) => {
  const report = await findReport(id);
  if (!report?.evidence || !canViewEvidencePhoto(report, await getSessionUser())) {
    throw new HttpError(404, "Photo not found.");
  }
  return photoResponse(report.evidence.photoFileId, isPublicEvidence(report), photoWidth(request));
});
