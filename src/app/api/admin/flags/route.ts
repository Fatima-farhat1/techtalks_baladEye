import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { listFlags } from "@/server/services/moderation";
import { parseStatusFilter } from "@/server/validation/filters";

const STATUSES = ["open", "dismissed", "actioned"] as const;

export const GET = route(async (request) => {
  await requireUser("admin");
  const statuses = parseStatusFilter(new URL(request.url).searchParams, STATUSES);
  const flags = await listFlags();
  return Response.json(statuses ? flags.filter((f) => statuses.includes(f.status)) : flags);
});
