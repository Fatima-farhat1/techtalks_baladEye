import { requireUser } from "@/server/auth/session";
import { route } from "@/server/http";
import { markMessageHandled } from "@/server/services/messages";

/** Marks a message as handled. Admins only; 409 if someone already did. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireUser("admin");
  return Response.json(await markMessageHandled(id, { id: admin.id, name: admin.fullName }));
});
