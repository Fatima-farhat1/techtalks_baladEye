/** main's frontend (merged with the backend) works on the database. */
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", fullName: "Rana Resident" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  await createReport({ title: "Public smoke report", status: "approved" });
});

test("home page, language switch and back to English", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("See a broken street? Put it on the map.");
  await page.getByRole("button", { name: "عربي" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("رأيت شارعًا متضررًا؟ ضعه على الخريطة.");

  // The choice is remembered across pages.
  await page.goto("/explore", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "EN" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("a resident has the notifications bell and the back button", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await expect(page.getByRole("button", { name: "Notifications" }).first()).toBeVisible();
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
});

test("the municipality map shows database reports", async ({ page }) => {
  await loginAs(page, "crew@e2e.test", "municipality");
  const response = await page.goto("/municipality/map", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Public smoke report").first()).toBeVisible();
});

test("the admin map shows database reports", async ({ page }) => {
  await loginAs(page, "admin@e2e.test", "admin");
  const response = await page.goto("/admin/map", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Public smoke report").first()).toBeVisible();
});
