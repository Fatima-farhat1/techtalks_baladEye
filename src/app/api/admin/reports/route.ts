import { REPORT_STATUSES } from "@/features/reports/types";
import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { listAdminReports } from "@/server/services/moderation";
import { parseCategoryFilter, parseStatusFilter } from "@/server/validation/filters";

/** TB-74: the review queue is `?status=pending,under_review`. */
export const GET = route(async (request) => {
  await requireUser("admin");
  const params = new URL(request.url).searchParams;
  return Response.json(
    await listAdminReports({
      statuses: parseStatusFilter(params, REPORT_STATUSES),
      categories: parseCategoryFilter(params),
    }),
  );
});
