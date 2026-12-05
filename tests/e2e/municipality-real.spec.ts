import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { loginAs } from "./helpers/auth";
import { PNG } from "./helpers/files";

test.skip(process.env.E2E_MUNICIPALITY_REAL !== "1", "Requires the real municipality client build.");
test("assigned municipality sees real report, records progress and submits evidence", async ({ page }) => {
  await resetDb();
  await createUser({ email: "real-crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  const report = await createReport({ status: "in_progress", title: "Real municipality repair" });
  await loginAs(page, "real-crew@e2e.test", "municipality");
  await page.getByRole("heading", { name: "Real municipality repair" }).click();
  await page.goto(`/municipality/reports/${report.code}`);
  await page.getByRole("button", { name: "Add progress update" }).click();
  await page.getByLabel("Progress note").fill("Crew repairing the road");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Crew repairing the road")).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({ name: "repair.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Submit evidence", exact: true }).click();
  await expect(page.getByText("Waiting for admin confirmation")).toBeVisible();
});
