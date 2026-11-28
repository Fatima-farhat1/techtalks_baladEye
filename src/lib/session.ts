import type { User } from "@/types";

// MOCK ONLY. Real sessions should be an httpOnly cookie set by the backend.
// This lets the UI show a logged-in state until authentication is ready (TB-19/TB-20).
const KEY = "baladeye.mock-session";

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
}
