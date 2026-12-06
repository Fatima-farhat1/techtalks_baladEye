/** TB-65: prepared for later isolated database testing; never run by the offline runner. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import type { SessionUser } from "@/server/auth/session";
import { ReportModel, type ReportDoc } from "@/server/models/report";
import { createReport } from "@/server/services/reports";
import { openPhoto } from "@/server/storage/photos";
import { compressPhoto } from "@/server/storage/compress";
import { reportFields } from "@/server/validation/report";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createUser } from "./helpers/factories";
import { PNG, reportForm } from "./helpers/files";

const clients: APIRequestContext[] = [];
let reporter: SessionUser;
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "resident@tb65.test") {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb();
  const user = await createUser({ email: "resident@tb65.test", fullName: "Actual Resident" });
  reporter = { id: user.id, email: user.email, fullName: user.name, username: "resident", usernameAr: "", role: "resident" };
  await createUser({ email: "other@tb65.test" });
  await createUser({ email: "admin@tb65.test", role: "admin" });
  await createUser({ email: "staff@tb65.test", role: "municipality", municipalityId: "m-beirut" });
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("TB-65 a resident creates a pending report with server-owned metadata", async ({ playwright }) => {
  const api = await client(playwright);
  const response = await api.post("/api/reports", { multipart: reportForm({
    description: "  A deep pothole beside the school gate. Cars swerve around it.  ",
    status: "resolved", code: "BE-FORGED", reporter: "someone else", title: "Forged title",
    assignment: "m-beirut", history: "[]", photoFileId: "forged", city: "Forged city",
  }) });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body.id).toMatch(/^BE-\d+$/);
  expect(body.status).toBe("pending");
  const stored = await ReportModel.findOne({ code: body.id }).orFail().lean();
  expect(stored).toMatchObject({ status: "pending", reporter: { id: reporter.id, name: reporter.fullName },
    category: "pothole", title: "A deep pothole beside the school gate", city: "Beirut" });
  expect(stored.assignment).toBeUndefined();
  expect(stored.history).toHaveLength(1);
  expect(stored.history[0]).toMatchObject({ event: "submitted", status: "pending", by: { id: reporter.id, role: "resident" } });
  expect(stored.history[0].at).toEqual(stored.submittedAt);
  for (const key of ["reporter", "assignment", "photoFileId", "_id"]) expect(body).not.toHaveProperty(key);
  expect(await countPhotos()).toBe(1);
  const photo = await api.get(body.photoUrl);
  expect(photo.status()).toBe(200); expect(await photo.body()).toEqual((await compressPhoto(PNG, "image/png")).data);
});

test("TB-65 only resident sessions can submit and rejected roles leave no data", async ({ playwright, request }) => {
  expect((await request.post("/api/reports", { multipart: reportForm() })).status()).toBe(401);
  const staff = await client(playwright, "staff@tb65.test");
  expect((await staff.post("/api/reports", { multipart: reportForm() })).status()).toBe(403);
  expect(await ReportModel.countDocuments()).toBe(0); expect(await countPhotos()).toBe(0);
  // Admins have every resident function, reporting included.
  const admin = await client(playwright, "admin@tb65.test");
  expect((await admin.post("/api/reports", { multipart: reportForm() })).status()).toBe(201);
});

test("TB-65 invalid fields return 400 before storing reports or photos", async ({ playwright }) => {
  const api = await client(playwright);
  for (const overrides of [{ category: "unknown" }, { description: "short" }, { address: " " },
    { latitude: "0", longitude: "0" }, { longitude: undefined }]) {
    expect((await api.post("/api/reports", { multipart: reportForm(overrides) })).status()).toBe(400);
  }
  expect(await ReportModel.countDocuments()).toBe(0); expect(await countPhotos()).toBe(0);
});

test("TB-65 pending reports remain private and are listed only for their reporter", async ({ playwright, request }) => {
  const api = await client(playwright);
  const response = await api.post("/api/reports", { multipart: reportForm() });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect((await (await api.get("/api/reports/mine")).json()).map((row: { id: string }) => row.id)).toContain(body.id);
  expect(await (await request.get("/api/public/reports")).json()).toEqual([]);
  expect((await request.get(`/api/public/reports/${body.id}`)).status()).toBe(404);
  for (const email of ["other@tb65.test", "staff@tb65.test"]) {
    const foreign = await client(playwright, email);
    expect((await foreign.get(`/api/reports/${body.id}`)).status()).toBe(404);
    expect((await foreign.get(body.photoUrl)).status()).toBe(404);
  }
  const other = await client(playwright, "other@tb65.test");
  expect(await (await other.get("/api/reports/mine")).json()).toEqual([]);
  const admin = await client(playwright, "admin@tb65.test");
  expect((await admin.get(`/api/reports/${body.id}`)).status()).toBe(200);
  expect((await admin.get(body.photoUrl)).status()).toBe(200);
});

test("TB-65 simultaneous separate submissions receive unique codes and photos", async ({ playwright }) => {
  const api = await client(playwright);
  const responses = await Promise.all(Array.from({ length: 6 }, () => api.post("/api/reports", { multipart: reportForm() })));
  expect(responses.map(response => response.status())).toEqual(Array(6).fill(201));
  const bodies = await Promise.all(responses.map(response => response.json()));
  expect(new Set(bodies.map(body => body.id)).size).toBe(6);
  const rows = await ReportModel.find().lean();
  expect(new Set(rows.map(row => row.photoFileId)).size).toBe(6);
  expect(await countPhotos()).toBe(6);
});

test("TB-65 an injected failure before report persistence cleans its new photo", async () => {
  const original = ReportModel.create;
  const failure = new Error("Injected create failure");
  try {
    ReportModel.create = (async () => { throw failure; }) as typeof original;
    await expect(createReport(reporter, reportFields.parse(reportForm()), { data: PNG, type: "image/png" })).rejects.toBe(failure);
  } finally { ReportModel.create = original; }
  expect(await ReportModel.countDocuments()).toBe(0); expect(await countPhotos()).toBe(0);
});

test("TB-65 an injected lost acknowledgement after a real write preserves its photo", async () => {
  const original = ReportModel.create;
  const failure = new Error("Injected lost acknowledgement after commit");
  try {
    // This service calls the single-document overload; restore all overloads below.
    ReportModel.create = (async (payload: Partial<ReportDoc>) => {
      await original.call(ReportModel, payload);
      throw failure;
    }) as unknown as typeof original;
    await expect(createReport(reporter, reportFields.parse(reportForm()), { data: PNG, type: "image/png" })).rejects.toBe(failure);
  } finally { ReportModel.create = original; }
  const stored = await ReportModel.findOne().orFail().lean();
  expect(await countPhotos()).toBe(1);
  expect(await openPhoto(stored.photoFileId!)).not.toBeNull();
});
