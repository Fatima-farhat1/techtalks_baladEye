import { isPublicReport } from "@/server/domain/access";
import { HttpError, route } from "@/server/http";
import { toPublicApiReport } from "@/server/serializers/public";
import { findReport } from "@/server/services/reports";

export const dynamic = "force-dynamic";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  const report = await findReport(id);
  if (!report || !isPublicReport(report)) throw new HttpError(404, "We couldn't find this report.");
  return Response.json(toPublicApiReport(report));
});
