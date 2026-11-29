import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { approveEvidence } from "@/server/services/moderation";

export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireUser("admin");
  return Response.json(await approveEvidence(id, { id: admin.id, name: admin.fullName }));
});
