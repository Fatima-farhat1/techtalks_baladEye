import type { ContactValues, FlagValues, MisuseValues } from "@/lib/validation/support";
import { apiFetch } from "./client";

/**
 * Served by this app (src/app/api), stored in MongoDB and read on the admin "Messages" page:
 *   POST /contact               { name, email, topic, message }              -> 201
 *   POST /misuse-reports        { type, reportCode?, description, email? }   -> 201 (a public report ID also flags it)
 *   POST /reports/:id/flags     { reason, details? }                         -> 201 (signed in; once per report)
 * 429 when one network sends too many.
 */
export async function sendContactMessage(values: ContactValues): Promise<void> {
  await apiFetch("/contact", { json: values });
}

export async function submitMisuseReport(values: MisuseValues): Promise<void> {
  await apiFetch("/misuse-reports", { json: values });
}

export async function flagReport(reportId: string, values: FlagValues): Promise<void> {
  await apiFetch(`/reports/${encodeURIComponent(reportId)}/flags`, { json: values });
}
