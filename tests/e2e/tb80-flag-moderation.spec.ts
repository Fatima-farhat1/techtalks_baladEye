/** TB-80 integration checks. Run later with the isolated test MongoDB. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { FlagModel } from "@/server/models/flag";
import { ReportModel } from "@/server/models/report";
import { unpublishFlaggedReport } from "@/server/services/moderation";
import { apiAs } from "./helpers/auth";
import { resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";

let code: string;
let flagId: string;
const clients: APIRequestContext[] = [];
const base = "/api/admin/flags";
const endpoint = (action: string, id = flagId) => `${base}/${id}/${action}`;
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "admin@tb80.test") {
  const api = await apiAs(playwright, email);
  clients.push(api);
  return api;
}

test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "admin@tb80.test", role: "admin", fullName: "Flag Moderator" });
  await createUser({ email: "resident@tb80.test" });
  await createUser({ email: "staff@tb80.test", role: "municipality", municipalityId: "m-beirut" });
  code = (await createReport({ status: "in_progress", evidence: "pending", photo: true })).code;
  flagId = (await FlagModel.create({ reportCode: code, reason: "Wrong location", details: "Check the pin." }))._id.toString();
});
test.afterEach(async () => {
  await Promise.all(clients.splice(0).map(api => api.dispose()));
});

test("TB-80 only admins can list and moderate flags", async ({ playwright, request }) => {
  const resident = await client(playwright, "resident@tb80.test");
  const staff = await client(playwright, "staff@tb80.test");
  for (const [api, status] of [[request, 401], [resident, 403], [staff, 403]] as const) {
    expect((await api.get(base)).status()).toBe(status);
    for (const action of ["dismiss", "unpublish"]) {
      expect((await api.post(endpoint(action), { data: {} })).status()).toBe(status);
    }
  }
  expect((await FlagModel.findById(flagId).orFail().lean()).status).toBe("open");
  expect((await ReportModel.findOne({ code }).orFail().lean()).status).toBe("in_progress");
});

test("TB-80 list output is sorted, serialized, and filterable", async ({ playwright }) => {
  const admin = await client(playwright);
  const newer = await FlagModel.create({
    reportCode: code, reason: "Duplicate report", status: "dismissed", flaggedAt: new Date("2030-01-01"),
  });
  const response = await admin.get(base);
  expect(response.status()).toBe(200);
  const rows = await response.json();
  expect(rows.map((row: { id: string }) => row.id)).toEqual([newer._id.toString(), flagId]);
  expect(rows[0]).not.toHaveProperty("_id");
  expect((await (await admin.get(`${base}?status=open`)).json()).map((row: { id: string }) => row.id)).toEqual([flagId]);
  expect(await (await admin.get(`${base}?status=open&status=dismissed`)).json()).toHaveLength(2);
  expect((await admin.get(`${base}?status=invalid`)).status()).toBe(400);
});

test("TB-80 dismissal preserves the report and stores the real admin", async ({ playwright }) => {
  const admin = await client(playwright);
  const before = await ReportModel.findOne({ code }).orFail().lean();
  expect((await admin.post(endpoint("dismiss"), {
    data: { note: "  Location verified.  ", by: { name: "Forged user" } },
  })).status()).toBe(200);
  const flag = await FlagModel.findById(flagId).orFail().lean();
  expect(flag.status).toBe("dismissed");
  expect(flag.resolution).toMatchObject({ note: "Location verified.", by: { name: "Flag Moderator" } });
  expect(await ReportModel.findOne({ code }).orFail().lean()).toEqual(before);
  expect((await admin.post(endpoint("dismiss"), { data: {} })).status()).toBe(409);
});

test("TB-80 unpublishing withdraws public access and records history", async ({ playwright, request }) => {
  const admin = await client(playwright);
  expect((await request.get(`/api/public/reports/${code}`)).status()).toBe(200);
  expect((await admin.post(endpoint("unpublish"), { data: { note: "Needs review." } })).status()).toBe(200);
  const report = await ReportModel.findOne({ code }).orFail().lean();
  expect(report.status).toBe("under_review");
  expect(report.history.at(-1)).toMatchObject({
    event: "unpublished", status: "under_review", by: { name: "Flag Moderator", role: "admin" },
  });
  expect((await FlagModel.findById(flagId).orFail().lean()).status).toBe("actioned");
  for (const url of [`/api/public/reports/${code}`, `/api/reports/${code}/photo`, `/api/reports/${code}/evidence-photo`]) {
    expect((await request.get(url)).status()).toBe(404);
  }
});

test("TB-80 invalid input does not change stored data", async ({ playwright }) => {
  const admin = await client(playwright);
  for (const action of ["dismiss", "unpublish"]) {
    for (const body of [null, [], { note: 123 }, { note: "x".repeat(501) }]) {
      expect((await admin.post(endpoint(action), { data: body })).status()).toBe(400);
    }
    expect((await admin.post(endpoint(action), {
      data: "{bad-json", headers: { "content-type": "application/json" },
    })).status()).toBe(400);
  }
  expect((await FlagModel.findById(flagId).orFail().lean()).status).toBe("open");
});

test("TB-80 invalid and missing flags return 404", async ({ playwright }) => {
  const admin = await client(playwright);
  for (const action of ["dismiss", "unpublish"]) {
    for (const id of ["not-an-id", "ffffffffffffffffffffffff"]) {
      expect((await admin.post(endpoint(action, id), { data: {} })).status()).toBe(404);
    }
  }
});

test("TB-80 an already withdrawn report leaves its flag open", async ({ playwright }) => {
  const admin = await client(playwright);
  await ReportModel.updateOne({ code }, { $set: { status: "under_review" } });
  expect((await admin.post(endpoint("unpublish"), { data: {} })).status()).toBe(409);
  const flag = await FlagModel.findById(flagId).orFail().lean();
  expect(flag.status).toBe("open");
  expect(flag.resolution).toBeUndefined();
});

test("TB-80 competing decisions persist only one successful action", async ({ playwright }) => {
  const admin = await client(playwright);
  const responses = await Promise.all([
    admin.post(endpoint("dismiss"), { data: { note: "Keep report" } }),
    admin.post(endpoint("unpublish"), { data: { note: "Withdraw report" } }),
  ]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 409]);
  const flag = await FlagModel.findById(flagId).orFail().lean();
  const report = await ReportModel.findOne({ code }).orFail().lean();
  expect(report.status).toBe(flag.status === "dismissed" ? "in_progress" : "under_review");
  expect(report.history.filter(entry => entry.event === "unpublished")).toHaveLength(flag.status === "dismissed" ? 0 : 1);
});

test("TB-80 a real transaction aborts flag closure if the report write fails", async () => {
  const original = ReportModel.findOneAndUpdate;
  const before = await ReportModel.findOne({ code }).orFail().lean();
  try {
    ReportModel.findOneAndUpdate = (() => {
      throw new Error("Injected report write failure");
    }) as typeof ReportModel.findOneAndUpdate;
    await expect(unpublishFlaggedReport(flagId, "Needs review", {
      id: "transaction-test-admin", name: "Flag Moderator",
    })).rejects.toThrow("Injected report write failure");
  } finally {
    ReportModel.findOneAndUpdate = original;
  }
  const flag = await FlagModel.findById(flagId).orFail().lean();
  expect(flag.status).toBe("open");
  expect(flag.resolution).toBeUndefined();
  expect(await ReportModel.findOne({ code }).orFail().lean()).toEqual(before);
});
