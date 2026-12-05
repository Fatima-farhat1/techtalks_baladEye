/**
 * Two frontend bugs found in the 4 December 2026 audit:
 *  - typing in a dialog lost focus after the first key (Modal re-ran its focus effect on every render);
 *  - "Use My Location" always showed "Your browser doesn't support location." even when it worked.
 * Text is typed one key at a time (pressSequentially), the way a person types: fill() hid the first bug.
 */
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let publicCode: string;

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "resident@e2e.test", fullName: "Rana Resident" });
  await createUser({ email: "crew@e2e.test", role: "municipality", municipalityId: "m-beirut" });
  publicCode = (await createReport({ title: "Public report to flag", status: "approved" })).code;
});

test("typing a progress note keeps every key and the focus", async ({ page }) => {
  await loginAs(page, "crew@e2e.test", "municipality");
  await page.goto("/municipality/reports/1479", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Mark as In Progress" }).click();
  const note = page.getByRole("dialog").getByLabel("Note (optional)");
  await note.click();
  await note.pressSequentially("Crew scheduled for Thursday", { delay: 20 });
  await expect(note).toHaveValue("Crew scheduled for Thursday");
  await expect(note).toBeFocused();
});

test("typing flag details keeps every key, and Escape still closes the dialog", async ({ page }) => {
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto(`/explore/${publicCode}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Report this" }).click();
  const dialog = page.getByRole("dialog");
  const details = dialog.getByLabel("Details (optional)");
  await details.click();
  await details.pressSequentially("The photo shows a different street", { delay: 20 });
  await expect(details).toHaveValue("The photo shows a different street");
  await expect(details).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // Focus goes back to the button that opened the dialog.
  await expect(page.getByRole("button", { name: "Report this" })).toBeFocused();
});

test("'Use My Location' places the pin without an error", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 33.8938, longitude: 35.5018 });
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Select Location" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Use My Location" }).click();
  await expect(dialog.getByText("My current location")).toBeVisible();
  await expect(dialog.getByText("33.89380")).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);

  await dialog.getByRole("button", { name: "Confirm Location" }).click();
  await expect(page.getByText("My current location")).toBeVisible();
});

test("'Use My Location' explains when location access is refused", async ({ page }) => {
  // No permission granted: the browser refuses the request.
  await loginAs(page, "resident@e2e.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Select Location" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Use My Location" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("We couldn't get your location. Allow location access or place the pin on the map.");
  await expect(dialog.getByText("Your browser doesn't support location.")).toHaveCount(0);
});
