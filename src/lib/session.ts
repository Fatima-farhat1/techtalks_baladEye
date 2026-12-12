import type { User } from "@/types";

// The real session is the Auth.js cookie (Google sign-in). This browser copy only lets the
// UI show who is signed in and pick a route. It grants no access: the server checks the cookie.
const KEY = "baladeye.mock-session";
const LOGOUT_URL = `${process.env.NEXT_PUBLIC_API_URL || "/api"}/auth/logout`;

export function getSession(): User | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  lastUser = null;
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  // keepalive: the request finishes even though the caller navigates away.
  void fetch(LOGOUT_URL, { method: "POST", credentials: "include", keepalive: true }).catch(() => {});
}

/**
 * Asks the server who is signed in (GET /api/auth/me, read from the httpOnly cookie) and
 * brings the browser copy in line: updated when signed in, removed when the cookie is gone.
 * Returns null when signed out. If the server can't be reached, falls back to the browser copy.
 */
let inFlight: Promise<User | null> | null = null;
let signedInAt = 0;
let lastUser: User | null = null;
/** A signed-in answer is reused this long: the header, menus and panels of one page all ask. */
const REUSE_MS = 5000;

export function fetchCurrentUser(): Promise<User | null> {
  if (lastUser && Date.now() - signedInAt < REUSE_MS) return Promise.resolve(lastUser);
  inFlight ??= askServer().then((user) => {
    lastUser = user;
    signedInAt = Date.now();
    return user;
  }).finally(() => { inFlight = null; });
  return inFlight;
}

async function askServer(): Promise<User | null> {
  let res: Response;
  try {
    res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "/api"}/auth/me`, { credentials: "include", cache: "no-store" });
  } catch {
    return getSession();
  }
  if (res.status === 401) {
    forgetBrowserCopy();
    return null;
  }
  if (!res.ok) return getSession();
  const { user } = (await res.json()) as { user: User };
  try {
    localStorage.setItem(KEY, JSON.stringify(user));
  } catch {
    /* ignore */
  }
  return user;
}

function forgetBrowserCopy() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
