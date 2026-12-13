import { getSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { saveMisuseReport } from "@/server/services/messages";
import { enforceAccountsLimit, enforceLimit, HOUR, supportLimitKey } from "@/server/services/rate-limit";
import { misuseBody } from "@/server/validation/support";

/**
 * Misuse form: { type, reportCode?, description, email? } -> 201.
 * A public report ID also flags that report for the moderators.
 */
export const POST = route(async (request) => {
  const input = misuseBody.parse(await readJson(request));
  const user = await getSessionUser();
  await enforceLimit(supportLimitKey(user?.id, clientIp(request)), 5, HOUR, "You sent several reports already. Please try again in an hour.");
  if (user) await enforceAccountsLimit(clientIp(request));
  await saveMisuseReport(input, user?.id);
  return Response.json({}, { status: 201 });
});
