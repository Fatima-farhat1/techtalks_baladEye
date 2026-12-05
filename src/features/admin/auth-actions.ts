"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authenticate } from "@/server/auth/login";
import { dbConnect } from "@/server/db";
import { clientIp, HttpError } from "@/server/http";
import { loginBody } from "@/server/validation/auth";
import { createSession, destroySession } from "./auth";

export interface LoginState {
  error?: string;
  email?: string;
}

const WRONG = "Email or password is incorrect.";

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  const input = loginBody.safeParse({ email, password });
  if (!input.success) return { error: WRONG, email };

  try {
    await dbConnect();
    // Same password check and attempt limit as the main login.
    const user = await authenticate(input.data.email, input.data.password, clientIp(await headers()));
    if (user.role !== "admin") return { error: WRONG, email };
    await createSession(user._id.toString());
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    return { error: error.status === 429 ? `Too many attempts. ${error.message}` : WRONG, email };
  }
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}
