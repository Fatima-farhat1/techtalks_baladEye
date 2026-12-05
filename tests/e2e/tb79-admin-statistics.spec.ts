/** TB-79: existing admin statistics API, verified independently of console rendering. */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let resident: APIRequestContext;
let municipality: APIRequestContext;
const path = "/api/admin/overview";
const zero = {
  total: 0, pending: 0, underReview: 0, approved: 0, inProgress: 0,
  resolved: 0, rejected: 0, awaitingReview: 0, openFlags: 0, pendingEvidence: 0, openMessages: 0,
};

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin-tb79@e2e.test", role: "admin" });
  await createUser({ email: "resident-tb79@e2e.test", role: "resident" });
  await createUser({ email: "municipality-tb79@e2e.test", role: "municipality" });
  admin = await apiAs(playwright, "admin-tb79@e2e.test");
  resident = await apiAs(playwright, "resident-tb79@e2e.test");
  municipality = await apiAs(playwright, "municipality-tb79@e2e.test");
});

test.beforeEach(async () => {
  await ReportModel.deleteMany({});
  await FlagModel.deleteMany({});
});

test.afterAll(async () => {
  for (const client of [admin, resident, municipality]) await client?.dispose();
});

test("returns a complete zero-count response for an empty database", async () => {
  const response = await admin.get(path);
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual(zero);
});

test("returns totals for all six statuses without leaking report details", async () => {
  const statuses = ["pending", "under_review", "approved", "in_progress", "resolved", "rejected"] as const;
  for (const [index, status] of statuses.entries()) {
    for (let n = 0; n <= index; n++) await createReport({ status });
  }
  const response = await admin.get(path);
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({
    ...zero, total: 21, pending: 1, underReview: 2, approved: 3,
    inProgress: 4, resolved: 5, rejected: 6, awaitingReview: 3,
  });
});

test("counts only open flag records and currently reviewable evidence", async () => {
  const active = await createReport({ status: "in_progress", evidence: "pending" });
  await createReport({ status: "under_review", evidence: "pending" });
  await createReport({ status: "resolved", evidence: "approved" });
  await createReport({ status: "in_progress", evidence: "rejected" });
  for (const [status, count] of [["open", 7], ["open", 2], ["dismissed", 3], ["actioned", 4]] as const) {
    await FlagModel.create({ reportCode: active.code, reason: "Wrong location", status, count });
  }
  expect(await (await admin.get(path)).json()).toEqual({
    ...zero, total: 4, underReview: 1, inProgress: 2, resolved: 1,
    awaitingReview: 1, openFlags: 2, pendingEvidence: 1,
  });
});

test("reflects changed report state on the following request", async () => {
  const report = await createReport({ status: "pending" });
  expect(await (await admin.get(path)).json()).toEqual({ ...zero, total: 1, pending: 1, awaitingReview: 1 });
  await ReportModel.updateOne({ code: report.code }, { $set: { status: "approved" } });
  expect(await (await admin.get(path)).json()).toEqual({ ...zero, total: 1, approved: 1 });
});

test("rejects guests, forged sessions, residents, and municipalities", async ({ request }) => {
  expect((await request.get(path)).status()).toBe(401);
  expect((await request.get(path, { headers: { Cookie: "authjs.session-token=forged" } })).status()).toBe(401);
  expect((await resident.get(`${path}?role=admin`, { headers: { "x-role": "admin" } })).status()).toBe(403);
  expect((await municipality.get(path)).status()).toBe(403);
});
