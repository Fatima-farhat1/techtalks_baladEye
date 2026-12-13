/** Explore search finds a report by its ID, in any of the ways people copy it from a card. */
import { expect, test } from "@playwright/test";
import { resetDb } from "./helpers/db";
import { createReport } from "./helpers/factories";

let code: string;

test.beforeAll(async () => {
  await resetDb();
  code = (await createReport({ status: "approved", title: "Search target", city: "Tripoli" })).code;
  await createReport({ status: "approved", title: "Other report" });
});

test("search matches the report ID as shown and as typed", async ({ page }) => {
  await page.goto("/explore", { waitUntil: "networkidle" });
  const box = page.getByRole("searchbox", { name: "Search reports" });
  const number = code.split("-")[1];
  const queries = [code, code.toLowerCase(), `#${code}`, code.replace("-", ""), code.replace("-", " "), number, `#${code.toLowerCase()} `];

  for (const query of queries) {
    await box.fill(query);
    await expect(page.getByText("Search target").first(), query).toBeVisible();
    await expect(page.getByText("Other report"), query).toHaveCount(0);
  }
});

test("search still matches the place", async ({ page }) => {
  await page.goto("/explore", { waitUntil: "networkidle" });
  await page.getByRole("searchbox", { name: "Search reports" }).fill("tripoli");
  await expect(page.getByText("Search target").first()).toBeVisible();
  await expect(page.getByText("Other report")).toHaveCount(0);
});
