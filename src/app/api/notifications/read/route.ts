import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { markNotificationsRead } from "@/server/services/notifications";
import { markReadBody } from "@/server/validation/notifications";

/** Body `{ ids? }`: marks those notifications as read, or all of them when `ids` is left out. */
export const POST = route(async (request) => {
  const user = await requireUser();
  const { ids } = markReadBody.parse(await optionalJson(request));
  return Response.json(await markNotificationsRead(user.id, ids));
});

/** An empty body means "all". */
async function optionalJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}
