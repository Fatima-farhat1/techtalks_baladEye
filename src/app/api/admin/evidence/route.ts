import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { listEvidenceRequests } from "@/server/services/moderation";
import { parseStatusFilter } from "@/server/validation/filters";

const STATUSES = ["pending", "approved", "rejected"] as const;

/** TB-83: repair verification queue, e.g. `?status=pending`. */
export const GET = route(async (request) => {
  await requireUser("admin");
  const statuses = parseStatusFilter(new URL(request.url).searchParams, STATUSES);
  if (statuses && statuses.length > 1) {
    const lists = await Promise.all(statuses.map(listEvidenceRequests));
    return Response.json(
      lists.flat().sort((a, b) => b.evidence!.submittedAt.localeCompare(a.evidence!.submittedAt)),
    );
  }
  return Response.json(await listEvidenceRequests(statuses?.[0]));
});
