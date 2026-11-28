import type { ContactValues, MisuseValues } from "@/lib/validation/support";
import { apiFetch, USE_MOCKS, wait } from "./client";

/**
 * API CONTRACT (to confirm with backend):
 *   POST /contact          { name, email, topic, message }                       -> 201
 *   POST /misuse-reports   { type, reportCode?, description, email? }            -> 201
 * Mock mode only simulates the request: nothing is sent anywhere.
 */
export async function sendContactMessage(values: ContactValues): Promise<void> {
  if (!USE_MOCKS) { await apiFetch("/contact", { json: values }); return; }
  await wait(800);
}

export async function submitMisuseReport(values: MisuseValues): Promise<void> {
  if (!USE_MOCKS) { await apiFetch("/misuse-reports", { json: values }); return; }
  await wait(800);
}
