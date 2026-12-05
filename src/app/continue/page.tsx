import { redirect } from "next/navigation";
import { ROLE_HOME, safeNextPath } from "@/lib/navigation";
import { welcomePath } from "@/server/auth/page-guard";
import { getSignInState } from "@/server/auth/session";

export const dynamic = "force-dynamic";

/**
 * Where Google sign-in returns. Newcomers and accounts without a username go to /welcome;
 * everyone else to the page they asked for, or their home. A non-moderator who signed in
 * from /admin/login is told so there.
 */
export default async function ContinuePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const state = await getSignInState();
  if (state.kind === "none") redirect("/login");
  if (state.kind !== "user") redirect(welcomePath(next));
  const { role } = state.user;
  if (next?.startsWith("/admin") && role !== "admin") redirect("/admin/login?error=NotStaff");
  if (next?.startsWith("/municipality") && role !== "municipality") redirect(ROLE_HOME[role]);
  redirect(next ?? ROLE_HOME[role]);
}
