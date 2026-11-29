import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { listReportsOf } from "@/server/services/reports";

export const GET = route(async () => {
  const user = await requireUser("resident");
  return Response.json((await listReportsOf(user.id)).map(toResidentReport));
});
