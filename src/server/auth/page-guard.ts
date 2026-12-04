import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginPath, ROLE_HOME } from "@/lib/navigation";
import { getSessionUser, type SessionUser } from "./session";
import type { UserRole } from "../models/user";

/**
 * For the layouts of signed-in pages: checked on the server, so no page is sent to anyone else.
 * Signed out: /login?next=<the page asked for>. Another role: that role's home.
 */
export async function requirePageRole(role: Exclude<UserRole, "admin">): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(loginPath((await headers()).get("x-requested-path")));
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  return user;
}
