import { getSessionUser } from "@/server/auth/session";
import { canViewReport, isPublicReport } from "@/server/domain/access";
import { readJson, route } from "@/server/http";
import { findReports } from "@/server/services/reports";
import { MAX_BATCH, translateTexts } from "@/server/services/translate";
import { reportTranslationsBody } from "@/server/validation/translate";

/**
 * Titles and descriptions of many reports in Arabic, for lists (one request per page instead
 * of one per report). Body { ids } (at most 50) -> { [id]: { title, description } }. Same rule
 * as /api/reports/[id]/translation: public reports for anyone, others for the reporter and
 * admins; reports someone may not see are left out. Untranslated fields come back as written.
 */
export const POST = route(async (request) => {
  const { ids } = reportTranslationsBody.parse(await readJson(request));
  const [reports, user] = await Promise.all([findReports([...new Set(ids)]), getSessionUser()]);
  const visible = reports.filter((r) => isPublicReport(r) || canViewReport(r, user));

  const texts = [...new Set(visible.flatMap((r) => [r.title, r.description]))];
  const translated: Record<string, string> = {};
  for (let i = 0; i < texts.length; i += MAX_BATCH) {
    Object.assign(translated, await translateTexts(texts.slice(i, i + MAX_BATCH)));
  }
  const result = Object.fromEntries(
    visible.map((r) => [r.code, { title: translated[r.title] ?? r.title, description: translated[r.description] ?? r.description }]),
  );
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
});
