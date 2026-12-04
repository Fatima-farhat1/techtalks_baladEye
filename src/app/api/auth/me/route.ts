import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { toClientUser } from "@/server/services/users";

/** The signed-in user, read from the database: 401 when signed out or the session expired. */
export const GET = route(async () => {
  const user = await requireUser();
  return Response.json({ user: toClientUser(user) }, { headers: { "Cache-Control": "no-store" } });
});
