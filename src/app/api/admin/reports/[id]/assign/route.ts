import { requireUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { assignMunicipality } from "@/server/services/moderation";
import { assignmentBody } from "@/server/validation/admin";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireUser("admin");
  const { municipalityId } = assignmentBody.parse(await readJson(request));
  return Response.json(await assignMunicipality(id, municipalityId, { id: admin.id, name: admin.fullName }));
});
