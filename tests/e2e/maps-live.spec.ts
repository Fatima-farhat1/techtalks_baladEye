/** Opt-in real Geoapify checks. Uses the local key, temporary DB and fake mail/DeepL. */
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

test.skip(process.env.E2E_MAPS_LIVE !== "1", "Run with E2E_MAPS_LIVE=1 and a configured Maps key.");
test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "maps-resident@e2e.test" });
  await createUser({ email: "maps-admin@e2e.test", role: "admin" });
  await createUser({ email: "maps-crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  await createReport({ title: "Maps pothole", status: "approved", category: "pothole" });
  await createReport({ title: "Maps streetlight", status: "in_progress", category: "streetlight" });
});

test("home and public maps render, filter, select and open reports", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-map-ready=true]")).toBeVisible({ timeout: 30000 });
  await page.getByRole("link", { name: "Open the full map of reports" }).click();
  await expect(page.getByRole("button", { name: "Show on map: Maps pothole" })).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Show on map: Maps pothole" }).click();
  await expect(page.locator(".map-report-preview")).toContainText("Maps pothole");
  await page.locator("#filter-category").selectOption("streetlight");
  await expect(page.getByRole("button", { name: "Show on map: Maps pothole" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show on map: Maps streetlight" }).click();
  await expect(page.locator(".map-report-preview")).toContainText("Maps streetlight");
  await page.locator("#filter-status").selectOption("resolved");
  await expect(page.getByRole("button", { name: /Show on map:/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Filters", exact: true }).first().click();
  await expect(page.getByRole("button", { name: /Show on map:/ })).toHaveCount(2);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Maps pothole" })).toBeVisible();
});

for (const role of ["admin", "municipality"] as const) {
  test(`${role} map renders database reports`, async ({ page }) => {
    await loginAs(page, role === "admin" ? "maps-admin@e2e.test" : "maps-crew@e2e.test", role);
    await page.goto(role === "admin" ? "/admin/map" : "/municipality/map");
    await expect(page.locator("[data-map-ready=true]")).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "Show on map: Maps pothole" }).click();
    await expect(page.locator(".map-report-preview")).toContainText("Maps pothole");
  });
}

test("location search, map click, pin drag, cancel and current location work", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 33.8938, longitude: 35.5018 });
  await loginAs(page, "maps-resident@e2e.test", "resident");
  await page.goto("/report/new");
  await page.getByRole("button", { name: "Select Location", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("[data-map-ready=true]")).toBeVisible({ timeout: 30000 });
  await dialog.getByRole("searchbox").fill("Hamra, Beirut, Lebanon");
  await dialog.getByRole("button", { name: "Search for a place" }).click();
  await expect(dialog.getByRole("button", { name: "Confirm Location" })).toBeEnabled({ timeout: 30000 });
  await expect(dialog).not.toContainText("We couldn't find that place");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("No location selected yet")).toBeVisible();
  await page.getByRole("button", { name: "Select Location", exact: true }).click();
  await dialog.getByRole("button", { name: "Use My Location" }).click();
  await expect(dialog).toContainText("33.89380");
  await dialog.getByRole("button", { name: "Confirm Location" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("33.89380", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Change Location" }).click();
  const map = dialog.locator("[data-map-ready=true]");
  await map.click({ position: { x: 350, y: 240 } });
  await expect(dialog.getByRole("button", { name: "Confirm Location" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Confirm Location" }).click();
});

