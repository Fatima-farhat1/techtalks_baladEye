import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { deleteReport, getAdminReport } from "@/server/services/moderation";
import { reportCode } from "@/server/validation/admin";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  await requireUser("admin");
  const report = await getAdminReport(id);
  if (!report) throw new HttpError(404, "This report no longer exists.");
  return Response.json(report);
});

/** Deletes the report for good, with its flags, notifications and photos. */
export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireUser("admin");
  return Response.json(await deleteReport(reportCode.parse(id), { id: admin.id, name: admin.fullName }));
});
