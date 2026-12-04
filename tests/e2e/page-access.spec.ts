/** Item 2: pages are guarded by the server session, not by the browser copy of it. */
import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", fullName: "Rana Resident" });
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

test("resident pages are refused on the server: no page is sent", async ({ request }) => {
  for (const path of ["/dashboard", "/my-reports", "/report/new"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toContain("/login");
  }
});

test("other roles are sent to their own home", async ({ page }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/admin");

  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/my-reports");
  await expect(page).toHaveURL("/municipality");
});

test("a forged browser copy opens nothing", async ({ page }) => {
  for (const [role, path] of [
    ["resident", "/dashboard"],
    ["admin", "/admin"],
    ["municipality", "/municipality"], // last: checked in the browser, which removes the copy
  ] as const) {
    await forgeBrowserCopy(page, role);
    await page.goto(path);
    await expect(page, path).toHaveURL("/login");
    await expect(page.getByText("Forged Person")).toHaveCount(0);
  }
  // Pages that ask the server remove the stale copy (resident and admin pages are refused
  // on the server before any script runs).
  await expect.poll(() => page.evaluate(() => localStorage.getItem("baladeye.mock-session"))).toBeNull();
});

test("public pages stop showing a signed-in user whose cookie is gone", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.context().clearCookies();
  await page.goto("/explore", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: "Login" }).first()).toBeVisible();
  await expect(page.getByText("Rana Resident")).toHaveCount(0);
});

test("a signed-in resident still gets their pages", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page).toHaveURL("/my-reports");
  await expect(page.getByText("Rana Resident").first()).toBeVisible();
});
