/**
 * Session helpers for the admin console. The session itself is the app-wide Google sign-in
 * (src/auth.ts, server/auth/session); the role is read from the database.
 */
import { endSession, getSessionUser } from "@/server/auth/session";

export interface AdminSession {
  email: string;
  name: string;
  role: string;
  initials: string;
}

export async function destroySession() {
  await endSession();
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const user = await getSessionUser();
  if (user?.role !== "admin") return null;
  const initials = (user.fullName || user.username)
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return { email: user.email, name: user.fullName, role: "Moderator", initials };
}
