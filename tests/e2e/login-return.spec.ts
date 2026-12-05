/**
 * Frontend audit fixes (5 December 2026):
 *  - after logging in, people return to the page that sent them to /login;
 *  - a `next` that points to another site is ignored;
 *  - the dashboard summary always ends with a period.
 * (Municipality pages refused on the server: page-access.spec.ts. Footer link: site-pages.spec.ts.)
 */
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { E2E } from "./env";

test.beforeAll(async () => {
  await resetDb();
  const resident = await createUser({ email: "resident@e2e.test", fullName: "Rana Resident" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  const reporter = { id: resident.id, name: resident.name };
  await createReport({ title: "First pending", reporter });
  await createReport({ title: "Second pending", reporter });
});

/** "Continue with Google" on the current login page, then the fake Google account chooser. */
async function submitLoginHere(page: import("@playwright/test").Page, email: string) {
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL(`${E2E.googleUrl}/**`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a visitor who picks 'Report an Issue' logs in and lands on the report form", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Report an Issue" }).click();
  await expect(page).toHaveURL("/login?next=%2Freport%2Fnew");
  await page.waitForLoadState("networkidle");
  await submitLoginHere(page, "resident@e2e.test");
  await expect(page).toHaveURL("/report/new");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Report an infrastructure issue");
});

test("the query string of the page asked for is kept", async ({ page }) => {
  await page.goto("/municipality/reports/1479");
  await expect(page).toHaveURL("/login?next=%2Fmunicipality%2Freports%2F1479");
  await page.waitForLoadState("networkidle");
  await submitLoginHere(page, "crew@e2e.test");
  await expect(page).toHaveURL("/municipality/reports/1479");
});

test("a page of another role still sends the user to their own home", async ({ page }) => {
  await page.goto("/login?next=%2Fmunicipality", { waitUntil: "networkidle" });
  await submitLoginHere(page, "resident@e2e.test");
  await expect(page).toHaveURL("/dashboard");
});

for (const next of ["//evil.example/phish", "/\\evil.example", "https://evil.example/", "/login"]) {
  test(`login ignores next=${next}`, async ({ page }) => {
    await page.goto(`/login?next=${encodeURIComponent(next)}`, { waitUntil: "networkidle" });
    await submitLoginHere(page, "resident@e2e.test");
    await expect(page).toHaveURL("/dashboard");
  });
}

test("the dashboard summary ends with a period when it has two parts", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await expect(page.getByText("You've submitted 2 reports. 2 waiting for review.", { exact: true })).toBeVisible();
});
