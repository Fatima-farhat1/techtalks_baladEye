import { authenticate } from "@/server/auth/login";
import { startSession, toSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { toClientUser } from "@/server/services/users";
import { loginBody } from "@/server/validation/auth";

export const POST = route(async (request) => {
  const { email, password, remember } = loginBody.parse(await readJson(request));
  const user = toSessionUser(await authenticate(email, password, clientIp(request)));
  await startSession(user.id, remember);
  return Response.json({ user: toClientUser(user) });
});
