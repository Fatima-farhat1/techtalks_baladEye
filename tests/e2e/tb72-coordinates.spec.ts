/** TB-72: report location coordinates validation. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { jpeg, photoFile, reportForm } from "./helpers/files";

let resident: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "reporter@e2e.test" });
  resident = await apiAs(playwright, "reporter@e2e.test");
});

const submit = (latitude: string, longitude: string) =>
  resident.post("/api/reports", { multipart: reportForm({ latitude, longitude }) });

test("accepts points inside Lebanon, edges included", async () => {
  for (const [lat, lng] of [
    ["34.69", "35.8"],
    ["33.05", "35.3"],
    ["33.9", "36.62"],
    ["33.9", "35.1"],
    [" 33.89942 ", "35.48215"],
  ]) {
    expect((await submit(lat, lng)).status(), `${lat}, ${lng}`).toBe(201);
  }
});

test("rejects points outside each side of Lebanon", async () => {
  const before = await ReportModel.countDocuments();
  for (const [lat, lng] of [
    ["34.70", "35.8"],
    ["33.04", "35.3"],
    ["33.9", "36.63"],
    ["33.9", "35.09"],
    ["48.8566", "2.3522"],
    ["35.48215", "33.89942"], // latitude and longitude swapped
    ["-33.9", "-35.5"],
  ]) {
    const response = await submit(lat, lng);
    expect(response.status(), `${lat}, ${lng}`).toBe(400);
    expect((await response.json()).message).toBe("Choose a location inside Lebanon.");
  }
  expect(await ReportModel.countDocuments()).toBe(before);
});

test("rejects values that are not coordinates", async () => {
  for (const bad of ["", "   ", "abc", "NaN", "Infinity", "33,9", "3.39e1", "0x21", "999"]) {
    expect((await submit(bad, "35.5")).status(), `latitude "${bad}"`).toBe(400);
    expect((await submit("33.9", bad)).status(), `longitude "${bad}"`).toBe(400);
  }
});

test("derives the city from the coordinates", async () => {
  for (const [lat, lng, city] of [
    ["33.8938", "35.5018", "Beirut"],
    ["34.4367", "35.8497", "Tripoli"],
    ["33.2705", "35.2038", "Tyre"],
    ["34.0058", "36.2181", "Lebanon"], // Baalbek: no listed city nearby
  ]) {
    const response = await submit(lat, lng);
    expect(response.status()).toBe(201);
    const saved = await ReportModel.findOne({ code: (await response.json()).id }).orFail();
    expect(saved.city, `${lat}, ${lng}`).toBe(city);
  }
});

test.describe("a resident located abroad", () => {
  test.use({ geolocation: { latitude: 48.8566, longitude: 2.3522 }, permissions: ["geolocation"] });

  test("is told to choose a location inside Lebanon", async ({ page }) => {
    await loginAs(page, "reporter@e2e.test", "resident");
    await page.goto("/report/new", { waitUntil: "networkidle" });
    await page.getByRole("combobox", { name: "Issue category" }).click();
    await page.getByRole("option", { name: "Potholes" }).click();
    await page.locator('input[type="file"]').setInputFiles(photoFile(jpeg(), "image/jpeg", "pothole.jpg"));
    await page.getByLabel("Description").fill("A pothole that is nowhere near Lebanon at all.");
    await page.getByRole("button", { name: "Select Location" }).click();
    await page.getByRole("button", { name: "Use My Location" }).click();
    await expect(page.getByRole("dialog").getByText("My current location")).toBeVisible();
    await page.getByRole("button", { name: "Confirm Location" }).click();
    await page.getByRole("button", { name: "Submit Report" }).click();

    await expect(page.getByText("Choose a location inside Lebanon.")).toBeVisible();
    await expect(page).toHaveURL("/report/new");
  });
});
