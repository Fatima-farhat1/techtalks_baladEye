import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { listNotifications } from "@/server/services/notifications";

/** The signed-in user's own notifications, newest first, and their unread count. */
export const GET = route(async () => {
  const user = await requireUser();
  return Response.json(await listNotifications(user.id), { headers: { "Cache-Control": "no-store" } });
});
