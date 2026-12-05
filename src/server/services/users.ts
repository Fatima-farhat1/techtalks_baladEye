import type { User } from "@/types";
import type { SessionUser } from "../auth/session";

/** The user object the browser receives. */
export function toClientUser(user: SessionUser): User {
  return { id: user.id, fullName: user.fullName, username: user.username, usernameAr: user.usernameAr, email: user.email, role: user.role, district: user.district };
}
