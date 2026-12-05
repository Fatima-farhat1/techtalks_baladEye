import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginPath, ROLE_HOME } from "@/lib/navigation";
import { getSignInState, type SessionUser } from "./session";
import type { UserRole } from "../models/user";

/**
 * For the layouts of signed-in pages: checked on the server, so no page is sent to anyone else.
 * Signed out: /login?next=<the page asked for>. Signed in without a username yet: /welcome.
 * Another role: that role's home.
 */
export async function requirePageRole(role: Exclude<UserRole, "admin">): Promise<SessionUser> {
  const state = await getSignInState();
  const asked = (await headers()).get("x-requested-path");
  if (state.kind === "none") redirect(loginPath(asked));
  if (state.kind !== "user") redirect(welcomePath(asked));
  if (state.user.role !== role) redirect(ROLE_HOME[state.user.role]);
  return state.user;
}

export const welcomePath = (next?: string | null) => (next ? `/welcome?next=${encodeURIComponent(next)}` : "/welcome");
