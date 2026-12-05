import { expect, type APIRequestContext, type Page, type PlaywrightWorkerArgs } from "@playwright/test";
import { E2E } from "../env";

export const HOME = { resident: "/dashboard", admin: "/admin", municipality: "/municipality" } as const;

/** Extra choices on the fake Google account chooser (helpers/fake-google.ts). */
export interface GoogleAccount {
  name?: string;
  /** Google says the email is not verified. */
  unverified?: boolean;
  /** A specific Google account id (default: derived from the email). */
  sub?: string;
}

/**
 * Signs in with (fake) Google the way the browser does: Auth.js's sign-in endpoint with its CSRF
 * token, then Google, then the callback, which sets the session cookie in `request`'s cookie jar.
 * Returns where the redirects ended (e.g. /dashboard, /welcome or /login?error=...).
 */
export async function googleSignIn(request: APIRequestContext, email: string, account: GoogleAccount = {}, next?: string) {
  const { csrfToken } = (await (await request.get("/api/auth/csrf")).json()) as { csrfToken: string };
  const query = new URLSearchParams({ login_hint: email });
  if (account.name) query.set("name", account.name);
  if (account.unverified) query.set("unverified", "1");
  if (account.sub) query.set("sub", account.sub);
  const response = await request.post(`/api/auth/signin/google?${query}`, {
    form: { csrfToken, callbackUrl: next ? `/continue?next=${encodeURIComponent(next)}` : "/continue" },
  });
  expect(response.status(), `Google sign-in of ${email}`).toBe(200);
  return new URL(response.url()).pathname + new URL(response.url()).search;
}

/** Signs `page` in (the browser shares the cookie jar of page.request) and opens their home. */
export async function loginAs(page: Page, email: string, role: keyof typeof HOME) {
  await googleSignIn(page.request, email);
  await page.goto(HOME[role]);
  await expect(page).toHaveURL(HOME[role]);
}

/** The real "Continue with Google" button, then the fake Google account chooser. */
export async function clickGoogleSignIn(page: Page, email: string, path = "/login", account: GoogleAccount = {}) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL(`${E2E.googleUrl}/**`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  if (account.name) await page.getByLabel("Name").fill(account.name);
  if (account.unverified) await page.getByLabel("Email not verified").check();
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** An API client holding the session cookie of `email`. */
export async function apiAs(playwright: PlaywrightWorkerArgs["playwright"], email: string) {
  const api = await playwright.request.newContext({ baseURL: E2E.baseURL });
  await googleSignIn(api, email);
  return api;
}
