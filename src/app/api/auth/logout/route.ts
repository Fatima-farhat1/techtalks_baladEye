import { endSession } from "@/server/auth/session";

// No database needed: only the cookie is removed.
export async function POST() {
  await endSession();
  return Response.json({});
}
