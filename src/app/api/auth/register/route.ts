import { startSession, toSessionUser } from "@/server/auth/session";
import { clientIp, readJson, route } from "@/server/http";
import { enforceLimit, HOUR } from "@/server/services/rate-limit";
import { registerResident, toClientUser } from "@/server/services/users";
import { registerBody } from "@/server/validation/auth";

export const POST = route(async (request) => {
  const input = registerBody.parse(await readJson(request));
  await enforceLimit(`signup:${clientIp(request)}`, 5, HOUR, "Too many new accounts from this network. Try again in an hour.");
  const user = toSessionUser(await registerResident(input));
  await startSession(user.id, true);
  return Response.json({ user: toClientUser(user) }, { status: 201 });
});
