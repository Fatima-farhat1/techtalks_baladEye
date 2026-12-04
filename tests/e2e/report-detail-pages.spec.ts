/**
 * Report detail pages that no other spec opens: the resident's own report page and the
 * municipality's assigned-report page (the latter still runs on sample data, see CLAUDE.md).
 */
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let ownCode: string;
let otherCode: string;

test.beforeAll(async () => {
  await resetDb();
  const resident = await createUser({ email: "resident@e2e.test", fullName: "Rana Resident" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  ownCode = (await createReport({ title: "Cracked curb by the bakery", reporter: { id: resident.id, name: resident.name } })).code;
  otherCode = (await createReport({ title: "Somebody else's report" })).code;
});

test("a resident opens their report from My Reports and goes back", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "View Report" }).first().click();
  await expect(page).toHaveURL(`/report/${ownCode}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cracked curb by the bakery");
  await expect(page.getByText("Pending").first()).toBeVisible();

  await page.getByRole("link", { name: "My Reports" }).first().click();
  await expect(page).toHaveURL("/my-reports");
});

test("a resident cannot open another resident's report page", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto(`/report/${otherCode}`, { waitUntil: "networkidle" });
  await expect(page.getByText("We couldn't load this report.")).toBeVisible();
  await expect(page.getByText("Somebody else's report")).toHaveCount(0);
});

test("a visitor is sent to log in from a report page", async ({ page }) => {
  await page.goto(`/report/${ownCode}`);
  await expect(page).toHaveURL(/\/login/);
});

test("the municipality opens an assigned report and marks it in progress", async ({ page }) => {
  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/municipality", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assigned reports");

  await page.goto("/municipality/reports/1479", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Streetlight out for three weeks at a dark corner");
  await page.getByRole("button", { name: "Mark as In Progress" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Note (optional)").fill("Crew scheduled for Thursday");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Status updated to In Progress.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as In Progress" })).toHaveCount(0);
});

test("the municipality list links to each report page", async ({ page }) => {
  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/municipality", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Open report" }).first().click();
  await expect(page).toHaveURL(/\/municipality\/reports\/\w+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Assigned reports" }).first().click();
  await expect(page).toHaveURL("/municipality");
});

test("an unknown assigned report shows an error", async ({ page }) => {
  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/municipality/reports/does-not-exist", { waitUntil: "networkidle" });
  await expect(page.getByText("We couldn't load this report.")).toBeVisible();
});
