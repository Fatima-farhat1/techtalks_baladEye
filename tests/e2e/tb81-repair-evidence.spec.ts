/** TB-81: prepared for later database testing; not part of the offline runner. */
import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { ReportModel } from "@/server/models/report";
import { compressPhoto } from "@/server/storage/compress";
import { apiAs } from "./helpers/auth";
import { countPhotos, resetDb } from "./helpers/db";
import { createReport, createUser } from "./helpers/factories";
import { photoFile, PNG } from "./helpers/files";

let code: string;
const clients: APIRequestContext[] = [];
const endpoint = () => `/api/reports/${code}/repair-evidence`;
const multipart = () => ({ photo: photoFile(), comment: "  Repair completed.  " });
async function client(playwright: PlaywrightWorkerArgs["playwright"], email = "staff@tb81.test") {
  const api = await apiAs(playwright, email); clients.push(api); return api;
}
test.beforeEach(async () => {
  await resetDb();
  await createUser({ email: "staff@tb81.test", role: "municipality", fullName: "Repair Crew", municipalityId: "m-beirut" });
  await createUser({ email: "foreign@tb81.test", role: "municipality", municipalityId: "m-tripoli" });
  await createUser({ email: "unlinked@tb81.test", role: "municipality" });
  await createUser({ email: "admin@tb81.test", role: "admin" });
  const resident = await createUser({ email: "resident@tb81.test" });
  code = (await createReport({ status: "in_progress", reporter: { id: resident.id, name: resident.name } })).code;
});
test.afterEach(async () => { await Promise.all(clients.splice(0).map(api => api.dispose())); });

test("TB-81 assigned staff submit pending evidence and enter the admin review queue", async ({ playwright }) => {
  const staff = await client(playwright);
  const response = await staff.post(endpoint(), { multipart: multipart() });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe("waiting_confirmation");
  expect(body.repairEvidence).toMatchObject({ status: "pending", comment: "Repair completed." });
  expect(body).not.toHaveProperty("reporter");
  const stored = await ReportModel.findOne({ code }).orFail().lean();
  expect(stored.status).toBe("in_progress");
  expect(stored.evidence?.submittedBy.name).toBe("Repair Crew");
  expect(stored.history.at(-1)).toMatchObject({ event: "evidence_submitted", status: "in_progress", by: { role: "municipality" } });
  expect(await countPhotos()).toBe(1);
  const admin = await client(playwright, "admin@tb81.test");
  const queue = await admin.get("/api/admin/evidence?status=pending");
  expect(queue.status()).toBe(200);
  expect((await queue.json()).map((row: { id: string }) => row.id)).toContain(code);
});

test("TB-81 login, municipality role, and municipality link are required", async ({ playwright, request }) => {
  expect((await request.post(endpoint(), { multipart: multipart() })).status()).toBe(401);
  for (const email of ["resident@tb81.test", "admin@tb81.test", "unlinked@tb81.test"]) {
    const api = await client(playwright, email);
    expect((await api.post(endpoint(), { multipart: multipart() })).status()).toBe(403);
  }
  expect(await countPhotos()).toBe(0);
});

test("TB-81 another municipality and unpublished reports cannot receive evidence", async ({ playwright }) => {
  const foreign = await client(playwright, "foreign@tb81.test");
  expect((await foreign.post(endpoint(), { multipart: multipart() })).status()).toBe(404);
  const staff = await client(playwright);
  await ReportModel.updateOne({ code }, { $set: { status: "under_review" } });
  expect((await staff.post(endpoint(), { multipart: multipart() })).status()).toBe(404);
  expect(await countPhotos()).toBe(0);
});

test("TB-81 invalid forms cannot store a photo", async ({ playwright }) => {
  const staff = await client(playwright);
  for (const body of [{ comment: "No photo" }, { ...multipart(), status: "resolved" }, { ...multipart(), comment: "x".repeat(301) }]) {
    expect((await staff.post(endpoint(), { multipart: body })).status()).toBe(400);
  }
  expect((await staff.post(endpoint(), {
    multipart: { photo: photoFile(PNG, "image/jpeg", "fake.jpg") },
  })).status()).toBe(415);
  expect(await countPhotos()).toBe(0);
});

test("TB-81 pending photos are private and admin approval resolves the report", async ({ playwright, request }) => {
  const staff = await client(playwright);
  const response = await staff.post(endpoint(), { multipart: multipart() });
  expect(response.status()).toBe(200);
  const url = (await response.json()).repairEvidence.photoUrl;
  expect((await request.get(url)).status()).toBe(404);
  for (const email of ["staff@tb81.test", "resident@tb81.test", "admin@tb81.test"]) {
    const api = await client(playwright, email);
    const photo = await api.get(url);
    expect(photo.status()).toBe(200);
    expect(photo.headers()["cache-control"]).toBe("private, no-store");
    expect(await photo.body()).toEqual((await compressPhoto(PNG, "image/png")).data);
  }
  const admin = await client(playwright, "admin@tb81.test");
  expect((await admin.post(`/api/admin/evidence/${code}/approve`)).status()).toBe(200);
  expect((await ReportModel.findOne({ code }).orFail().lean()).status).toBe("resolved");
  expect((await request.get(url)).status()).toBe(200);
});

test("TB-81 admin rejection permits a corrected submission without leaving the old photo", async ({ playwright }) => {
  const staff = await client(playwright);
  expect((await staff.post(endpoint(), { multipart: multipart() })).status()).toBe(200);
  const oldId = (await ReportModel.findOne({ code }).orFail().lean()).evidence!.photoFileId;
  const admin = await client(playwright, "admin@tb81.test");
  expect((await admin.post(`/api/admin/evidence/${code}/reject`, {
    data: { reason: "Repair looks incomplete", message: "Please finish patching." },
  })).status()).toBe(200);
  expect((await staff.post(endpoint(), { multipart: { ...multipart(), comment: "Repair corrected" } })).status()).toBe(200);
  const stored = await ReportModel.findOne({ code }).orFail().lean();
  expect(stored.evidence).toMatchObject({ status: "pending", comment: "Repair corrected" });
  expect(stored.evidence?.photoFileId).not.toBe(oldId);
  expect(stored.evidence?.decision).toBeUndefined();
  expect(await countPhotos()).toBe(1);
});

test("TB-81 duplicate submissions do not replace pending evidence", async ({ playwright }) => {
  const staff = await client(playwright);
  expect((await staff.post(endpoint(), { multipart: multipart() })).status()).toBe(200);
  const before = await ReportModel.findOne({ code }).orFail().lean();
  expect((await staff.post(endpoint(), { multipart: multipart() })).status()).toBe(409);
  expect(await ReportModel.findOne({ code }).orFail().lean()).toEqual(before);
  expect(await countPhotos()).toBe(1);
});

test("TB-81 concurrent uploads persist one evidence record and one photo", async ({ playwright }) => {
  const staff = await client(playwright);
  const responses = await Promise.all([
    staff.post(endpoint(), { multipart: multipart() }), staff.post(endpoint(), { multipart: multipart() }),
  ]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 409]);
  const stored = await ReportModel.findOne({ code }).orFail().lean();
  expect(stored.history.filter(entry => entry.event === "evidence_submitted")).toHaveLength(1);
  expect(stored.status).toBe("in_progress");
  expect(await countPhotos()).toBe(1);
});
