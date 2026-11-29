import { expect, type Page, type PlaywrightWorkerArgs } from "@playwright/test";
import { E2E } from "../env";
import { PASSWORD } from "./factories";

/** Fills and submits the real login form. */
export async function submitLogin(page: Page, email: string, password: string = PASSWORD) {
  // networkidle: wait until the form is interactive before typing.
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Login", exact: true }).click();
}

const HOME = { resident: "/dashboard", admin: "/admin", municipality: "/municipality" } as const;

export async function loginAs(page: Page, email: string, role: keyof typeof HOME) {
  await submitLogin(page, email);
  await expect(page).toHaveURL(HOME[role]);
}

/** An API client holding the session cookie of `email`. */
export async function apiAs(playwright: PlaywrightWorkerArgs["playwright"], email: string) {
  const api = await playwright.request.newContext({ baseURL: E2E.baseURL });
  const response = await api.post("/api/auth/login", { data: { email, password: PASSWORD } });
  expect(response.status(), `login of ${email}`).toBe(200);
  return api;
}
