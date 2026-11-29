import { requireUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { rejectEvidence } from "@/server/services/moderation";
import { evidenceRejection } from "@/server/validation/admin";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireUser("admin");
  const input = evidenceRejection.parse(await readJson(request));
  return Response.json(await rejectEvidence(id, input, { id: admin.id, name: admin.fullName }));
});
