import { getSessionUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { getRatingSummary } from "@/server/services/rating";

/** Public rating summary of a public report: { average, count, mine, recent }. */
export const GET = route<{ id: string }>(async (_request, { id }) =>
  Response.json(await getRatingSummary(id, await getSessionUser()), { headers: { "Cache-Control": "no-store" } }),
);
