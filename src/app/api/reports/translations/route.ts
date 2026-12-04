import { getSessionUser } from "@/server/auth/session";
import { canViewReport, isPublicReport } from "@/server/domain/access";
import { readJson, route } from "@/server/http";
import { translateReports } from "@/server/services/report-translation";
import { findReports } from "@/server/services/reports";
import { reportTranslationsBody } from "@/server/validation/translate";

/**
 * Title, description and address of many reports in Arabic, for lists (one request per page
 * instead of one per report). Body { ids } (at most 50) -> { [id]: { title, description,
 * address, location, translated } }. Same rule as /api/reports/[id]/translation: public reports
 * for anyone, others for the reporter and admins; reports someone may not see are left out.
 */
export const POST = route(async (request) => {
  const { ids } = reportTranslationsBody.parse(await readJson(request));
  const [reports, user] = await Promise.all([findReports([...new Set(ids)]), getSessionUser()]);
  const visible = reports.filter((r) => isPublicReport(r) || canViewReport(r, user));
  return Response.json(await translateReports(visible), { headers: { "Cache-Control": "no-store" } });
});
