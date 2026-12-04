import { getSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { saveContactMessage } from "@/server/services/messages";
import { enforceLimit, HOUR } from "@/server/services/rate-limit";
import { contactBody } from "@/server/validation/support";

/** Contact form: { name, email, topic, message } -> 201. Read on the admin Messages page. */
export const POST = route(async (request) => {
  const input = contactBody.parse(await readJson(request));
  await enforceLimit(`support:${clientIp(request)}`, 5, HOUR, "You sent several messages already. Please try again in an hour.");
  await saveContactMessage(input, (await getSessionUser())?.id);
  return Response.json({}, { status: 201 });
});
