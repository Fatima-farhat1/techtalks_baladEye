import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { getEvidenceRequest } from "@/server/services/moderation";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  await requireUser("admin");
  const report = await getEvidenceRequest(id);
  if (!report) throw new HttpError(404, "This evidence request no longer exists.");
  return Response.json(report);
});
