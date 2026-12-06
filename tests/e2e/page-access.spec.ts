/** Item 2: pages are guarded by the server session, not by the browser copy of it. */
import { expect, test, type Page } from "@playwright/test";
import { loginAs, googleSignIn } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { E2E } from "./env";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", fullName: "Rana Resident", username: "rana_resident" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
});

/** A browser copy that claims to be signed in, without any cookie. */
async function forgeBrowserCopy(page: Page, role: string) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.evaluate((r) => {
    localStorage.setItem(
      "baladeye.mock-session",
      JSON.stringify({ id: "x", fullName: "Forged Person", email: "forged@e2e.test", role: r }),
    );
  }, role);
}

test("resident and municipality pages are refused on the server: no page is sent", async ({ request }) => {
  for (const path of ["/dashboard", "/my-reports", "/report/new", "/municipality", "/municipality/map", "/municipality/reports/1479"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    // The login page is told where to come back to.
    expect(response.headers().location, path).toBe(`/login?next=${encodeURIComponent(path)}`);
  }
});

test("a resident asking for a municipality page is sent home by the server", async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: E2E.baseURL });
  await googleSignIn(api, "resident@e2e.test");
  const response = await api.get("/municipality", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/dashboard");
  await api.dispose();
});

test("other roles are sent to their own home", async ({ page }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/dashboard"); // admins may use resident pages

  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/my-reports");
  await expect(page).toHaveURL("/municipality");
});

test("a forged browser copy opens nothing", async ({ page }) => {
  for (const [role, path] of [
    ["resident", "/dashboard"],
    ["admin", "/admin"],
    ["municipality", "/municipality"],
  ] as const) {
    await forgeBrowserCopy(page, role);
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByText("Forged Person")).toHaveCount(0);
  }
  // These pages are refused on the server before any script runs. The next page that asks the
  // server who is signed in (any page with the site header) removes the stale copy.
  await page.goto("/explore", { waitUntil: "networkidle" });
  await expect(page.getByText("Forged Person")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("baladeye.mock-session"))).toBeNull();
});

test("public pages stop showing a signed-in user whose cookie is gone", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  // Leave the dashboard first: once the cookie is gone its own check sends it to /login, which
  // would cancel the navigation below. The browser copy of the session stays in localStorage.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await page.goto("/explore", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: "Login" }).first()).toBeVisible();
  await expect(page.getByText("rana_resident")).toHaveCount(0);
});

test("a signed-in resident still gets their pages", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page).toHaveURL("/my-reports");
  await expect(page.getByText("rana_resident").first()).toBeVisible();
});
