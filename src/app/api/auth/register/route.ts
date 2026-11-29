import { startSession, toSessionUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { registerResident, toClientUser } from "@/server/services/users";
import { registerBody } from "@/server/validation/auth";

export const POST = route(async (request) => {
  const input = registerBody.parse(await readJson(request));
  const user = toSessionUser(await registerResident(input));
  await startSession(user.id, true);
  return Response.json({ user: toClientUser(user) }, { status: 201 });
});
