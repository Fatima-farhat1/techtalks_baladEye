import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { getRatingStatus } from "@/server/services/rating";

/** TB-86: may the signed-in resident rate this repair, and what did they say? */
export const GET = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser("resident");
  return Response.json(await getRatingStatus(id, user.id));
});
