import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { getAdminOverview } from "@/server/services/moderation";

export const GET = route(async () => {
  await requireUser("admin");
  return Response.json(await getAdminOverview());
});
