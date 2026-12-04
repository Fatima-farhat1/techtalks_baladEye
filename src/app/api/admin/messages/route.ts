import { requireUser } from "@/server/auth/session";
import { HttpError, route } from "@/server/http";
import { listMessages } from "@/server/services/messages";

/** Contact messages and misuse reports, newest first. `?status=open|handled`. Admins only. */
export const GET = route(async (request) => {
  await requireUser("admin");
  const status = new URL(request.url).searchParams.get("status") ?? undefined;
  if (status && status !== "open" && status !== "handled") throw new HttpError(400, "Unknown status. Use: open, handled.");
  return Response.json(await listMessages(status as "open" | "handled" | undefined));
});
