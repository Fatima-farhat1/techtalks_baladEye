import { requireUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { rejectReport } from "@/server/services/moderation";
import { reportRejection } from "@/server/validation/admin";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireUser("admin");
  const input = reportRejection.parse(await readJson(request));
  return Response.json(await rejectReport(id, input, { id: admin.id, name: admin.fullName }));
});
