"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { signIn, unstable_update } from "@/auth";
import { ROLE_HOME, safeNextPath } from "@/lib/navigation";
import { getSignInState } from "@/server/auth/session";
import { HttpError } from "@/server/http";
import { completeWelcome } from "@/server/services/accounts";

/** "Continue with Google": off to Google, then back to /continue, which sends them on. */
export async function signInWithGoogle(form: FormData) {
  const next = safeNextPath(String(form.get("next") ?? ""));
  await signIn("google", { redirectTo: next ? `/continue?next=${encodeURIComponent(next)}` : "/continue" });
}

/** DEMO ONLY (DEMO_LOGIN=1): username + password sign-in. */
export async function signInDemo(form: FormData) {
  const next = safeNextPath(String(form.get("next") ?? ""));
  try {
    await signIn("credentials", {
      username: String(form.get("username") ?? ""),
      password: String(form.get("password") ?? ""),
      redirectTo: next ? `/continue?next=${encodeURIComponent(next)}` : "/continue",
    });
  } catch (error) {
    // A wrong password comes back as an Auth.js error; a successful sign-in is a redirect, which must pass.
    if (error instanceof Error && error.name === "CredentialsSignin") redirect("/login?error=DemoLogin");
    throw error;
  }
}

export type WelcomeResult = { ok: true; to: string } | { ok: false; error: string; field?: "username" | "usernameAr" | "district" | "terms" };

/** The "choose your username" step. Stores a newcomer's account, or completes an existing one. */
export async function saveWelcome(input: unknown, next?: string): Promise<WelcomeResult> {
  const state = await getSignInState();
  if (state.kind === "none") return { ok: false, error: "Your sign-in has expired. Please log in again." };
  if (state.kind === "user") return { ok: true, to: safeNextPath(next) ?? ROLE_HOME[state.user.role] };
  try {
    await completeWelcome(state.kind === "new" ? { google: state.google } : { existing: state.user }, input);
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return { ok: false, error: issue.message, field: issue.path[0] as "username" | "usernameAr" | "district" };
    }
    if (error instanceof HttpError && error.status < 500) {
      const field = error.message.includes("Arabic username") ? "usernameAr" : error.status === 409 ? "username" : "terms";
      return { ok: false, error: error.message, field };
    }
    throw error;
  }
  // Put the new user id in the session cookie now (src/auth.ts, jwt callback).
  await unstable_update({});
  const role = state.kind === "new" ? "resident" : state.user.role;
  return { ok: true, to: safeNextPath(next) ?? ROLE_HOME[role] };
}
