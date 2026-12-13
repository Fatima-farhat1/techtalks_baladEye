import { getSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { saveContactMessage } from "@/server/services/messages";
import { enforceAccountsLimit, enforceLimit, HOUR, supportLimitKey } from "@/server/services/rate-limit";
import { contactBody } from "@/server/validation/support";

/** Contact form: { name, email, topic, message } -> 201. Read on the admin Messages page. */
export const POST = route(async (request) => {
  const input = contactBody.parse(await readJson(request));
  const user = await getSessionUser();
  await enforceLimit(supportLimitKey(user?.id, clientIp(request)), 5, HOUR, "You sent several messages already. Please try again in an hour.");
  if (user) await enforceAccountsLimit(clientIp(request));
  await saveContactMessage(input, user?.id);
  return Response.json({}, { status: 201 });
});
