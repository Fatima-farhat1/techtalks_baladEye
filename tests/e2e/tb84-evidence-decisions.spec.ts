/** TB-84: repair evidence approval and rejection. (The admin screens are covered by TB-38.) */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let owner: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin Tester" });
  me = await createUser({ email: "reporter@e2e.test" });
  admin = await apiAs(playwright, "admin@e2e.test");
  owner = await apiAs(playwright, "reporter@e2e.test");
});

const waiting = () => createReport({ status: "in_progress", evidence: "pending", reporter: { id: me.id, name: me.name } });
const stored = (code: string) => ReportModel.findOne({ code }).orFail().lean();
const approve = (code: string) => admin.post(`/api/admin/evidence/${code}/approve`);
const reject = (code: string, data: object) => admin.post(`/api/admin/evidence/${code}/reject`, { data });
const seenByOwner = async (code: string) => (await owner.get(`/api/reports/${code}`)).json();

test("approving resolves the report and publishes the photo", async ({ request }) => {
  const { code } = await waiting();
  expect((await seenByOwner(code)).status).toBe("waiting_confirmation");

  expect((await approve(code)).status()).toBe(200);

  const report = await stored(code);
  expect(report).toMatchObject({ status: "resolved", evidence: { status: "approved", decision: { by: { name: "Admin Tester" } } } });
  expect(report.history.at(-1)?.event).toBe("resolved");
  expect(await seenByOwner(code)).toMatchObject({ status: "resolved", repairEvidence: { status: "approved" } });
  expect((await request.get(`/api/reports/${code}/evidence-photo`)).status()).toBe(200);
});

test("rejecting keeps the report in progress and explains why", async ({ request }) => {
  const { code } = await waiting();
  const response = await reject(code, { reason: "Repair looks incomplete", message: "The second hole is still open." });
  expect(response.status()).toBe(200);

  expect(await stored(code)).toMatchObject({
    status: "in_progress",
    evidence: { status: "rejected", decision: { reason: "Repair looks incomplete" } },
  });
  expect(await seenByOwner(code)).toMatchObject({
    status: "in_progress",
    repairEvidence: { status: "rejected", feedback: "The second hole is still open." },
  });
  expect((await request.get(`/api/reports/${code}/evidence-photo`)).status()).toBe(404);
});

test("rejection input is validated", async () => {
  const { code } = await waiting();
  for (const data of [{}, { reason: "Duplicate report" }, { reason: "Other" }, { reason: "Other", message: " " }]) {
    expect((await reject(code, data)).status(), JSON.stringify(data)).toBe(400);
  }
  expect((await stored(code)).evidence?.status).toBe("pending");
});

test("evidence is decided only once", async () => {
  const { code } = await waiting();
  expect((await approve(code)).status()).toBe(200);
  expect((await approve(code)).status()).toBe(409);
  expect((await reject(code, { reason: "Repair looks incomplete" })).status()).toBe(409);

  const second = await waiting();
  const statuses = (
    await Promise.all([approve(second.code), reject(second.code, { reason: "Repair looks incomplete" })])
  ).map((r) => r.status());
  expect(statuses.sort()).toEqual([200, 409]);
});

test("old evidence cannot republish an unpublished report", async ({ request }) => {
  const { code } = await createReport({ status: "under_review", evidence: "pending" });
  expect((await approve(code)).status()).toBe(409);
  expect((await reject(code, { reason: "Repair looks incomplete" })).status()).toBe(409);
  expect(await stored(code)).toMatchObject({ status: "under_review", evidence: { status: "pending" } });
  expect((await request.get(`/api/public/reports/${code}`)).status()).toBe(404);
});

test("reports without evidence give 404, and only admins may decide", async ({ request }) => {
  const bare = await createReport({ status: "in_progress" });
  expect((await approve(bare.code)).status()).toBe(404);
  expect((await approve("BE-999999")).status()).toBe(404);

  const { code } = await waiting();
  expect((await request.post(`/api/admin/evidence/${code}/approve`)).status()).toBe(401);
  expect((await owner.post(`/api/admin/evidence/${code}/approve`)).status()).toBe(403);
  expect((await stored(code)).status).toBe("in_progress");
});
