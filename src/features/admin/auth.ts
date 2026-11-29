/**
 * Session helpers for /admin/login. The session itself is the app-wide one in
 * server/auth/session (users in the database, signed httpOnly cookie).
 */
import { endSession, getSessionUser, startSession } from "@/server/auth/session";

export interface AdminSession {
  email: string;
  name: string;
  role: string;
  initials: string;
}

export async function createSession(userId: string) {
  await startSession(userId, false);
}

export async function destroySession() {
  await endSession();
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const user = await getSessionUser();
  if (user?.role !== "admin") return null;
  const initials = user.fullName
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return { email: user.email, name: user.fullName, role: "Moderator", initials };
}
