/**
 * The demo username + password sign-in (DEMO_LOGIN=1, development only) must not exist in a
 * production build, even if the flag is set: the e2e server runs in production mode.
 */
import { expect, test } from "@playwright/test";

test("the demo sign-in form is not offered and its provider does not exist in production", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByTestId("demo-login")).toHaveCount(0);
  const providers = (await (await request.get("/api/auth/providers")).json()) as Record<string, unknown>;
  // Google and the real username/password sign-in; never the demo "credentials" provider.
  expect(Object.keys(providers).sort()).toEqual(["google", "password"]);
});
