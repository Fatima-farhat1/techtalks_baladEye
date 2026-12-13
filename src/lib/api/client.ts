import { clearSession } from "@/lib/session";

export class ApiError extends Error {
  constructor(message: string, public status: number, public attemptsLeft?: number) {
    super(message);
    this.name = "ApiError";
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api"; // this app's own API routes
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";
export const wait = (ms = 500) => new Promise((r) => setTimeout(r, ms));

interface Options { method?: string; json?: unknown; body?: FormData }

/** Cookie-based session (credentials: include). Send FormData for file uploads. */
export async function apiFetch<T>(path: string, { method, json, body }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: method ?? (json || body ? "POST" : "GET"),
      credentials: "include",
      headers: json ? { "Content-Type": "application/json" } : undefined,
      body: json ? JSON.stringify(json) : body,
    });
  } catch {
    throw new ApiError("Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The server session ended: forget the browser copy and ask the user to log in again.
    if (res.status === 401 && !path.startsWith("/auth/")) {
      clearSession();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload is intended: it clears client state held outside React
      window.location.assign("/login");
    }
    throw new ApiError(data.message ?? "Something went wrong.", res.status, data.attemptsLeft);
  }
  return data as T;
}
