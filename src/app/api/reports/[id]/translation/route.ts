import { getSessionUser } from "@/server/auth/session";
import { canViewReport, isPublicReport } from "@/server/domain/access";
import { HttpError, route } from "@/server/http";
import { translateReports } from "@/server/services/report-translation";
import { findReport } from "@/server/services/reports";

/**
 * A report's title, description and address in Arabic, for whoever may see the report (anyone
 * for public reports, else the reporter and admins). The server reads the text itself, so this
 * can't be used to translate arbitrary input. Untranslated fields come back as written.
 */
export const GET = route<{ id: string }>(async (_request, { id }) => {
  const report = await findReport(id);
  if (!report || !(isPublicReport(report) || canViewReport(report, await getSessionUser()))) {
    throw new HttpError(404, "We couldn't find this report.");
  }
  return Response.json((await translateReports([report]))[report.code]);
});
