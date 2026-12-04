import { requireUser } from "@/server/auth/session";
import { requireEvidenceUser } from "@/server/domain/repair-evidence";
import { HttpError, route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { submitRepairEvidence } from "@/server/services/repair-evidence";
import { readPhoto, readUploadForm } from "@/server/storage/upload";
import { reportCode } from "@/server/validation/admin";
import { readEvidenceFields } from "@/server/validation/evidence";

/** TB-81: assigned staff submit one after-repair photo and an optional comment. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser("municipality");
  requireEvidenceUser(user);
  const code = reportCode.parse(id);
  const form = await readUploadForm(request);
  const input = readEvidenceFields(form);
  if (form.getAll("photo").length !== 1 || typeof form.get("photo") === "string" || !form.get("photo")) {
    throw new HttpError(400, "Add one after-repair photo.");
  }
  const photo = await readPhoto(form);
  return Response.json(toResidentReport(await submitRepairEvidence(code, input, photo, user)));
});
