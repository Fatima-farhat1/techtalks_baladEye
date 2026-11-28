import type { User } from "@/types";
import type { LoginValues, SignupValues } from "@/lib/validation/auth";
import { ApiError, apiFetch, USE_MOCKS, wait } from "./client";

export { ApiError };

/**
 * API CONTRACT (to confirm with backend):
 *   POST {API_URL}/auth/login     body { email, password }               -> 200 { user }
 *   POST {API_URL}/auth/register  body { fullName, email, password }     -> 201 { user }
 * Errors: { message, attemptsLeft? } with status 401 (bad credentials), 409 (email taken), 429 (locked), 4xx/5xx.
 * Session is expected as an httpOnly cookie, hence credentials: "include".
 */

export interface AuthResponse {
  user: User;
}

/* ---------- Mock behaviour (until the backend is ready) ---------- */
// Any valid email works with password "password1".
// Emails containing "admin" or "municipality" get that role. "taken@example.com" is already registered.
const MAX_ATTEMPTS = 3;
const failedAttempts = new Map<string, number>();

function mockUser(email: string, fullName?: string): User {
  const role = email.includes("admin") ? "admin" : email.includes("municipality") ? "municipality" : "resident";
  const name = fullName ?? email.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { id: "mock-1", fullName: name, email, role, district: "Beirut" };
}

async function mockLogin({ email, password }: LoginValues): Promise<AuthResponse> {
  await wait(700);
  const key = email.toLowerCase();
  const used = failedAttempts.get(key) ?? 0;
  if (used >= MAX_ATTEMPTS) throw new ApiError("Try again in 5 minutes.", 429);
  if (password !== "password1") {
    failedAttempts.set(key, used + 1);
    throw new ApiError("Incorrect email or password.", 401, MAX_ATTEMPTS - used - 1);
  }
  failedAttempts.delete(key);
  return { user: mockUser(email) };
}

async function mockRegister({ fullName, email }: SignupValues): Promise<AuthResponse> {
  await wait(700);
  if (email.toLowerCase() === "taken@example.com") {
    throw new ApiError("An account with this email already exists.", 409);
  }
  return { user: mockUser(email, fullName) };
}

/* ---------- Public API ---------- */
export function login(values: LoginValues) {
  return USE_MOCKS ? mockLogin(values) : apiFetch<AuthResponse>("/auth/login", { json: { email: values.email, password: values.password } });
}

export function register(values: SignupValues) {
  return USE_MOCKS
    ? mockRegister(values)
    : apiFetch<AuthResponse>("/auth/register", { json: { fullName: values.fullName, email: values.email, password: values.password } });
}

/**
 *   POST {API_URL}/auth/forgot-password  body { email } -> 200 (always the same response, so it doesn't reveal which emails have accounts)
 */
export async function requestPasswordReset(email: string): Promise<void> {
  if (!USE_MOCKS) { await apiFetch("/auth/forgot-password", { json: { email } }); return; }
  await wait(700);
}
