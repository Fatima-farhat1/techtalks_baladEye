import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { DAY, enforceLimit } from "@/server/services/rate-limit";
import { createReport } from "@/server/services/reports";
import { readPhoto, readUploadForm } from "@/server/storage/upload";
import { reportFields } from "@/server/validation/report";

/** TB-73: submit a report (multipart: category, description, latitude, longitude, address, photo). */
export const POST = route(async (request) => {
  const user = await requireUser("resident", "admin");
  const form = await readUploadForm(request);
  const fields = reportFields.parse(Object.fromEntries(form));
  const photo = await readPhoto(form);
  // Counted only for valid submissions, so fixing a mistake doesn't use up the allowance.
  await enforceLimit(`report:${user.id}`, 10, DAY, "You can send up to 10 reports a day. Please try again tomorrow.");
  return Response.json(toResidentReport(await createReport(user, fields, photo)), { status: 201 });
});
