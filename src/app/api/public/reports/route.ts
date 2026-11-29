import { PUBLIC_STATUSES } from "@/lib/constants";
import { route } from "@/server/http";
import { toPublicApiReport } from "@/server/serializers/public";
import { listPublicReports } from "@/server/services/reports";
import { parseCategoryFilter, parseStatusFilter } from "@/server/validation/filters";

export const dynamic = "force-dynamic";

/** TB-71: public reports, optionally filtered by `status` and `category`. */
export const GET = route(async (request) => {
  const params = new URL(request.url).searchParams;
  const reports = await listPublicReports({
    statuses: parseStatusFilter(params, PUBLIC_STATUSES),
    categories: parseCategoryFilter(params),
  });
  return Response.json(reports.map(toPublicApiReport));
});
