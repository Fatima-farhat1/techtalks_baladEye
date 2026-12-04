import type { User } from "@/types";
import type { LoginValues, SignupValues } from "@/lib/validation/auth";
import { ApiError, apiFetch } from "./client";

export { ApiError };

/**
 * Served by this app (src/app/api/auth).
 *   POST /auth/login     body { email, password, remember }       -> 200 { user }
 *   POST /auth/register  body { fullName, email, password }       -> 201 { user }
 * Errors: { message, attemptsLeft? } with status 401 (bad credentials), 409 (email taken), 429 (locked), 4xx/5xx.
 * The session is an httpOnly cookie, hence credentials: "include".
 */

export interface AuthResponse {
  user: User;
}

export function login({ email, password, remember }: LoginValues) {
  return apiFetch<AuthResponse>("/auth/login", { json: { email, password, remember } });
}

export function register({ fullName, email, password }: SignupValues) {
  return apiFetch<AuthResponse>("/auth/register", { json: { fullName, email, password } });
}

/**
 *   POST /auth/forgot-password  body { email } -> 200 (always the same response, so it doesn't reveal which emails have accounts)
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await apiFetch("/auth/forgot-password", { json: { email } });
}

/**
 *   POST /auth/reset-password  body { token, password } -> 200; 400 if the link is invalid, used or expired
 */
export async function resetPassword(token: string, password: string): Promise<void> {
  await apiFetch("/auth/reset-password", { json: { token, password } });
}
