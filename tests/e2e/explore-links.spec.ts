/** The links on the public report pages lead to pages that exist (they pointed at /reports, a 404). */
import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createReport } from "./helpers/factories";

let id: string;

test.beforeAll(async () => {
  await resetDb();
  id = (await createReport({ title: "Linked report", status: "approved" })).code;
});

test("report page links go to the explore page", async ({ page }) => {
  for (const [name, index, target] of [
    ["View on Map", 0, `/explore?report=${id}`], // link at the top
    ["View on Map", 1, `/explore?report=${id}`], // button in the location card
  ] as const) {
    await page.goto(`/explore/${id}`, { waitUntil: "networkidle" });
    const link = page.getByRole("link", { name }).nth(index);
    await expect(link).toHaveAttribute("href", target);
    await link.click();
    await expect(page).toHaveURL(target);
    await expect(page.getByText("Linked report", { exact: true }).first()).toBeVisible();
  }
});

// main replaced the "Back to Reports" link with a BackButton (history back, fallback /explore).
test("the back button returns to the explore page", async ({ page }) => {
  await page.goto(`/explore`, { waitUntil: "networkidle" });
  await page.goto(`/explore/${id}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL("/explore");
});

test("the 'report not found' page links back to explore", async ({ page }) => {
  await page.goto("/explore/BE-999999", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Back to Explore Reports" }).click();
  await expect(page).toHaveURL("/explore");
  await expect(page.getByText("Linked report", { exact: true }).first()).toBeVisible();
});
