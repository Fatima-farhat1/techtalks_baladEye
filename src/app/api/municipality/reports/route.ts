import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { listAssignedReports } from "@/server/services/reports";

/** TB-77: lists reports for the municipality attached to the signed-in user. */
export const GET = route(async () => {
  const { municipalityId } = await requireUser("municipality");
  if (!municipalityId) throw new HttpError(403, "Your account is not linked to a municipality.");

  const reports = await listAssignedReports(municipalityId);
  return Response.json(reports.map(toResidentReport));
});
