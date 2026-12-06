/** Prepared for later isolated database/API/browser testing; not run offline. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { apiAs, loginAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let resident: { id: string; name: string };
let other: { id: string; name: string };
const clients: APIRequestContext[] = [];
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "resident@tb67.test") {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
const owned = (input: Parameters<typeof createReport>[0] = {}) => createReport({ reporter: resident, ...input });
const list = async (api: APIRequestContext, query = "") => {
  const response = await api.get(`/api/reports/mine${query}`); expect(response.status()).toBe(200);
  return response.json() as Promise<Array<{ id: string; status: string; title: string; history: unknown[] }>>;
};
test.beforeEach(async () => {
  await resetDb();
  resident = await createUser({ email: "resident@tb67.test", fullName: "Resident A" });
  other = await createUser({ email: "other@tb67.test", fullName: "Resident B" });
  await createUser({ email: "admin@tb67.test", role: "admin" });
  await createUser({ email: "staff@tb67.test", role: "municipality", municipalityId: "m-beirut" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("TB-67 only signed-in residents can use My Reports", async ({ playwright, request }) => {
  await owned(); expect((await request.get("/api/reports/mine")).status()).toBe(401);
  expect((await (await client(playwright, "staff@tb67.test")).get("/api/reports/mine")).status()).toBe(403);
  // Admins have every resident function.
  expect((await (await client(playwright, "admin@tb67.test")).get("/api/reports/mine")).status()).toBe(200);
});

test("TB-67 two residents receive only their own private/public reports", async ({ playwright }) => {
  const ownCodes: string[] = []; const otherCodes: string[] = [];
  for (const status of ["pending", "under_review", "approved", "in_progress", "resolved", "rejected"] as const) {
    ownCodes.push((await owned({ status })).code);
    otherCodes.push((await createReport({ status, reporter: other })).code);
  }
  const first = await client(playwright); const second = await client(playwright, "other@tb67.test");
  expect((await list(first)).map(row => row.id).sort()).toEqual(ownCodes.sort());
  expect((await list(second)).map(row => row.id).sort()).toEqual(otherCodes.sort());
});

test("TB-67 persisted reports are returned newest first", async ({ playwright }) => {
  const middle = await owned({ submittedAt: "2026-12-02T09:00:00Z" });
  const older = await owned({ submittedAt: "2026-12-01T09:00:00Z" });
  const newer = await owned({ submittedAt: "2026-12-03T09:00:00Z" });
  expect((await list(await client(playwright))).map(row => row.id)).toEqual([newer.code, middle.code, older.code]);
});

test("TB-67 waiting confirmation is distinct from work in progress in real queries", async ({ playwright }) => {
  const working = await owned({ status: "in_progress" });
  const waiting = await owned({ status: "in_progress", evidence: "pending" });
  const correction = await owned({ status: "in_progress", evidence: "rejected" });
  await createReport({ status: "in_progress", evidence: "pending", reporter: other });
  const api = await client(playwright);
  expect((await list(api, "?status=waiting_confirmation")).map(row => row.id)).toEqual([waiting.code]);
  expect((await list(api, "?status=in_progress")).map(row => row.id).sort()).toEqual([working.code, correction.code].sort());
  expect((await ReportModel.findOne({ code: waiting.code }).orFail().lean()).status).toBe("in_progress");
});

test("TB-67 category aliases and repeated/comma status filters work together", async ({ playwright }) => {
  const pending = await owned(); const approved = await owned({ status: "approved" });
  const road = await owned({ category: "road", status: "approved" });
  await owned({ category: "water", status: "resolved" });
  await createReport({ category: "pothole", status: "approved", reporter: other });
  const api = await client(playwright);
  for (const query of ["?category=potholes&status=pending,approved", "?category=pothole&status=pending&status=approved"]) {
    expect((await list(api, query)).map(row => row.id).sort()).toEqual([pending.code, approved.code].sort());
  }
  expect((await list(api, "?category=damaged_roads")).map(row => row.id)).toEqual([road.code]);
  expect(await list(api, "?category=streetlight")).toEqual([]);
});

test("TB-67 invalid filters fail and identity parameters cannot select another owner", async ({ playwright }) => {
  const own = await owned(); await createReport({ reporter: other });
  const api = await client(playwright); const before = await ReportModel.countDocuments();
  for (const query of ["?status=bogus", "?category=aliens", "?status=pending,bogus", "?category=pothole,aliens"]) {
    expect((await api.get(`/api/reports/mine${query}`)).status()).toBe(400);
  }
  expect((await list(api, `?userId=${other.id}&reporter.id=${other.id}&reporter[$ne]=null`)).map(row => row.id)).toEqual([own.code]);
  expect(await ReportModel.countDocuments()).toBe(before);
});

test("TB-67 resident output includes feedback but strips stored actor and ownership fields", async ({ playwright }) => {
  const rejected = await owned({ status: "rejected" });
  const api = await client(playwright); const response = await api.get("/api/reports/mine");
  expect(response.status()).toBe(200); const [body] = await response.json();
  expect(body.id).toBe(rejected.code); expect(body.rejectionReason).toContain("Duplicate report");
  for (const key of ["_id", "reporter", "photoFileId", "assignment", "passwordHash"]) expect(body).not.toHaveProperty(key);
  for (const item of body.history) expect(item).not.toHaveProperty("by");
});

test("TB-67 an existing cookie loses access when its account role changes or is deleted", async ({ playwright }) => {
  await owned(); const api = await client(playwright); expect(await list(api)).toHaveLength(1);
  await UserModel.updateOne({ _id: resident.id }, { $set: { role: "municipality" } });
  expect((await api.get("/api/reports/mine")).status()).toBe(403);
  await UserModel.deleteOne({ _id: resident.id });
  expect((await api.get("/api/reports/mine")).status()).toBe(401);
});

test("TB-67 a later list request reflects admin approval and preserves record count", async ({ playwright }) => {
  const report = await owned(); const api = await client(playwright);
  expect((await list(api))[0].status).toBe("pending");
  const admin = await client(playwright, "admin@tb67.test");
  expect((await admin.post(`/api/admin/reports/${report.code}/approve`)).status()).toBe(200);
  const [updated] = await list(api); expect(updated.status).toBe("approved"); expect(updated.history).toHaveLength(2);
  expect(await ReportModel.countDocuments()).toBe(1);
});

test("TB-67 My Reports page shows only owned reports and its existing status/search controls work", async ({ page }) => {
  await owned({ title: "My pending issue", status: "pending" });
  await owned({ title: "My approved issue", status: "approved" });
  await createReport({ title: "Another resident private issue", reporter: other });
  await loginAs(page, "resident@tb67.test", "resident");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "My Reports", level: 1 })).toBeVisible();
  await expect(page.getByText("My pending issue", { exact: true })).toBeVisible();
  await expect(page.getByText("My approved issue", { exact: true })).toBeVisible();
  await expect(page.getByText("Another resident private issue", { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: /^Pending/ }).click();
  await expect(page.getByText("My pending issue", { exact: true })).toBeVisible();
  await expect(page.getByText("My approved issue", { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: /^All/ }).click();
  await page.getByRole("textbox", { name: "Search my reports" }).fill("approved");
  await expect(page.getByText("My approved issue", { exact: true })).toBeVisible();
  await expect(page.getByText("My pending issue", { exact: true })).toHaveCount(0);
});

test("TB-67 an empty resident account sees the existing empty state", async ({ page }) => {
  await createReport({ reporter: other });
  await loginAs(page, "resident@tb67.test", "resident");
  await page.goto("/my-reports", { waitUntil: "networkidle" });
  await expect(page.getByText("You haven't reported anything yet", { exact: true })).toBeVisible();
});
