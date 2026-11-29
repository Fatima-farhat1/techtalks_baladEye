import type { User } from "@/types";

// The real session is the httpOnly cookie set by /api/auth. This browser copy only lets the
// UI show who is signed in and pick a route. It grants no access: the server checks the cookie.
const KEY = "baladeye.mock-session";
const LOGOUT_URL = `${process.env.NEXT_PUBLIC_API_URL || "/api"}/auth/logout`;

export function saveSession(user: User, remember: boolean) {
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(user));
  } catch {
    /* storage unavailable: ignore */
  }
}

export function getSession(): User | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  // keepalive: the request finishes even though the caller navigates away.
  void fetch(LOGOUT_URL, { method: "POST", credentials: "include", keepalive: true }).catch(() => {});
}
