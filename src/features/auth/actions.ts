"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { signIn, unstable_update } from "@/auth";
import { ROLE_HOME, safeNextPath } from "@/lib/navigation";
import { getSessionUser, getSignInState } from "@/server/auth/session";
import { HttpError } from "@/server/http";
import { changePassword, completeWelcome } from "@/server/services/accounts";

/** A refused username/password. Checked by `type`: class names are minified in production builds. */
const isCredentialsError = (error: unknown): error is { code?: string } =>
  (error as { type?: string } | null)?.type === "CredentialsSignin";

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
    if (isCredentialsError(error)) redirect("/login?error=DemoLogin");
    throw error;
  }
}

export type PasswordSignInResult = { ok: true; to: string } | { ok: false; error: string };

/** Username (or email) + password. Stays on the page with a message when it fails. */
export async function signInWithPassword(input: { identifier: string; password: string }, next?: string): Promise<PasswordSignInResult> {
  const back = safeNextPath(next);
  const to = back ? `/continue?next=${encodeURIComponent(back)}` : "/continue";
  try {
    await signIn("password", {
      identifier: String(input?.identifier ?? ""),
      password: String(input?.password ?? ""),
      redirect: false,
      redirectTo: to,
    });
  } catch (error) {
    if (isCredentialsError(error)) {
      return (error as { code?: string }).code === "rate_limited"
        ? { ok: false, error: "Too many sign-in attempts. Wait 15 minutes, or continue with Google." }
        : { ok: false, error: "Wrong username, email or password." };
    }
    throw error;
  }
  return { ok: true, to };
}

export type PasswordChangeResult = { ok: true; message: string } | { ok: false; error: string; field?: "password" | "confirmPassword" };

/** A signed-in user sets a new password. */
export async function changeMyPassword(input: unknown): Promise<PasswordChangeResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your sign-in has expired. Please log in again." };
  try {
    return { ok: true, ...(await changePassword(user.id, input)) };
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return { ok: false, error: issue.message, field: issue.path[0] as "password" | "confirmPassword" };
    }
    if (error instanceof HttpError && error.status < 500) return { ok: false, error: error.message };
    throw error;
  }
}

type WelcomeField = "username" | "usernameAr" | "district" | "terms" | "password" | "confirmPassword";
export type WelcomeResult = { ok: true; to: string } | { ok: false; error: string; field?: WelcomeField };

/** The "choose your username and password" step. Stores a newcomer's account, or completes an existing one. */
export async function saveWelcome(input: unknown, next?: string): Promise<WelcomeResult> {
  const state = await getSignInState();
  if (state.kind === "none") return { ok: false, error: "Your sign-in has expired. Please log in again." };
  if (state.kind === "user") return { ok: true, to: safeNextPath(next) ?? ROLE_HOME[state.user.role] };
  try {
    await completeWelcome(state.kind === "new" ? { google: state.google } : { existing: state.user }, input);
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return { ok: false, error: issue.message, field: issue.path[0] as WelcomeField };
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
