/**
 * What residents wrote on a report (title, description, address,
 * the moderator's rejection message), in Arabic. Used by
 * GET /api/reports/[id]/translation and POST /api/reports/translations; callers check access.
 * Untranslated fields come back as written. Must not import next/*.
 */
import { withoutCity } from "../domain/address";
import type { ReportDoc } from "../models/report";
import { MAX_BATCH, translateTexts } from "./translate";

export interface ReportTranslation {
  title: string;
  description: string;
  address: string;
  /** The address without the city, as lists show it. */
  location: string;
  /** The moderator's message when the report was rejected (empty if none). */
  rejection: string;
}

const sources = (r: ReportDoc): ReportTranslation => ({
  title: r.title,
  description: r.description,
  address: r.address,
  location: withoutCity(r.address, r.city),
  rejection: r.rejection?.message ?? "",
});

export async function translateReports(reports: ReportDoc[]): Promise<Record<string, ReportTranslation & { translated: boolean }>> {
  const texts = [...new Set(reports.flatMap((r) => Object.values(sources(r))))];
  const done: Record<string, string> = {};
  for (let i = 0; i < texts.length; i += MAX_BATCH) {
    Object.assign(done, await translateTexts(texts.slice(i, i + MAX_BATCH)));
  }
  return Object.fromEntries(
    reports.map((r) => {
      const source = sources(r);
      const fields = Object.fromEntries(
        Object.entries(source).map(([key, text]) => [key, done[text] ?? text]),
      ) as unknown as ReportTranslation;
      return [r.code, { ...fields, translated: Object.values(source).some((text) => text in done) }];
    }),
  );
}
