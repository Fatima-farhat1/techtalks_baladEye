import { getSessionUser } from "@/server/auth/session";
import { canViewReport, isPublicReport } from "@/server/domain/access";
import { HttpError, route } from "@/server/http";
import { findReport } from "@/server/services/reports";
import { translateTexts } from "@/server/services/translate";

/**
 * A report's title and description in Arabic, for whoever may see the report (anyone for
 * public reports, else the reporter and admins). The server reads the text itself, so this
 * can't be used to translate arbitrary input. Untranslated fields come back as written.
 */
export const GET = route<{ id: string }>(async (_request, { id }) => {
  const report = await findReport(id);
  if (!report || !(isPublicReport(report) || canViewReport(report, await getSessionUser()))) {
    throw new HttpError(404, "We couldn't find this report.");
  }
  const t = await translateTexts([report.title, report.description]);
  return Response.json({
    title: t[report.title] ?? report.title,
    description: t[report.description] ?? report.description,
    translated: report.title in t || report.description in t,
  });
});
