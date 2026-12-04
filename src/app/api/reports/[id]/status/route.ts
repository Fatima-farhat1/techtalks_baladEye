import { requireUser } from "@/server/auth/session";
import { requireProgressUser } from "@/server/domain/repair-progress";
import { readJson, route } from "@/server/http";
import { toResidentReport } from "@/server/serializers/resident";
import { updateRepairProgress } from "@/server/services/repair-progress";
import { reportCode } from "@/server/validation/admin";
import { progressBody } from "@/server/validation/progress";

/** TB-78: the assigned municipality updates progress; resolution remains an admin action. */
export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser("municipality");
  requireProgressUser(user);
  const code = reportCode.parse(id);
  const input = progressBody.parse(await readJson(request));
  return Response.json(toResidentReport(await updateRepairProgress(code, input, user)));
});
