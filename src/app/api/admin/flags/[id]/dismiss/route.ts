import { requireUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { dismissFlag } from "@/server/services/moderation";
import { flagBody } from "@/server/validation/admin";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireUser("admin");
  const { note } = flagBody.parse(await readJson(request));
  return Response.json(await dismissFlag(id, note, { id: admin.id, name: admin.fullName }));
});
