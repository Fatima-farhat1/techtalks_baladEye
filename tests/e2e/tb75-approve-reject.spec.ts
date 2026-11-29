/** TB-75: report approval and rejection actions. (The admin screens are covered by TB-38.) */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let admin: APIRequestContext;
let resident: APIRequestContext;
let me: { id: string; name: string };

test.beforeAll(async ({ playwright }) => {
  await resetDb();
  await createUser({ email: "admin@e2e.test", role: "admin", fullName: "Admin Tester" });
  me = await createUser({ email: "reporter@e2e.test" });
  admin = await apiAs(playwright, "admin@e2e.test");
  resident = await apiAs(playwright, "reporter@e2e.test");
});

const mine = (status: "pending" | "under_review" | "approved" | "rejected" = "pending") =>
  createReport({ status, reporter: { id: me.id, name: me.name } });
const stored = (code: string) => ReportModel.findOne({ code }).orFail().lean();
const approve = (code: string) => admin.post(`/api/admin/reports/${code}/approve`);
const reject = (code: string, data: object) => admin.post(`/api/admin/reports/${code}/reject`, { data });

test("approving publishes the report and records who did it", async ({ request }) => {
  for (const status of ["pending", "under_review"] as const) {
    const { code } = await mine(status);
    expect((await request.get(`/api/public/reports/${code}`)).status()).toBe(404);
    expect((await approve(code)).status()).toBe(200);
    expect((await request.get(`/api/public/reports/${code}`)).status()).toBe(200);
    const report = await stored(code);
    expect(report.status).toBe("approved");
    expect(report.history.at(-1)).toMatchObject({ event: "approved", by: { name: "Admin Tester", role: "admin" } });
  }
});

test("rejecting stores the reason and shows it to the reporter only", async ({ request }) => {
  const { code } = await mine();
  const response = await reject(code, { reason: "Duplicate report", message: "  See the earlier one.  " });
  expect(response.status()).toBe(200);

  expect((await stored(code)).rejection).toMatchObject({ reason: "Duplicate report", message: "See the earlier one." });
  const seen = await (await resident.get(`/api/reports/${code}`)).json();
  expect(seen).toMatchObject({ status: "rejected", rejectionReason: "Duplicate report. See the earlier one." });
  expect(seen.history.at(-1).status).toBe("rejected");
  expect((await request.get(`/api/public/reports/${code}`)).status()).toBe(404);
});

test("rejection input is validated on the server", async () => {
  const { code } = await mine();
  for (const data of [
    {},
    { reason: "" },
    { reason: "Because I say so" },
    { reason: "Other" },
    { reason: "Other", message: "   " },
    { reason: "Duplicate report", message: "x".repeat(501) },
    { reason: { $ne: null } },
  ]) {
    expect((await reject(code, data)).status(), JSON.stringify(data).slice(0, 60)).toBe(400);
  }
  expect((await stored(code)).status).toBe("pending");
  expect((await reject(code, { reason: "Other", message: "Not in our area." })).status()).toBe(200);
});

test("a report can be decided only once", async () => {
  const { code } = await mine();
  expect((await approve(code)).status()).toBe(200);
  const again = await approve(code);
  expect(again.status()).toBe(409);
  expect((await again.json()).message).toContain("already reviewed");
  expect((await reject(code, { reason: "Duplicate report" })).status()).toBe(409);
  expect((await stored(code)).history.filter((h) => h.event === "approved")).toHaveLength(1);
  expect((await approve("BE-999999")).status()).toBe(404);
});

test("simultaneous approve and reject: exactly one wins", async () => {
  for (let round = 0; round < 3; round++) {
    const { code } = await mine();
    const statuses = (await Promise.all([approve(code), reject(code, { reason: "Duplicate report" })])).map((r) => r.status());
    expect(statuses.sort()).toEqual([200, 409]);
    expect((await stored(code)).history).toHaveLength(2);
  }
});

test("only admins can decide", async ({ request }) => {
  const { code } = await mine();
  expect((await request.post(`/api/admin/reports/${code}/approve`)).status()).toBe(401);
  expect((await resident.post(`/api/admin/reports/${code}/approve`)).status()).toBe(403);
  expect((await resident.post(`/api/admin/reports/${code}/reject`, { data: { reason: "Duplicate report" } })).status()).toBe(403);
  expect((await stored(code)).status).toBe("pending");
});
