import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * TEMPORARY admin sign-in (frontend phase).
 *
 * Credentials are checked on the SERVER (never shipped to the browser) and a
 * signed, httpOnly cookie keeps the session. Default test account:
 *     taken@admin.com / password1
 * Override with ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_SESSION_SECRET in
 * .env.local. When the backend auth API exists, replace `verifyCredentials`
 * with a call to it and keep the cookie/session helpers.
 */

const COOKIE = "be_admin";
const MAX_AGE = 60 * 60 * 8; // 8 hours

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "taken@admin.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "password1";
const SECRET = process.env.ADMIN_SESSION_SECRET ?? "dev-only-secret-change-me";

export interface AdminSession {
  email: string;
  name: string;
  role: string;
  initials: string;
}

const sign = (value: string) => createHmac("sha256", SECRET).update(value).digest("hex");

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function verifyCredentials(email: string, password: string): boolean {
  // Evaluate both so timing does not reveal which one was wrong.
  const okEmail = safeEqual(email.trim().toLowerCase(), ADMIN_EMAIL.toLowerCase());
  const okPass = safeEqual(password, ADMIN_PASSWORD);
  return okEmail && okPass;
}

export async function createSession(email: string) {
  const value = `${email.toLowerCase()}.${sign(email.toLowerCase())}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i < 1) return null;
  const email = raw.slice(0, i);
  if (!safeEqual(raw.slice(i + 1), sign(email))) return null;
  if (email !== ADMIN_EMAIL.toLowerCase()) return null;
  return { email, name: "Admin User", role: "Senior moderator", initials: "AU" };
}

/** For pages / layouts: redirects to the login page when not signed in. */
export async function requireAdmin(): Promise<AdminSession> {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  return s;
}



/** For server actions: throws instead of redirecting. */
export async function requireAdminAction(): Promise<AdminSession> {
  const s = await getAdminSession();
  if (!s) throw new Error("UNAUTHORIZED");
  return s;
}
