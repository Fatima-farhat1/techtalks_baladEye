import { requireUser } from "@/server/auth/session";
import { HttpError, readJson, route } from "@/server/http";
import { flagReport } from "@/server/services/flags";
import { DAY, enforceLimit } from "@/server/services/rate-limit";
import { flagBody } from "@/server/validation/support";

/** "Report this" on a public report: { reason, details? }. Signed-in users, once per report. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { reason, details } = flagBody.parse(await readJson(request));
  await enforceLimit(`flag:${user.id}`, 10, DAY, "You reported many issues today. Please try again tomorrow.");
  const flag = await flagReport(id, reason, details, user.id);
  if (!flag) throw new HttpError(404, "We couldn't find this report.");
  return Response.json({ message: "Thank you. A moderator will look at it." }, { status: 201 });
});
