import { STATUS_META } from "@/lib/constants";
import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { listReportsOf } from "@/server/services/reports";
import { parseCategoryFilter, parseStatusFilter } from "@/server/validation/filters";
import type { ReportStatus } from "@/types";

const STATUSES = Object.keys(STATUS_META) as ReportStatus[];

/** The signed-in resident's reports, optionally filtered by `status` and `category` (TB-71). */
export const GET = route(async (request) => {
  const user = await requireUser("resident", "admin");
  const params = new URL(request.url).searchParams;
  const reports = await listReportsOf(user.id, {
    statuses: parseStatusFilter(params, STATUSES),
    categories: parseCategoryFilter(params),
  });
  return Response.json(reports.map(toResidentReport));
});
