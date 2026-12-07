import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { loginPath, ROLE_HOME } from "@/lib/navigation";
import { welcomePath } from "@/server/auth/page-guard";
import { getSignInState } from "@/server/auth/session";

export const metadata: Metadata = { title: "Change password" };
export const dynamic = "force-dynamic";

/** Any signed-in user sets a new password. Forgot it? Sign in with Google, then come here. */
export default async function ChangePasswordPage() {
  const state = await getSignInState();
  if (state.kind === "none") redirect(loginPath("/account/password"));
  if (state.kind !== "user") redirect(welcomePath());
  return <ChangePasswordForm home={ROLE_HOME[state.user.role]} />;
}
