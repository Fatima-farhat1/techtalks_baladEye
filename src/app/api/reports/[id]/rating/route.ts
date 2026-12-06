import { requireUser } from "@/server/auth/session";
import { readJson, route } from "@/server/http";
import { getRatingStatus, getRatingSummary, rateRepair } from "@/server/services/rating";
import { ratingBody } from "@/server/validation/rating";

/** TB-86: may the signed-in resident rate this repair, and what did they say? */
export const GET = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser("resident", "admin");
  return Response.json(await getRatingStatus(id, user.id));
});

/** TB-85: rate the repair, `{ stars: 1-5, comment? }`. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser("resident", "admin");
  const input = ratingBody.parse(await readJson(request));
  return Response.json(await rateRepair(id, user.id, input), { status: 201 });
});

/** For main's RatingPanel: the same rules as POST (reporter only, once, final), answered with the summary. */
export const PUT = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser("resident", "admin");
  const input = ratingBody.parse(await readJson(request));
  await rateRepair(id, user.id, input);
  return Response.json(await getRatingSummary(id, user));
});
