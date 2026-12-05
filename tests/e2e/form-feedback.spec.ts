import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { loginAs } from "./helpers/auth";

test.beforeAll(async () => { await resetDb(); await createUser({ email: "feedback@e2e.test" }); });

test("report validation summarizes missing fields and explains short descriptions", async ({ page }) => {
  await loginAs(page, "feedback@e2e.test", "resident");
  await page.goto("/report/new");
  await page.getByRole("button", { name: "Submit Report" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Please check the following fields." });
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("Choose a category");
  await expect(summary).toContainText("Add at least one photo");
  await expect(summary).toContainText("at least 20 characters");
  await expect(summary).toContainText("Select and confirm the location");
  await expect(summary.locator(".." )).toBeFocused();
  await page.getByLabel("Description", { exact: true }).fill("too short");
  await page.getByRole("button", { name: "Submit Report" }).click();
  await expect(summary).toContainText("at least 20 characters");
});

test("contact and misuse forms show field errors", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.goto("/report-misuse");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
});
