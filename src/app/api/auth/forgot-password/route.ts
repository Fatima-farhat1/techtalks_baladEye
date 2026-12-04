import { clientIp, readJson, route } from "@/server/http";
import { requestPasswordReset } from "@/server/services/password-reset";
import { enforceLimit, HOUR } from "@/server/services/rate-limit";
import { forgotPasswordBody } from "@/server/validation/auth";

/** Emails a reset link. The reply is the same whether or not the account exists. */
export const POST = route(async (request) => {
  const { email } = forgotPasswordBody.parse(await readJson(request));
  await enforceLimit(`forgot:${email}|${clientIp(request)}`, 3, HOUR, "Too many reset requests. Try again in an hour.");
  // APP_URL in production: the link must not depend on the Host header the caller sent.
  await requestPasswordReset(email, process.env.APP_URL || new URL(request.url).origin);
  return Response.json({});
});
