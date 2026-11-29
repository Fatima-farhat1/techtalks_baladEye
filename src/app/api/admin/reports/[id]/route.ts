import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { getAdminReport } from "@/server/services/moderation";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  await requireUser("admin");
  const report = await getAdminReport(id);
  if (!report) throw new HttpError(404, "This report no longer exists.");
  return Response.json(report);
});
