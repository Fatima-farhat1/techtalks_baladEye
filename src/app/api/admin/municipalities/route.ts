import { requireUser } from "@/server/auth/session";
import { MUNICIPALITIES } from "@/server/domain/municipalities";
import { route } from "@/server/http";

export const GET = route(async () => {
  await requireUser("admin");
  return Response.json(MUNICIPALITIES);
});
