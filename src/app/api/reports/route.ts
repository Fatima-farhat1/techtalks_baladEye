import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { createReport } from "@/server/services/reports";
import { readPhoto, readUploadForm } from "@/server/storage/upload";
import { reportFields } from "@/server/validation/report";

/** TB-73: submit a report (multipart: category, description, latitude, longitude, address, photo). */
export const POST = route(async (request) => {
  const user = await requireUser("resident");
  const form = await readUploadForm(request);
  const fields = reportFields.parse(Object.fromEntries(form));
  const photo = await readPhoto(form);
  return Response.json(toResidentReport(await createReport(user, fields, photo)), { status: 201 });
});
