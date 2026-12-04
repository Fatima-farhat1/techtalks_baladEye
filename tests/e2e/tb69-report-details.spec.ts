/** Prepared database/API/browser coverage; run only with the isolated E2E harness. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let owner: { id: string; name: string };
const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], name = "owner") {
  const api = await apiAs(playwright, `${name}@tb69.test`); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb(); owner = await createUser({ email: "owner@tb69.test", fullName: "Private TB69 Owner" });
  await createUser({ email: "other@tb69.test" }); await createUser({ email: "admin@tb69.test", role: "admin" });
  await createUser({ email: "staff@tb69.test", role: "municipality", municipalityId: "m-beirut" });
  await createUser({ email: "foreign@tb69.test", role: "municipality", municipalityId: "m-tripoli" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("TB-69 public detail hides all private states and returns public states anonymously", async ({ request }) => {
  for (const status of ["pending", "under_review", "approved", "in_progress", "resolved", "rejected"] as const) {
    const report = await createReport({ status, reporter: owner });
    expect((await request.get(`/api/public/reports/${report.code}`)).status()).toBe(["approved", "in_progress", "resolved"].includes(status) ? 200 : 404);
  }
});
test("TB-69 owner/admin can read private details while another resident cannot", async ({ playwright, request }) => {
  const report = await createReport({ reporter: owner });
  expect((await request.get(`/api/reports/${report.code}`)).status()).toBe(401);
  for (const name of ["owner", "admin", "other"]) {
    expect((await (await client(playwright, name)).get(`/api/reports/${report.code}`)).status()).toBe(name === "other" ? 404 : 200);
  }
});
test("TB-69 municipality details require own assignment and public status", async ({ playwright }) => {
  const report = await createReport({ status: "in_progress", assigned: true, reporter: owner });
  const staff = await client(playwright, "staff"); const foreign = await client(playwright, "foreign");
  expect((await staff.get(`/api/reports/${report.code}`)).status()).toBe(200);
  expect((await foreign.get(`/api/reports/${report.code}`)).status()).toBe(404);
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "under_review" } });
  expect((await staff.get(`/api/reports/${report.code}`)).status()).toBe(404);
});
test("TB-69 hidden and missing public details have the same response", async ({ request }) => {
  const report = await createReport({ reporter: owner }); const hidden = await request.get(`/api/public/reports/${report.code}`);
  const missing = await request.get("/api/public/reports/BE-999999");
  expect(hidden.status()).toBe(404); expect(missing.status()).toBe(404); expect(await hidden.json()).toEqual(await missing.json());
});
test("TB-69 public detail excludes private feedback/history and provides a working original-photo URL", async ({ request }) => {
  const report = await createReport({ status: "in_progress", evidence: "pending", photo: true, reporter: owner });
  const response = await request.get(`/api/public/reports/${report.code}`); const text = await response.text(); const body = JSON.parse(text);
  expect(body.status).toBe("waiting_confirmation"); expect(body.history).toEqual([]);
  for (const key of ["reporter", "assignment", "repairEvidence", "photoFileId", "rejectionReason", "_id"]) expect(body).not.toHaveProperty(key);
  expect(text).not.toContain(owner.name); expect(text).not.toContain("Repaired this morning.");
  const photo = await request.get(body.photoUrl); expect(photo.status()).toBe(200); expect(photo.headers()["content-type"]).toMatch(/^image\//);
});
test("TB-69 existing sessions reflect account deletion and municipality reassignment", async ({ playwright }) => {
  const report = await createReport({ status: "in_progress", reporter: owner });
  const staff = await client(playwright, "staff"); const resident = await client(playwright);
  expect((await staff.get(`/api/reports/${report.code}`)).status()).toBe(200);
  await UserModel.updateOne({ email: "staff@tb69.test" }, { $set: { municipalityId: "m-tripoli" } });
  expect((await staff.get(`/api/reports/${report.code}`)).status()).toBe(404);
  await UserModel.deleteOne({ _id: owner.id }); expect((await resident.get(`/api/reports/${report.code}`)).status()).toBe(401);
});
test("TB-69 Explore detail renders public data and never a private report title", async ({ page }) => {
  const visible = await createReport({ status: "approved", title: "Public TB69 detail", reporter: owner });
  const hidden = await createReport({ title: "Private TB69 detail", reporter: owner });
  await page.goto(`/explore/${visible.code}`); await expect(page.getByRole("heading", { name: visible.title })).toBeVisible();
  await page.goto(`/explore/${hidden.code}`); await expect(page.getByText(hidden.title, { exact: true })).toHaveCount(0);
});
test("TB-69 resident detail page renders the owner's private report and history", async ({ page }) => {
  const report = await createReport({ title: "Owned TB69 detail", reporter: owner });
  await loginAs(page, "owner@tb69.test", "resident"); await page.goto(`/report/${report.code}`);
  await expect(page.getByRole("heading", { name: report.title })).toBeVisible(); await expect(page.getByText("Status history", { exact: true })).toBeVisible();
});
