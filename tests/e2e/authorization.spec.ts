/**
 * Role and workflow authorization, checked on the server (API) and in the browser (pages).
 * Runs on the throw-away test database only. Needs the real municipality client for nothing here,
 * so it runs in the normal suite.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { jpeg, reportForm } from "./helpers/files";
import { ReportModel } from "@/server/models/report";

const clients: APIRequestContext[] = [];
const as = async (playwright: Parameters<typeof apiAs>[0], email: string) => {
  const api = await apiAs(playwright, email);
  clients.push(api);
  return api;
};

test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "resident@auth.test" });
  await createUser({ email: "other@auth.test" });
  await createUser({ email: "admin@auth.test", role: "admin" });
  await createUser({ email: "beirut@auth.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "tripoli@auth.test", role: "municipality", municipalityId: "m-tripoli" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map((api) => api.dispose())); });

const owner = async () => {
  const resident = (await ReportModel.db.collection("users").findOne({ email: "resident@auth.test" }))!;
  return { id: String(resident._id), name: "Rana" };
};

test("unauthenticated visitors are kept out of every protected page and API", async ({ page, request }) => {
  for (const url of ["/admin", "/admin/reviews", "/municipality", "/dashboard", "/my-reports", "/report/new"]) {
    await page.goto(url);
    await expect(page, url).not.toHaveURL(new RegExp(`${url}$`));
  }
  for (const [method, url] of [["get", "/api/reports/mine"], ["get", "/api/admin/reports"], ["get", "/api/municipality/reports"], ["post", "/api/admin/reports/BE-1001/approve"]] as const) {
    expect((await request[method](url)).status(), url).toBe(401);
  }
});

test("residents cannot reach admin or municipality screens or actions", async ({ page, playwright }) => {
  const report = await createReport({ status: "pending", reporter: await owner() });
  await loginAs(page, "resident@auth.test", "resident");
  for (const url of ["/admin", "/admin/reviews", "/admin/assignments", "/municipality"]) {
    await page.goto(url);
    await expect(page, url).not.toHaveURL(new RegExp(`${url}$`));
  }
  const api = await as(playwright, "resident@auth.test");
  // Not even their own report can be approved, assigned, or resolved by them.
  expect((await api.post(`/api/admin/reports/${report.code}/approve`)).status()).toBe(403);
  expect((await api.post(`/api/admin/reports/${report.code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(403);
  expect((await api.post(`/api/admin/evidence/${report.code}/approve`)).status()).toBe(403);
  expect((await api.patch(`/api/reports/${report.code}/status`, { data: { status: "in_progress" } })).status()).toBe(403);
  expect((await api.patch(`/api/reports/${report.code}/status`, { data: { status: "resolved" } })).status()).toBe(403);
  expect((await ReportModel.findOne({ code: report.code }).lean())?.status).toBe("pending");
});

test("municipalities cannot approve, cannot touch pending or foreign reports, and cannot resolve", async ({ playwright }) => {
  const pending = await createReport({ status: "pending", reporter: await owner() });
  const approved = await createReport({ status: "approved", reporter: await owner() });
  const mine = await createReport({ status: "in_progress", reporter: await owner() }); // assigned to m-beirut
  const beirut = await as(playwright, "beirut@auth.test");
  const tripoli = await as(playwright, "tripoli@auth.test");

  expect((await beirut.post(`/api/admin/reports/${pending.code}/approve`)).status()).toBe(403);
  expect((await beirut.post(`/api/admin/reports/${approved.code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(403);
  // Pending or merely approved (unassigned) reports are not theirs: no read, no progress.
  for (const code of [pending.code, approved.code]) {
    expect((await beirut.get(`/api/reports/${code}`)).status(), code).toBe(404);
    expect([403, 404, 409]).toContain((await beirut.patch(`/api/reports/${code}/status`, { data: { status: "in_progress" } })).status());
  }
  expect((await (await beirut.get("/api/municipality/reports")).json()).map((r: { id: string }) => r.id)).toEqual([mine.code]);
  // Another municipality cannot see or change a report assigned to Beirut.
  expect((await tripoli.get(`/api/reports/${mine.code}`)).status()).toBe(404);
  expect(await (await tripoli.get("/api/municipality/reports")).json()).toEqual([]);
  expect([403, 404]).toContain((await tripoli.patch(`/api/reports/${mine.code}/status`, { data: { status: "in_progress", note: "x" } })).status());
  expect([403, 404]).toContain((await tripoli.post(`/api/reports/${mine.code}/repair-evidence`, { multipart: { photo: { name: "a.jpg", mimeType: "image/jpeg", buffer: jpeg() } } })).status());
  // The municipality cannot jump to resolved: the schema only allows in_progress.
  expect((await beirut.patch(`/api/reports/${mine.code}/status`, { data: { status: "resolved" } })).status()).toBe(400);
  expect((await ReportModel.findOne({ code: mine.code }).lean())?.status).toBe("in_progress");
});

test("invalid transitions are rejected and the administrator cannot validate their own report", async ({ playwright }) => {
  const pending = await createReport({ status: "pending", reporter: await owner() });
  const admin = await as(playwright, "admin@auth.test");
  // Assigning needs approval first; evidence cannot be approved without evidence.
  expect((await admin.post(`/api/admin/reports/${pending.code}/assign`, { data: { municipalityId: "m-beirut" } })).status()).toBe(409);
  expect([404, 409]).toContain((await admin.post(`/api/admin/evidence/${pending.code}/approve`)).status());
  expect((await admin.post(`/api/admin/reports/${pending.code}/approve`)).status()).toBe(200);
  // A second approval is a conflict, not a silent success.
  expect((await admin.post(`/api/admin/reports/${pending.code}/approve`)).status()).toBe(409);

  const adminUser = (await ReportModel.db.collection("users").findOne({ email: "admin@auth.test" }))!;
  const own = await createReport({ status: "pending", reporter: { id: String(adminUser._id), name: "Admin" } });
  expect((await admin.post(`/api/admin/reports/${own.code}/approve`)).status()).toBe(403);
});

test("reports cannot be read or changed by guessing identifiers", async ({ playwright, request }) => {
  const report = await createReport({ status: "pending", reporter: await owner() });
  const other = await as(playwright, "other@auth.test");
  expect((await other.get(`/api/reports/${report.code}`)).status()).toBe(404);
  expect((await request.get(`/api/public/reports/${report.code}`)).status()).toBe(404);
  expect((await other.get("/api/reports/BE-9999")).status()).toBe(404);
  expect((await other.get("/api/reports/not-an-id")).status()).toBeGreaterThanOrEqual(400);
});

test("invalid submissions show validation errors and a double click files one report", async ({ page }) => {
  await loginAs(page, "resident@auth.test", "resident");
  await page.goto("/report/new", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Submit Report" }).click();
  await expect(page.getByText("Please check the following fields.")).toBeVisible();
  expect(await ReportModel.countDocuments()).toBe(0);

  await page.getByRole("combobox", { name: /category/i }).click();
  await page.getByRole("option", { name: /Potholes/i }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload Photo" }).click();
  await (await chooser).setFiles({ name: "p.jpg", mimeType: "image/jpeg", buffer: jpeg() });
  await page.getByLabel("Description").fill(reportForm().description as string);
  await page.getByRole("button", { name: "Select Location" }).click();
  const dialog = page.getByRole("dialog");
  const picker = dialog.getByRole("button", { name: /Map placeholder/ }).or(dialog.locator('[data-map-ready="true"]'));
  await picker.click();
  await dialog.getByRole("button", { name: "Confirm Location" }).click();
  const submit = page.getByRole("button", { name: "Submit Report" });
  await submit.dblclick();
  await page.waitForURL(/\/report\/BE-\d+\/submitted/);
  expect(await ReportModel.countDocuments()).toBe(1);
});
