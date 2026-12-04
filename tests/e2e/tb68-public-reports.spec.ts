/** Prepared against the isolated local test database; not an offline test. */
import { expect, test } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { resetDb } from "./helpers/db";
import { createReport } from "./helpers/factories";

test.beforeEach(resetDb);
test("TB-68 anonymous list returns only persisted public reports and derives waiting confirmation", async ({ request }) => {
  const expected: string[] = [];
  for (const status of ["pending", "under_review", "approved", "in_progress", "resolved", "rejected"] as const) {
    const report = await createReport({ status });
    if (["approved", "in_progress", "resolved"].includes(status)) expected.push(report.code);
  }
  const waiting = await createReport({ status: "in_progress", evidence: "pending" }); expected.push(waiting.code);
  const response = await request.get("/api/public/reports"); expect(response.status()).toBe(200);
  const body = await response.json(); expect(body.map((row: { id: string }) => row.id).sort()).toEqual(expected.sort());
  expect(body.find((row: { id: string }) => row.id === waiting.code).status).toBe("waiting_confirmation");
});
test("TB-68 empty database returns an empty array", async ({ request }) => {
  expect(await (await request.get("/api/public/reports")).json()).toEqual([]);
});
test("TB-68 MongoDB sorts public reports by newest submission", async ({ request }) => {
  const older = await createReport({ status: "approved", submittedAt: "2026-12-01T09:00:00Z" });
  const newer = await createReport({ status: "resolved", submittedAt: "2026-12-03T09:00:00Z" });
  const middle = await createReport({ status: "in_progress", submittedAt: "2026-12-02T09:00:00Z" });
  const body = await (await request.get("/api/public/reports")).json();
  expect(body.map((row: { id: string }) => row.id)).toEqual([newer.code, middle.code, older.code]);
});
test("TB-68 real queries combine category aliases, repeated values and public display statuses", async ({ request }) => {
  const working = await createReport({ status: "in_progress", category: "road" });
  const waiting = await createReport({ status: "in_progress", category: "road", evidence: "pending" });
  const resolved = await createReport({ status: "resolved", category: "water" });
  await createReport({ status: "pending", category: "road" });
  const get = async (query: string) => (await (await request.get(`/api/public/reports${query}`)).json()).map((row: { id: string }) => row.id).sort();
  expect(await get("?status=in_progress&category=damaged_roads")).toEqual([working.code]);
  expect(await get("?status=waiting_confirmation&category=road")).toEqual([waiting.code]);
  expect(await get("?status=resolved&status=waiting_confirmation&category=road,water_leaks")).toEqual([waiting.code, resolved.code].sort());
});
test("TB-68 invalid/private filters fail and database-style parameters cannot reveal private records", async ({ request }) => {
  await createReport(); const visible = await createReport({ status: "approved" });
  for (const query of ["status=pending", "status=approved,rejected", "status=under_review", "status=unknown", "category=aliens"]) {
    expect((await request.get(`/api/public/reports?${query}`)).status()).toBe(400);
  }
  const body = await (await request.get("/api/public/reports?status[$ne]=pending&includePrivate=true")).json();
  expect(body.map((row: { id: string }) => row.id)).toEqual([visible.code]);
});
test("TB-68 public JSON omits private fields and does not mutate stored data", async ({ request }) => {
  const report = await createReport({ status: "in_progress", evidence: "pending", photo: true });
  const before = await ReportModel.findOne({ code: report.code }).orFail().lean();
  const response = await request.get("/api/public/reports"); const text = await response.text(); const [body] = JSON.parse(text);
  expect(body.history).toEqual([]); expect(body.photoUrl).toBe(`/api/reports/${report.code}/photo`);
  for (const key of ["reporter", "assignment", "repairEvidence", "photoFileId", "rejectionReason", "_id"]) expect(body).not.toHaveProperty(key);
  expect(text).not.toContain("Private Person"); expect(text).not.toContain("Repaired this morning.");
  expect(await ReportModel.findOne({ code: report.code }).orFail().lean()).toEqual(before);
});
test("TB-68 a later HTTP read reflects publication and unpublication", async ({ request }) => {
  const report = await createReport();
  expect(await (await request.get("/api/public/reports")).json()).toEqual([]);
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "approved" } });
  expect((await (await request.get("/api/public/reports")).json())[0].id).toBe(report.code);
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "under_review" } });
  expect(await (await request.get("/api/public/reports")).json()).toEqual([]);
});
test("TB-68 Explore displays database public reports and hides private titles without a Maps key", async ({ page }) => {
  await createReport({ status: "approved", title: "Public TB68 pothole" });
  await createReport({ title: "Private TB68 pothole" });
  await page.goto("/explore", { waitUntil: "networkidle" });
  await expect(page.getByText("Public TB68 pothole", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Private TB68 pothole", { exact: true })).toHaveCount(0);
});
