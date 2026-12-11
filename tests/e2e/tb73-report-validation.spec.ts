/** TB-73: validate report submissions and uploaded files. */
import { expect, test } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs, loginAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { jpeg, photoFile, reportForm } from "./helpers/files";

test.beforeAll(async () => {
  await resetDb();
  await createUser({ email: "reporter@e2e.test", fullName: "Rita Reporter" });
  await createUser({ email: "other@e2e.test", fullName: "Omar Other" });
  await createUser({ email: "admin@e2e.test", role: "admin" });
  await createUser({ email: "municipality@e2e.test", role: "municipality" });
});

test("a resident submits a report in the browser and sees it with its photo", async ({ page }) => {
  await loginAs(page, "reporter@e2e.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });

  await page.getByRole("combobox", { name: "Issue category" }).click();
  await page.getByRole("option", { name: "Potholes" }).click();
  await page.locator('input[type="file"]').setInputFiles(photoFile(jpeg(), "image/jpeg", "pothole.jpg"));
  await page.getByLabel("Description").fill("Huge pothole next to the school gate.\nCars swerve around it.");
  await page.getByRole("button", { name: "Select Location" }).click();
  await page.getByRole("button", { name: /Map placeholder/ }).click();
  await page.getByRole("button", { name: "Confirm Location" }).click();
  await page.getByRole("button", { name: "Submit Report" }).click();

  await expect(page).toHaveURL(/\/report\/BE-\d+\/submitted$/);
  const code = page.url().match(/BE-\d+/)![0];
  await expect(page.getByText(`#${code}`)).toBeVisible();

  const saved = await ReportModel.findOne({ code }).orFail();
  expect(saved).toMatchObject({ status: "pending", category: "pothole", title: "Huge pothole next to the school gate" });
  expect(saved.reporter.name).toBe("Rita Reporter");

  await page.goto("/my-reports");
  await expect(page.getByText(`#${code}`)).toBeVisible();
  const image = page.locator(`img[src^="/api/reports/${code}/photo"]`);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await page.getByRole("link", { name: "View Report" }).click();
  await expect(page.getByText("Cars swerve around it.")).toBeVisible();
});

test("the photo limit shown to residents is 4 MB", async ({ page }) => {
  await loginAs(page, "reporter@e2e.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });
  await expect(page.getByText("JPG or PNG, up to 4 MB")).toBeVisible();
  await page
    .locator('input[type="file"]')
    .setInputFiles(photoFile(Buffer.alloc(4 * 1024 * 1024 + 1), "image/jpeg", "big.jpg"));
  await expect(page.getByText("Photo is larger than 4 MB.")).toBeVisible();
});

test("only a signed-in resident may submit", async ({ playwright, request }) => {
  expect((await request.post("/api/reports", { multipart: reportForm() })).status()).toBe(401);
  const crew = await apiAs(playwright, "municipality@e2e.test");
  expect((await crew.post("/api/reports", { multipart: reportForm() })).status()).toBe(403);
  // Admins have every resident function, reporting included.
  const admin = await apiAs(playwright, "admin@e2e.test");
  expect((await admin.post("/api/reports", { multipart: reportForm() })).status()).toBe(201);
});

const invalid: Array<[string, Parameters<typeof reportForm>[0], number]> = [
  ["a short description", { description: "Too short" }, 400],
  ["a long description", { description: "x".repeat(501) }, 400],
  ["an unknown category", { category: "aliens" }, 400],
  ["a missing address", { address: "   " }, 400],
  ["a missing latitude", { latitude: undefined }, 400],
  ["no photo", { photo: undefined }, 400],
  ["text instead of a photo", { photo: "not a file" }, 400],
  ["an empty photo", { photo: photoFile(Buffer.alloc(0)) }, 400],
  ["a text file claiming to be a JPG", { photo: photoFile(Buffer.from("<script></script>"), "image/jpeg") }, 415],
  ["a PNG claiming to be a JPG", { photo: photoFile(undefined, "image/jpeg") }, 415],
  ["a GIF", { photo: photoFile(Buffer.from("GIF89a......"), "image/gif", "a.gif") }, 415],
  ["a photo just over 4 MB", { photo: photoFile(Buffer.alloc(4 * 1024 * 1024 + 1), "image/jpeg") }, 413],
  ["a request over 4.5 MB", { photo: photoFile(Buffer.alloc(5 * 1024 * 1024), "image/jpeg") }, 413],
];

test("rejects invalid submissions and stores nothing", async ({ playwright }) => {
  const resident = await apiAs(playwright, "reporter@e2e.test");
  const before = { reports: await ReportModel.countDocuments(), photos: await countPhotos() };

  for (const [name, overrides, status] of invalid) {
    const response = await resident.post("/api/reports", { multipart: reportForm(overrides) });
    expect(response.status(), name).toBe(status);
    expect((await response.json()).message, name).toBeTruthy();
  }
  const notMultipart = await resident.post("/api/reports", { data: { category: "potholes" } });
  expect(notMultipart.status()).toBe(400);

  expect({ reports: await ReportModel.countDocuments(), photos: await countPhotos() }).toEqual(before);
});

test("a pending report and its photo are private to the reporter and admins", async ({ playwright, request }) => {
  const reporter = await apiAs(playwright, "reporter@e2e.test");
  const created = await reporter.post("/api/reports", { multipart: reportForm() });
  expect(created.status()).toBe(201);
  const { id, photoUrl, status, history } = await created.json();
  expect(status).toBe("pending");
  expect(history).toHaveLength(1);

  const photo = await reporter.get(photoUrl);
  expect(photo.status()).toBe(200);
  // Every stored photo is re-saved as JPEG without metadata (photo-processing spec).
  expect(photo.headers()["content-type"]).toBe("image/jpeg");
  expect(photo.headers()["cache-control"]).toContain("private");

  const other = await apiAs(playwright, "other@e2e.test");
  const admin = await apiAs(playwright, "admin@e2e.test");
  expect((await other.get(`/api/reports/${id}`)).status()).toBe(404);
  expect((await other.get(photoUrl)).status()).toBe(404);
  expect((await request.get(photoUrl)).status()).toBe(404);
  expect((await request.get(`/api/reports/${id}`)).status()).toBe(401);
  expect((await admin.get(photoUrl)).status()).toBe(200);
  expect(await (await other.get("/api/reports/mine")).json()).toEqual([]);
});

test("municipality screens still work on sample data", async ({ page }) => {
  await loginAs(page, "municipality@e2e.test", "municipality");
  await page.getByRole("link", { name: "Open report" }).first().click();
  await expect(page.getByRole("heading", { name: "Status history" })).toBeVisible();
});
