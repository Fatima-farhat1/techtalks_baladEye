import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { approveReport } from "@/server/services/moderation";

export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireUser("admin");
  return Response.json(await approveReport(id, { id: admin.id, name: admin.fullName }));
});
