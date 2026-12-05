import { endSession } from "@/server/auth/session";

/** Ends the Auth.js session (clears its cookie). No database needed. */
export async function POST() {
  await endSession();
  return Response.json({});
}
