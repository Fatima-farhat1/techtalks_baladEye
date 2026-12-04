import { getSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { saveMisuseReport } from "@/server/services/messages";
import { enforceLimit, HOUR } from "@/server/services/rate-limit";
import { misuseBody } from "@/server/validation/support";

/**
 * Misuse form: { type, reportCode?, description, email? } -> 201.
 * A public report ID also flags that report for the moderators.
 */
export const POST = route(async (request) => {
  const input = misuseBody.parse(await readJson(request));
  await enforceLimit(`support:${clientIp(request)}`, 5, HOUR, "You sent several reports already. Please try again in an hour.");
  await saveMisuseReport(input, (await getSessionUser())?.id);
  return Response.json({}, { status: 201 });
});
