import { requireUser } from "@/server/auth/session";
import { canViewReport } from "@/server/domain/access";
import { HttpError, route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { findReport } from "@/server/services/reports";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  const report = await findReport(id);
  // 404 for other people's reports too, so their existence isn't revealed.
  if (!report || !canViewReport(report, user)) throw new HttpError(404, "We couldn't find this report.");
  return Response.json(toResidentReport(report));
});
